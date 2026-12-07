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
  assert.equal(estimateTokens(''), 0);

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cyorg-hot-'));
  try {
    fs.writeFileSync(path.join(tmpDir, 'REALITY_AND_STATE.md'), 'A'.repeat(400), 'utf8'); // 100 tokens
    fs.writeFileSync(path.join(tmpDir, 'ignored.png'), 'Z'.repeat(10000), 'utf8'); // non-text ignored
    const okRes = checkHotIndexBudget(tmpDir);
    assert.equal(okRes.ok, true);
    assert.equal(okRes.totalTokens, 100);
    assert.equal(okRes.limit, HOT_INDEX_TOKEN_LIMIT);
    assert.equal(okRes.files.length, 1);

    fs.writeFileSync(path.join(tmpDir, 'bloat.md'), 'B'.repeat(8000), 'utf8'); // +2000 tokens
    const overRes = checkHotIndexBudget(tmpDir);
    assert.equal(overRes.ok, false);
    assert.equal(overRes.totalTokens, 2100);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('buildSessionDigest handles uninitialized -> /cyorg-init, .cyorg/hot/ primary + FOUNDER.md + active-chunk.json, <= 400 tok', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cyorg-digest-'));
  try {
    const emptyGlobal = path.join(tmpDir, 'global-empty');
    const emptyVenture = path.join(tmpDir, 'venture-empty');
    fs.mkdirSync(emptyGlobal, { recursive: true });
    fs.mkdirSync(path.join(emptyVenture, 'core'), { recursive: true });
    // Repo core/ORG_PRINCIPLES.md alone must NOT mark an uninitialized workspace as initialized
    fs.writeFileSync(path.join(emptyVenture, 'core', 'ORG_PRINCIPLES.md'), '# Principles\n', 'utf8');

    const uninit = buildSessionDigest(emptyGlobal, emptyVenture);
    assert.equal(uninit.initialized, false);
    assert.match(uninit.digestText, /\/cyorg-init/);
    assert.ok(uninit.tokenEstimate <= SESSION_DIGEST_TOKEN_LIMIT);

    const initGlobal = path.join(tmpDir, 'global');
    const initVenture = path.join(tmpDir, 'venture');
    const hotDir = path.join(initVenture, '.cyorg', 'hot');
    const vaultChunkDir = path.join(initVenture, '.cyorg', 'vault', 'chunks', '01-kill-risk');
    fs.mkdirSync(hotDir, { recursive: true });
    fs.mkdirSync(path.join(initVenture, 'memory', 'hot'), { recursive: true }); // legacy dir must not override .cyorg/hot
    fs.mkdirSync(vaultChunkDir, { recursive: true });
    fs.mkdirSync(initGlobal, { recursive: true });

    fs.writeFileSync(path.join(initGlobal, 'FOUNDER.md'), '# Founder\nJustin - Product & Strategy Director\n', 'utf8');
    fs.writeFileSync(
      path.join(initGlobal, 'config.json'),
      JSON.stringify({
        schemaVersion: '1.0.0',
        founder: { name: 'Justin', briefStyle: 'concise-executive' },
        budget: { posture: 'balanced' },
      }),
      'utf8'
    );
    fs.writeFileSync(
      path.join(initVenture, '.cyorg', 'active-chunk.json'),
      JSON.stringify({ chunkId: '01-kill-risk' }),
      'utf8'
    );
    fs.writeFileSync(
      path.join(vaultChunkDir, 'state.json'),
      JSON.stringify({
        schemaVersion: '1.0.0',
        chunkId: '01-kill-risk',
        compressionMode: 'major',
        activePhase: 3,
        status: 'IN_PROGRESS',
      }),
      'utf8'
    );

    // Populate primary .cyorg/hot/ with many files so naive output would blow past 400 tokens
    fs.writeFileSync(path.join(initVenture, 'memory', 'hot', 'legacy-only.md'), 'legacy', 'utf8');
    for (let i = 0; i < 40; i += 1) {
      fs.writeFileSync(path.join(hotDir, `very-long-hot-index-topic-${i}.md`), 'Summary line.', 'utf8');
    }

    const digest = buildSessionDigest(initGlobal, initVenture);
    assert.equal(digest.initialized, true);
    assert.match(digest.digestText, /\[CYORG Session Digest\]/);
    assert.match(digest.digestText, /Justin/);
    assert.match(digest.digestText, /FOUNDER\.md/);
    assert.match(digest.digestText, /01-kill-risk \(major, P3:IN_PROGRESS\)/);
    assert.match(digest.digestText, /40 file\(s\)/);
    assert.ok(
      digest.tokenEstimate <= SESSION_DIGEST_TOKEN_LIMIT,
      `Expected <= ${SESSION_DIGEST_TOKEN_LIMIT} tokens, got ${digest.tokenEstimate}`
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('checkAntiDrift detects aligned HEAD, moved HEAD, and exact " M README.md" dirtiness', () => {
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
    const aligned = checkAntiDrift(tmpDir, alignedGit);
    assert.equal(aligned.drifted, false);
    assert.deepEqual(aligned.dirtyFiles, []);

    const dirtyOnlyGit = {
      run(args) {
        if (args[0] === 'rev-parse') return 'abc1234';
        if (args[0] === 'status') return ' M README.md';
        return '';
      },
    };
    const dirtyOnly = checkAntiDrift(tmpDir, dirtyOnlyGit);
    assert.equal(dirtyOnly.drifted, true);
    assert.deepEqual(dirtyOnly.dirtyFiles, ['README.md']);

    const movedGit = {
      run(args) {
        if (args[0] === 'rev-parse') return 'def5678';
        if (args[0] === 'status') return ' M README.md\n?? docs/notes.md';
        return '';
      },
    };
    const drift = checkAntiDrift(tmpDir, movedGit);
    assert.equal(drift.drifted, true);
    assert.equal(drift.headCommit, 'def5678');
    assert.equal(drift.syncedCommit, 'abc1234');
    assert.deepEqual(drift.dirtyFiles, ['README.md', 'docs/notes.md']);

    const noGit = {
      run() {
        throw new Error('not a git repo');
      },
    };
    assert.equal(checkAntiDrift(tmpDir, noGit).drifted, false);

    // Git repo with missing .cyorg/sync.json while .cyorg/hot/REALITY_AND_STATE.md exists -> drifted
    const missingSyncDir = path.join(tmpDir, 'missing-sync');
    fs.mkdirSync(path.join(missingSyncDir, '.cyorg', 'hot'), { recursive: true });
    fs.writeFileSync(path.join(missingSyncDir, '.cyorg', 'hot', 'REALITY_AND_STATE.md'), '# State\n', 'utf8');
    const missingSyncRes = checkAntiDrift(missingSyncDir, alignedGit);
    assert.equal(missingSyncRes.drifted, true);
    assert.equal(missingSyncRes.syncedCommit, null);
    assert.match(missingSyncRes.message, /Sync baseline missing/i);

    // Non-git venture mtime drift detection against REALITY_AND_STATE.md (1-level root entries, excluding .cyorg)
    const nonGitDir = path.join(tmpDir, 'non-git-venture');
    fs.mkdirSync(path.join(nonGitDir, '.cyorg', 'hot'), { recursive: true });
    const realityFile = path.join(nonGitDir, '.cyorg', 'hot', 'REALITY_AND_STATE.md');
    const appFile = path.join(nonGitDir, 'index.js');
    fs.writeFileSync(realityFile, '# Reality\n', 'utf8');
    fs.writeFileSync(appFile, 'console.log(1);\n', 'utf8');
    const baseTime = new Date('2026-12-07T10:00:00Z');
    const olderTime = new Date('2026-12-07T09:50:00Z');
    const newerTime = new Date('2026-12-07T10:05:00Z');
    fs.utimesSync(realityFile, baseTime, baseTime);
    fs.utimesSync(appFile, olderTime, olderTime);
    assert.equal(checkAntiDrift(nonGitDir, noGit).drifted, false);

    // Editing a file inside .cyorg must not trigger non-git drift
    const internalFile = path.join(nonGitDir, '.cyorg', 'notes.md');
    fs.writeFileSync(internalFile, 'internal', 'utf8');
    fs.utimesSync(internalFile, newerTime, newerTime);
    assert.equal(checkAntiDrift(nonGitDir, noGit).drifted, false);

    // Editing a non-.cyorg root entry newer than baseline triggers non-git drift with timestamp delta
    fs.utimesSync(appFile, newerTime, newerTime);
    const nonGitDrifted = checkAntiDrift(nonGitDir, noGit);
    assert.equal(nonGitDrifted.drifted, true);
    assert.deepEqual(nonGitDrifted.dirtyFiles, ['index.js']);
    assert.match(nonGitDrifted.message, /Non-git drift detected.*index\.js/i);

    // Non-git venture using .cyorg/sync.json syncedAt baseline when REALITY_AND_STATE.md is absent
    const syncedAtDir = path.join(tmpDir, 'non-git-synced-at');
    fs.mkdirSync(path.join(syncedAtDir, '.cyorg'), { recursive: true });
    fs.writeFileSync(
      path.join(syncedAtDir, '.cyorg', 'sync.json'),
      JSON.stringify({ syncedAt: '2026-12-07T10:00:00Z' }),
      'utf8'
    );
    const syncedAppFile = path.join(syncedAtDir, 'app.mjs');
    fs.writeFileSync(syncedAppFile, 'export {};\n', 'utf8');
    fs.utimesSync(syncedAppFile, newerTime, newerTime);
    assert.equal(checkAntiDrift(syncedAtDir, noGit).drifted, true);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('planPromotion requires AUDIT.md PASS, parses YAML & bold Supersedes ADRs, and targets Tier 1 hot files', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cyorg-promote-'));
  try {
    const chunkDir = path.join(tmpDir, '.cyorg', 'vault', 'chunks', '07-auth');
    const hotDir = path.join(tmpDir, '.cyorg', 'hot');
    const vaultDir = path.join(tmpDir, '.cyorg', 'vault');
    fs.mkdirSync(path.join(chunkDir, 'decisions'), { recursive: true });

    // Missing AUDIT.md blocked
    assert.equal(planPromotion(chunkDir, hotDir, vaultDir).approved, false);

    // FAIL AUDIT.md blocked
    const makeAudit = (verdict) =>
      [
        '## Verdict',
        verdict,
        '',
        '## Truth Class & Evidence Checked',
        'Type 1: node --test pass',
        '',
        '## Findings & Dispositions',
        verdict === 'PASS' ? 'None' : 'Defect found.',
        '',
        '## Required Actions',
        verdict === 'PASS' ? 'Promote' : 'Fix',
      ].join('\n');

    fs.writeFileSync(path.join(chunkDir, 'AUDIT.md'), makeAudit('FAIL'), 'utf8');
    assert.equal(planPromotion(chunkDir, hotDir, vaultDir).approved, false);

    fs.writeFileSync(path.join(chunkDir, 'AUDIT.md'), makeAudit('ESCALATE'), 'utf8');
    assert.equal(planPromotion(chunkDir, hotDir, vaultDir).approved, false);

    // PASS AUDIT.md + state.json + STRATEGY.md + both YAML frontmatter and bold **Supersedes:** ADRs
    fs.writeFileSync(path.join(chunkDir, 'state.json'), JSON.stringify({ chunkId: '07-auth-hardening' }), 'utf8');
    fs.writeFileSync(path.join(chunkDir, 'AUDIT.md'), makeAudit('PASS'), 'utf8');
    fs.writeFileSync(path.join(chunkDir, 'STRATEGY.md'), '# Strategy\n', 'utf8');

    fs.writeFileSync(
      path.join(chunkDir, 'decisions', 'ADR-012-session-tokens.md'),
      [
        '---',
        'id: ADR-012',
        'status: ACTIVE',
        'supersedes: ADR-009',
        'superseded_by: null',
        'verified_at: 2026-12-07',
        '---',
        '',
        '# ADR-012: Session Token Rotation',
      ].join('\n'),
      'utf8'
    );

    fs.writeFileSync(
      path.join(chunkDir, 'decisions', 'ADR-013-legacy-format.md'),
      '# ADR-013: Cookie Policy\n\n- **Status:** Accepted\n- **Supersedes:** ADR-004\n',
      'utf8'
    );

    // Also place a canonical ADR in vaultDir/decisions and a duplicate to verify scanning + deduplication
    fs.mkdirSync(path.join(vaultDir, 'decisions'), { recursive: true });
    fs.writeFileSync(
      path.join(vaultDir, 'decisions', 'ADR-014-vault-adr.md'),
      '---\nid: ADR-014\nsupersedes: ADR-010\n---\n# ADR-014\n',
      'utf8'
    );
    fs.writeFileSync(
      path.join(vaultDir, 'decisions', 'ADR-012-session-tokens.md'),
      '---\nid: ADR-012\nsupersedes: ADR-009\n---\n# Duplicate ADR-012\n',
      'utf8'
    );

    const plan = planPromotion(chunkDir, hotDir, vaultDir);
    assert.equal(plan.approved, true);
    assert.equal(plan.chunkId, '07-auth-hardening');
    assert.match(plan.archiveTarget, /vault\/chunks\/07-auth-hardening$/);
    assert.deepEqual(plan.supersededAdrs, [
      { adr: 'ADR-009', supersededBy: 'ADR-012' },
      { adr: 'ADR-004', supersededBy: 'ADR-013' },
      { adr: 'ADR-010', supersededBy: 'ADR-014' },
    ]);
    assert.deepEqual(plan.hotFilesToUpdate.map((p) => path.basename(p)), [
      'REALITY_AND_STATE.md',
      'DECISIONS_INDEX.md',
      'VISION_AND_MARKET.md',
    ]);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
