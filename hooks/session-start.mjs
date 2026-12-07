import {
  SESSION_DIGEST_TOKEN_LIMIT,
  buildSessionDigest,
  checkAntiDrift,
  truncateToTokenBudget,
} from '../core/lib/memory.mjs';
import { readHookInput, resolveContextPaths, writeHookOutput } from './_io.mjs';

async function main() {
  const event = await readHookInput();
  const { globalDir, ventureDir } = resolveContextPaths(event);

  const digest = buildSessionDigest(globalDir, ventureDir);
  let systemText = digest.digestText;

  if (digest.initialized) {
    const drift = checkAntiDrift(ventureDir);
    if (drift.drifted) {
      const driftLine = `Anti-Drift: ${drift.message}`;
      const maxChars = SESSION_DIGEST_TOKEN_LIMIT * 4;
      if (systemText.length + 1 + driftLine.length <= maxChars) {
        systemText = `${systemText}\n${driftLine}`;
      } else {
        const roomForDigest = Math.max(0, maxChars - driftLine.length - 1);
        const trimmedDigest = truncateToTokenBudget(systemText, Math.floor(roomForDigest / 4));
        systemText = truncateToTokenBudget(`${trimmedDigest}\n${driftLine}`, SESSION_DIGEST_TOKEN_LIMIT);
      }
    }
  }

  systemText = truncateToTokenBudget(systemText, SESSION_DIGEST_TOKEN_LIMIT);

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
