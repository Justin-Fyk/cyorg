import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { checkProseBill, summarizeRun } from '../core/lib/telemetry.mjs';

const PLANNING_OVERHEAD_TARGET = 0.25;

const USAGE = [
  'Usage:',
  '  node scripts/cyorg-metrics.mjs <tracePath> [--prose-bill [repoRoot]] [--json]',
  '  node scripts/cyorg-metrics.mjs --trace <tracePath> [--prose-bill [repoRoot]] [--json]',
  '  node scripts/cyorg-metrics.mjs --prose-bill [repoRoot] [--json]',
  '  node scripts/cyorg-metrics.mjs --help',
].join('\n');

function formatPct(ratio) {
  return `${(Number(ratio || 0) * 100).toFixed(1)}%`;
}

function formatTable(headers, rows) {
  const widths = headers.map((h, idx) =>
    Math.max(h.length, ...rows.map((row) => String(row[idx] ?? '').length))
  );
  const renderRow = (row) => row.map((cell, idx) => String(cell ?? '').padEnd(widths[idx])).join(' | ');
  const sep = widths.map((w) => '-'.repeat(w)).join('-+-');
  return [renderRow(headers), sep, ...rows.map(renderRow)];
}

/**
 * Format Level 1 OTel run telemetry summary and optional Prose-Bill check into a plain-text scorecard.
 * @param {object|null|undefined} summary
 * @param {object|null|undefined} [proseBill]
 * @returns {string}
 */
export function formatScorecard(summary, proseBill = null) {
  const sections = [];

  if (summary && typeof summary === 'object') {
    const ratio = Number(summary.planningOverheadRatio || 0);
    const planTok = Number(summary.planningTokens || 0);
    const execTok = Number(summary.executionTokens || 0);
    const overheadTag =
      planTok + execTok === 0
        ? 'N/A'
        : ratio < PLANNING_OVERHEAD_TARGET
          ? 'OK (< 25%)'
          : 'EXCEEDS (< 25% target)';

    const lines = [
      'CYORG Level 1 Telemetry Scorecard',
      '==================================',
      `Total Steps:             ${Number(summary.totalSteps || 0)}`,
      `Planning Overhead Ratio: ${formatPct(ratio)} [${overheadTag}] (plan: ${planTok} tok | exec: ${execTok} tok)`,
      `Cache Hit Rate:          ${formatPct(summary.cacheHitRate)} (read: ${Number(summary.cacheReadTokens || 0)} | create: ${Number(summary.cacheCreationTokens || 0)} | in: ${Number(summary.inputTokens || 0)} | out: ${Number(summary.outputTokens || 0)})`,
      `Consecutive Errors:      ${Number(summary.consecutiveErrors || 0)}`,
      '',
      'Per-Organ Token Breakdown:',
    ];

    const organEntries = Object.entries(summary.byOrgan || {});
    if (organEntries.length === 0) {
      lines.push('  (none)');
    } else {
      const organRows = organEntries.map(([organ, stats]) => [
        organ,
        String(stats?.steps ?? 0),
        String(stats?.errors ?? 0),
        String(stats?.tokens ?? 0),
      ]);
      lines.push(...formatTable(['Organ', 'Steps', 'Errors', 'Tokens'], organRows).map((l) => `  ${l}`));
    }

    lines.push('', 'Tool Error Counts:');
    const toolEntries = Object.entries(summary.errorsByTool || {});
    if (toolEntries.length === 0) {
      lines.push('  (none)');
    } else {
      const toolRows = toolEntries.map(([tool, count]) => [tool, String(count ?? 0)]);
      lines.push(...formatTable(['Tool', 'Errors'], toolRows).map((l) => `  ${l}`));
    }

    sections.push(lines.join('\n'));
  }

  if (proseBill && typeof proseBill === 'object') {
    const report = proseBill.report || {};
    const rows = [];

    if (report.agents) {
      const status = report.agents.tokens < report.agents.limit ? 'OK' : 'OVER';
      rows.push([report.agents.file, `${report.agents.tokens} / <${report.agents.limit} tok`, '-', status]);
    }
    if (report.principles) {
      const status = report.principles.tokens <= report.principles.limit ? 'OK' : 'OVER';
      rows.push([
        report.principles.file,
        `${report.principles.tokens} / <=${report.principles.limit} tok`,
        '-',
        status,
      ]);
    }
    for (const skill of report.skills || []) {
      const tokOk = skill.tokens <= skill.limit;
      const descOk = skill.descriptionChars <= skill.descLimit;
      rows.push([
        skill.file,
        `${skill.tokens} / <=${skill.limit} tok`,
        `${skill.descriptionChars} / <=${skill.descLimit} chars`,
        tokOk && descOk ? 'OK' : 'OVER',
      ]);
    }
    if (report.hotIndex) {
      const status = report.hotIndex.tokens <= report.hotIndex.limit ? 'OK' : 'OVER';
      rows.push([report.hotIndex.file, `${report.hotIndex.tokens} / <=${report.hotIndex.limit} tok`, '-', status]);
    }

    const billLines = [
      `Prose-Bill Check: ${proseBill.ok ? 'PASS' : 'FAIL'}`,
      '-----------------------',
    ];

    if (rows.length === 0) {
      billLines.push('  (no prose-bill targets found)');
    } else {
      billLines.push(
        ...formatTable(['Target', 'Tokens / Limit', 'Description', 'Status'], rows).map((l) => `  ${l}`)
      );
    }

    if (Array.isArray(proseBill.violations) && proseBill.violations.length > 0) {
      billLines.push('', 'Violations:');
      for (const v of proseBill.violations) {
        billLines.push(`  - ${v.reason}`);
      }
    }

    sections.push(billLines.join('\n'));
  }

  if (sections.length === 0) {
    return 'No telemetry summary or prose-bill report provided.';
  }

  return sections.join('\n\n');
}

