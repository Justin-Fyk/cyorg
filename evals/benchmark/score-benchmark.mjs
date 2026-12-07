import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { measureVerbosityBias, scanResidualLeaks } from './leak-scan.mjs';

function extractArmText(trial, side) {
  if (!trial || typeof trial !== 'object') {
    return '';
  }
  const upper = side.toUpperCase();
  const direct =
    trial[`blindedArm${upper}`] ??
    trial[`arm${upper}Blinded`] ??
    trial[`arm${upper}Text`] ??
    (side === 'b' ? trial.blindedText : undefined);
  if (typeof direct === 'string') {
    return direct;
  }
  const armObj = trial[`arm${upper}`];
  if (typeof armObj === 'string') {
    return armObj;
  }
  if (armObj && typeof armObj === 'object') {
    return String(armObj.blindedText ?? armObj.text ?? '');
  }
  return '';
}

function isArmBAborted(trial) {
  if (!trial || typeof trial !== 'object') {
    return false;
  }
  if (trial.abortedArmB === true || trial.armBAborted === true) {
    return true;
  }
  const armBStatus = String(trial.armBStatus ?? '').trim().toLowerCase();
  const status = String(trial.status ?? '').trim().toLowerCase();
  return (
    armBStatus === 'aborted' ||
    armBStatus === 'capped' ||
    armBStatus === 'error' ||
    status === 'aborted' ||
    status === 'armb_aborted'
  );
}

function isArmBWinner(trial) {
  if (!trial || typeof trial !== 'object') {
    return false;
  }
  if (trial.armBWon === true) {
    return true;
  }
  const winner = String(trial.winner ?? '').trim().toLowerCase();
  return winner === 'b' || winner === 'armb' || winner === 'arm b' || winner === 'cyorg';
}

/**
 * Score A/B benchmark trials under Intention-to-Treat (ITT) and Per-Protocol (PP),
 * integrating residual leak scanning and verbosity-bias detection.
 * @param {Array<object> | { trials: Array<object> }} trials
 * @returns {{ total: number, ittWinRate: number, perProtocolWinRate: number, abortedArmB: number, leakCount: number, verbosityFlaggedCount: number }}
 */
export function scoreBenchmarkITT(trials) {
  const list = Array.isArray(trials) ? trials : trials?.trials || [];
  if (list.length === 0) {
    return {
      total: 0,
      ittWinRate: 0,
      perProtocolWinRate: 0,
      abortedArmB: 0,
      leakCount: 0,
      verbosityFlaggedCount: 0,
    };
  }

  let ittWins = 0;
  let ppTotal = 0;
  let ppWins = 0;
  let abortedArmB = 0;
  let leakCount = 0;
  let verbosityFlaggedCount = 0;

  for (const trial of list) {
    const aborted = isArmBAborted(trial);
    const perProtocol = !aborted && trial?.perProtocol !== false && trial?.protocolFollowed !== false;
    const armBWon = !aborted && isArmBWinner(trial);

    if (aborted) {
      abortedArmB += 1;
    }
    if (armBWon) {
      ittWins += 1;
    }
    if (perProtocol) {
      ppTotal += 1;
      if (armBWon) {
        ppWins += 1;
      }
    }

    const armAText = extractArmText(trial, 'a');
    const armBText = extractArmText(trial, 'b');
    const combinedBlinded = [armAText, armBText].filter(Boolean).join('\n');

    if (combinedBlinded) {
      const scan = scanResidualLeaks(combinedBlinded);
      if (!scan.clean) {
        leakCount += scan.leaks.reduce((sum, item) => sum + item.count, 0);
      }
    } else if (typeof trial?.leakCount === 'number' && trial.leakCount > 0) {
      leakCount += trial.leakCount;
    }

    if (armAText && armBText) {
      const bias = measureVerbosityBias(armAText, armBText);
      if (bias.flagged) {
        verbosityFlaggedCount += 1;
      }
    } else if (trial?.verbosityFlagged === true) {
      verbosityFlaggedCount += 1;
    }
  }

  const total = list.length;
  return {
    total,
    ittWinRate: Number((ittWins / total).toFixed(4)),
    perProtocolWinRate: ppTotal > 0 ? Number((ppWins / ppTotal).toFixed(4)) : 0,
    abortedArmB,
    leakCount,
    verbosityFlaggedCount,
  };
}

function printUsage() {
  console.log(
    [
      'Usage: node evals/benchmark/score-benchmark.mjs <trials.json> [--json] [--help]',
      '',
      'Options:',
      '  --json   Emit structured JSON output',
      '  --help   Show this help message',
    ].join('\n')
  );
}

function runCli(argv) {
  const args = argv.slice(2);
  if (args.length === 0 || args.includes('--help') || args.includes('-h')) {
    printUsage();
    process.exit(0);
  }

  const asJson = args.includes('--json');
  const trialsArg = args.find((a) => !a.startsWith('-'));
  if (!trialsArg) {
    console.error('Missing <trials.json> path');
    process.exit(2);
  }

  const raw = JSON.parse(fs.readFileSync(path.resolve(trialsArg), 'utf8'));
  const result = scoreBenchmarkITT(raw);

  if (asJson) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    console.log(
      [
        `Benchmark Trials: ${result.total} (aborted Arm B: ${result.abortedArmB})`,
        `ITT Win Rate: ${(result.ittWinRate * 100).toFixed(1)}% | Per-Protocol Win Rate: ${(result.perProtocolWinRate * 100).toFixed(1)}%`,
        `Residual Leaks: ${result.leakCount} | Verbosity Flagged: ${result.verbosityFlaggedCount}`,
      ].join('\n')
    );
  }
  process.exit(0);
}

function isMainModule() {
  if (!process.argv[1]) {
    return false;
  }
  const entryHref = pathToFileURL(path.resolve(process.argv[1])).href;
  return process.platform === 'win32'
    ? entryHref.toLowerCase() === import.meta.url.toLowerCase()
    : entryHref === import.meta.url;
}

if (isMainModule()) {
  runCli(process.argv);
}
