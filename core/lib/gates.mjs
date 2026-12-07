import path from 'node:path';
import fs from 'node:fs';

/**
 * Required `##` sections per typed CYORG contract.
 * Kept synchronized with `core/contracts/*.md`.
 */
export const CONTRACT_SECTIONS = Object.freeze({
  brief: [
    'Objective',
    'Compression Mode & Track',
    'Premise Challenge & Unasked Leverage',
    'Constraints & Non-Goals',
    'Success Criteria',
  ],
  research: [
    'Question & Scope',
    'Primary Evidence & Sources',
    'Key Findings & Disconfirming Evidence',
    'Gaps, Risks & Tooling Signals',
  ],
  strategy: [
    'Problem & Assumptions Ledger',
    'Options Evaluated',
    '12-Month Pre-Mortem & Trade-offs',
    'Recommendation & Decision Required',
  ],
  plan: [
    'Chunk Goal',
    'Approach, Trade-offs & Edge Cases',
    'Coalition & Orthogonal Scopes',
    'Execution Steps',
    'Verification Gate',
    'Beyond-Scope Guardrail',
  ],
  audit: [
    'Verdict',
    'Truth Class & Evidence Checked',
    'Findings & Dispositions',
    'Required Actions',
  ],
  'executive-brief': [
    'Executive Summary',
    'Proof-of-Reality Outcomes',
    'Vertical Horizon & Next Queue',
    'Beyond-Scope Opportunities & Capabilities',
    'Metrics & Spend',
    'Decision / Next Recommended Step',
  ],
});

const DEFAULT_ESCALATION = Object.freeze({
  gitPush: 'allow',
  gitForcePush: 'force_ask',
  fileDelete: 'force_ask',
  toolOrMcpInstall: 'force_ask',
  externalSpend: 'force_ask',
  constitutionEdit: 'force_ask',
});

const DEFAULT_BUDGETS = Object.freeze({
  maxCoalitionSize: 5,
  maxStopRetries: 2,
  maxConsecutiveToolErrors: 5,
  hotIndexTokenLimit: 2000,
  requireApprovalForExternalSpend: true,
});

