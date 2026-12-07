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

test('CONTRACT_SECTIONS matches all 6 typed contracts and validateContract handles PASS/FAIL/ESCALATE', () => {
  assert.deepEqual(Object.keys(CONTRACT_SECTIONS), [
    'brief',
    'research',
    'strategy',
    'plan',
    'audit',
    'executive-brief',
  ]);

  for (const [type, headings] of Object.entries(CONTRACT_SECTIONS)) {
    const verdicts = type === 'audit' ? ['PASS', 'FAIL', 'ESCALATE'] : ['N/A'];
    for (const verdict of verdicts) {
      const body = headings
        .map((h) => `## ${h}\n${type === 'audit' && h === 'Verdict' ? `${verdict}\n` : 'Verified content.\n'}`)
        .join('\n');
      const res = validateContract(body, type);
      assert.equal(res.ok, true, `Expected ${type} (${verdict}) contract to pass: ${JSON.stringify(res)}`);
      assert.deepEqual(res.missingSections, []);
      assert.deepEqual(res.emptySections, []);
      if (type === 'audit') {
        assert.equal(res.verdict, verdict);
      }
    }
  }
});

test('validateContract rejects missing, comment-only, unknown contract types, and invalid audit verdicts', () => {
  const commentOnlyBrief = `
## Objective
Validate detention-fee recovery demand.

## Compression Mode & Track
<!-- comment only should count as empty -->

## Premise Challenge & Unasked Leverage
Assumes brokers release ELD dispute logs willingly.

## Constraints & Non-Goals
Zero software engineering in Chunk 1.
`;
  const briefRes = validateContract(commentOnlyBrief, 'brief');
  assert.equal(briefRes.ok, false);
  assert.deepEqual(briefRes.emptySections, ['Compression Mode & Track']);
  assert.deepEqual(briefRes.missingSections, ['Success Criteria']);

  const badVerdictAudit = `
## Verdict
Looks pretty good overall.

## Truth Class & Evidence Checked
Type 1: npm test passed.

## Findings & Dispositions
None.

## Required Actions
Promote.
`;
  const auditRes = validateContract(badVerdictAudit, 'audit');
  assert.equal(auditRes.ok, false);
  assert.match(auditRes.errors[0], /PASS, FAIL, or ESCALATE/i);

  // Ambiguous / negated verdict sentences must fail instead of matching PASS
  for (const ambiguous of ['Cannot PASS; FAIL', 'PASS / FAIL', 'PASS - looks good; FAIL']) {
    const ambiguousAudit = badVerdictAudit.replace('Looks pretty good overall.', ambiguous);
    const ambiguousRes = validateContract(ambiguousAudit, 'audit');
    assert.equal(ambiguousRes.ok, false, `Expected ambiguous verdict to fail: ${ambiguous}`);
    assert.equal(ambiguousRes.verdict, undefined);
    assert.match(ambiguousRes.errors[0], /PASS|FAIL|ESCALATE/i);
  }

  // Valid anchored verdicts with markdown formatting markers must still pass
  for (const [rawLine, expected] of [
    ['**PASS**', 'PASS'],
    ['### PASS', 'PASS'],
    ['`FAIL`', 'FAIL'],
    ['- ESCALATE', 'ESCALATE'],
    ['> _PASS_', 'PASS'],
    ['**Verdict:** FAIL', 'FAIL'],
  ]) {
    const formatted = badVerdictAudit.replace('Looks pretty good overall.', rawLine);
    const res = validateContract(formatted, 'audit');
    assert.equal(res.ok, true, `Expected "${rawLine}" to validate: ${JSON.stringify(res)}`);
    assert.equal(res.verdict, expected);
  }

  const unknownRes = validateContract('# Hello', 'unknown-type');
  assert.equal(unknownRes.ok, false);
  assert.match(unknownRes.errors[0], /Unknown contract type/i);
});

