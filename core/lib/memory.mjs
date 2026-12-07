import path from 'node:path';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { validateContract } from './gates.mjs';

export const HOT_INDEX_TOKEN_LIMIT = 2000;
export const SESSION_DIGEST_TOKEN_LIMIT = 400;

const defaultGitAdapter = {
  run(args, cwd) {
    return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).replace(
      /[\r\n]+$/,
      ''
    );
  },
};

/**
 * Deterministic ~4 chars/token heuristic for budget enforcement.
 * @param {string} text
 * @returns {number}
 */
export function estimateTokens(text) {
  return Math.ceil(String(text || '').length / 4);
}

/**
 * Sum token estimate across markdown/text/json files in `hotDir` and verify <= 2,000 token cap.
 * @param {string} hotDir
 * @param {typeof fs} [fsAdapter]
 * @returns {{ ok: boolean, totalTokens: number, limit: number, files: Array<{ name: string, tokens: number, bytes: number }> }}
 */
export function checkHotIndexBudget(hotDir, fsAdapter = fs) {
  if (!hotDir || !fsAdapter.existsSync(hotDir)) {
    return { ok: true, totalTokens: 0, limit: HOT_INDEX_TOKEN_LIMIT, files: [] };
  }

  const entries = fsAdapter.readdirSync(hotDir).sort();
  const files = [];
  let totalTokens = 0;

  for (const name of entries) {
    if (!/\.(md|txt|json)$/i.test(name)) {
      continue;
    }
    const fullPath = path.join(hotDir, name);
    const stat = fsAdapter.statSync(fullPath);
    if (!stat.isFile()) {
      continue;
    }
    const content = fsAdapter.readFileSync(fullPath, 'utf8');
    const tokens = estimateTokens(content);
    totalTokens += tokens;
    files.push({
      name,
      tokens,
      bytes: Buffer.byteLength(content, 'utf8'),
    });
  }

  return {
    ok: totalTokens <= HOT_INDEX_TOKEN_LIMIT,
    totalTokens,
    limit: HOT_INDEX_TOKEN_LIMIT,
    files,
  };
}

export function truncateToTokenBudget(text, maxTokens = SESSION_DIGEST_TOKEN_LIMIT) {
  const str = String(text || '');
  const maxChars = maxTokens * 4;
  if (str.length <= maxChars) {
    return str;
  }
  const sliced = str.slice(0, Math.max(0, maxChars - 16)).trimEnd();
  const lastNewline = sliced.lastIndexOf('\n');
  const trimmed = lastNewline > maxChars * 0.5 ? sliced.slice(0, lastNewline) : sliced;
  return `${trimmed}\n[truncated]`;
}

function resolveHotDir(ventureDir, fsAdapter) {
  if (!ventureDir) return '';
  const primary = path.join(ventureDir, '.cyorg', 'hot');
  if (fsAdapter.existsSync(primary)) {
    return primary;
  }
  const legacy = path.join(ventureDir, 'memory', 'hot');
  if (fsAdapter.existsSync(legacy)) {
    return legacy;
  }
  return primary;
}

function readJsonOrNull(filePath, fsAdapter) {
  if (!filePath || !fsAdapter.existsSync(filePath)) {
    return null;
  }
  try {
    return JSON.parse(fsAdapter.readFileSync(filePath, 'utf8'));
  } catch {
    return null;
  }
}

function formatFounderPosture(globalFounderPath, globalConfig, hasFounder, fsAdapter) {
  const parts = [];
  if (globalConfig?.founder?.name) {
    parts.push(String(globalConfig.founder.name));
  }
  if (globalConfig?.budget?.posture) {
    parts.push(`posture=${globalConfig.budget.posture}`);
  }
  const style = globalConfig?.founder?.briefStyle || globalConfig?.founder?.communicationStyle;
  if (style) {
    parts.push(`style=${style}`);
  }
  if (parts.length > 0) {
    return `Founder: ${parts.join(', ')}${hasFounder ? ' (FOUNDER.md)' : ''}`;
  }
  if (hasFounder) {
    const raw = fsAdapter.readFileSync(globalFounderPath, 'utf8');
    const summaryLine = raw
      .split(/\r?\n/)
      .map((l) => l.trim())
      .find((l) => l && !l.startsWith('#') && !l.startsWith('<!--'));
    return summaryLine ? `Founder: ${summaryLine.slice(0, 80)}` : 'Founder: FOUNDER.md loaded';
  }
  return null;
}

