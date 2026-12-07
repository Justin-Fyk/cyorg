import path from 'node:path';
import { evaluatePreTool } from '../core/lib/gates.mjs';
import { summarizeRun } from '../core/lib/telemetry.mjs';
import {
  readHookInput,
  readJsonSafe,
  resolveActiveChunk,
  resolveContextPaths,
  resolveTracePath,
  writeHookOutput,
} from './_io.mjs';

async function main() {
  const event = await readHookInput();
  const { globalDir, ventureDir, safeConversationId } = resolveContextPaths(event);
  const { chunkDir } = resolveActiveChunk(ventureDir);
  const tracePath = resolveTracePath(ventureDir, chunkDir, safeConversationId);

  const config = readJsonSafe(path.join(globalDir, 'config.json'), {});
  const traceStats = summarizeRun(tracePath);
  const verdict = evaluatePreTool(event, config, traceStats);

  writeHookOutput(verdict);
}

main().catch(() => {
  writeHookOutput({ decision: 'allow' });
});