test('validateCoalition enforces <= 5 ceiling, config maxCoalitionSize, valid gears, and non-overlapping scopes', () => {
  assert.equal(validateCoalition([{ role: 'solo-builder', gear: 'mentor' }]).ok, true);

  assert.equal(
    validateCoalition([
      { role: 'core-engineer', gear: 'autonomous_exec', orthogonalScope: 'core/lib/' },
      { role: 'hooks-engineer', gear: 'peer', orthogonalScope: 'hooks/' },
      { role: 'qa-engineer', gear: 'mentor_with_human_flag', orthogonalScope: 'tests/' },
    ]).ok,
    true
  );

  // Disjoint sibling prefixes like core/ and core-utils/ must be allowed
  assert.equal(
    validateCoalition([
      { role: 'core-engineer', orthogonalScope: 'core/' },
      { role: 'utils-engineer', orthogonalScope: 'core-utils/' },
    ]).ok,
    true
  );

  assert.equal(validateCoalition('not-an-array').ok, false);
  assert.equal(validateCoalition([{ role: '   ' }]).ok, false);

  const badGear = validateCoalition([{ role: 'builder', gear: 'autopilot_invalid' }]);
  assert.equal(badGear.ok, false);
  assert.match(badGear.errors[0], /invalid gear/i);

  const tooMany = Array.from({ length: 6 }, (_, i) => ({
    role: `agent-${i}`,
    orthogonalScope: `dir-${i}/`,
  }));
  const overRes = validateCoalition(tooMany);
  assert.equal(overRes.ok, false);
  assert.match(overRes.errors[0], /maximum of 5/i);

  const customCapRes = validateCoalition(
    [
      { role: 'a', orthogonalScope: 'a/' },
      { role: 'b', orthogonalScope: 'b/' },
      { role: 'c', orthogonalScope: 'c/' },
    ],
    { budget: { maxCoalitionSize: 2 } }
  );
  assert.equal(customCapRes.ok, false);
  assert.match(customCapRes.errors[0], /maximum of 2/i);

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

  const overlappingScope = validateCoalition([
    { role: 'builder-a', orthogonalScope: 'core/' },
    { role: 'builder-b', orthogonalScope: 'core/lib/' },
  ]);
  assert.equal(overlappingScope.ok, false);
  assert.match(overlappingScope.errors[0], /Overlapping orthogonalScope/i);
});