/**
 * Build a compact SessionStart context digest bounded to <= 400 tokens.
 * @param {string} globalDir
 * @param {string} ventureDir
 * @param {typeof fs} [fsAdapter]
 * @returns {{ initialized: boolean, digestText: string, tokenEstimate: number }}
 */
export function buildSessionDigest(globalDir, ventureDir, fsAdapter = fs) {
  const globalFounderPath = globalDir ? path.join(globalDir, 'FOUNDER.md') : '';
  const globalConfigPath = globalDir ? path.join(globalDir, 'config.json') : '';
  const globalPrinciplesPath = globalDir ? path.join(globalDir, 'ORG_PRINCIPLES.md') : '';
  const hotDir = resolveHotDir(ventureDir, fsAdapter);

  const hasFounder = Boolean(globalFounderPath && fsAdapter.existsSync(globalFounderPath));
  const hasConfig = Boolean(globalConfigPath && fsAdapter.existsSync(globalConfigPath));
  const hasGlobalPrinciples = Boolean(globalPrinciplesPath && fsAdapter.existsSync(globalPrinciplesPath));
  const hasGlobal = hasFounder || hasConfig || hasGlobalPrinciples;
  const hasHot = Boolean(hotDir && fsAdapter.existsSync(hotDir));

  if (!hasGlobal && !hasHot) {
    const digestText =
      '[CYORG] Fresh workspace (no ~/.cyorg founder profile or .cyorg/hot found). Run /cyorg-init to calibrate.';
    return {
      initialized: false,
      digestText,
      tokenEstimate: estimateTokens(digestText),
    };
  }

  const globalConfig = readJsonOrNull(globalConfigPath, fsAdapter);
  const hotStats = checkHotIndexBudget(hotDir, fsAdapter);
  const lines = ['[CYORG Session Digest]'];

  const founderLine = formatFounderPosture(globalFounderPath, globalConfig, hasFounder, fsAdapter);
  if (founderLine) {
    lines.push(founderLine);
  }

  lines.push(`Constitution: ${hasGlobalPrinciples ? '~/.cyorg/ORG_PRINCIPLES.md' : 'core/ORG_PRINCIPLES.md'}`);
  lines.push(
    `Hot index: ${hotStats.files.length} file(s), ~${hotStats.totalTokens}/${hotStats.limit} tokens${hotStats.ok ? '' : ' (OVER BUDGET)'}`
  );

  const activeChunkPath = ventureDir ? path.join(ventureDir, '.cyorg', 'active-chunk.json') : '';
  if (activeChunkPath && fsAdapter.existsSync(activeChunkPath)) {
    const active = readJsonOrNull(activeChunkPath, fsAdapter);
    if (active) {
      let chunk = active;
      if (active.chunkId) {
        const vaultStatePath = path.join(ventureDir, '.cyorg', 'vault', 'chunks', String(active.chunkId), 'state.json');
        const legacyStatePath = path.join(ventureDir, '.cyorg', 'chunks', String(active.chunkId), 'state.json');
        const stateData =
          readJsonOrNull(vaultStatePath, fsAdapter) || readJsonOrNull(legacyStatePath, fsAdapter);
        if (stateData) {
          chunk = { ...active, ...stateData };
        }
      }
      const compression = chunk.compressionMode || chunk.track || '?';
      const phase = chunk.activePhase !== undefined ? `P${chunk.activePhase}` : chunk.phase || '?';
      const status = chunk.status ? `:${chunk.status}` : '';
      lines.push(`Active chunk: ${chunk.chunkId || 'unknown'} (${compression}, ${phase}${status})`);
    } else {
      lines.push('Active chunk: unreadable active-chunk.json');
    }
  }

  if (hotStats.files.length > 0) {
    lines.push(`Hot index files: ${hotStats.files.map((f) => `${f.name}(${f.tokens}t)`).join(', ')}`);
  }

  const bounded = truncateToTokenBudget(lines.join('\n'), SESSION_DIGEST_TOKEN_LIMIT);
  return {
    initialized: true,
    digestText: bounded,
    tokenEstimate: estimateTokens(bounded),
  };
}