function parseCliArgs(argv) {
  let help = false;
  let json = false;
  let tracePath = null;
  let runProseBill = false;
  let repoRoot = null;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];

    if (arg === '--help' || arg === '-h') {
      help = true;
      continue;
    }

    if (arg === '--json') {
      json = true;
      continue;
    }

    if (arg === '--trace') {
      const next = argv[i + 1];
      if (!next || next.startsWith('-')) {
        return { error: '--trace requires a file path.' };
      }
      tracePath = next;
      i += 1;
      continue;
    }

    if (arg.startsWith('--trace=')) {
      const val = arg.slice('--trace='.length);
      if (!val) {
        return { error: '--trace= requires a non-empty file path.' };
      }
      tracePath = val;
      continue;
    }

    if (arg === '--prose-bill') {
      runProseBill = true;
      const next = argv[i + 1];
      if (next && !next.startsWith('-') && !/\.jsonl$/i.test(next)) {
        repoRoot = next;
        i += 1;
      }
      continue;
    }

    if (arg.startsWith('--prose-bill=')) {
      runProseBill = true;
      repoRoot = arg.slice('--prose-bill='.length) || '.';
      continue;
    }

    if (arg.startsWith('-')) {
      return { error: `Unknown option: ${arg}` };
    }

    if (!tracePath) {
      tracePath = arg;
    } else if (runProseBill && repoRoot === null && !/\.jsonl$/i.test(arg)) {
      repoRoot = arg;
    } else {
      return { error: `Unexpected positional argument: ${arg}` };
    }
  }

  if (!help && !tracePath && !runProseBill) {
    return { error: 'Provide <tracePath> (or --trace <path>) and/or --prose-bill [repoRoot].' };
  }

  return {
    help,
    json,
    tracePath,
    runProseBill,
    repoRoot: repoRoot || '.',
  };
}

function runCli(argv = process.argv.slice(2)) {
  const parsed = parseCliArgs(argv);
  if (parsed.error) {
    console.error(`Error: ${parsed.error}\n\n${USAGE}`);
    return 1;
  }

  if (parsed.help) {
    console.log(USAGE);
    return 0;
  }

  const summary = parsed.tracePath ? summarizeRun(parsed.tracePath) : null;
  const proseBill = parsed.runProseBill ? checkProseBill(parsed.repoRoot) : null;

  if (parsed.json) {
    const payload = summary && proseBill ? { summary, proseBill } : summary || proseBill;
    console.log(JSON.stringify(payload, null, 2));
  } else {
    console.log(formatScorecard(summary, proseBill));
  }

  if (proseBill && !proseBill.ok) {
    return 1;
  }
  return 0;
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
  process.exitCode = runCli(process.argv.slice(2));
}
