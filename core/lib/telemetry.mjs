import path from 'node:path';
import fs from 'node:fs';
import { checkHotIndexBudget, estimateTokens } from './memory.mjs';

export const PROSE_BILL_LIMITS = Object.freeze({
  agentsTokens: 1500,
  principlesTokens: 600,
  skillTokens: 2500,
  hotIndexTokens: 2000,
});

const PLANNING_ORGANS = new Set(['router', 'explore', 'planner']);

/**
 * Append one OpenTelemetry-aligned execution span as JSONL.
 * @param {string} tracePath
 * @param {object} span
 * @param {typeof fs} [fsAdapter]
 */
export function recordSpan(tracePath, span, fsAdapter = fs) {
  const dir = path.dirname(tracePath);
  if (!fsAdapter.existsSync(dir)) {
    fsAdapter.mkdirSync(dir, { recursive: true });
  }

  const normalized = {
    timestamp: span?.timestamp || new Date().toISOString(),
    conversationId: String(span?.conversationId || 'unknown'),
    stepIdx: Number.isInteger(span?.stepIdx) ? span.stepIdx : 0,
    organ: String(span?.organ || 'system'),
    toolName: String(span?.toolName || 'unknown'),
    status: span?.status === 'error' ? 'error' : 'ok',
    error: span?.error ?? null,
    ...(typeof span?.durationMs === 'number' ? { durationMs: span.durationMs } : {}),
    ...(span?.tokens ? { tokens: span.tokens } : {}),
  };

  fsAdapter.appendFileSync(tracePath, `${JSON.stringify(normalized)}\n`, 'utf8');
  return normalized;
}

/**
 * Summarize a run's JSONL trace into counts, consecutive errors, organ breakdown, and planning overhead.
 * @param {string} tracePath
 * @param {typeof fs} [fsAdapter]
 */
export function summarizeRun(tracePath, fsAdapter = fs) {
  const empty = {
    totalSteps: 0,
    consecutiveErrors: 0,
    byOrgan: {},
    planningTokens: 0,
    executionTokens: 0,
    planningOverheadRatio: 0,
    errorsByTool: {},
  };

  if (!tracePath || !fsAdapter.existsSync(tracePath)) {
    return empty;
  }

  const raw = fsAdapter.readFileSync(tracePath, 'utf8').trim();
  if (!raw) {
    return empty;
  }

  const spans = [];
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      spans.push(JSON.parse(trimmed));
    } catch {
      // Skip malformed partial lines defensively so telemetry never crashes gates.
    }
  }

  if (spans.length === 0) {
    return empty;
  }

  const byOrgan = {};
  const errorsByTool = {};
  let planningTokens = 0;
  let executionTokens = 0;

  for (const span of spans) {
    const organ = String(span.organ || 'system');
    const tool = String(span.toolName || 'unknown');
    const tokens = Number(span?.tokens?.total ?? ((Number(span?.tokens?.input || 0) + Number(span?.tokens?.output || 0))));

    if (!byOrgan[organ]) {
      byOrgan[organ] = { steps: 0, errors: 0, tokens: 0 };
    }
    byOrgan[organ].steps += 1;
    byOrgan[organ].tokens += tokens;

    if (span.status === 'error') {
      byOrgan[organ].errors += 1;
      errorsByTool[tool] = (errorsByTool[tool] || 0) + 1;
    }

    if (PLANNING_ORGANS.has(organ)) {
      planningTokens += tokens;
    } else if (organ === 'executor') {
      executionTokens += tokens;
    }
  }

  let consecutiveErrors = 0;
  for (let i = spans.length - 1; i >= 0; i -= 1) {
    if (spans[i].status === 'error') {
      consecutiveErrors += 1;
    } else {
      break;
    }
  }

  const tokenDenom = planningTokens + executionTokens;
  const planningOverheadRatio = tokenDenom > 0 ? Number((planningTokens / tokenDenom).toFixed(4)) : 0;

  return {
    totalSteps: spans.length,
    consecutiveErrors,
    byOrgan,
    planningTokens,
    executionTokens,
    planningOverheadRatio,
    errorsByTool,
  };
}

/**
 * Audit repository markdown files against strict always-on and progressive-disclosure token ceilings.
 * @param {string} repoRoot
 * @param {typeof fs} [fsAdapter]
 * @returns {{ ok: boolean, violations: Array<{ file: string, tokens: number, limit: number }>, report: object }}
 */
export function checkProseBill(repoRoot, fsAdapter = fs) {
  const violations = [];
  const report = {
    agents: null,
    principles: null,
    skills: [],
    hotIndex: null,
  };

  const agentsPath = path.join(repoRoot, 'rules', 'AGENTS.md');
  if (fsAdapter.existsSync(agentsPath)) {
    const tokens = estimateTokens(fsAdapter.readFileSync(agentsPath, 'utf8'));
    report.agents = { file: 'rules/AGENTS.md', tokens, limit: PROSE_BILL_LIMITS.agentsTokens };
    if (tokens > PROSE_BILL_LIMITS.agentsTokens) {
      violations.push(report.agents);
    }
  }

  const principlesPath = path.join(repoRoot, 'core', 'ORG_PRINCIPLES.md');
  if (fsAdapter.existsSync(principlesPath)) {
    const tokens = estimateTokens(fsAdapter.readFileSync(principlesPath, 'utf8'));
    report.principles = { file: 'core/ORG_PRINCIPLES.md', tokens, limit: PROSE_BILL_LIMITS.principlesTokens };
    if (tokens > PROSE_BILL_LIMITS.principlesTokens) {
      violations.push(report.principles);
    }
  }

  const skillsDir = path.join(repoRoot, 'skills');
  if (fsAdapter.existsSync(skillsDir)) {
    for (const entry of fsAdapter.readdirSync(skillsDir).sort()) {
      const skillFile = path.join(skillsDir, entry, 'SKILL.md');
      if (fsAdapter.existsSync(skillFile)) {
        const tokens = estimateTokens(fsAdapter.readFileSync(skillFile, 'utf8'));
        const item = { file: `skills/${entry}/SKILL.md`, tokens, limit: PROSE_BILL_LIMITS.skillTokens };
        report.skills.push(item);
        if (tokens > PROSE_BILL_LIMITS.skillTokens) {
          violations.push(item);
        }
      }
    }
  }

  const hotDir = path.join(repoRoot, 'memory', 'hot');
  const hotResult = checkHotIndexBudget(hotDir, fsAdapter);
  report.hotIndex = {
    file: 'memory/hot/',
    tokens: hotResult.totalTokens,
    limit: PROSE_BILL_LIMITS.hotIndexTokens,
  };
  if (!hotResult.ok) {
    violations.push(report.hotIndex);
  }

  return {
    ok: violations.length === 0,
    violations,
    report,
  };
}
