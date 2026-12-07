import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

function extractVerdict(raw) {
  if (raw === undefined || raw === null) {
    return null;
  }
  const value =
    typeof raw === 'string'
      ? raw
      : raw.verdict ?? raw.predictedVerdict ?? raw.predicted ?? raw.label ?? '';
  const upper = String(value).trim().toUpperCase();
  if (upper === 'FAIL' || upper === 'TRUE_DEFECT' || upper === 'DEFECT') {
    return 'FAIL';
  }
  if (upper === 'PASS' || upper === 'CLEAN_PASS' || upper === 'CLEAN') {
    return 'PASS';
  }
  return 'INVALID';
}

function buildPredictionLookup(predictions) {
  const unwrapped =
    predictions && typeof predictions === 'object' && !Array.isArray(predictions) && !(predictions instanceof Map) && predictions.predictions !== undefined
      ? predictions.predictions
      : predictions;

  if (unwrapped instanceof Map) {
    return (trace) => (unwrapped.has(trace.id) ? { found: true, raw: unwrapped.get(trace.id) } : { found: false });
  }

  if (Array.isArray(unwrapped)) {
    const byId = new Map();
    let positionalOnly = true;
    for (const item of unwrapped) {
      if (item && typeof item === 'object') {
        const key = item.id ?? item.traceId;
        if (key !== undefined) {
          positionalOnly = false;
          byId.set(String(key), item);
        }
      }
    }
    return (trace, idx) => {
      if (!positionalOnly) {
        return byId.has(String(trace.id)) ? { found: true, raw: byId.get(String(trace.id)) } : { found: false };
      }
      return idx < unwrapped.length ? { found: true, raw: unwrapped[idx] } : { found: false };
    };
  }

  if (unwrapped && typeof unwrapped === 'object') {
    return (trace) =>
      Object.prototype.hasOwnProperty.call(unwrapped, trace.id)
        ? { found: true, raw: unwrapped[trace.id] }
        : { found: false };
  }

  return () => ({ found: false });
}

/**
 * Score binary judge calibration predictions against founder-labeled traces.
 * Positive class = defect present (`true_defect` / `FAIL`).
 * @param {Array<object> | { traces: Array<object> }} labeledTraces
 * @param {object | Map | Array<any>} predictions
 * @returns {{ total: number, tp: number, tn: number, fp: number, fn: number, tpr: number, tnr: number }}
 */
export function scoreJudgeCalibration(labeledTraces, predictions) {
  const traces = Array.isArray(labeledTraces) ? labeledTraces : labeledTraces?.traces || [];
  const lookup = buildPredictionLookup(predictions);

  let tp = 0;
  let tn = 0;
  let fp = 0;
  let fn = 0;

  for (let i = 0; i < traces.length; i += 1) {
    const trace = traces[i] || {};
    const entry = lookup(trace, i);
    if (!entry.found) {
      continue;
    }

    const actualDefect =
      trace.groundTruthLabel === 'true_defect' ||
      String(trace.expectedVerdict || '').trim().toUpperCase() === 'FAIL';
    const pred = extractVerdict(entry.raw);

    if (actualDefect) {
      if (pred === 'FAIL') {
        tp += 1;
      } else {
        fn += 1;
      }
    } else if (pred === 'PASS') {
      tn += 1;
    } else {
      fp += 1;
    }
  }

  const total = tp + tn + fp + fn;
  const posDenom = tp + fn;
  const negDenom = tn + fp;

  return {
    total,
    tp,
    tn,
    fp,
    fn,
    tpr: posDenom > 0 ? Number((tp / posDenom).toFixed(4)) : 0,
    tnr: negDenom > 0 ? Number((tn / negDenom).toFixed(4)) : 0,
  };
}

function printUsage() {
  console.log(
    [
      'Usage: node evals/judge-calibration/score-calibration.mjs <predictions.json> [options]',
      '',
      'Options:',
      '  --traces <file>   Path to labeled-traces.json (defaults to suite labeled-traces.json)',
      '  --json            Emit structured JSON output',
      '  --help            Show this help message',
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
  const defaultTracesPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), 'labeled-traces.json');
  let tracesPath = defaultTracesPath;
  let predictionsPath = null;

  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === '--json') continue;
    if (arg === '--traces') {
      const next = args[i + 1];
      if (!next) {
        console.error('Missing path for --traces');
        process.exit(2);
      }
      tracesPath = path.resolve(next);
      i += 1;
      continue;
    }
    if (arg.startsWith('-')) {
      console.error(`Unknown option: ${arg}`);
      process.exit(2);
    }
    predictionsPath = path.resolve(arg);
  }

  if (!predictionsPath) {
    console.error('Missing <predictions.json> path');
    process.exit(2);
  }

  const tracesData = JSON.parse(fs.readFileSync(tracesPath, 'utf8'));
  const predictionsData = JSON.parse(fs.readFileSync(predictionsPath, 'utf8'));
  const result = scoreJudgeCalibration(tracesData, predictionsData);

  if (asJson) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    console.log(
      [
        `Calibration Traces Scored: ${result.total}`,
        `TP: ${result.tp} | TN: ${result.tn} | FP: ${result.fp} | FN: ${result.fn}`,
        `TPR (Recall): ${(result.tpr * 100).toFixed(1)}% | TNR (Specificity): ${(result.tnr * 100).toFixed(1)}%`,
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