test('evaluatePreTool honors permissions & legacy escalation, Windows paths, defaults, and circuit breaker', () => {
  // Routine git push is allowed by default
  assert.deepEqual(
    evaluatePreTool({ toolCall: { name: 'run_command', args: { CommandLine: 'git push origin main' } } }),
    { decision: 'allow' }
  );

  // Force push requires force_ask (including -C, --git-dir, combined short flags, quoted +refspec, etc.)
  for (const forceCmd of [
    'git push --force origin main',
    'git push -f origin main',
    'git push -fv origin main',
    'git push -uf origin main',
    'git --git-dir /tmp/repo push --force origin main',
    'git -c user.name="a b" push --force origin main',
    '(git push -f)',
    'git.exe push --force origin main',
    'git --work-tree=. push -f origin main',
    'git -C repo push +main',
    'git push origin "+main"',
    'git -C repo push --force-with-lease origin main',
    'git push --force-if-includes origin main',
  ]) {
    assert.equal(
      evaluatePreTool({
        toolCall: { name: 'run_command', args: { CommandLine: forceCmd } },
      }).decision,
      'force_ask',
      `Expected force_ask for: ${forceCmd}`
    );
  }
  assert.deepEqual(
    evaluatePreTool({
      toolCall: { name: 'run_command', args: { CommandLine: 'git commit -m "fix +1" && git -C repo push origin main' } },
    }),
    { decision: 'allow' }
  );

  // Protected ~/.cyorg paths on Windows backslash, Unix, dot-segments, and FOUNDER.md
  for (const protectedEdit of [
    { name: 'edit_file', args: { Path: 'C:\\Users\\Admin\\.cyorg\\ORG_PRINCIPLES.md' } },
    { name: 'write_file', args: { Path: 'C:\\Users\\Admin\\.cyorg\\config.json' } },
    { name: 'write_file', args: { path: '~/.cyorg/./config.json' } },
    { name: 'edit_file', args: { Path: 'C:\\Users\\Admin\\.cyorg\\FOUNDER.md' } },
    { name: 'run_command', args: { CommandLine: 'echo {} > ~/.cyorg/config.json' } },
    { name: 'run_command', args: { CommandLine: 'echo {} > ~/.cyorg/./FOUNDER.md' } },
  ]) {
    assert.equal(
      evaluatePreTool({ toolCall: protectedEdit }).decision,
      'force_ask',
      `Expected force_ask for protected target: ${JSON.stringify(protectedEdit)}`
    );
  }

  // Editing repo core/ORG_PRINCIPLES.md inside workspace is allowed
  assert.deepEqual(
    evaluatePreTool({
      toolCall: { name: 'edit_file', args: { Path: 'd:\\PROJECTS\\CYORG\\core\\ORG_PRINCIPLES.md' } },
    }),
    { decision: 'allow' }
  );

  // Recursive delete & tool/MCP installs default to force_ask
  for (const deleteCmd of [
    'rm -rf ./tmp',
    'rm -rfv ./tmp',
    'rm -frv ./tmp',
    'rm -v -rf ./tmp',
    'rm --recursive ./tmp',
    'rm -Recurse -Force ./tmp',
    'del -Recurse ./tmp',
    'del ./tmp /s',
    'rmdir -Recurse ./tmp',
    'rmdir ./tmp /s /q',
    'rd -r ./tmp',
    'Remove-Item ./tmp -rec -fo',
    'Remove-Item -Recurse -Force .\\tmp',
    'Remove-Item -r .\\tmp',
    'ri .\\tmp -r',
  ]) {
    assert.equal(
      evaluatePreTool({ toolCall: { name: 'run_command', args: { CommandLine: deleteCmd } } }).decision,
      'force_ask',
      `Expected force_ask for delete command: ${deleteCmd}`
    );
  }
  for (const installCmd of [
    'npx skills add vercel/agent-skills',
    'npx --yes skills add vercel/agent-skills',
    'npm install pkg -g',
    'npm install --location=global pkg',
    'npm.cmd install -g pkg',
    'agy plugin install sentry',
  ]) {
    assert.equal(
      evaluatePreTool({
        toolCall: { name: 'run_command', args: { CommandLine: installCmd } },
      }).decision,
      'force_ask',
      `Expected force_ask for install command: ${installCmd}`
    );
  }
  assert.equal(
    evaluatePreTool({
      toolCall: { name: 'run_command', args: { CommandLine: 'npm install && echo -g' } },
    }).decision,
    'allow'
  );

  // External spend & destructive/install MCP tools
  assert.equal(
    evaluatePreTool({
      toolCall: {
        name: 'call_mcp_tool',
        args: { ServerName: 'stripe', ToolName: 'create_charge', Arguments: { estimatedCostUsd: 10 } },
      },
    }).decision,
    'force_ask'
  );
  assert.equal(
    evaluatePreTool(
      {
        toolCall: {
          name: 'call_mcp_tool',
          args: { ServerName: 'stripe', ToolName: 'create_charge', Arguments: { estimatedCostUsd: 10 } },
        },
      },
      { budget: { requireApprovalForExternalSpend: false } }
    ).decision,
    'allow'
  );
  assert.equal(
    evaluatePreTool(
      {
        toolCall: {
          name: 'call_mcp_tool',
          args: { ServerName: 'stripe', ToolName: 'create_charge', Arguments: { estimatedCostUsd: 10 } },
        },
      },
      { budget: { requireApprovalForExternalSpend: false }, permissions: { externalSpend: 'deny' } }
    ).decision,
    'deny'
  );
  assert.equal(
    evaluatePreTool({
      toolCall: { name: 'call_mcp_tool', args: { ServerName: 'supabase_mcp', ToolName: 'delete_branch' } },
    }).decision,
    'force_ask'
  );
  assert.equal(
    evaluatePreTool({
      toolCall: { name: 'call_mcp_tool', args: { ServerName: 'sentry-local', ToolName: 'remove_team_from_project' } },
    }).decision,
    'force_ask'
  );
  assert.equal(
    evaluatePreTool({
      toolCall: { name: 'call_mcp_tool', args: { ServerName: 'supabase_mcp', ToolName: 'deploy_edge_function' } },
    }).decision,
    'force_ask'
  );
  assert.equal(
    evaluatePreTool({
      toolCall: { name: 'call_mcp_tool', args: { ServerName: 'dropbox', ToolName: 'list_files' } },
    }).decision,
    'allow'
  );
  assert.equal(
    evaluatePreTool({
      toolCall: { name: 'run_command', args: { CommandLine: 'stripe charges create --amount=500' } },
    }).decision,
    'force_ask'
  );

  // Consecutive error circuit breaker overrides safe tool call (default 5, or custom budget.maxConsecutiveToolErrors)
  const breaker = evaluatePreTool(
    { toolCall: { name: 'run_command', args: { CommandLine: 'npm test' } } },
    {},
    { consecutiveErrors: 5 }
  );
  assert.equal(breaker.decision, 'force_ask');
  assert.match(breaker.reason, /Circuit breaker/i);

  const customBreaker = evaluatePreTool(
    { toolCall: { name: 'run_command', args: { CommandLine: 'git status' } } },
    { budget: { maxConsecutiveToolErrors: 2 } },
    { consecutiveErrors: 2 }
  );
  assert.equal(customBreaker.decision, 'force_ask');

  // Accepts BOTH canonical `permissions` and legacy `escalation`
  assert.equal(
    evaluatePreTool(
      { toolCall: { name: 'run_command', args: { CommandLine: 'git push origin main' } } },
      { permissions: { gitPush: 'ask' } }
    ).decision,
    'ask'
  );
  assert.equal(
    evaluatePreTool(
      { toolCall: { name: 'run_command', args: { CommandLine: 'git push origin main' } } },
      { escalation: { gitPush: 'deny' } }
    ).decision,
    'deny'
  );
});

