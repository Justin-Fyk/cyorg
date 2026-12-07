import path from 'node:path';
import fs from 'node:fs';
import { checkHotIndexBudget, estimateTokens } from './memory.mjs';

export const PROSE_BILL_LIMITS = Object.freeze({
  agentsTokens: 1500,
  principlesTokens: 600,
  skillTokens: 2500,
  skillDescChars: 1024,
  hotIndexTokens: 2000,
});

const PLANNING_ORGANS = new Set(['router', 'explore', 'planner', 'cofounder', 'cos', 'hr', 'ops']);

function isExecutionOrgan(organ) {
  const lower = String(organ || '').toLowerCase();
  return lower === 'executor' || lower === 'specialist' || lower.startsWith('specialist:');
}

function toNonNegInt(value) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? Math.trunc(value) : 0;
}

function normalizeTokens(rawTokens) {
  const safe = rawTokens && typeof rawTokens === 'object' ? rawTokens : {};
  const input = toNonNegInt(safe.input);
  const output = toNonNegInt(safe.output);
  const cacheCreation = toNonNegInt(safe.cacheCreation ?? safe.cache_creation);
  const cacheRead = toNonNegInt(safe.cacheRead ?? safe.cache_read);
  const tokens = {
    input,
    output,
    cacheCreation,
    cacheRead,
  };
  if (typeof safe.total === 'number' && Number.isFinite(safe.total) && safe.total >= 0 && safe.input == null && safe.output == null) {
    tokens.total = Math.trunc(safe.total);
  }
  return tokens;
}

function normalizeError(rawError) {
  if (rawError == null) {
    return null;
  }
  if (typeof rawError === 'string') {
    return rawError;
  }
  try {
    return JSON.stringify(rawError);
  } catch {
    return String(rawError);
  }
}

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

  const rawPhase = span?.phase;
  const normalizedPhase =
    typeof rawPhase === 'number' && Number.isInteger(rawPhase) && rawPhase >= 1 && rawPhase <= 7
      ? rawPhase
      : null;

  const normalized = {
    ts: span?.ts || span?.timestamp || new Date().toISOString(),
    chunkId: span?.chunkId != null ? String(span.chunkId) : null,
    organ: String(span?.organ || 'system'),
    phase: normalizedPhase,
    tool: String(span?.tool || span?.toolName || 'unknown'),
    status: span?.status === 'error' ? 'error' : 'ok',
    error: normalizeError(span?.error),
    tokens: normalizeTokens(span?.tokens),
    ...(span?.conversationId ? { conversationId: String(span.conversationId) } : {}),
    ...(Number.isInteger(span?.stepIdx) && span.stepIdx >= 0 ? { stepIdx: span.stepIdx } : {}),
    ...(typeof span?.durationMs === 'number' && Number.isFinite(span.durationMs) && span.durationMs >= 0
      ? { durationMs: span.durationMs }
      : {}),
  };

  fsAdapter.appendFileSync(tracePath, `${JSON.stringify(normalized)}\n`, 'utf8');
  return normalized;
}

