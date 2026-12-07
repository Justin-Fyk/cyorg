import path from 'node:path';
import fs from 'node:fs';

/**
 * Required `##` sections per typed CYORG contract.
 * Kept synchronized with `core/contracts/*.md`.
 */
export const CONTRACT_SECTIONS = Object.freeze({
  brief: ['Objective', 'Track & Entry Mode', 'Constraints & Non-Goals', 'Success Criteria'],
  research: ['Question & Scope', 'Evidence & Sources', 'Key Findings', 'Gaps & Risks'],
  strategy: ['Problem & Context', 'Options Evaluated', 'Recommendation & Trade-offs', 'Decision Required'],
  plan: ['Chunk Goal', 'Coalition & Orthogonal Scopes', 'Execution Steps', 'Verification Gate'],
  audit: ['Verdict', 'Evidence Checked', 'Findings', 'Required Actions'],
  'executive-brief': ['Summary', 'Verified Outcomes', 'Metrics & Spend', 'Next Recommended Step'],
});

export const DEFAULT_FOUNDER_CONFIG = Object.freeze({
  escalation: Object.freeze({
    gitPush: 'allow',
    gitForcePush: 'force_ask',
    fileDelete: 'force_ask',
    toolOrMcpInstall: 'ask',
    externalSpend: 'force_ask',
    constitutionEdit: 'force_ask',
  }),
  budgets: Object.freeze({
    maxCoalitionSize: 5,
    maxStopRetries: 3,
    maxConsecutiveToolErrors: 5,
    hotIndexTokenLimit: 2000,
  }),
});

const TERMINAL_PASS_REASONS = new Set([
  'USER_CANCELED',
  'ERROR',
  'MAX_TOKEN_BUDGET_EXCEEDED',
  'MAX_INVOCATIONS',
  'MAX_FORCED_INVOCATIONS',
]);

