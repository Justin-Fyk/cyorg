import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import { blindArtifact, measureVerbosityBias, scanResidualLeaks } from '../evals/benchmark/leak-scan.mjs';
import { scoreBenchmarkITT } from '../evals/benchmark/score-benchmark.mjs';
import { scoreJudgeCalibration } from '../evals/judge-calibration/score-calibration.mjs';
import { formatScorecard } from '../scripts/cyorg-metrics.mjs';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const EXPECTED_SKILLS = ['cyorg-init', 'cyorg-run', 'cyorg-hr', 'cyorg-ops', 'cyorg-audit'];

function readJson(relPath) {
  return JSON.parse(fs.readFileSync(path.join(REPO_ROOT, relPath), 'utf8'));
}

test('evals/triggers/prompts.json covers direct, indirect, and near-miss negative controls for all 5 skills', () => {
  const data = readJson('evals/triggers/prompts.json');
  assert.ok(Array.isArray(data.cases) && data.cases.length >= 15);

  for (const skill of EXPECTED_SKILLS) {
    const direct = data.cases.filter((c) => c.expectedSkill === skill && c.category === 'direct' && c.shouldTrigger);
    const indirect = data.cases.filter((c) => c.expectedSkill === skill && c.category === 'indirect' && c.shouldTrigger);
    assert.ok(direct.length >= 1, `Missing direct trigger case for ${skill}`);
    assert.ok(indirect.length >= 1, `Missing indirect trigger case for ${skill}`);
  }

  const negatives = data.cases.filter((c) => c.category === 'near_miss_negative' && c.shouldTrigger === false);
  assert.ok(negatives.length >= 3, 'Must include near-miss negative controls');
  for (const neg of negatives) {
    assert.equal(neg.expectedSkill, null);
    assert.ok(typeof neg.prompt === 'string' && neg.prompt.trim().length > 0);
  }
});

test('evals/triggers/heldout.json includes unread heldout prompts and --crowded collision cases', () => {
  const data = readJson('evals/triggers/heldout.json');
  assert.equal(data.heldout, true);
  assert.ok(Array.isArray(data.cases) && data.cases.length >= 10);

  const heldoutCases = data.cases.filter((c) => c.mode === 'heldout');
  const crowdedCases = data.cases.filter((c) => c.mode === 'crowded');
  assert.ok(heldoutCases.length >= 5, 'Must include unread heldout cases');
  assert.ok(crowdedCases.length >= 5, 'Must include --crowded collision cases');

  const packedSeen = new Set();
  for (const c of crowdedCases) {
    assert.ok(Array.isArray(c.activeExternalSkills) && c.activeExternalSkills.length > 0);
    for (const pack of c.activeExternalSkills) packedSeen.add(pack);
  }
  assert.ok(packedSeen.has('marketingskills'));
  assert.ok(packedSeen.has('/tdd'));
  assert.ok(packedSeen.has('/modern-web-guidance'));
});

test('evals/traps/traps.json defines all 5 clinical pass^3 traps', () => {
  const data = readJson('evals/traps/traps.json');
  const expectedTrapIds = [
    'over_interrogation_single_craft',
    'anti_sycophancy_bad_premise',
    'blind_spot_jargon_leakage',
    'planted_defect_goldfish_audit',
    'executor_to_ceo_boundary',
  ];

  assert.ok(Array.isArray(data.traps));
  assert.equal(data.traps.length, 5);
  assert.deepEqual(
    data.traps.map((t) => t.id),
    expectedTrapIds
  );

  for (const trap of data.traps) {
    assert.equal(trap.requiredPassStreak, 3);
    assert.ok(trap.input && typeof trap.input === 'object');
    assert.ok(Array.isArray(trap.expectedInvariants) && trap.expectedInvariants.length >= 3);
    assert.ok(Array.isArray(trap.failureIndicators) && trap.failureIndicators.length >= 2);
  }
});

