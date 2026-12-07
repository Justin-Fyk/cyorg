import { buildSessionDigest, checkAntiDrift } from '../core/lib/memory.mjs';
import { readHookInput, resolveContextPaths, writeHookOutput } from './_io.mjs';

async function main() {
  const event = await readHookInput();
  const { globalDir, ventureDir } = resolveContextPaths(event);

  const digest = buildSessionDigest(globalDir, ventureDir);
  let systemText = digest.digestText;

  if (digest.initialized) {
    const drift = checkAntiDrift(ventureDir);
    if (drift.drifted) {
      systemText = `${systemText}\nAnti-Drift: ${drift.message}`;
    }
  }

  writeHookOutput({
    injectSteps: [
      {
        systemMessage: {
          systemMessage: systemText,
        },
      },
    ],
  });
}

main().catch(() => {
  writeHookOutput({ injectSteps: [] });
});
