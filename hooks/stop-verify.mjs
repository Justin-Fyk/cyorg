import path from 'node:path';
import { evaluateStopGate } from '../core/lib/gates.mjs';
import {
  readHookInput,
  readJsonSafe,
  resolveActiveChunk,
  resolveContextPaths,
  writeHookOutput,
} from './_io.mjs';

async function main() {
  const event = await readHookInput();
  const { globalDir, ventureDir } = resolveContextPaths(event);
  const { chunkState, chunkDir } = resolveActiveChunk(ventureDir);
  const config = readJsonSafe(path.join(globalDir, 'config.json'), {});

  const verdict = evaluateStopGate(event, chunkState, chunkDir, undefined, config);
  writeHookOutput(verdict);
}

main().catch(() => {
  writeHookOutput({});
});
