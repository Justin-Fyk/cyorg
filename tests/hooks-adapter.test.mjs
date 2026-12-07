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

test('hook subprocesses honor Antigravity stdin/stdout contracts inside isolated CYORG_HOME', () => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'cyorg-hooks-e2e-'));
  const globalDir = path.join(tmpRoot, 'cyorg-home');
  const ventureDir = path.join(tmpRoot, 'venture');
  const chunkDir = path.join(ventureDir, '.cyorg', 'chunks', 'chunk-01');

  try {
    fs.mkdirSync(globalDir, { recursive: true });
    fs.mkdirSync(path.join(ventureDir, 'memory', 'hot'), { recursive: true });
    fs.mkdirSync(chunkDir, { recursive: true });

    fs.writeFileSync(
      path.join(globalDir, 'config.json'),
      JSON.stringify({ version: '1.0.0', escalation: { gitPush: 'allow' }, budgets: { maxConsecutiveToolErrors: 3 } }),
      'utf8'
    );
    fs.writeFileSync(path.join(ventureDir, 'memory', 'hot', 'summary.md'), '# Venture\nActive.', 'utf8');
    fs.writeFileSync(
      path.join(ventureDir, '.cyorg', 'active-chunk.json'),
      JSON.stringify({ chunkId: 'chunk-01', track: 'execute', phase: 'executing', auditAttempts: 0 }),
      'utf8'
    );

    const env = { CYORG_HOME: globalDir };

    // 1. SessionStart returns injectSteps wrapper with digest
    const startOut = runHook('hooks/session-start.mjs', {
      conversationId: 'conv-e2e',
      cwd: ventureDir,
      hookEventName: 'SessionStart',
    }, env);
    assert.ok(Array.isArray(startOut.injectSteps));
    assert.equal(startOut.injectSteps.length, 1);
    assert.match(startOut.injectSteps[0].systemMessage.systemMessage, /\[CYORG Session Digest\]/);

    // 2. PreToolUse allows normal git push, blocks force push
    const allowPush = runHook('hooks/pre-tool-gate.mjs', {
      conversationId: 'conv-e2e',
      cwd: ventureDir,
      toolCall: { name: 'run_command', args: { CommandLine: 'git push origin main' } },
    }, env);
    assert.equal(allowPush.decision, 'allow');

    const forcePush = runHook('hooks/pre-tool-gate.mjs', {
      conversationId: 'conv-e2e',
      cwd: ventureDir,
      toolCall: { name: 'run_command', args: { CommandLine: 'git push --force origin main' } },
    }, env);
    assert.equal(forcePush.decision, 'force_ask');

    // 3. PostToolUse records 3 consecutive errors and trips PreToolUse circuit breaker
    for (let step = 1; step <= 3; step += 1) {
      const postOut = runHook('hooks/post-tool-trace.mjs', {
        conversationId: 'conv-e2e',
        cwd: ventureDir,
        stepIdx: step,
        toolCall: { name: 'run_command', args: { CommandLine: 'npm test' } },
        error: 'failed',
      }, env);
      assert.deepEqual(postOut, {});
    }

    const tracePath = path.join(ventureDir, '.cyorg', 'traces', 'conv-e2e.jsonl');
    assert.equal(fs.existsSync(tracePath), true);

    const breakerOut = runHook('hooks/pre-tool-gate.mjs', {
      conversationId: 'conv-e2e',
      cwd: ventureDir,
      toolCall: { name: 'run_command', args: { CommandLine: 'git status' } },
    }, env);
    assert.equal(breakerOut.decision, 'force_ask');
    assert.match(breakerOut.reason, /Circuit breaker/i);

    // 4. Stop blocks when audit.md missing, then allows when PASS audit.md exists
    const stopBlocked = runHook('hooks/stop-verify.mjs', {
      conversationId: 'conv-e2e',
      cwd: ventureDir,
      terminationReason: 'NO_TOOL_CALL',
    }, env);
    assert.equal(stopBlocked.decision, 'continue');

    fs.writeFileSync(
      path.join(chunkDir, 'audit.md'),
      '## Verdict\nPASS\n\n## Evidence Checked\nnpm test\n\n## Findings\nNone\n\n## Required Actions\nNone\n',
      'utf8'
    );
    const stopAllowed = runHook('hooks/stop-verify.mjs', {
      conversationId: 'conv-e2e',
      cwd: ventureDir,
      terminationReason: 'NO_TOOL_CALL',
    }, env);
    assert.deepEqual(stopAllowed, {});

    // 5. Malformed stdin never throws or emits invalid JSON
    assert.deepEqual(runHook('hooks/stop-verify.mjs', '{bad json', env), {});
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});