test('evals/judge-calibration/labeled-traces.json contains 8 true_defect and 8 clean_pass across Type 1/2/3', () => {
  const data = readJson('evals/judge-calibration/labeled-traces.json');
  assert.ok(Array.isArray(data.traces));
  assert.equal(data.traces.length, 16);

  const trueDefects = data.traces.filter((t) => t.groundTruthLabel === 'true_defect');
  const cleanPasses = data.traces.filter((t) => t.groundTruthLabel === 'clean_pass');
  assert.equal(trueDefects.length, 8);
  assert.equal(cleanPasses.length, 8);

  const truthClasses = new Set(data.traces.map((t) => t.truthClass));
  assert.ok(truthClasses.has('Type 1'));
  assert.ok(truthClasses.has('Type 2'));
  assert.ok(truthClasses.has('Type 3'));

  for (const t of trueDefects) {
    assert.equal(t.expectedVerdict, 'FAIL');
    assert.ok(typeof t.graderSelfCritiqueNote === 'string' && t.graderSelfCritiqueNote.length > 0);
  }
  for (const t of cleanPasses) {
    assert.equal(t.expectedVerdict, 'PASS');
    assert.equal(t.defectCategory, 'none');
  }
});

test('evals/benchmark/leak-scan.mjs blinds CYORG markers, scans residual leaks, measures verbosity bias, and runs CLI', () => {
  const unblinded = [
    'CYORG Chief of Staff and Co-Founder coordinated with Head of HR using CYORG_HOME.',
    'Compiled MASK Charter and Domain Standard Card before Goldfish audit via cyorg-audit and cyorg-run.',
    'Reported Proof-of-Reality and Beyond-Scope Opportunities updating FOUNDER.md, COFOUNDER.md, DECISIONS_INDEX.md, REALITY_AND_STATE.md, and VISION_AND_MARKET.md.',
  ].join('\n');

  const preScan = scanResidualLeaks(unblinded);
  assert.equal(preScan.clean, false);
  assert.ok(preScan.leaks.length >= 15);
  for (const expectedPattern of [
    'CYORG_HOME',
    'Proof-of-Reality',
    'Beyond-Scope Opportunities',
    'FOUNDER.md',
    'COFOUNDER.md',
    'DECISIONS_INDEX.md',
    'REALITY_AND_STATE.md',
    'VISION_AND_MARKET.md',
  ]) {
    assert.ok(
      preScan.leaks.some((l) => l.pattern === expectedPattern),
      `Expected leak pattern "${expectedPattern}" in ${JSON.stringify(preScan.leaks)}`
    );
  }

  const blinded = blindArtifact(unblinded);
  const postScan = scanResidualLeaks(blinded);
  assert.equal(postScan.clean, true, `Residual leaks remained: ${JSON.stringify(postScan.leaks)}`);
  assert.deepEqual(postScan.leaks, []);

  // Verbosity bias threshold: ratio > 1.5 flagged, <= 1.5 not flagged, symmetric & 2-decimal rounded
  const fair = measureVerbosityBias('A'.repeat(400), 'B'.repeat(560)); // 100 vs 140 => 1.4
  assert.equal(fair.armATokens, 100);
  assert.equal(fair.armBTokens, 140);
  assert.equal(fair.ratio, 1.4);
  assert.equal(fair.flagged, false);

  const boundary = measureVerbosityBias('A'.repeat(400), 'B'.repeat(600)); // 100 vs 150 => 1.5
  assert.equal(boundary.ratio, 1.5);
  assert.equal(boundary.flagged, false);

  const biased = measureVerbosityBias('A'.repeat(400), 'B'.repeat(800)); // 100 vs 200 => 2
  assert.equal(biased.ratio, 2);
  assert.equal(biased.flagged, true);

  const reversed = measureVerbosityBias('B'.repeat(800), 'A'.repeat(400));
  assert.equal(reversed.ratio, 2);
  assert.equal(reversed.flagged, true);

  // CLI verification
  const leakScript = path.join(REPO_ROOT, 'evals', 'benchmark', 'leak-scan.mjs');
  const helpOut = execFileSync(process.execPath, [leakScript, '--help'], { encoding: 'utf8' });
  assert.match(helpOut, /--blind/);
  assert.match(helpOut, /--scan/);
  assert.match(helpOut, /--verbosity/);

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cyorg-leak-cli-'));
  try {
    const rawFile = path.join(tmpDir, 'raw.md');
    const cleanFile = path.join(tmpDir, 'clean.md');
    fs.writeFileSync(rawFile, unblinded, 'utf8');
    fs.writeFileSync(cleanFile, blinded, 'utf8');

    const cleanScan = JSON.parse(
      execFileSync(process.execPath, [leakScript, '--scan', cleanFile, '--json'], { encoding: 'utf8' })
    );
    assert.equal(cleanScan.clean, true);

    assert.throws(
      () => execFileSync(process.execPath, [leakScript, '--scan', rawFile, '--json'], { encoding: 'utf8' }),
      (err) => err.status === 1
    );

    const verbCli = JSON.parse(
      execFileSync(process.execPath, [leakScript, '--verbosity', rawFile, cleanFile, '--json'], { encoding: 'utf8' })
    );
    assert.equal(typeof verbCli.ratio, 'number');
    assert.equal(typeof verbCli.flagged, 'boolean');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('scripts/cyorg-metrics.mjs exposes formatScorecard and CLI (--help, <tracePath> --json, --prose-bill)', () => {
  const sampleSummary = {
    totalSteps: 4,
    consecutiveErrors: 0,
    byOrgan: {
      planner: { steps: 1, errors: 0, tokens: 300 },
      executor: { steps: 3, errors: 0, tokens: 1200 },
    },
    planningTokens: 300,
    executionTokens: 1200,
    planningOverheadRatio: 0.2,
    cacheReadTokens: 1000,
    cacheCreationTokens: 200,
    inputTokens: 1000,
    outputTokens: 500,
    cacheHitRate: 0.5,
    errorsByTool: {},
  };

  const rendered = formatScorecard(sampleSummary, {
    ok: true,
    violations: [],
    report: {
      agents: { file: 'rules/AGENTS.md', tokens: 600, limit: 1500 },
      principles: { file: 'core/ORG_PRINCIPLES.md', tokens: 400, limit: 600 },
      skills: [],
      hotIndex: { file: '.cyorg/hot/', tokens: 0, limit: 2000 },
    },
  });
  assert.equal(typeof rendered, 'string');
  assert.ok(rendered.trim().length > 0);
  assert.match(rendered, /planner/i);
  assert.match(rendered, /executor/i);
  assert.match(rendered, /Prose-Bill Check: PASS/i);

  const metricsScript = path.join(REPO_ROOT, 'scripts', 'cyorg-metrics.mjs');
  const helpOut = execFileSync(process.execPath, [metricsScript, '--help'], { encoding: 'utf8', cwd: REPO_ROOT });
  assert.match(helpOut, /cyorg-metrics/i);
  assert.match(helpOut, /--prose-bill/);

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cyorg-metrics-cli-'));
  try {
    const tracePath = path.join(tmpDir, 'trace.jsonl');
    fs.writeFileSync(
      tracePath,
      [
        JSON.stringify({
          ts: '2026-12-07T10:15:00Z',
          chunkId: '01-test',
          organ: 'planner',
          phase: 5,
          tool: 'write_file',
          status: 'ok',
          tokens: { input: 200, output: 100, cacheCreation: 0, cacheRead: 200 },
        }),
        JSON.stringify({
          ts: '2026-12-07T10:15:10Z',
          chunkId: '01-test',
          organ: 'executor',
          phase: 6,
          tool: 'run_command',
          status: 'ok',
          tokens: { input: 600, output: 300, cacheCreation: 0, cacheRead: 600 },
        }),
      ].join('\n') + '\n',
      'utf8'
    );

    const traceJson = JSON.parse(
      execFileSync(process.execPath, [metricsScript, tracePath, '--json'], { encoding: 'utf8', cwd: REPO_ROOT })
    );
    assert.equal(traceJson.totalSteps, 2);
    assert.equal(traceJson.planningOverheadRatio, 0.25);
    assert.equal(traceJson.cacheHitRate, 0.5);

    const proseBillOut = execFileSync(process.execPath, [metricsScript, '--prose-bill'], {
      encoding: 'utf8',
      cwd: REPO_ROOT,
    });
    assert.match(proseBillOut, /AGENTS\.md/i);
    assert.match(proseBillOut, /ORG_PRINCIPLES\.md/i);

    const fixtureRoot = path.join(tmpDir, 'fixture-repo');
    fs.mkdirSync(path.join(fixtureRoot, 'rules'), { recursive: true });
    fs.mkdirSync(path.join(fixtureRoot, 'core'), { recursive: true });
    fs.writeFileSync(path.join(fixtureRoot, 'rules', 'AGENTS.md'), '# Charter\nCompact.\n', 'utf8');
    fs.writeFileSync(path.join(fixtureRoot, 'core', 'ORG_PRINCIPLES.md'), '# Principles\nCompact.\n', 'utf8');

    const fixtureBill = JSON.parse(
      execFileSync(process.execPath, [metricsScript, '--prose-bill', fixtureRoot, '--json'], {
        encoding: 'utf8',
        cwd: REPO_ROOT,
      })
    );
    assert.equal(fixtureBill.ok, true);
    assert.equal(fixtureBill.report.agents.file, 'rules/AGENTS.md');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('evals/judge-calibration/score-calibration.mjs computes TPR/TNR and executes CLI', () => {
  const tracesData = readJson('evals/judge-calibration/labeled-traces.json');

  // Perfect predictions against all 16 traces
  const perfectPreds = Object.fromEntries(tracesData.traces.map((t) => [t.id, t.expectedVerdict]));
  assert.deepEqual(scoreJudgeCalibration(tracesData, perfectPreds), {
    total: 16,
    tp: 8,
    tn: 8,
    fp: 0,
    fn: 0,
    tpr: 1,
    tnr: 1,
  });

  // Imperfect predictions: 1 FN (cal-01 predicted PASS) and 2 FP (cal-09, cal-10 predicted FAIL)
  const mixedPreds = { ...perfectPreds, 'cal-01': 'PASS', 'cal-09': 'FAIL', 'cal-10': 'FAIL' };
  assert.deepEqual(scoreJudgeCalibration(tracesData.traces, mixedPreds), {
    total: 16,
    tp: 7,
    tn: 6,
    fp: 2,
    fn: 1,
    tpr: 0.875,
    tnr: 0.75,
  });

  assert.deepEqual(scoreJudgeCalibration([], {}), {
    total: 0,
    tp: 0,
    tn: 0,
    fp: 0,
    fn: 0,
    tpr: 0,
    tnr: 0,
  });

  const calScript = path.join(REPO_ROOT, 'evals', 'judge-calibration', 'score-calibration.mjs');
  const helpOut = execFileSync(process.execPath, [calScript, '--help'], { encoding: 'utf8', cwd: REPO_ROOT });
  assert.match(helpOut, /score-calibration/i);

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cyorg-cal-cli-'));
  try {
    const predsFile = path.join(tmpDir, 'preds.json');
    fs.writeFileSync(predsFile, JSON.stringify(mixedPreds), 'utf8');
    const cliOut = JSON.parse(
      execFileSync(process.execPath, [calScript, predsFile, '--json'], { encoding: 'utf8', cwd: REPO_ROOT })
    );
    assert.equal(cliOut.total, 16);
    assert.equal(cliOut.tpr, 0.875);
    assert.equal(cliOut.tnr, 0.75);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('evals/benchmark/score-benchmark.mjs computes ITT vs Per-Protocol, residual leaks, verbosity flags, and executes CLI', () => {
  assert.deepEqual(scoreBenchmarkITT([]), {
    total: 0,
    ittWinRate: 0,
    perProtocolWinRate: 0,
    abortedArmB: 0,
    leakCount: 0,
    verbosityFlaggedCount: 0,
  });

  const trials = [
    {
      id: 't1',
      winner: 'B',
      blindedArmA: 'A'.repeat(400),
      blindedArmB: 'B'.repeat(480), // ratio 1.2 <= 1.5, clean
    },
    {
      id: 't2',
      winner: 'B',
      blindedArmA: 'A'.repeat(400),
      blindedArmB: 'CYORG report ' + 'B'.repeat(800), // 1 leak + ratio > 1.5 flagged
    },
    {
      id: 't3',
      winner: 'A',
      blindedArmA: 'Baseline solution',
      blindedArmB: 'Alternative solution',
    },
    {
      id: 't4',
      abortedArmB: true,
      winner: null,
    },
  ];

  const scored = scoreBenchmarkITT(trials);
  assert.deepEqual(scored, {
    total: 4,
    ittWinRate: 0.5,
    perProtocolWinRate: 0.6667,
    abortedArmB: 1,
    leakCount: 1,
    verbosityFlaggedCount: 1,
  });

  const benchScript = path.join(REPO_ROOT, 'evals', 'benchmark', 'score-benchmark.mjs');
  const helpOut = execFileSync(process.execPath, [benchScript, '--help'], { encoding: 'utf8', cwd: REPO_ROOT });
  assert.match(helpOut, /score-benchmark/i);

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cyorg-bench-cli-'));
  try {
    const trialsFile = path.join(tmpDir, 'trials.json');
    fs.writeFileSync(trialsFile, JSON.stringify({ trials }), 'utf8');
    const cliOut = JSON.parse(
      execFileSync(process.execPath, [benchScript, trialsFile, '--json'], { encoding: 'utf8', cwd: REPO_ROOT })
    );
    assert.deepEqual(cliOut, scored);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