const VALID_GEARS = new Set(['mentor', 'peer', 'autonomous_exec', 'mentor_with_human_flag']);
const PROTECTED_GLOBAL_RE = /(^|\/|~\/)\.cyorg\/(org_principles\.md|founder\.md|config\.json)(\b|['"\s]|$)/i;
const GIT_ARG_TOKEN = '(?:[^\\s"\'&|;)]*(?:"[^"]*"|\'[^\']*\')[^\\s"\'&|;)]*|[^\\s&|;)]+)';
const GIT_PUSH_SEGMENT_RE = new RegExp(
  `\\bgit(?:\\.exe)?\\b(?:\\s+(?:--[a-z0-9-]+=(?:"[^"]*"|'[^']*'|\\S+)|(?:--(?:git-dir|work-tree|namespace|super-prefix|exec-path|config-env)|-[Cc])\\s+${GIT_ARG_TOKEN}|-[^\\s&|;)]+))*\\s+push\\b[^)&|;\\n]*`,
  'gi'
);
const GIT_FORCE_INDICATOR_RE =
  /(?:\s--force(?:\s|$)|\s-(?!-)[a-z]*f[a-z]*(?:\s|$)|\s--force-with-lease(?:[=\s]|$)|\s--force-if-includes(?:\s|$)|\s["']?\+\S+)/i;
const TOOL_INSTALL_RE =
  /\b(agy(?:\.exe)?\s+plugin\s+install|npx(?:\.cmd)?[^;&|\r\n]*?\bskills\s+add|npm(?:\.cmd)?\s+(?:i|install)\b[^;&|\r\n]*?(?:\s-g\b|\s--global\b|\s--location=global\b)|pnpm(?:\.cmd)?\s+add\b[^;&|\r\n]*?(?:\s-g\b|\s--global\b)|yarn(?:\.cmd)?\s+global\s+add|bun(?:\.exe)?\s+add\b[^;&|\r\n]*?(?:\s-g\b|\s--global\b)|pip3?\s+install|brew\s+install|(?:claude|codex)\s+mcp\s+add)\b/i;
const FILE_DELETE_RE =
  /(\brm\b[^;&|\r\n]*(?:\s-[a-z]*[rf][a-z]*\b|\s--recursive\b|\s--force\b)|\b(?:del|erase|rmdir|rd)\b[^;&|\r\n]*\s\/[fsq](?:\/[fsq]|\b)|\b(?:Remove-Item|ri|rm|del|erase|rmdir|rd)\b[^;&|\r\n]*\s-(?:r(?:ec(?:urse)?)?|fo(?:rce)?|f)\b)/i;

export const DEFAULT_FOUNDER_CONFIG = Object.freeze({
  escalation: DEFAULT_ESCALATION,
  permissions: DEFAULT_ESCALATION,
  budgets: DEFAULT_BUDGETS,
  budget: DEFAULT_BUDGETS,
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
 * @returns {{ ok: boolean, missingSections: string[], emptySections: string[], verdict?: 'PASS' | 'FAIL' | 'ESCALATE', errors: string[] }}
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
      const firstLine =
        verdictBody
          .split('\n')
          .map((l) => l.trim())
          .find(Boolean) || '';
      const cleanedLine = firstLine
        .replace(/^[#*`\-_>\s]+/, '')
        .replace(/^(verdict)[*`_\s]*:\s*[*`_\s]*/i, '$1: ')
        .replace(/[*`_]+(?=\s|$)/g, '');
      const allKeywords = new Set(
        Array.from(cleanedLine.matchAll(/\b(PASS|FAIL|ESCALATE)\b/gi), (m) => m[1].toUpperCase())
      );
      if (allKeywords.size > 1) {
        errors.push('Audit Verdict first line is ambiguous: must state a single PASS, FAIL, or ESCALATE.');
      } else {
        const verdictMatch = /^(?:verdict\s*:\s*)?(PASS|FAIL|ESCALATE)\b/i.exec(cleanedLine);
        if (verdictMatch) {
          verdict = verdictMatch[1].toUpperCase();
        } else {
          errors.push('Audit Verdict section must explicitly state PASS, FAIL, or ESCALATE.');
        }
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
 * Enforce bounded coalition invariants: max 5 specialists, valid gears, and non-overlapping orthogonal scopes when length > 1.
 * @param {Array<{ role?: string, gear?: string, orthogonalScope?: string }>} coalition
 * @param {object} [config]
 * @returns {{ ok: boolean, errors: string[] }}
 */
export function validateCoalition(coalition, config = {}) {
  if (!Array.isArray(coalition)) {
    return { ok: false, errors: ['Coalition must be an array of specialists.'] };
  }

  const rawMax = Number(
    config?.budget?.maxCoalitionSize ?? config?.budgets?.maxCoalitionSize ?? DEFAULT_BUDGETS.maxCoalitionSize
  );
  const maxSize =
    Number.isFinite(rawMax) && rawMax >= 1
      ? Math.min(DEFAULT_BUDGETS.maxCoalitionSize, Math.floor(rawMax))
      : DEFAULT_BUDGETS.maxCoalitionSize;

  const errors = [];
  if (coalition.length > maxSize) {
    errors.push(`Coalition size ${coalition.length} exceeds hard maximum of ${maxSize}.`);
  }

  const seenScopes = [];
  for (let i = 0; i < coalition.length; i += 1) {
    const member = coalition[i] || {};
    const role = typeof member.role === 'string' ? member.role.trim() : '';
    const scope = typeof member.orthogonalScope === 'string' ? member.orthogonalScope.trim() : '';

    if (!role) {
      errors.push(`Coalition member[${i}] is missing a non-empty role.`);
    }

    if (member.gear !== undefined && (typeof member.gear !== 'string' || !VALID_GEARS.has(member.gear))) {
      errors.push(
        `Coalition member[${i}] (${role || 'unnamed'}) has invalid gear "${String(member.gear)}". Must be one of: mentor, peer, autonomous_exec, mentor_with_human_flag.`
      );
    }

    if (coalition.length > 1) {
      if (!scope) {
        errors.push(`Coalition member[${i}] (${role || 'unnamed'}) must define a non-empty orthogonalScope.`);
      } else {
        const cleaned = path.posix.normalize(scope.replace(/\\/g, '/')).replace(/\/+$/, '').toLowerCase();
        const normalizedScope = cleaned === '' ? '.' : cleaned;

        for (const prev of seenScopes) {
          if (prev.norm === normalizedScope) {
            errors.push(`Duplicate orthogonalScope "${scope}" assigned across coalition members.`);
          } else if (
            prev.norm === '.' ||
            normalizedScope === '.' ||
            normalizedScope.startsWith(`${prev.norm}/`) ||
            prev.norm.startsWith(`${normalizedScope}/`)
          ) {
            errors.push(
              `Overlapping orthogonalScope "${scope}" conflicts with "${prev.raw}" assigned across coalition members.`
            );
          }
        }
        seenScopes.push({ norm: normalizedScope, raw: scope });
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

function canonicalizeCommandPaths(cmd) {
  return String(cmd || '')
    .split(/\s+/)
    .map((token) => {
      if (!token) return token;
      return token.replace(/[^\s'"`=(),;<>]+/g, (part) =>
        /[\\/]/.test(part) ? path.posix.normalize(normalizePath(part)) : part
      );
    })
    .join(' ');
}

function isProtectedGlobalFile(text, isCommand = false) {
  if (!isCommand) {
    const canon = path.posix.normalize(normalizePath(text));
    return PROTECTED_GLOBAL_RE.test(canon);
  }
  const normalizedCmd = canonicalizeCommandPaths(text);
  if (PROTECTED_GLOBAL_RE.test(normalizedCmd)) {
    return true;
  }
  for (const tok of normalizedCmd.split(/\s+/)) {
    const stripped = tok.replace(/^['"<>]+|['"<>]+$/g, '');
    if (stripped && PROTECTED_GLOBAL_RE.test(stripped)) {
      return true;
    }
  }
  return false;
}

function mergeConfig(config = {}) {
  return {
    escalation: {
      ...DEFAULT_ESCALATION,
      ...(config?.escalation || {}),
      ...(config?.permissions || {}),
    },
    budgets: {
      ...DEFAULT_BUDGETS,
      ...(config?.budgets || {}),
      ...(config?.budget || {}),
    },
  };
}

function decide(policy, reason) {
  if (policy === 'allow') {
    return { decision: 'allow' };
  }
  return { decision: policy || 'force_ask', reason };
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
  const parsedMaxErrors = Number(merged.budgets.maxConsecutiveToolErrors);
  const maxErrors = Number.isFinite(parsedMaxErrors) && parsedMaxErrors > 0 ? parsedMaxErrors : 5;
  const consecutiveErrors = Number(traceStats?.consecutiveErrors || 0);

  if (consecutiveErrors >= maxErrors) {
    return {
      decision: 'force_ask',
      reason: `Circuit breaker triggered after ${consecutiveErrors} consecutive tool errors (limit: ${maxErrors}). Confirm recovery plan before continuing.`,
    };
  }

  const toolCall = event?.toolCall || {};
  const toolName = String(toolCall.name || toolCall.toolName || event?.toolName || '').trim();
  const args = toolCall.args || {};
  const requireSpendApproval = merged.budgets.requireApprovalForExternalSpend !== false;
  const explicitExternalSpend = config?.permissions?.externalSpend ?? config?.escalation?.externalSpend;
  const shouldGateExternalSpend = requireSpendApproval || explicitExternalSpend === 'deny';

  if (toolName === 'write_file' || toolName === 'edit_file') {
    const target = extractTargetPath(args);
    if (isProtectedGlobalFile(target, false)) {
      return decide(
        merged.escalation.constitutionEdit,
        `Protected constitution/config target requires Founder confirmation: ${target}`
      );
    }
    return { decision: 'allow' };
  }

  if (toolName === 'run_command') {
    const cmd = extractCommand(args);

    if (isProtectedGlobalFile(cmd, true)) {
      return decide(
        merged.escalation.constitutionEdit,
        'Shell command references protected ~/.cyorg/ORG_PRINCIPLES.md, FOUNDER.md, or config.json.'
      );
    }

    if (TOOL_INSTALL_RE.test(cmd)) {
      return decide(
        merged.escalation.toolOrMcpInstall,
        `Installing plugins, skills, or global tools requires confirmation: ${cmd}`
      );
    }

    const pushSegments = cmd.match(new RegExp(GIT_PUSH_SEGMENT_RE.source, 'gi'));
    if (pushSegments && pushSegments.length > 0) {
      if (pushSegments.some((seg) => GIT_FORCE_INDICATOR_RE.test(seg))) {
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

    if (FILE_DELETE_RE.test(cmd)) {
      return decide(
        merged.escalation.fileDelete,
        `Recursive or forced file deletion requires Founder confirmation: ${cmd}`
      );
    }

    if (shouldGateExternalSpend && /\b(stripe\s+charges|aws\s+.*purchase|billing\s+checkout)\b/i.test(cmd)) {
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

    if (
      shouldGateExternalSpend &&
      (estimatedCost > 0 || /billing|charge|purchase|checkout|payment/.test(`${serverName}:${mcpTool}`))
    ) {
      return decide(
        merged.escalation.externalSpend,
        `External MCP action (${serverName}:${mcpTool}) may incur spend and requires confirmation.`
      );
    }

    if (/(?:delete|drop|destroy|remove_)/i.test(mcpTool)) {
      return decide(
        merged.escalation.fileDelete,
        `Destructive MCP action (${serverName}:${mcpTool}) requires Founder confirmation.`
      );
    }

    if (/(?:install|deploy)/i.test(mcpTool)) {
      return decide(
        merged.escalation.toolOrMcpInstall,
        `Install or deploy MCP action (${serverName}:${mcpTool}) requires Founder confirmation.`
      );
    }

    return { decision: 'allow' };
  }

  return { decision: 'allow' };
}

/**
 * Anti-self-certification stop gate for active auditable chunks.
 * @param {object} event
 * @param {object|null} chunkState
 * @param {string} chunkDir
 * @param {typeof fs} [fsAdapter]
 * @param {object} [config]
 * @returns {{} | { decision: 'continue', reason: string }}
 */
export function evaluateStopGate(event, chunkState, chunkDir, fsAdapter = fs, config = {}) {
  if (event?.continuationActive === true || event?.fullyIdle === false) {
    return {};
  }

  const terminationReason = String(event?.terminationReason || '');
  if (TERMINAL_PASS_REASONS.has(terminationReason)) {
    return {};
  }

  if (!chunkState) {
    return {};
  }

  if (
    chunkState.requiresAudit === false ||
    String(chunkState.compressionMode || '').toLowerCase() === 'single_craft'
  ) {
    return {};
  }

  const statusUpper = String(chunkState.status || '').toUpperCase();
  if (statusUpper === 'PROMOTED' || statusUpper === 'ESCALATED') {
    return {};
  }

  const rawMaxRetries = Number(
    config?.budget?.maxStopRetries ??
      config?.budgets?.maxStopRetries ??
      DEFAULT_FOUNDER_CONFIG.budget.maxStopRetries
  );
  const maxRetries =
    Number.isFinite(rawMaxRetries) && rawMaxRetries >= 1
      ? rawMaxRetries
      : DEFAULT_FOUNDER_CONFIG.budget.maxStopRetries;

  const attempts = Number(chunkState.attemptCount ?? chunkState.auditAttempts ?? 0);
  if (attempts >= maxRetries) {
    return {};
  }

  if (!chunkDir) {
    return {
      decision: 'continue',
      reason: 'Active chunk directory is unset; write independent AUDIT.md before concluding.',
    };
  }

  const upperContractPath = path.join(chunkDir, 'CONTRACT.md');
  const lowerContractPath = path.join(chunkDir, 'contract.md');
  const contractPath = fsAdapter.existsSync(upperContractPath)
    ? upperContractPath
    : fsAdapter.existsSync(lowerContractPath)
      ? lowerContractPath
      : null;

  if (!contractPath) {
    return {
      decision: 'continue',
      reason: `Missing CONTRACT.md for active chunk (${chunkState.chunkId || 'active'}); write CONTRACT.md before auditing and concluding.`,
    };
  }

  const upperAuditPath = path.join(chunkDir, 'AUDIT.md');
  const lowerAuditPath = path.join(chunkDir, 'audit.md');
  const auditPath = fsAdapter.existsSync(upperAuditPath)
    ? upperAuditPath
    : fsAdapter.existsSync(lowerAuditPath)
      ? lowerAuditPath
      : null;

  if (!auditPath) {
    return {
      decision: 'continue',
      reason: `Cannot conclude chunk (${chunkState.chunkId || 'active'}): missing independent AUDIT.md.`,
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
      reason: `Cannot conclude chunk: ${path.basename(auditPath)} contract incomplete (${details}).`,
    };
  }

  if (validation.verdict === 'FAIL') {
    return {
      decision: 'continue',
      reason: `Independent audit returned FAIL (attempt ${attempts + 1}/${maxRetries}). Address Required Actions and re-audit.`,
    };
  }

  if (validation.verdict === 'PASS' || validation.verdict === 'ESCALATE') {
    return {};
  }

  return {
    decision: 'continue',
    reason: 'Independent audit missing explicit PASS, FAIL, or ESCALATE verdict.',
  };
}