function checkNonGitDrift(ventureDir, fsAdapter) {
  if (!ventureDir || !fsAdapter.existsSync(ventureDir)) {
    return {
      drifted: false,
      headCommit: null,
      syncedCommit: null,
      dirtyFiles: [],
      message: 'No git repository detected; anti-drift check skipped.',
    };
  }

  const realityPath = path.join(ventureDir, '.cyorg', 'hot', 'REALITY_AND_STATE.md');
  const syncPath = path.join(ventureDir, '.cyorg', 'sync.json');
  let baselineMs = null;

  if (fsAdapter.existsSync(realityPath)) {
    try {
      baselineMs = fsAdapter.statSync(realityPath).mtimeMs;
    } catch {
      baselineMs = null;
    }
  }

  const syncData = readJsonOrNull(syncPath, fsAdapter);
  if (syncData?.syncedAt != null) {
    const parsed = typeof syncData.syncedAt === 'number' ? syncData.syncedAt : Date.parse(syncData.syncedAt);
    if (Number.isFinite(parsed)) {
      baselineMs = baselineMs === null ? parsed : Math.max(baselineMs, parsed);
    }
  }

  if (baselineMs === null) {
    return {
      drifted: false,
      headCommit: null,
      syncedCommit: null,
      dirtyFiles: [],
      message: 'No git repository or sync baseline detected; anti-drift check skipped.',
    };
  }

  const entries = fsAdapter.readdirSync(ventureDir).sort();
  const newerEntries = [];
  let maxDeltaMs = 0;

  for (const name of entries) {
    if (name === '.cyorg') continue;
    const entryPath = path.join(ventureDir, name);
    try {
      const st = fsAdapter.statSync(entryPath);
      if (st.mtimeMs > baselineMs) {
        newerEntries.push(name);
        maxDeltaMs = Math.max(maxDeltaMs, st.mtimeMs - baselineMs);
      }
    } catch {
      // Ignore unreadable entries
    }
  }

  if (newerEntries.length === 0) {
    return {
      drifted: false,
      headCommit: null,
      syncedCommit: null,
      dirtyFiles: [],
      message: `Non-git venture aligned with baseline (${new Date(baselineMs).toISOString()}).`,
    };
  }

  const deltaLabel = maxDeltaMs >= 1000 ? `${(maxDeltaMs / 1000).toFixed(1)}s` : `${Math.round(maxDeltaMs)}ms`;
  return {
    drifted: true,
    headCommit: null,
    syncedCommit: null,
    dirtyFiles: newerEntries,
    message: `Non-git drift detected: ${newerEntries.join(', ')} modified +${deltaLabel} after baseline (${new Date(baselineMs).toISOString()}).`,
  };
}

/**
 * Compare current git HEAD & working tree dirtiness against last synced commit in `.cyorg/sync.json`,
 * or fall back to mtime comparison in non-git ventures.
 * @param {string} ventureDir
 * @param {{ run: (args: string[], cwd: string) => string }} [gitAdapter]
 * @param {typeof fs} [fsAdapter]
 * @returns {{ drifted: boolean, headCommit: string | null, syncedCommit: string | null, dirtyFiles: string[], message: string }}
 */
