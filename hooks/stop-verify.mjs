import { evaluateStopGate } from '../core/lib/gates.mjs';
import { readHookInput, resolveActiveChunk, resolveContextPaths, writeHookOutput } from './_io.mjs';

async function main() {
  const event = await readHookInput();
  const { ventureDir } = resolveContextPaths(event);
  const { chunkState, chunkDir } = resolveActiveChunk(ventureDir);

  const verdict = evaluateStopGate(event, chunkState, chunkDir);
  writeHookOutput(verdict);
}

main().catch(() => {
  writeHookOutput({});
});