function stripCommentsAndTrim(text) {
  return String(text || '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .trim();
}

function parseMarkdownSections(markdown) {
  const normalized = String(markdown || '').replace(/\r\n/g, '\n');
  const lines = normalized.split('\n');
  const sections = new Map();
  let currentHeading = null;
  let buffer = [];

  for (const line of lines) {
    const match = /^##\s+(.+?)\s*$/.exec(line);
    if (match) {
      if (currentHeading !== null) {
        sections.set(currentHeading, buffer.join('\n'));
      }
      currentHeading = match[1].trim();
      buffer = [];
    } else if (currentHeading !== null) {
      buffer.push(line);
    }
  }
  if (currentHeading !== null) {
    sections.set(currentHeading, buffer.join('\n'));
  }
  return sections;
}

/**
 * Validate that a markdown document implements all required `##` sections of a typed contract.
 * @param {string} markdown
 * @param {string} contractType
 * @returns {{ ok: boolean, missingSections: string[], emptySections: string[], verdict?: 'PASS' | 'FAIL', errors: string[] }}
 */
export function validateContract(markdown, contractType) {
  const required = CONTRACT_SECTIONS[contractType];
  if (!required) {
    return {
      ok: false,
      missingSections: [],
      emptySections: [],
      errors: [`Unknown contract type: ${String(contractType)}`],
    };
  }

  const sections = parseMarkdownSections(markdown);
  const missingSections = [];
  const emptySections = [];
  const errors = [];

  for (const heading of required) {
    if (!sections.has(heading)) {
      missingSections.push(heading);
      continue;
    }
    const cleanBody = stripCommentsAndTrim(sections.get(heading));
    if (cleanBody.length === 0) {
      emptySections.push(heading);
    }
  }

  let verdict;
  if (contractType === 'audit' && sections.has('Verdict')) {
    const verdictBody = stripCommentsAndTrim(sections.get('Verdict'));
    if (verdictBody.length > 0) {
      const verdictMatch = /\b(PASS|FAIL)\b/i.exec(verdictBody);
      if (verdictMatch) {
        verdict = verdictMatch[1].toUpperCase();
      } else {
        errors.push('Audit Verdict section must explicitly state PASS or FAIL.');
      }
    }
  }

  const ok = missingSections.length === 0 && emptySections.length === 0 && errors.length === 0;
  return {
    ok,
    missingSections,
    emptySections,
    ...(verdict ? { verdict } : {}),
    errors,
  };
}

/**
 * Enforce bounded coalition invariants: max 5 specialists and non-empty orthogonal scopes when length > 1.
 * @param {Array<{ role?: string, orthogonalScope?: string }>} coalition
 * @returns {{ ok: boolean, errors: string[] }}
 */
export function validateCoalition(coalition) {
  if (!Array.isArray(coalition)) {
    return { ok: false, errors: ['Coalition must be an array of specialists.'] };
  }

  const errors = [];
  if (coalition.length > 5) {
    errors.push(`Coalition size ${coalition.length} exceeds hard maximum of 5.`);
  }

  const seenScopes = new Set();
  for (let i = 0; i < coalition.length; i += 1) {
    const member = coalition[i] || {};
    const role = typeof member.role === 'string' ? member.role.trim() : '';
    const scope = typeof member.orthogonalScope === 'string' ? member.orthogonalScope.trim() : '';

    if (!role) {
      errors.push(`Coalition member[${i}] is missing a non-empty role.`);
    }

    if (coalition.length > 1) {
      if (!scope) {
        errors.push(`Coalition member[${i}] (${role || 'unnamed'}) must define a non-empty orthogonalScope.`);
      } else {
        const normalizedScope = scope.replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase();
        if (seenScopes.has(normalizedScope)) {
          errors.push(`Duplicate orthogonalScope "${scope}" assigned across coalition members.`);
        }
        seenScopes.add(normalizedScope);
      }
    }
  }

  return { ok: errors.length === 0, errors };
}

function normalizePath(target) {
  return String(target || '').replace(/\\/g, '/').trim();
}

function extractTargetPath(args = {}) {
  return normalizePath(
    args.Path ?? args.path ?? args.TargetFile ?? args.targetFile ?? args.file_path ?? args.filePath ?? ''
  );
}

function extractCommand(args = {}) {
  return String(
    args.CommandLine ?? args.commandLine ?? args.command ?? args.cmd ?? ''
  ).trim();
}

function isProtectedGlobalFile(text) {
  const norm = normalizePath(text).toLowerCase();
  return /(^|\/|~\/)\.cyorg\/(org_principles\.md|config\.json)(\b|['"\s]|$)/.test(norm);
}

function mergeConfig(config = {}) {
  return {
    escalation: {
      ...DEFAULT_FOUNDER_CONFIG.escalation,
      ...(config?.escalation || {}),
    },
    budgets: {
      ...DEFAULT_FOUNDER_CONFIG.budgets,
      ...(config?.budgets || {}),
    },
  };
}

function decide(policy, reason) {
  if (policy === 'allow') {
    return { decision: 'allow' };
  }
  return { decision: policy || 'ask', reason };
}

/**
 * Evaluate PreToolUse safety, constitution protection, escalation policy, and circuit breaker.
 * @param {object} event
 * @param {object} [config]
 * @param {object} [traceStats]
 * @returns {{ decision: 'allow' | 'deny' | 'ask' | 'force_ask', reason?: string }}
 */
export function evaluatePreTool(event, config = {}, traceStats = {}) {
  const merged = mergeConfig(config);
  const maxErrors = Number(merged.budgets.maxConsecutiveToolErrors || 5);
  const consecutiveErrors = Number(traceStats?.consecutiveErrors || 0);

  if (consecutiveErrors >= maxErrors) {
    return {
      decision: 'force_ask',
      reason: `Circuit breaker triggered after ${consecutiveErrors} consecutive tool errors (limit: ${maxErrors}). Confirm recovery plan before continuing.`,
    };
  }

  const toolCall = event?.toolCall || {};
  const toolName = String(toolCall.name || '').trim();
  const args = toolCall.args || {};

  if (toolName === 'write_file' || toolName === 'edit_file') {
    const target = extractTargetPath(args);
    if (isProtectedGlobalFile(target)) {
      return decide(
        merged.escalation.constitutionEdit,
        `Protected constitution/config target requires Founder confirmation: ${target}`
      );
    }
    return { decision: 'allow' };
  }

  if (toolName === 'run_command') {
    const cmd = extractCommand(args);

    if (isProtectedGlobalFile(cmd)) {
      return decide(
        merged.escalation.constitutionEdit,
        'Shell command references protected ~/.cyorg/ORG_PRINCIPLES.md or config.json.'
      );
    }

    if (/\b(agy\s+plugin\s+install|npx\s+skills\s+add|npm\s+(i|install)\s+(-g|--global)|pip3?\s+install|brew\s+install)\b/i.test(cmd)) {
      return decide(
        merged.escalation.toolOrMcpInstall,
        `Installing plugins, skills, or global tools requires confirmation: ${cmd}`
      );
    }

    if (/\bgit\s+push\b/i.test(cmd)) {
      if (/(\s--force(\s|$)|\s-f(\s|$)|\s--force-with-lease(\s|$))/i.test(cmd)) {
        return decide(
          merged.escalation.gitForcePush,
          `Force-pushing git history requires explicit Founder confirmation: ${cmd}`
        );
      }
      return decide(
        merged.escalation.gitPush,
        `Git push gated by Founder policy: ${cmd}`
      );
    }

    if (
      /(\brm\s+-[a-z]*[rf]|\bdel\s+\/[fsq]|\brmdir\s+\/s|\bRemove-Item\b[^\n]*-Recurse|\bri\b[^\n]*-Recurse)/i.test(cmd)
    ) {
      return decide(
        merged.escalation.fileDelete,
        `Recursive or forced file deletion requires Founder confirmation: ${cmd}`
      );
    }

    if (/\b(stripe\s+charges|aws\s+.*purchase|billing\s+checkout)\b/i.test(cmd)) {
      return decide(
        merged.escalation.externalSpend,
        `Command implies external spend and requires Founder confirmation: ${cmd}`
      );
    }

    return { decision: 'allow' };
  }

  if (toolName === 'call_mcp_tool') {
    const serverName = String(args.ServerName ?? args.serverName ?? '').toLowerCase();
    const mcpTool = String(args.ToolName ?? args.toolName ?? '').toLowerCase();
    const estimatedCost = Number(args.estimatedCostUsd ?? args.Arguments?.estimatedCostUsd ?? 0);

    if (estimatedCost > 0 || /billing|charge|purchase|checkout|payment/.test(`${serverName}:${mcpTool}`)) {
      return decide(
        merged.escalation.externalSpend,
        `External MCP action (${serverName}:${mcpTool}) may incur spend and requires confirmation.`
      );
    }
    return { decision: 'allow' };
  }

  return { decision: 'allow' };
}

/**
 * Anti-self-certification stop gate for active Execute chunks.
 * @param {object} event
 * @param {object|null} chunkState
 * @param {string} chunkDir
 * @param {typeof fs} [fsAdapter]
 * @returns {{} | { decision: 'continue', reason: string }}
 */
export function evaluateStopGate(event, chunkState, chunkDir, fsAdapter = fs) {
  const terminationReason = String(event?.terminationReason || '');
  if (TERMINAL_PASS_REASONS.has(terminationReason)) {
    return {};
  }

  if (!chunkState || chunkState.track !== 'execute') {
    return {};
  }

  if (chunkState.phase === 'done' || chunkState.status === 'promoted' || chunkState.status === 'escalated') {
    return {};
  }

  const attempts = Number(chunkState.auditAttempts || 0);
  if (attempts >= 3) {
    return {};
  }

  if (!chunkDir) {
    return {
      decision: 'continue',
      reason: 'Active execute chunk directory is unset; write independent audit.md before concluding.',
    };
  }

  const auditPath = path.join(chunkDir, 'audit.md');
  if (!fsAdapter.existsSync(auditPath)) {
    return {
      decision: 'continue',
      reason: `Cannot conclude Execute chunk (${chunkState.chunkId || 'active'}): missing independent audit.md.`,
    };
  }

  const auditMarkdown = fsAdapter.readFileSync(auditPath, 'utf8');
  const validation = validateContract(auditMarkdown, 'audit');
  if (!validation.ok) {
    const details = [
      ...validation.missingSections.map((s) => `missing ## ${s}`),
      ...validation.emptySections.map((s) => `empty ## ${s}`),
      ...validation.errors,
    ].join('; ');
    return {
      decision: 'continue',
      reason: `Cannot conclude Execute chunk: audit.md contract incomplete (${details}).`,
    };
  }

  if (validation.verdict === 'FAIL') {
    return {
      decision: 'continue',
      reason: `Independent audit returned FAIL (attempt ${attempts + 1}/3). Address Required Actions and re-audit.`,
    };
  }

  return {};
}
