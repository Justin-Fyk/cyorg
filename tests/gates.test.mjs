import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import {
  CONTRACT_SECTIONS,
  evaluatePreTool,
  evaluateStopGate,
  validateCoalition,
  validateContract,
} from '../core/lib/gates.mjs';

test('validateContract accepts complete contracts for all 6 types', () => {
  for (const [type, headings] of Object.entries(CONTRACT_SECTIONS)) {
    const body = headings
      .map((h) => `## ${h}\n${type === 'audit' && h === 'Verdict' ? 'PASS\n' : 'Verified content.\n'}`)
      .join('\n');
    const res = validateContract(body, type);
    assert.equal(res.ok, true, `Expected ${type} contract to pass: ${JSON.stringify(res)}`);
    assert.deepEqual(res.missingSections, []);
    assert.deepEqual(res.emptySections, []);
    if (type === 'audit') {
      assert.equal(res.verdict, 'PASS');
    }
  }
});

test('validateContract rejects missing, comment-only, and invalid audit verdicts', () => {
  const commentOnly = `
## Objective
Real goal.

## Track & Entry Mode
<!-- comment only should count as empty -->

## Constraints & Non-Goals
None.
`;
  const missingRes = validateContract(commentOnly, 'brief');
  assert.equal(missingRes.ok, false);
  assert.deepEqual(missingRes.emptySections, ['Track & Entry Mode']);
  assert.deepEqual(missingRes.missingSections, ['Success Criteria']);

  const badVerdict = `
## Verdict
Looks pretty good overall.

## Evidence Checked
Ran tests.

## Findings
None.

## Required Actions
Promote.
`;
  const auditRes = validateContract(badVerdict, 'audit');
  assert.equal(auditRes.ok, false);
  assert.match(auditRes.errors[0], /PASS or FAIL/i);

  const unknownRes = validateContract('# Hello', 'unknown-type');
  assert.equal(unknownRes.ok, false);
});

test('validateCoalition enforces <= 5 ceiling and orthogonal scopes when size > 1', () => {
  assert.equal(
    validateCoalition([{ role: 'solo-builder' }]).ok,
    true
  );

  assert.equal(
    validateCoalition([
      { role: 'builder-a', orthogonalScope: 'core/lib/' },
      { role: 'builder-b', orthogonalScope: 'hooks/' },
    ]).ok,
    true
  );

  const tooMany = Array.from({ length: 6 }, (_, i) => ({
    role: `agent-${i}`,
    orthogonalScope: `dir-${i}/`,
  }));
  const overRes = validateCoalition(tooMany);
  assert.equal(overRes.ok, false);
  assert.match(overRes.errors[0], /maximum of 5/i);

  const missingScope = validateCoalition([
    { role: 'builder-a', orthogonalScope: 'core/' },
    { role: 'builder-b', orthogonalScope: '   ' },
  ]);
  assert.equal(missingScope.ok, false);

  const duplicateScope = validateCoalition([
    { role: 'builder-a', orthogonalScope: 'core/lib/' },
    { role: 'builder-b', orthogonalScope: 'core\\lib' },
  ]);
  assert.equal(duplicateScope.ok, false);
  assert.match(duplicateScope.errors[0], /Duplicate orthogonalScope/i);
});