/**
 * Summarize a run's JSONL trace into counts, consecutive errors, organ breakdown, cache efficiency, and planning overhead.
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
    cacheReadTokens: 0,
    cacheCreationTokens: 0,
    inputTokens: 0,
    outputTokens: 0,
    cacheHitRate: 0,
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
  let inputTokens = 0;
  let outputTokens = 0;
  let cacheCreationTokens = 0;
  let cacheReadTokens = 0;

  for (const span of spans) {
    const organ = String(span.organ || 'system');
    const organLower = organ.toLowerCase();
    const tool = String(span.tool || span.toolName || 'unknown');
    const t = span?.tokens || {};
    const inTok = Number(t.input || 0);
    const outTok = Number(t.output || 0);
    const cacheCreateTok = Number(t.cacheCreation ?? t.cache_creation ?? 0);
    const cacheReadTok = Number(t.cacheRead ?? t.cache_read ?? 0);
    const spanTokens = Number(t.total ?? (inTok + outTok));

    inputTokens += inTok;
    outputTokens += outTok;
    cacheCreationTokens += cacheCreateTok;
    cacheReadTokens += cacheReadTok;

    if (!byOrgan[organ]) {
      byOrgan[organ] = { steps: 0, errors: 0, tokens: 0 };
    }
    byOrgan[organ].steps += 1;
    byOrgan[organ].tokens += spanTokens;

    if (span.status === 'error') {
      byOrgan[organ].errors += 1;
      errorsByTool[tool] = (errorsByTool[tool] || 0) + 1;
    }

    if (PLANNING_ORGANS.has(organLower)) {
      planningTokens += spanTokens;
    } else if (isExecutionOrgan(organLower)) {
      executionTokens += spanTokens;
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
  const cacheDenom = inputTokens + cacheReadTokens;
  const cacheHitRate = cacheDenom > 0 ? Number((cacheReadTokens / cacheDenom).toFixed(4)) : 0;

  return {
    totalSteps: spans.length,
    consecutiveErrors,
    byOrgan,
    planningTokens,
    executionTokens,
    planningOverheadRatio,
    cacheReadTokens,
    cacheCreationTokens,
    inputTokens,
    outputTokens,
    cacheHitRate,
    errorsByTool,
  };
}

function parseFrontmatterMeta(markdown) {
  const normalized = String(markdown || '').replace(/\r\n/g, '\n');
  const fmMatch = /^---\n([\s\S]*?)\n---(?:\n|$)/.exec(normalized);
  if (!fmMatch) {
    return { hasFrontmatter: false, description: null };
  }
  const lines = fmMatch[1].split('\n');
  for (let i = 0; i < lines.length; i += 1) {
    const match = /^description:\s*(.*)$/.exec(lines[i]);
    if (!match) continue;
    const rawVal = match[1].trim();
    if (/^[|>][-+]?$/.test(rawVal)) {
      const blockLines = [];
      for (let j = i + 1; j < lines.length; j += 1) {
        if (/^[ \t]+/.test(lines[j]) || lines[j].trim() === '') {
          blockLines.push(lines[j].trim());
        } else {
          break;
        }
      }
      return { hasFrontmatter: true, description: blockLines.join(' ').trim() };
    }
    if (
      (rawVal.startsWith('"') && rawVal.endsWith('"') && rawVal.length >= 2) ||
      (rawVal.startsWith("'") && rawVal.endsWith("'") && rawVal.length >= 2)
    ) {
      return { hasFrontmatter: true, description: rawVal.slice(1, -1) };
    }
    const plainLines = [rawVal];
    for (let j = i + 1; j < lines.length; j += 1) {
      if (/^[ \t]+\S/.test(lines[j])) {
        plainLines.push(lines[j].trim());
      } else {
        break;
      }
    }
    return { hasFrontmatter: true, description: plainLines.filter(Boolean).join(' ') };
  }
  return { hasFrontmatter: true, description: null };
}

/**
 * Audit repository markdown files against strict always-on and progressive-disclosure token/char ceilings.
 * @param {string} repoRoot
 * @param {typeof fs} [fsAdapter]
 * @returns {{ ok: boolean, violations: Array<{ file: string, tokens?: number, chars?: number, limit: number, reason: string }>, report: object }}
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
    const agentsContent = fsAdapter.readFileSync(agentsPath, 'utf8');
    const tokens = estimateTokens(agentsContent);
    report.agents = { file: 'rules/AGENTS.md', tokens, limit: PROSE_BILL_LIMITS.agentsTokens };
    if (tokens >= PROSE_BILL_LIMITS.agentsTokens) {
      violations.push({
        ...report.agents,
        reason: `rules/AGENTS.md (${tokens} tokens) must remain strictly < ${PROSE_BILL_LIMITS.agentsTokens} tokens.`,
      });
    }
    if (/^(?:---)(\r?\n|$)/.test(agentsContent.trimStart())) {
      violations.push({
        file: 'rules/AGENTS.md',
        tokens,
        limit: PROSE_BILL_LIMITS.agentsTokens,
        reason: 'AGENTS.md must not include YAML frontmatter',
      });
    }
  }

  const principlesPath = path.join(repoRoot, 'core', 'ORG_PRINCIPLES.md');
  if (fsAdapter.existsSync(principlesPath)) {
    const tokens = estimateTokens(fsAdapter.readFileSync(principlesPath, 'utf8'));
    report.principles = { file: 'core/ORG_PRINCIPLES.md', tokens, limit: PROSE_BILL_LIMITS.principlesTokens };
    if (tokens > PROSE_BILL_LIMITS.principlesTokens) {
      violations.push({
        ...report.principles,
        reason: `core/ORG_PRINCIPLES.md (${tokens} tokens) exceeds limit of ${PROSE_BILL_LIMITS.principlesTokens} tokens.`,
      });
    }
  }

  const skillsDir = path.join(repoRoot, 'skills');
  if (fsAdapter.existsSync(skillsDir)) {
    for (const entry of fsAdapter.readdirSync(skillsDir).sort()) {
      const skillFile = path.join(skillsDir, entry, 'SKILL.md');
      if (fsAdapter.existsSync(skillFile)) {
        const content = fsAdapter.readFileSync(skillFile, 'utf8');
        const tokens = estimateTokens(content);
        const { hasFrontmatter, description } = parseFrontmatterMeta(content);
        const descriptionChars = description !== null ? description.length : 0;
        const fileRel = `skills/${entry}/SKILL.md`;
        const item = {
          file: fileRel,
          tokens,
          limit: PROSE_BILL_LIMITS.skillTokens,
          descriptionChars,
          descLimit: PROSE_BILL_LIMITS.skillDescChars,
        };
        report.skills.push(item);

        if (tokens > PROSE_BILL_LIMITS.skillTokens) {
          violations.push({
            file: fileRel,
            tokens,
            limit: PROSE_BILL_LIMITS.skillTokens,
            reason: `${fileRel} (${tokens} tokens) exceeds limit of ${PROSE_BILL_LIMITS.skillTokens} tokens.`,
          });
        }
        if (!hasFrontmatter) {
          violations.push({
            file: fileRel,
            chars: 0,
            limit: PROSE_BILL_LIMITS.skillDescChars,
            reason: `${fileRel} lacks valid YAML frontmatter.`,
          });
        } else if (!description || !description.trim()) {
          violations.push({
            file: fileRel,
            chars: descriptionChars,
            limit: PROSE_BILL_LIMITS.skillDescChars,
            reason: `${fileRel} is missing a non-empty frontmatter description.`,
          });
        } else if (descriptionChars > PROSE_BILL_LIMITS.skillDescChars) {
          violations.push({
            file: fileRel,
            chars: descriptionChars,
            limit: PROSE_BILL_LIMITS.skillDescChars,
            reason: `${fileRel} frontmatter description (${descriptionChars} chars) exceeds limit of ${PROSE_BILL_LIMITS.skillDescChars} chars.`,
          });
        }
      }
    }
  }

  const primaryHotDir = path.join(repoRoot, '.cyorg', 'hot');
  const legacyHotDir = path.join(repoRoot, 'memory', 'hot');
  const hasPrimaryHot = fsAdapter.existsSync(primaryHotDir);
  const hasLegacyHot = fsAdapter.existsSync(legacyHotDir);
  const hotDir = hasPrimaryHot ? primaryHotDir : hasLegacyHot ? legacyHotDir : primaryHotDir;
  const hotLabel = hasPrimaryHot || !hasLegacyHot ? '.cyorg/hot/' : 'memory/hot/';

  const hotResult = checkHotIndexBudget(hotDir, fsAdapter);
  report.hotIndex = {
    file: hotLabel,
    tokens: hotResult.totalTokens,
    limit: PROSE_BILL_LIMITS.hotIndexTokens,
  };
  if (!hotResult.ok) {
    violations.push({
      ...report.hotIndex,
      reason: `${hotLabel} (${hotResult.totalTokens} tokens) exceeds limit of ${PROSE_BILL_LIMITS.hotIndexTokens} tokens.`,
    });
  }

  return {
    ok: violations.length === 0,
    violations,
    report,
  };
}
