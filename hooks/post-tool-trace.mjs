import { recordSpan } from '../core/lib/telemetry.mjs';
import { readHookInput, resolveActiveChunk, resolveContextPaths, writeHookOutput } from './_io.mjs';

const PHASE_TO_ORGAN = Object.freeze({
  routing: 'router',
  exploring: 'explore',
  planning: 'planner',
  executing: 'executor',
  auditing: 'auditor',
  promoting: 'promoter',
});

async function main() {
  const event = await readHookInput();
  const { ventureDir, safeConversationId, tracePath } = resolveContextPaths(event);
  const { chunkState } = resolveActiveChunk(ventureDir);

  const organ =
    event.organ ||
    (chunkState?.phase ? PHASE_TO_ORGAN[chunkState.phase] : null) ||
    'system';

  recordSpan(tracePath, {
    conversationId: event.conversationId || safeConversationId,
    stepIdx: Number.isInteger(event.stepIdx) ? event.stepIdx : Number(event.stepIdx || 0),
    organ,
    toolName: String(event?.toolCall?.name || 'unknown'),
    status: event?.error ? 'error' : 'ok',
    error: event?.error ? String(event.error) : null,
  });

  writeHookOutput({});
}

main().catch(() => {
  writeHookOutput({});
});
