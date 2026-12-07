import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function runHook(scriptRelPath, stdinObj, envOverrides = {}) {
  const scriptPath = path.join(REPO_ROOT, scriptRelPath);
  const input = typeof stdinObj === 'string' ? stdinObj : JSON.stringify(stdinObj);
  const stdout = execFileSync(process.execPath, [scriptPath], {
    input,
    encoding: 'utf8',
    env: { ...process.env, ...envOverrides },
    cwd: REPO_ROOT,
  });
  return JSON.parse(stdout.trim());
}

test('hook subprocesses handle isolated CYORG_HOME, .cyorg/hot/, vault chunk trace.jsonl, AUDIT.md gate & fail-safes', () => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'cyorg-hooks-e2e-'));
  const globalDir = path.join(tmpRoot, 'cyorg-home');
  const uninitGlobalDir = path.join(tmpRoot, 'cyorg-home-empty');
  const ventureDir = path.join(tmpRoot, 'venture');
  const uninitVentureDir = path.join(tmpRoot, 'venture-empty');
  const hotDir = path.join(ventureDir, '.cyorg', 'hot');
  const chunkDir = path.join(ventureDir, '.cyorg', 'vault', 'chunks', 'chunk-01');

  try {
    fs.mkdirSync(globalDir, { recursive: true });
    fs.mkdirSync(uninitGlobalDir, { recursive: true });
    fs.mkdirSync(hotDir, { recursive: true });
    fs.mkdirSync(uninitVentureDir, { recursive: true });
    fs.mkdirSync(chunkDir, { recursive: true });

    fs.writeFileSync(path.join(globalDir, 'FOUNDER.md'), '# Founder\nJustin - GTM Mastery\n', 'utf8');
    fs.writeFileSync(
      path.join(globalDir, 'config.json'),
      JSON.stringify({
        schemaVersion: '1.0.0',
        founder: { name: 'Justin', briefStyle: 'concise-executive' },
        budget: { posture: 'balanced', maxConsecutiveToolErrors: 3 },
        domains: { software: { competence: 'blind_spot', defaultGear: 'autonomous_exec' } },
        permissions: {
          gitPush: 'allow',
          gitForcePush: 'force_ask',
          toolOrMcpInstall: 'force_ask',
          fileDelete: 'force_ask',
          externalSpend: 'force_ask',
          constitutionEdit: 'force_ask',
        },
      }),
      'utf8'
    );
    fs.writeFileSync(path.join(hotDir, 'REALITY_AND_STATE.md'), '# Reality\nActive Chunk 01.\n', 'utf8');
    fs.writeFileSync(
      path.join(ventureDir, '.cyorg', 'active-chunk.json'),
      JSON.stringify({ chunkId: 'chunk-01' }),
      'utf8'
    );
    fs.writeFileSync(
      path.join(chunkDir, 'state.json'),
      JSON.stringify({
        schemaVersion: '1.0.0',
        chunkId: 'chunk-01',
        compressionMode: 'major',
        activePhase: 6,
        status: 'IN_PROGRESS',
        blindSpotExecution: true,
        coalition: [{ role: 'Backend Engineer', gear: 'autonomous_exec', orthogonalScope: 'src/' }],
        requiresAudit: true,
        auditVerdict: 'PENDING',
        attemptCount: 0,
        consecutiveErrorCount: 0,
      }),
      'utf8'
    );

    const env = { CYORG_HOME: globalDir };

    // 1. SessionStart uninitialized prompts /cyorg-init; initialized returns digest with chunk-01
    const uninitStart = runHook(
      'hooks/session-start.mjs',
      { conversationId: 'conv-uninit', cwd: uninitVentureDir, hookEventName: 'SessionStart' },
      { CYORG_HOME: uninitGlobalDir }
    );
    assert.match(uninitStart.injectSteps[0].systemMessage.systemMessage, /\/cyorg-init/);

    const startOut = runHook(
      'hooks/session-start.mjs',
      { conversationId: 'conv-e2e', cwd: ventureDir, hookEventName: 'SessionStart' },
      env
    );
    assert.ok(Array.isArray(startOut.injectSteps));
    assert.equal(startOut.injectSteps.length, 1);
    const digestText = startOut.injectSteps[0].systemMessage.systemMessage;
    assert.match(digestText, /\[CYORG Session Digest\]/);
    assert.match(digestText, /chunk-01 \(major, P6:IN_PROGRESS\)/);

    // 2. PreToolUse allows normal git push, gates force push & tool install
    assert.equal(
      runHook(
        'hooks/pre-tool-gate.mjs',
        {
          conversationId: 'conv-e2e',
          cwd: ventureDir,
          toolCall: { name: 'run_command', args: { CommandLine: 'git push origin main' } },
        },
        env
      ).decision,
      'allow'
    );

    assert.equal(
      runHook(
        'hooks/pre-tool-gate.mjs',
        {
          conversationId: 'conv-e2e',
          cwd: ventureDir,
          toolCall: { name: 'run_command', args: { CommandLine: 'git push --force origin main' } },
        },
        env
      ).decision,
      'force_ask'
    );

    assert.equal(
      runHook(
        'hooks/pre-tool-gate.mjs',
        {
          conversationId: 'conv-e2e',
          cwd: ventureDir,
          toolCall: { name: 'run_command', args: { CommandLine: 'npx skills add coreyhaines31/marketingskills' } },
        },
        env
      ).decision,
      'force_ask'
    );

    // 3. PostToolUse appends canonical spans (with conversationId, stepIdx, durationMs, isError, coerced phase) & trips circuit breaker
    for (let step = 1; step <= 3; step += 1) {
      const postOut = runHook(
        'hooks/post-tool-trace.mjs',
        {
          conversationId: 'conv-e2e',
          cwd: ventureDir,
          stepIdx: step,
          durationMs: 45,
          phase: '6',
          toolCall: { name: 'run_command', args: { CommandLine: 'npm test' } },
          isError: true,
          error: 'failed',
          tokens: { input: 100, output: 20, cacheCreation: 0, cacheRead: 80 },
        },
        env
      );
      assert.deepEqual(postOut, {});
    }

    // Verify defensive toolName fallback, status: 'error', and invalid phase -> null
    assert.deepEqual(
      runHook(
        'hooks/post-tool-trace.mjs',
        {
          conversationId: 'conv-e2e',
          cwd: ventureDir,
          stepIdx: 4,
          durationMs: 12,
          phase: 'executing',
          toolName: 'read_file',
          status: 'error',
        },
        env
      ),
      {}
    );

    const chunkTracePath = path.join(chunkDir, 'trace.jsonl');
    assert.equal(fs.existsSync(chunkTracePath), true);
    const recordedSpans = fs
      .readFileSync(chunkTracePath, 'utf8')
      .trim()
      .split('\n')
      .map((line) => JSON.parse(line));
    assert.equal(recordedSpans.length, 4);
    assert.equal(recordedSpans[0].chunkId, 'chunk-01');
    assert.equal(recordedSpans[0].conversationId, 'conv-e2e');
    assert.equal(recordedSpans[0].stepIdx, 1);
    assert.equal(recordedSpans[0].durationMs, 45);
    assert.equal(recordedSpans[0].organ, 'executor');
    assert.equal(recordedSpans[0].phase, 6);
    assert.equal(recordedSpans[0].status, 'error');
    assert.deepEqual(recordedSpans[0].tokens, { input: 100, output: 20, cacheCreation: 0, cacheRead: 80 });
    assert.equal(recordedSpans[3].tool, 'read_file');
    assert.equal(recordedSpans[3].phase, null);
    assert.equal(recordedSpans[3].status, 'error');

    const breakerOut = runHook(
      'hooks/pre-tool-gate.mjs',
      {
        conversationId: 'conv-e2e',
        cwd: ventureDir,
        toolCall: { name: 'run_command', args: { CommandLine: 'git status' } },
      },
      env
    );
    assert.equal(breakerOut.decision, 'force_ask');
    assert.match(breakerOut.reason, /Circuit breaker/i);

    // 4. Stop blocks when CONTRACT.md missing, then AUDIT.md missing, allows on continuationActive, honors config maxStopRetries, and allows when AUDIT.md is PASS
    const stopMissingContract = runHook(
      'hooks/stop-verify.mjs',
      { conversationId: 'conv-e2e', cwd: ventureDir, terminationReason: 'NO_TOOL_CALL' },
      env
    );
    assert.equal(stopMissingContract.decision, 'continue');
    assert.match(stopMissingContract.reason, /CONTRACT\.md/i);

    fs.writeFileSync(path.join(chunkDir, 'CONTRACT.md'), '# Contract\nScope verified.\n', 'utf8');

    const stopBlocked = runHook(
      'hooks/stop-verify.mjs',
      { conversationId: 'conv-e2e', cwd: ventureDir, terminationReason: 'NO_TOOL_CALL' },
      env
    );
    assert.equal(stopBlocked.decision, 'continue');
    assert.match(stopBlocked.reason, /AUDIT\.md/i);

    const stopContinuation = runHook(
      'hooks/stop-verify.mjs',
      {
        conversationId: 'conv-e2e',
        cwd: ventureDir,
        continuationActive: true,
        terminationReason: 'NO_TOOL_CALL',
      },
      env
    );
    assert.deepEqual(stopContinuation, {});

    fs.writeFileSync(
      path.join(chunkDir, 'AUDIT.md'),
      [
        '## Verdict',
        'PASS',
        '',
        '## Truth Class & Evidence Checked',
        'Type 1: npm test passed 12/12.',
        '',
        '## Findings & Dispositions',
        'None',
        '',
        '## Required Actions',
        'Promote to .cyorg/hot/.',
      ].join('\n'),
      'utf8'
    );

    const stopAllowed = runHook(
      'hooks/stop-verify.mjs',
      { conversationId: 'conv-e2e', cwd: ventureDir, terminationReason: 'NO_TOOL_CALL' },
      env
    );
    assert.deepEqual(stopAllowed, {});

    // Verify stop-verify.mjs reads CYORG_HOME/config.json maxStopRetries override
    const retryConfigDir = path.join(tmpRoot, 'cyorg-home-retry1');
    fs.mkdirSync(retryConfigDir, { recursive: true });
    fs.writeFileSync(
      path.join(retryConfigDir, 'config.json'),
      JSON.stringify({ schemaVersion: '1.0.0', budget: { maxStopRetries: 1 } }),
      'utf8'
    );
    fs.writeFileSync(
      path.join(chunkDir, 'AUDIT.md'),
      [
        '## Verdict',
        'FAIL',
        '',
        '## Truth Class & Evidence Checked',
        'Type 1: 1 check failed.',
        '',
        '## Findings & Dispositions',
        'Defect.',
        '',
        '## Required Actions',
        'Fix.',
      ].join('\n'),
      'utf8'
    );
    fs.writeFileSync(
      path.join(chunkDir, 'state.json'),
      JSON.stringify({
        schemaVersion: '1.0.0',
        chunkId: 'chunk-01',
        compressionMode: 'major',
        activePhase: 7,
        status: 'AWAITING_AUDIT',
        blindSpotExecution: true,
        coalition: [{ role: 'Backend Engineer', gear: 'autonomous_exec', orthogonalScope: 'src/' }],
        requiresAudit: true,
        auditVerdict: 'FAIL',
        attemptCount: 1,
        consecutiveErrorCount: 0,
      }),
      'utf8'
    );
    assert.deepEqual(
      runHook(
        'hooks/stop-verify.mjs',
        { conversationId: 'conv-e2e', cwd: ventureDir, terminationReason: 'NO_TOOL_CALL' },
        { CYORG_HOME: retryConfigDir }
      ),
      {}
    );

    // 5. SessionStart combined digest + Anti-Drift stays strictly <= 400 tokens (<= 1,600 chars)
    for (let i = 0; i < 40; i += 1) {
      fs.writeFileSync(path.join(hotDir, `very-long-hot-index-topic-${i}.md`), 'Summary line.', 'utf8');
    }
    const realityPath = path.join(hotDir, 'REALITY_AND_STATE.md');
    const driftedRootFile = path.join(ventureDir, 'drifted-root-module.mjs');
    fs.writeFileSync(driftedRootFile, 'export const changed = true;\n', 'utf8');
    const pastTime = new Date('2026-12-07T09:00:00Z');
    const newerTime = new Date('2026-12-07T11:00:00Z');
    fs.utimesSync(realityPath, pastTime, pastTime);
    fs.utimesSync(driftedRootFile, newerTime, newerTime);

    const boundedStart = runHook(
      'hooks/session-start.mjs',
      { conversationId: 'conv-e2e', cwd: ventureDir, hookEventName: 'SessionStart' },
      env
    );
    const boundedMsg = boundedStart.injectSteps[0].systemMessage.systemMessage;
    assert.ok(boundedMsg.length <= 1600, `Expected <= 1600 chars, got ${boundedMsg.length}`);
    assert.ok(Math.ceil(boundedMsg.length / 4) <= 400);
    assert.match(boundedMsg, /Anti-Drift:/);

    // 6. Malformed stdin fail-safe across all hooks
    assert.deepEqual(runHook('hooks/stop-verify.mjs', '{bad json', env), {});
    assert.deepEqual(runHook('hooks/post-tool-trace.mjs', '{bad json', env), {});
    assert.equal(runHook('hooks/pre-tool-gate.mjs', '{bad json', env).decision, 'allow');
    assert.ok(Array.isArray(runHook('hooks/session-start.mjs', '{bad json', env).injectSteps));
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});
