import path from 'node:path';
import { evaluatePreTool } from '../core/lib/gates.mjs';
import { summarizeRun } from '../core/lib/telemetry.mjs';
import { readHookInput, readJsonSafe, resolveContextPaths, writeHookOutput } from './_io.mjs';

async function main() {
  const event = await readHookInput();
  const { globalDir, tracePath } = resolveContextPaths(event);

  const config = readJsonSafe(path.join(globalDir, 'config.json'), {});
  const traceStats = summarizeRun(tracePath);
  const verdict = evaluatePreTool(event, config, traceStats);

  writeHookOutput(verdict);
}

main().catch(() => {
  writeHookOutput({ decision: 'allow' });
});
