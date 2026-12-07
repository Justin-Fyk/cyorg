import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/**
 * Read and parse hook JSON payload from stdin synchronously/async-safely.
 * Never throws on empty or malformed stdin; returns `{}`.
 * @returns {Promise<object>}
 */
export async function readHookInput() {
  const chunks = [];
  for await (const chunk of process.stdin) {
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) {
    return {};
  }
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

/**
 * Emit a single JSON object cleanly to stdout and avoid trailing noise.
 * @param {object} payload
 */
export function writeHookOutput(payload) {
  process.stdout.write(`${JSON.stringify(payload ?? {})}\n`);
}

export function readJsonSafe(filePath, fallback = null) {
  try {
    if (!filePath || !fs.existsSync(filePath)) {
      return fallback;
    }
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return fallback;
  }
}

export function resolveActiveChunk(ventureDir) {
  const activePath = path.join(ventureDir, '.cyorg', 'active-chunk.json');
  const active = readJsonSafe(activePath, null);
  if (!active) {
    return { chunkState: null, chunkDir: null };
  }

  let chunkDir = null;
  if (active.chunkDir) {
    chunkDir = path.isAbsolute(active.chunkDir)
      ? active.chunkDir
      : path.resolve(ventureDir, active.chunkDir);
  } else if (active.chunkId) {
    const vaultChunkDir = path.join(ventureDir, '.cyorg', 'vault', 'chunks', String(active.chunkId));
    const legacyChunkDir = path.join(ventureDir, '.cyorg', 'chunks', String(active.chunkId));
    if (fs.existsSync(vaultChunkDir)) {
      chunkDir = vaultChunkDir;
    } else if (fs.existsSync(legacyChunkDir)) {
      chunkDir = legacyChunkDir;
    } else {
      chunkDir = vaultChunkDir;
    }
  }

  const chunkDirState = chunkDir ? readJsonSafe(path.join(chunkDir, 'state.json'), null) : null;
  const merged = chunkDirState ? { ...active, ...chunkDirState } : active;

  return { chunkState: merged, chunkDir };
}

export function resolveTracePath(ventureDir, chunkDir, safeConvId = 'default') {
  if (chunkDir && fs.existsSync(chunkDir)) {
    return path.join(chunkDir, 'trace.jsonl');
  }
  return path.join(ventureDir, '.cyorg', 'traces', `${safeConvId || 'default'}.jsonl`);
}

export function resolveContextPaths(event = {}) {
  const globalDir = process.env.CYORG_HOME
    ? path.resolve(process.env.CYORG_HOME)
    : path.join(os.homedir(), '.cyorg');

  const workspaceCandidate = Array.isArray(event.workspacePaths) ? event.workspacePaths[0] : null;
  const ventureDir = path.resolve(event.cwd || workspaceCandidate || process.cwd());
  const safeConversationId =
    String(event.conversationId || 'default').replace(/[^a-zA-Z0-9_-]/g, '_') || 'default';
  const { chunkDir } = resolveActiveChunk(ventureDir);
  const tracePath = resolveTracePath(ventureDir, chunkDir, safeConversationId);

  return { globalDir, ventureDir, safeConversationId, tracePath };
}
