import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { estimateTokens } from '../../core/lib/memory.mjs';

const LEAK_RULES = [
  {
    name: 'cyorg-*',
    regex: /\/?cyorg-[a-z0-9_-]+/gi,
    replacement: '[WORKFLOW]',
  },
  {
    name: 'CYORG',
    regex: /(?<![a-z0-9_-])\.?cyorg(?![a-z0-9_-])/gi,
    replacement: '[SYSTEM]',
  },
  {
    name: 'Chief of Staff',
    regex: /\bChief\s+of\s+Staff\b/gi,
    replacement: '[COORDINATOR]',
  },
  {
    name: 'Co-Founder',
    regex: /\bCo-Founder\b/gi,
    replacement: '[STRATEGIC_PARTNER]',
  },
  {
    name: 'Head of HR',
    regex: /\bHead\s+of\s+HR\b/gi,
    replacement: '[STANDARDS_LEAD]',
  },
  {
    name: 'Goldfish',
    regex: /\b(?:Elephant-)?Goldfish\b/gi,
    replacement: '[CLEAN_REVIEWER]',
  },
  {
    name: 'MASK Charter',
    regex: /\bMASK[\s_]+Charter(?:\.md)?\b/gi,
    replacement: '[ROLE_SPEC]',
  },
  {
    name: 'CYORG_HOME',
    regex: /(?<![a-z0-9_-])CYORG_HOME(?![a-z0-9_-])/gi,
    replacement: '[SYSTEM_HOME]',
  },
  {
    name: 'Proof-of-Reality',
    regex: /\bProof-of-Reality\b/gi,
    replacement: '[VERIFIED_OUTCOMES]',
  },
  {
    name: 'Beyond-Scope Opportunities',
    regex: /\bBeyond-Scope\s+Opportunities\b/gi,
    replacement: '[ADJACENT_OPPORTUNITIES]',
  },
  {
    name: 'FOUNDER.md',
    regex: /\bFOUNDER\.md\b/gi,
    replacement: '[OPERATOR_PROFILE]',
  },
  {
    name: 'COFOUNDER.md',
    regex: /\bCOFOUNDER\.md\b/gi,
    replacement: '[STRATEGIC_PARTNER_DOC]',
  },
  {
    name: 'DECISIONS_INDEX.md',
    regex: /\bDECISIONS_INDEX\.md\b/gi,
    replacement: '[DECISIONS_LOG]',
  },
  {
    name: 'REALITY_AND_STATE.md',
    regex: /\bREALITY_AND_STATE\.md\b/gi,
    replacement: '[STATE_INDEX]',
  },
  {
    name: 'VISION_AND_MARKET.md',
    regex: /\bVISION_AND_MARKET\.md\b/gi,
    replacement: '[MARKET_BRIEF]',
  },
  {
    name: 'Domain Standard Card',
    regex: /\b(?:Domain\s+Standard\s+Card|STANDARD_CARD(?:\.md)?)\b/gi,
    replacement: '[DOMAIN_STANDARD]',
  },
];

/**
 * Strip or redact CYORG-identifying strings cleanly for blinded A/B evaluation packets.
 * @param {string} text
 * @returns {string}
 */
export function blindArtifact(text) {
  let output = String(text ?? '');
  for (const rule of LEAK_RULES) {
    output = output.replace(rule.regex, rule.replacement);
  }
  return output;
}

/**
 * Scan blinded output text for any residual CYORG-identifying markers.
 * @param {string} text
 * @returns {{ clean: boolean, leaks: Array<{ pattern: string, count: number }> }}
 */
export function scanResidualLeaks(text) {
  const input = String(text ?? '');
  const leaks = [];

  for (const rule of LEAK_RULES) {
    const matcher = new RegExp(rule.regex.source, rule.regex.flags);
    const matches = input.match(matcher);
    if (matches && matches.length > 0) {
      leaks.push({ pattern: rule.name, count: matches.length });
    }
  }

  return {
    clean: leaks.length === 0,
    leaks,
  };
}

/**
 * Measure token length asymmetry between Arm A and Arm B to detect LLM-judge verbosity bias.
 * @param {string} armAText
 * @param {string} armBText
 * @returns {{ armATokens: number, armBTokens: number, ratio: number, flagged: boolean }}
 */
export function measureVerbosityBias(armAText, armBText) {
  const armATokens = estimateTokens(armAText);
  const armBTokens = estimateTokens(armBText);

  let ratio = 1;
  if (armATokens === 0 && armBTokens === 0) {
    ratio = 1;
  } else {
    const minTokens = Math.min(armATokens, armBTokens);
    const maxTokens = Math.max(armATokens, armBTokens);
    ratio = minTokens === 0 ? Number(maxTokens.toFixed(2)) : Number((maxTokens / minTokens).toFixed(2));
  }

  return {
    armATokens,
    armBTokens,
    ratio,
    flagged: ratio > 1.5,
  };
}

function printUsage() {
  console.log(
    [
      'Usage: node evals/benchmark/leak-scan.mjs [options]',
      '',
      'Options:',
      '  --blind <file>              Redact CYORG-identifying markers from file',
      '  --scan <file>               Scan file for residual CYORG markers (exits 1 if leaks found)',
      '  --verbosity <armA> <armB>   Compare Arm A vs Arm B token lengths for verbosity bias',
      '  --json                      Emit structured JSON output',
      '  --help                      Show this help message',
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

  const blindIdx = args.indexOf('--blind');
  if (blindIdx !== -1) {
    const target = args[blindIdx + 1];
    if (!target) {
      console.error('Missing file path for --blind');
      process.exit(2);
    }
    const blinded = blindArtifact(fs.readFileSync(path.resolve(target), 'utf8'));
    if (asJson) {
      console.log(JSON.stringify({ blinded, scan: scanResidualLeaks(blinded) }, null, 2));
    } else {
      process.stdout.write(blinded);
    }
    process.exit(0);
  }

  const scanIdx = args.indexOf('--scan');
  if (scanIdx !== -1) {
    const target = args[scanIdx + 1];
    if (!target) {
      console.error('Missing file path for --scan');
      process.exit(2);
    }
    const res = scanResidualLeaks(fs.readFileSync(path.resolve(target), 'utf8'));
    if (asJson) {
      console.log(JSON.stringify(res, null, 2));
    } else if (res.clean) {
      console.log('CLEAN: zero residual CYORG markers found.');
    } else {
      console.log(`LEAKS DETECTED: ${res.leaks.map((l) => `${l.pattern} (${l.count})`).join(', ')}`);
    }
    process.exit(res.clean ? 0 : 1);
  }

  const verbIdx = args.indexOf('--verbosity');
  if (verbIdx !== -1) {
    const armAPath = args[verbIdx + 1];
    const armBPath = args[verbIdx + 2];
    if (!armAPath || !armBPath) {
      console.error('Usage: --verbosity <armAFile> <armBFile>');
      process.exit(2);
    }
    const res = measureVerbosityBias(
      fs.readFileSync(path.resolve(armAPath), 'utf8'),
      fs.readFileSync(path.resolve(armBPath), 'utf8')
    );
    if (asJson) {
      console.log(JSON.stringify(res, null, 2));
    } else {
      console.log(
        `Arm A: ${res.armATokens} tokens | Arm B: ${res.armBTokens} tokens | Ratio: ${res.ratio} | Flagged: ${res.flagged}`
      );
    }
    process.exit(0);
  }

  printUsage();
  process.exit(2);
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