test('evaluateStopGate enforces AUDIT.md contract, Loop 1 cap, continuationActive, single_craft, and ESCALATE', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cyorg-gates-'));
  try {
    const chunkState = {
      chunkId: '01-kill-risk',
      compressionMode: 'major',
      activePhase: 7,
      status: 'AWAITING_AUDIT',
      requiresAudit: true,
      attemptCount: 0,
    };

    // Bypass guards: continuationActive, !fullyIdle, requiresAudit === false, single_craft, terminal reasons
    assert.deepEqual(evaluateStopGate({ continuationActive: true }, chunkState, tmpDir), {});
    assert.deepEqual(evaluateStopGate({ fullyIdle: false }, chunkState, tmpDir), {});
    assert.deepEqual(evaluateStopGate({ terminationReason: 'USER_CANCELED' }, chunkState, tmpDir), {});
    assert.deepEqual(
      evaluateStopGate({ terminationReason: 'NO_TOOL_CALL' }, { ...chunkState, requiresAudit: false }, tmpDir),
      {}
    );
    assert.deepEqual(
      evaluateStopGate(
        { terminationReason: 'NO_TOOL_CALL' },
        { ...chunkState, compressionMode: 'single_craft' },
        tmpDir
      ),
      {}
    );

    // Status 'PASSED' or phase 'done' without CONTRACT.md/AUDIT.md must NOT self-certify
    assert.equal(
      evaluateStopGate({ terminationReason: 'NO_TOOL_CALL' }, { ...chunkState, status: 'PASSED', phase: 'done' }, tmpDir)
        .decision,
      'continue'
    );

    // Missing CONTRACT.md blocks stop before checking AUDIT.md
    const missingContract = evaluateStopGate({ terminationReason: 'NO_TOOL_CALL' }, chunkState, tmpDir);
    assert.equal(missingContract.decision, 'continue');
    assert.match(missingContract.reason, /CONTRACT\.md/i);

    // Create CONTRACT.md -> now missing AUDIT.md blocks stop
    fs.writeFileSync(path.join(tmpDir, 'CONTRACT.md'), '# Contract\nScope: gates\n', 'utf8');
    const missing = evaluateStopGate({ terminationReason: 'NO_TOOL_CALL' }, chunkState, tmpDir);
    assert.equal(missing.decision, 'continue');
    assert.match(missing.reason, /AUDIT\.md/i);

    // FAIL AUDIT.md blocks stop
    const failAudit = [
      '## Verdict',
      'FAIL (attempt 1/2)',
      '',
      '## Truth Class & Evidence Checked',
      'Type 1: node --test failed 1 case.',
      '',
      '## Findings & Dispositions',
      'Edge case unhandled.',
      '',
      '## Required Actions',
      'Fix test and re-run.',
    ].join('\n');
    fs.writeFileSync(path.join(tmpDir, 'AUDIT.md'), failAudit, 'utf8');

    const failed = evaluateStopGate({ terminationReason: 'NO_TOOL_CALL' }, chunkState, tmpDir);
    assert.equal(failed.decision, 'continue');

    // Loop 1 cap (attemptCount >= 2 default, or custom config.budget.maxStopRetries) stops infinite loop even on FAIL
    assert.deepEqual(
      evaluateStopGate({ terminationReason: 'NO_TOOL_CALL' }, { ...chunkState, attemptCount: 2 }, tmpDir),
      {}
    );
    assert.deepEqual(
      evaluateStopGate(
        { terminationReason: 'NO_TOOL_CALL' },
        { ...chunkState, attemptCount: 1 },
        tmpDir,
        undefined,
        { budget: { maxStopRetries: 1 } }
      ),
      {}
    );
    assert.equal(
      evaluateStopGate(
        { terminationReason: 'NO_TOOL_CALL' },
        { ...chunkState, attemptCount: 2 },
        tmpDir,
        undefined,
        { budget: { maxStopRetries: 3 } }
      ).decision,
      'continue'
    );

    // ESCALATE verdict in AUDIT.md allows stop cleanly for Loop 2 CEO escalation
    fs.writeFileSync(
      path.join(tmpDir, 'AUDIT.md'),
      failAudit.replace('FAIL (attempt 1/2)', 'ESCALATE (Loop 2 premise break)'),
      'utf8'
    );
    assert.deepEqual(evaluateStopGate({ terminationReason: 'NO_TOOL_CALL' }, chunkState, tmpDir), {});

    // AUDIT.md preferred over lowercase audit.md fallback
    fs.writeFileSync(
      path.join(tmpDir, 'audit.md'),
      failAudit,
      'utf8'
    );
    fs.writeFileSync(
      path.join(tmpDir, 'AUDIT.md'),
      failAudit.replace('FAIL (attempt 1/2)', 'PASS'),
      'utf8'
    );
    assert.deepEqual(evaluateStopGate({ terminationReason: 'NO_TOOL_CALL' }, chunkState, tmpDir), {});

    // Lowercase audit.md and contract.md honored as fallback
    fs.rmSync(path.join(tmpDir, 'AUDIT.md'));
    assert.equal(evaluateStopGate({ terminationReason: 'NO_TOOL_CALL' }, chunkState, tmpDir).decision, 'continue');
    fs.rmSync(path.join(tmpDir, 'CONTRACT.md'));
    fs.writeFileSync(path.join(tmpDir, 'contract.md'), '# Contract\n', 'utf8');
    fs.writeFileSync(path.join(tmpDir, 'audit.md'), failAudit.replace('FAIL (attempt 1/2)', 'PASS'), 'utf8');
    assert.deepEqual(evaluateStopGate({ terminationReason: 'NO_TOOL_CALL' }, chunkState, tmpDir), {});
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
