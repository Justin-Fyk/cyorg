import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import {
  HOT_INDEX_TOKEN_LIMIT,
  SESSION_DIGEST_TOKEN_LIMIT,
  buildSessionDigest,
  checkAntiDrift,
  checkHotIndexBudget,
  estimateTokens,
  planPromotion,
} from '../core/lib/memory.mjs';

test('estimateTokens and checkHotIndexBudget enforce 2,000-token cap', () => {
  assert.equal(estimateTokens('abcd'), 1);
  assert.equal(estimateTokens('abcde'), 2);

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cyorg-hot-'));
  try {
    fs.writeFileSync(path.join(tmpDir, 'summary.md'), 'A'.repeat(400), 'utf8'); // 100 tokens
    const okRes = checkHotIndexBudget(tmpDir);
    assert.equal(okRes.ok, true);
    assert.equal(okRes.totalTokens, 100);
    assert.equal(okRes.limit, HOT_INDEX_TOKEN_LIMIT);

    fs.writeFileSync(path.join(tmpDir, 'bloat.md'), 'B'.repeat(8000), 'utf8'); // +2000 tokens
    const overRes = checkHotIndexBudget(tmpDir);
    assert.equal(overRes.ok, false);
    assert.equal(overRes.totalTokens, 2100);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('buildSessionDigest handles uninitialized vs initialized and stays <= 400 tokens', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cyorg-digest-'));
  try {
    const emptyGlobal = path.join(tmpDir, 'global-empty');
    const emptyVenture = path.join(tmpDir, 'venture-empty');
    fs.mkdirSync(emptyGlobal, { recursive: true });
    fs.mkdirSync(emptyVenture, { recursive: true });

    const uninit = buildSessionDigest(emptyGlobal, emptyVenture);
    assert.equal(uninit.initialized, false);
    assert.ok(uninit.tokenEstimate <= SESSION_DIGEST_TOKEN_LIMIT);

    const initGlobal = path.join(tmpDir, 'global');
    const initVenture = path.join(tmpDir, 'venture');
    fs.mkdirSync(path.join(initVenture, 'memory', 'hot'), { recursive: true });
    fs.mkdirSync(path.join(initVenture, '.cyorg'), { recursive: true });
    fs.mkdirSync(initGlobal, { recursive: true });
    fs.writeFileSync(path.join(initGlobal, 'config.json'), '{}', 'utf8');
    fs.writeFileSync(
      path.join(initVenture, '.cyorg', 'active-chunk.json'),
      JSON.stringify({ chunkId: 'chunk-01', track: 'execute', phase: 'executing' }),
      'utf8'
    );

    // Create many hot files so naive concatenation would blow past 400 tokens
    for (let i = 0; i < 40; i += 1) {
      fs.writeFileSync(
        path.join(initVenture, 'memory', 'hot', `very-long-topic-index-file-number-${i}.md`),
        'Summary line.',
        'utf8'
      );
    }

    const digest = buildSessionDigest(initGlobal, initVenture);
    assert.equal(digest.initialized, true);
    assert.ok(
      digest.tokenEstimate <= SESSION_DIGEST_TOKEN_LIMIT,
      `Expected <= ${SESSION_DIGEST_TOKEN_LIMIT} tokens, got ${digest.tokenEstimate}`
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('checkAntiDrift compares HEAD, synced commit, and working tree dirtiness', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cyorg-drift-'));
  try {
    fs.mkdirSync(path.join(tmpDir, '.cyorg'), { recursive: true });
    fs.writeFileSync(path.join(tmpDir, '.cyorg', 'sync.json'), JSON.stringify({ syncedCommit: 'abc1234' }), 'utf8');

    const alignedGit = {
      run(args) {
        if (args[0] === 'rev-parse') return 'abc1234';
        if (args[0] === 'status') return '';
        return '';
      },
    };
    assert.equal(checkAntiDrift(tmpDir, alignedGit).drifted, false);

    const movedGit = {
      run(args) {
        if (args[0] === 'rev-parse') return 'def5678';
        if (args[0] === 'status') return ' M README.md';
        return '';
      },
    };
    const drift = checkAntiDrift(tmpDir, movedGit);
    assert.equal(drift.drifted, true);
    assert.equal(drift.headCommit, 'def5678');
    assert.equal(drift.syncedCommit, 'abc1234');
    assert.deepEqual(drift.dirtyFiles, ['README.md']);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('planPromotion requires PASS audit and extracts archive target & superseded ADRs', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cyorg-promote-'));
  try {
    const chunkDir = path.join(tmpDir, 'chunk-07');
    const hotDir = path.join(tmpDir, 'memory', 'hot');
    const vaultDir = path.join(tmpDir, 'memory', 'vault');
    fs.mkdirSync(path.join(chunkDir, 'decisions'), { recursive: true });

    // Without audit.md
    assert.equal(planPromotion(chunkDir, hotDir, vaultDir).approved, false);

    // With PASS audit.md + superseding ADR
    fs.writeFileSync(
      path.join(chunkDir, 'state.json'),
      JSON.stringify({ chunkId: 'chunk-07-auth' }),
      'utf8'
    );
    fs.writeFileSync(
      path.join(chunkDir, 'audit.md'),
      '## Verdict\nPASS\n\n## Evidence Checked\ntests pass\n\n## Findings\nNone\n\n## Required Actions\nPromote\n',
      'utf8'
    );
    fs.writeFileSync(
      path.join(chunkDir, 'decisions', 'ADR-0009.md'),
      '# ADR-0009: Token Rotation\n\n- **Status:** Accepted\n- **Supersedes:** ADR-0002\n',
      'utf8'
    );

    const plan = planPromotion(chunkDir, hotDir, vaultDir);
    assert.equal(plan.approved, true);
    assert.equal(plan.chunkId, 'chunk-07-auth');
    assert.match(plan.archiveTarget, /vault\/archive\/chunk-07-auth$/);
    assert.deepEqual(plan.supersededAdrs, [{ adr: 'ADR-0002', supersededBy: 'ADR-0009' }]);
    assert.equal(plan.hotFilesToUpdate.length, 2);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