export function checkAntiDrift(ventureDir, gitAdapter = defaultGitAdapter, fsAdapter = fs) {
  let headCommit = null;
  let dirtyFiles = [];

  try {
    headCommit = gitAdapter.run(['rev-parse', 'HEAD'], ventureDir) || null;
  } catch {
    return checkNonGitDrift(ventureDir, fsAdapter);
  }

  try {
    const porcelain = gitAdapter.run(['status', '--porcelain'], ventureDir);
    if (porcelain) {
      dirtyFiles = porcelain
        .split(/\r?\n/)
        .filter((line) => line.trim().length > 0)
        .map((line) => line.replace(/^\s*[ MARCUD?!]{1,2}\s+/, '').trim());
    }
  } catch {
    dirtyFiles = [];
  }

  let syncedCommit = null;
  const syncPath = ventureDir ? path.join(ventureDir, '.cyorg', 'sync.json') : '';
  if (syncPath && fsAdapter.existsSync(syncPath)) {
    try {
      const data = JSON.parse(fsAdapter.readFileSync(syncPath, 'utf8'));
      syncedCommit = data.syncedCommit || data.lastSyncedCommit || null;
    } catch {
      syncedCommit = null;
    }
  }

  const realityPath = ventureDir ? path.join(ventureDir, '.cyorg', 'hot', 'REALITY_AND_STATE.md') : '';
  const hasReality = Boolean(realityPath && fsAdapter.existsSync(realityPath));
  const missingSyncBaseline = syncedCommit === null && hasReality;
  const commitMismatch = Boolean(syncedCommit && headCommit && syncedCommit !== headCommit);
  const drifted = missingSyncBaseline || commitMismatch || dirtyFiles.length > 0;

  let message = 'Memory aligned with git HEAD.';
  if (missingSyncBaseline) {
    message =
      dirtyFiles.length > 0
        ? `Sync baseline missing (.cyorg/sync.json) with ${dirtyFiles.length} dirty file(s).`
        : 'Sync baseline missing (.cyorg/sync.json) for existing .cyorg/hot/REALITY_AND_STATE.md.';
  } else if (commitMismatch && dirtyFiles.length > 0) {
    message = `Drift detected: HEAD (${headCommit.slice(0, 7)}) != synced (${syncedCommit.slice(0, 7)}) with ${dirtyFiles.length} dirty file(s).`;
  } else if (commitMismatch) {
    message = `Drift detected: HEAD (${headCommit.slice(0, 7)}) advanced past synced commit (${syncedCommit.slice(0, 7)}).`;
  } else if (dirtyFiles.length > 0) {
    message = `Uncommitted changes present in ${dirtyFiles.length} file(s).`;
  }

  return {
    drifted,
    headCommit,
    syncedCommit,
    dirtyFiles,
    message,
  };
}

