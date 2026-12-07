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

function truncateToTokenBudget(text, maxTokens) {
  const maxChars = maxTokens * 4;
  if (text.length <= maxChars) {
    return text;
  }
  const sliced = text.slice(0, Math.max(0, maxChars - 16)).trimEnd();
  const lastNewline = sliced.lastIndexOf('\n');
  const trimmed = lastNewline > maxChars * 0.5 ? sliced.slice(0, lastNewline) : sliced;
  return `${trimmed}\n[truncated]`;
}

/**
 * Build a compact SessionStart context digest bounded to <= 400 tokens.
 * @param {string} globalDir
 * @param {string} ventureDir
 * @param {typeof fs} [fsAdapter]
 * @returns {{ initialized: boolean, digestText: string, tokenEstimate: number }}
 */
export function buildSessionDigest(globalDir, ventureDir, fsAdapter = fs) {
  const globalConfigPath = globalDir ? path.join(globalDir, 'config.json') : '';
  const globalPrinciplesPath = globalDir ? path.join(globalDir, 'ORG_PRINCIPLES.md') : '';
  const hotDir = ventureDir ? path.join(ventureDir, 'memory', 'hot') : '';
  const repoPrinciplesPath = ventureDir ? path.join(ventureDir, 'core', 'ORG_PRINCIPLES.md') : '';

  const hasGlobal = Boolean(
    (globalConfigPath && fsAdapter.existsSync(globalConfigPath)) ||
    (globalPrinciplesPath && fsAdapter.existsSync(globalPrinciplesPath))
  );
  const hasHot = Boolean(hotDir && fsAdapter.existsSync(hotDir));
  const hasRepoCore = Boolean(repoPrinciplesPath && fsAdapter.existsSync(repoPrinciplesPath));

  if (!hasGlobal && !hasHot && !hasRepoCore) {
    const digestText =
      '[CYORG] Fresh venture workspace (no ~/.cyorg config or memory/hot found). Load cyorg-start when onboarding.';
    return {
      initialized: false,
      digestText,
      tokenEstimate: estimateTokens(digestText),
    };
  }

  const hotStats = checkHotIndexBudget(hotDir, fsAdapter);
  const lines = [
    '[CYORG Session Digest]',
    `Constitution: ${hasGlobal ? '~/.cyorg/ORG_PRINCIPLES.md' : 'core/ORG_PRINCIPLES.md'}`,
    `Hot memory: ${hotStats.files.length} file(s), ~${hotStats.totalTokens}/${hotStats.limit} tokens${hotStats.ok ? '' : ' (OVER BUDGET)'}`,
  ];

  const activeChunkPath = ventureDir ? path.join(ventureDir, '.cyorg', 'active-chunk.json') : '';
  if (activeChunkPath && fsAdapter.existsSync(activeChunkPath)) {
    try {
      const chunk = JSON.parse(fsAdapter.readFileSync(activeChunkPath, 'utf8'));
      lines.push(`Active chunk: ${chunk.chunkId || 'unknown'} (${chunk.track || '?'}:${chunk.phase || '?'})`);
    } catch {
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

/**
 * Compare current git HEAD & working tree dirtiness against last synced commit in `.cyorg/sync.json`.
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
    return {
      drifted: false,
      headCommit: null,
      syncedCommit: null,
      dirtyFiles: [],
      message: 'No git repository detected; anti-drift check skipped.',
    };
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
  const syncPath = path.join(ventureDir, '.cyorg', 'sync.json');
  if (fsAdapter.existsSync(syncPath)) {
    try {
      const data = JSON.parse(fsAdapter.readFileSync(syncPath, 'utf8'));
      syncedCommit = data.syncedCommit || data.lastSyncedCommit || null;
    } catch {
      syncedCommit = null;
    }
  }

  const commitMismatch = Boolean(syncedCommit && headCommit && syncedCommit !== headCommit);
  const drifted = commitMismatch || dirtyFiles.length > 0;

  let message = 'Memory aligned with git HEAD.';
  if (commitMismatch && dirtyFiles.length > 0) {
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

  const auditPath = path.join(chunkDir, 'audit.md');
  if (!fsAdapter.existsSync(auditPath)) {
    return { approved: false, reason: 'Missing audit.md; only audited chunks may be promoted.' };
  }

  const auditContent = fsAdapter.readFileSync(auditPath, 'utf8');
  const validation = validateContract(auditContent, 'audit');
  if (!validation.ok) {
    return { approved: false, reason: 'audit.md fails contract validation.' };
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
  const decisionsDir = path.join(chunkDir, 'decisions');
  if (fsAdapter.existsSync(decisionsDir)) {
    for (const file of fsAdapter.readdirSync(decisionsDir).sort()) {
      if (!file.endsWith('.md')) continue;
      const body = fsAdapter.readFileSync(path.join(decisionsDir, file), 'utf8');
      const idMatch = /^#\s+(ADR-\d+)/m.exec(body);
      const supMatch = /\*\*Supersedes:\*\*\s*(ADR-\d+)/i.exec(body);
      if (supMatch) {
        supersededAdrs.push({
          adr: supMatch[1].toUpperCase(),
          supersededBy: idMatch ? idMatch[1].toUpperCase() : file.replace(/\.md$/i, ''),
        });
      }
    }
  }

  const hotFilesToUpdate = [];
  if (hotDir) {
    hotFilesToUpdate.push(path.join(hotDir, 'venture-summary.md').replace(/\\/g, '/'));
    if (supersededAdrs.length > 0 || fsAdapter.existsSync(decisionsDir)) {
      hotFilesToUpdate.push(path.join(hotDir, 'decisions-index.md').replace(/\\/g, '/'));
    }
  }

  const archiveTarget = path.join(vaultDir || '', 'archive', chunkId).replace(/\\/g, '/');

  return {
    approved: true,
    chunkId,
    archiveTarget,
    hotFilesToUpdate,
    supersededAdrs,
  };
}
