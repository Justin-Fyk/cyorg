import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { PROSE_BILL_LIMITS, checkProseBill, recordSpan, summarizeRun } from '../core/lib/telemetry.mjs';

test('recordSpan and summarizeRun aggregate metrics and trailing consecutiveErrors', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cyorg-trace-'));
  try {
    const tracePath = path.join(tmpDir, '.cyorg', 'traces', 'conv-1.jsonl');

    recordSpan(tracePath, {
      conversationId: 'conv-1',
      stepIdx: 1,
      organ: 'planner',
      toolName: 'write_file',
      status: 'error',
      error: 'transient failure',
      tokens: { input: 200, output: 100, total: 300 },
    });
    recordSpan(tracePath, {
      conversationId: 'conv-1',
      stepIdx: 2,
      organ: 'planner',
      toolName: 'write_file',
      status: 'ok',
      tokens: { input: 100, output: 100, total: 200 },
    });
    recordSpan(tracePath, {
      conversationId: 'conv-1',
      stepIdx: 3,
      organ: 'executor',
      toolName: 'run_command',
      status: 'error',
      error: 'test failed 1',
      tokens: { input: 300, output: 200, total: 500 },
    });
    recordSpan(tracePath, {
      conversationId: 'conv-1',
      stepIdx: 4,
      organ: 'executor',
      toolName: 'run_command',
      status: 'error',
      error: 'test failed 2',
      tokens: { input: 300, output: 200, total: 500 },
    });

    const summary = summarizeRun(tracePath);
    assert.equal(summary.totalSteps, 4);
    assert.equal(summary.consecutiveErrors, 2); // Reset by step 2 'ok'
    assert.equal(summary.planningTokens, 500);
    assert.equal(summary.executionTokens, 1000);
    assert.equal(summary.planningOverheadRatio, 0.3333);
    assert.equal(summary.byOrgan.planner.steps, 2);
    assert.equal(summary.byOrgan.executor.errors, 2);
    assert.equal(summary.errorsByTool.run_command, 2);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('checkProseBill detects token cap breaches accurately', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cyorg-bill-'));
  try {
    fs.mkdirSync(path.join(tmpDir, 'rules'), { recursive: true });
    fs.mkdirSync(path.join(tmpDir, 'core'), { recursive: true });
    fs.writeFileSync(path.join(tmpDir, 'rules', 'AGENTS.md'), 'X'.repeat(PROSE_BILL_LIMITS.agentsTokens * 4 + 40), 'utf8');
    fs.writeFileSync(path.join(tmpDir, 'core', 'ORG_PRINCIPLES.md'), 'Ok.', 'utf8');

    const res = checkProseBill(tmpDir);
    assert.equal(res.ok, false);
    assert.equal(res.violations.length, 1);
    assert.equal(res.violations[0].file, 'rules/AGENTS.md');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