function extractAdrSupersessions(fileName, body) {
  const normalized = String(body || '').replace(/\r\n/g, '\n');
  const fmMatch = /^---\n([\s\S]*?)\n---(?:\n|$)/.exec(normalized);
  const fm = fmMatch ? fmMatch[1] : '';

  const fmIdMatch = /^id:\s*["']?(ADR-\d+)["']?/mi.exec(fm);
  const headingIdMatch = /^#\s+(ADR-\d+)/mi.exec(normalized);
  const fileIdMatch = /(ADR-\d+)/i.exec(fileName);
  const adrId = (fmIdMatch?.[1] || headingIdMatch?.[1] || fileIdMatch?.[1] || fileName.replace(/\.md$/i, '')).toUpperCase();

  const rawSupersedes = [];
  const fmSupMatch = /^supersedes:\s*(.+)$/mi.exec(fm);
  if (fmSupMatch) {
    rawSupersedes.push(fmSupMatch[1]);
  }
  const mdSupRegex = /\*\*Supersedes:\*\*\s*([^\n]+)/gi;
  let mdMatch;
  while ((mdMatch = mdSupRegex.exec(normalized)) !== null) {
    rawSupersedes.push(mdMatch[1]);
  }

  const seen = new Set();
  const entries = [];
  for (const snippet of rawSupersedes) {
    const idMatches = snippet.match(/ADR-\d+/gi) || [];
    for (const target of idMatches) {
      const upperTarget = target.toUpperCase();
      if (upperTarget !== adrId && !seen.has(upperTarget)) {
        seen.add(upperTarget);
        entries.push({ adr: upperTarget, supersededBy: adrId });
      }
    }
  }
  return entries;
}

/**
 * Plan deterministic knowledge promotion from an audited chunk into vault archive and hot index.
 * @param {string} chunkDir
 * @param {string} hotDir
 * @param {string} vaultDir
 * @param {typeof fs} [fsAdapter]
 * @returns {{ approved: boolean, reason?: string, chunkId?: string, archiveTarget?: string, hotFilesToUpdate?: string[], supersededAdrs?: Array<{ adr: string, supersededBy: string }> }}
 */
export function planPromotion(chunkDir, hotDir, vaultDir, fsAdapter = fs) {
  if (!chunkDir || !fsAdapter.existsSync(chunkDir)) {
    return { approved: false, reason: `Chunk directory does not exist: ${String(chunkDir)}` };
  }

  const upperAuditPath = path.join(chunkDir, 'AUDIT.md');
  const lowerAuditPath = path.join(chunkDir, 'audit.md');
  const auditPath = fsAdapter.existsSync(upperAuditPath)
    ? upperAuditPath
    : fsAdapter.existsSync(lowerAuditPath)
      ? lowerAuditPath
      : null;

  if (!auditPath) {
    return { approved: false, reason: 'Missing AUDIT.md; only audited chunks may be promoted.' };
  }

  const auditContent = fsAdapter.readFileSync(auditPath, 'utf8');
  const validation = validateContract(auditContent, 'audit');
  if (!validation.ok) {
    return { approved: false, reason: `${path.basename(auditPath)} fails contract validation.` };
  }
  if (validation.verdict !== 'PASS') {
    return { approved: false, reason: `Promotion blocked: audit verdict is ${validation.verdict || 'UNKNOWN'}.` };
  }

  let chunkId = path.basename(chunkDir);
  const statePath = path.join(chunkDir, 'state.json');
  if (fsAdapter.existsSync(statePath)) {
    try {
      const state = JSON.parse(fsAdapter.readFileSync(statePath, 'utf8'));
      if (state.chunkId) {
        chunkId = state.chunkId;
      }
    } catch {
      // Fall back to directory basename if state.json is malformed.
    }
  }

  const supersededAdrs = [];
  const seenPairs = new Set();
  let hasDecisionFiles = false;
  const decisionDirs = [path.join(chunkDir, 'decisions')];
  if (vaultDir) {
    const vaultDecisions = path.join(vaultDir, 'decisions');
    if (path.resolve(vaultDecisions) !== path.resolve(decisionDirs[0])) {
      decisionDirs.push(vaultDecisions);
    }
  }

  for (const decisionsDir of decisionDirs) {
    if (!fsAdapter.existsSync(decisionsDir)) continue;
    for (const file of fsAdapter.readdirSync(decisionsDir).sort()) {
      if (!file.endsWith('.md')) continue;
      hasDecisionFiles = true;
      const body = fsAdapter.readFileSync(path.join(decisionsDir, file), 'utf8');
      for (const pair of extractAdrSupersessions(file, body)) {
        const key = `${pair.adr}->${pair.supersededBy}`;
        if (!seenPairs.has(key)) {
          seenPairs.add(key);
          supersededAdrs.push(pair);
        }
      }
    }
  }

  const hasStrategyArtifact = ['STRATEGY.md', 'strategy.md'].some((name) =>
    fsAdapter.existsSync(path.join(chunkDir, name))
  );

  const hotFilesToUpdate = [];
  if (hotDir) {
    hotFilesToUpdate.push(path.join(hotDir, 'REALITY_AND_STATE.md').replace(/\\/g, '/'));
    if (supersededAdrs.length > 0 || hasDecisionFiles) {
      hotFilesToUpdate.push(path.join(hotDir, 'DECISIONS_INDEX.md').replace(/\\/g, '/'));
    }
    if (hasStrategyArtifact) {
      hotFilesToUpdate.push(path.join(hotDir, 'VISION_AND_MARKET.md').replace(/\\/g, '/'));
    }
  }

  const archiveTarget = path.join(vaultDir || '', 'chunks', chunkId).replace(/\\/g, '/');

  return {
    approved: true,
    chunkId,
    archiveTarget,
    hotFilesToUpdate,
    supersededAdrs,
  };
}
