import { recordSpan } from '../core/lib/telemetry.mjs';
import {
  readHookInput,
  resolveActiveChunk,
  resolveContextPaths,
  resolveTracePath,
  writeHookOutput,
} from './_io.mjs';

const NUMERIC_PHASE_TO_ORGAN = Object.freeze({
  1: 'router',
  2: 'cos',
  3: 'explore',
  4: 'cofounder',
  5: 'planner',
  6: 'executor',
  7: 'auditor',
});

const PHASE_TO_ORGAN = Object.freeze({
  routing: 'router',
  framing: 'router',
  objectives: 'cos',
  exploring: 'explore',
  research: 'explore',
  strategizing: 'cofounder',
  strategy: 'cofounder',
  planning: 'planner',
  hr: 'hr',
  ops: 'ops',
  executing: 'executor',
  execution: 'executor',
  auditing: 'auditor',
  verifying: 'auditor',
  promoting: 'promoter',
});

function resolveOrganFromPhase(phase) {
  if (typeof phase === 'number' && Number.isInteger(phase)) {
    return NUMERIC_PHASE_TO_ORGAN[phase] || null;
  }
  if (typeof phase === 'string') {
    const trimmed = phase.trim();
    if (/^\d+$/.test(trimmed)) {
      return NUMERIC_PHASE_TO_ORGAN[Number(trimmed)] || null;
    }
    return PHASE_TO_ORGAN[trimmed.toLowerCase()] || null;
  }
  return null;
}

function coercePhase(phase) {
  if (typeof phase === 'number') {
    return Number.isInteger(phase) && phase >= 1 && phase <= 7 ? phase : null;
  }
  if (typeof phase === 'string') {
    const trimmed = phase.trim();
    if (/^[1-7]$/.test(trimmed)) {
      return Number(trimmed);
    }
  }
  return null;
}

async function main() {
  const event = await readHookInput();
  const { ventureDir, safeConversationId } = resolveContextPaths(event);
  const { chunkState, chunkDir } = resolveActiveChunk(ventureDir);
  const tracePath = resolveTracePath(ventureDir, chunkDir, safeConversationId);

  const rawPhase = event.phase ?? chunkState?.activePhase ?? chunkState?.phase ?? null;
  const organ = event.organ || chunkState?.organ || resolveOrganFromPhase(rawPhase) || 'system';
  const phase = coercePhase(rawPhase);

  const rawTool = event?.toolCall?.name ?? event?.toolName ?? event?.tool ?? 'unknown';
  const tool = typeof rawTool === 'string' && rawTool.trim() ? rawTool.trim() : 'unknown';

  const isError = Boolean(event?.error || event?.isError === true || event?.status === 'error');
  const status = isError ? 'error' : 'ok';

  const hasStepIdx =
    typeof event?.stepIdx === 'number'
      ? Number.isInteger(event.stepIdx) && event.stepIdx >= 0
      : typeof event?.stepIdx === 'string' && /^\d+$/.test(event.stepIdx.trim());

  const hasDurationMs =
    typeof event?.durationMs === 'number' && Number.isFinite(event.durationMs) && event.durationMs >= 0;

  recordSpan(tracePath, {
    ...(event?.ts ? { ts: event.ts } : {}),
    ...(event?.conversationId ? { conversationId: String(event.conversationId) } : {}),
    ...(hasStepIdx ? { stepIdx: Number(event.stepIdx) } : {}),
    ...(hasDurationMs ? { durationMs: event.durationMs } : {}),
    chunkId: event?.chunkId ?? chunkState?.chunkId ?? null,
    organ,
    phase,
    tool,
    status,
    error: event?.error ? String(event.error) : null,
    ...(event?.tokens ? { tokens: event.tokens } : {}),
  });

  writeHookOutput({});
}

main().catch(() => {
  writeHookOutput({});
});