test('evaluatePreTool enforces escalation matrix, Windows paths, and circuit breaker', () => {
  // Routine git push is allowed by default
  assert.deepEqual(
    evaluatePreTool({ toolCall: { name: 'run_command', args: { CommandLine: 'git push origin main' } } }),
    { decision: 'allow' }
  );

  // Force push requires force_ask
  const forcePush = evaluatePreTool({
    toolCall: { name: 'run_command', args: { CommandLine: 'git push --force origin main' } },
  });
  assert.equal(forcePush.decision, 'force_ask');

  // Protected ~/.cyorg paths on Windows and Unix
  const winEdit = evaluatePreTool({
    toolCall: { name: 'edit_file', args: { Path: 'C:\\Users\\Admin\\.cyorg\\ORG_PRINCIPLES.md' } },
  });
  assert.equal(winEdit.decision, 'force_ask');

  const unixWrite = evaluatePreTool({
    toolCall: { name: 'write_file', args: { path: '~/.cyorg/config.json' } },
  });
  assert.equal(unixWrite.decision, 'force_ask');

  // Editing repo core/ORG_PRINCIPLES.md inside workspace is allowed
  assert.deepEqual(
    evaluatePreTool({
      toolCall: { name: 'edit_file', args: { Path: 'd:\\PROJECTS\\CYORG\\core\\ORG_PRINCIPLES.md' } },
    }),
    { decision: 'allow' }
  );

  // Recursive delete & installs
  assert.equal(
    evaluatePreTool({ toolCall: { name: 'run_command', args: { CommandLine: 'rm -rf ./tmp' } } }).decision,
    'force_ask'
  );
  assert.equal(
    evaluatePreTool({
      toolCall: { name: 'run_command', args: { CommandLine: 'npx skills add vercel/agent-skills' } },
    }).decision,
    'ask'
  );

  // External spend via MCP
  assert.equal(
    evaluatePreTool({
      toolCall: {
        name: 'call_mcp_tool',
        args: { ServerName: 'stripe', ToolName: 'create_charge', Arguments: { estimatedCostUsd: 10 } },
      },
    }).decision,
    'force_ask'
  );

  // Consecutive error circuit breaker overrides safe tool call
  const breaker = evaluatePreTool(
    { toolCall: { name: 'run_command', args: { CommandLine: 'npm test' } } },
    {},
    { consecutiveErrors: 5 }
  );
  assert.equal(breaker.decision, 'force_ask');
  assert.match(breaker.reason, /Circuit breaker/i);

  // Founder config override honored
  assert.equal(
    evaluatePreTool(
      { toolCall: { name: 'run_command', args: { CommandLine: 'git push origin main' } } },
      { escalation: { gitPush: 'ask' } }
    ).decision,
    'ask'
  );
});

test('evaluateStopGate enforces independent PASS audit.md for active execute chunks', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cyorg-gates-'));
  try {
    const chunkState = { chunkId: 'chunk-01', track: 'execute', phase: 'executing', auditAttempts: 0 };

    // Missing audit.md blocks stop
    const missing = evaluateStopGate({ terminationReason: 'NO_TOOL_CALL' }, chunkState, tmpDir);
    assert.equal(missing.decision, 'continue');

    // FAIL audit.md blocks stop
    fs.writeFileSync(
      path.join(tmpDir, 'audit.md'),
      '## Verdict\nFAIL\n\n## Evidence Checked\nnpm test\n\n## Findings\nBroken test\n\n## Required Actions\nFix test\n',
      'utf8'
    );
    const failed = evaluateStopGate({ terminationReason: 'NO_TOOL_CALL' }, chunkState, tmpDir);
    assert.equal(failed.decision, 'continue');

    // Retry cap >= 3 stops infinite loop even on FAIL
    assert.deepEqual(
      evaluateStopGate({ terminationReason: 'NO_TOOL_CALL' }, { ...chunkState, auditAttempts: 3 }, tmpDir),
      {}
    );

    // Terminal abort reasons allow stop
    assert.deepEqual(
      evaluateStopGate({ terminationReason: 'USER_CANCELED' }, chunkState, tmpDir),
      {}
    );

    // PASS audit.md allows stop
    fs.writeFileSync(
      path.join(tmpDir, 'audit.md'),
      '## Verdict\nPASS\n\n## Evidence Checked\nnpm test 10/10\n\n## Findings\nNone\n\n## Required Actions\nPromote\n',
      'utf8'
    );
    assert.deepEqual(
      evaluateStopGate({ terminationReason: 'NO_TOOL_CALL' }, chunkState, tmpDir),
      {}
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
