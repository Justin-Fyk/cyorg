import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { PROSE_BILL_LIMITS, checkProseBill, recordSpan, summarizeRun } from '../core/lib/telemetry.mjs';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function matchesJsonType(value, expectedType) {
  if (expectedType === 'null') return value === null;
  if (expectedType === 'array') return Array.isArray(value);
  if (expectedType === 'object') return value !== null && typeof value === 'object' && !Array.isArray(value);
  if (expectedType === 'integer') return typeof value === 'number' && Number.isInteger(value);
  if (expectedType === 'number') return typeof value === 'number' && Number.isFinite(value);
  return typeof value === expectedType;
}

function validateAgainstSchema(value, schema, pointer = '$', errors = []) {
  if (schema.type !== undefined) {
    const allowedTypes = Array.isArray(schema.type) ? schema.type : [schema.type];
    if (!allowedTypes.some((t) => matchesJsonType(value, t))) {
      errors.push(`${pointer}: expected type ${allowedTypes.join('|')}, got ${value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value}`);
      return errors;
    }
  }
  if (schema.const !== undefined && value !== schema.const) {
    errors.push(`${pointer}: expected const ${JSON.stringify(schema.const)}, got ${JSON.stringify(value)}`);
  }
  if (Array.isArray(schema.enum) && !schema.enum.includes(value)) {
    errors.push(`${pointer}: value ${JSON.stringify(value)} not in enum [${schema.enum.join(', ')}]`);
  }
  if (typeof value === 'string') {
    if (schema.minLength !== undefined && value.length < schema.minLength) {
      errors.push(`${pointer}: string length ${value.length} < minLength ${schema.minLength}`);
    }
    if (schema.format === 'date-time' && !Number.isFinite(Date.parse(value))) {
      errors.push(`${pointer}: invalid date-time "${value}"`);
    }
  }
  if (typeof value === 'number') {
    if (schema.minimum !== undefined && value < schema.minimum) {
      errors.push(`${pointer}: ${value} < minimum ${schema.minimum}`);
    }
    if (schema.maximum !== undefined && value > schema.maximum) {
      errors.push(`${pointer}: ${value} > maximum ${schema.maximum}`);
    }
  }
  if (Array.isArray(value)) {
    if (schema.maxItems !== undefined && value.length > schema.maxItems) {
      errors.push(`${pointer}: array length ${value.length} > maxItems ${schema.maxItems}`);
    }
    if (schema.items) {
      value.forEach((item, idx) => validateAgainstSchema(item, schema.items, `${pointer}[${idx}]`, errors));
    }
  }
  if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
    if (Array.isArray(schema.required)) {
      for (const reqKey of schema.required) {
        if (!Object.prototype.hasOwnProperty.call(value, reqKey)) {
          errors.push(`${pointer}: missing required property "${reqKey}"`);
        }
      }
    }
    const props = schema.properties || {};
    for (const [k, v] of Object.entries(value)) {
      if (Object.prototype.hasOwnProperty.call(props, k)) {
        validateAgainstSchema(v, props[k], `${pointer}.${k}`, errors);
      } else if (schema.additionalProperties === false) {
        errors.push(`${pointer}: unexpected additional property "${k}"`);
      } else if (schema.additionalProperties && typeof schema.additionalProperties === 'object') {
        validateAgainstSchema(v, schema.additionalProperties, `${pointer}.${k}`, errors);
      }
    }
  }
  return errors;
}

test('recordSpan emits canonical §5.3 spans and summarizeRun computes cacheHitRate, planningOverheadRatio & trailing errors', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cyorg-trace-'));
  try {
    const tracePath = path.join(tmpDir, '.cyorg', 'vault', 'chunks', '01-kill-risk', 'trace.jsonl');

    recordSpan(tracePath, {
      ts: '2026-12-07T10:15:00Z',
      chunkId: '01-kill-risk',
      organ: 'cofounder',
      phase: 4,
      tool: 'write_file',
      status: 'error',
      error: 'transient failure',
      tokens: { input: 200, output: 100, cacheCreation: 50, cacheRead: 200 },
    });
    recordSpan(tracePath, {
      ts: '2026-12-07T10:15:10Z',
      chunkId: '01-kill-risk',
      organ: 'cos',
      phase: 5,
      tool: 'write_file',
      status: 'ok',
      tokens: { input: 100, output: 100, cacheCreation: 0, cacheRead: 100 },
    });
    recordSpan(tracePath, {
      ts: '2026-12-07T10:15:20Z',
      chunkId: '01-kill-risk',
      organ: 'specialist:permit',
      phase: 6,
      tool: 'run_command',
      status: 'error',
      error: 'test failed 1',
      tokens: { input: 300, output: 200, cacheCreation: 0, cacheRead: 300 },
    });
    recordSpan(tracePath, {
      ts: '2026-12-07T10:15:30Z',
      chunkId: '01-kill-risk',
      organ: 'executor',
      phase: 6,
      tool: 'run_command',
      status: 'error',
      error: 'test failed 2',
      tokens: { input: 400, output: 100, cacheCreation: 0, cacheRead: 400 },
    });

    // Verify canonical §5.3 JSONL fields written to disk
    const lines = fs.readFileSync(tracePath, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
    assert.equal(lines.length, 4);
    assert.equal(lines[0].ts, '2026-12-07T10:15:00Z');
    assert.equal(lines[0].chunkId, '01-kill-risk');
    assert.equal(lines[0].organ, 'cofounder');
    assert.equal(lines[0].phase, 4);
    assert.equal(lines[0].tool, 'write_file');
    assert.deepEqual(lines[0].tokens, { input: 200, output: 100, cacheCreation: 50, cacheRead: 200 });

    // Append a malformed partial line to ensure summarizeRun skips it safely
    fs.appendFileSync(tracePath, '{"ts":"broken-partial\n', 'utf8');

    const summary = summarizeRun(tracePath);
    assert.equal(summary.totalSteps, 4);
    assert.equal(summary.consecutiveErrors, 2); // Reset by step 2 'ok'
    assert.equal(summary.planningTokens, 500); // cofounder (300) + cos (200)
    assert.equal(summary.executionTokens, 1000); // specialist:permit (500) + executor (500)
    assert.equal(summary.planningOverheadRatio, 0.3333);
    assert.equal(summary.inputTokens, 1000);
    assert.equal(summary.outputTokens, 500);
    assert.equal(summary.cacheCreationTokens, 50);
    assert.equal(summary.cacheReadTokens, 1000);
    assert.equal(summary.cacheHitRate, 0.5); // 1000 / (1000 + 1000)
    assert.equal(summary.byOrgan.cofounder.steps, 1);
    assert.equal(summary.byOrgan['specialist:permit'].errors, 1);
    assert.equal(summary.byOrgan.executor.errors, 1);
    assert.equal(summary.errorsByTool.run_command, 2);

    const clampedSpan = recordSpan(tracePath, {
      organ: 'system',
      phase: 99,
      stepIdx: -3,
      durationMs: -5,
      tool: 'read_file',
      tokens: null,
      error: { code: 'EPIPE' },
    });
    assert.equal(clampedSpan.phase, null);
    assert.equal('stepIdx' in clampedSpan, false);
    assert.equal('durationMs' in clampedSpan, false);
    assert.deepEqual(clampedSpan.tokens, { input: 0, output: 0, cacheCreation: 0, cacheRead: 0 });
    assert.equal(clampedSpan.error, '{"code":"EPIPE"}');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('checkProseBill catches AGENTS, ORG_PRINCIPLES, SKILL.md description > 1024 chars, SKILL.md > 2500 tok, and .cyorg/hot bloat', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cyorg-bill-'));
  try {
    fs.mkdirSync(path.join(tmpDir, 'rules'), { recursive: true });
    fs.mkdirSync(path.join(tmpDir, 'core'), { recursive: true });
    fs.mkdirSync(path.join(tmpDir, 'skills', 'cyorg-bad-desc'), { recursive: true });
    fs.mkdirSync(path.join(tmpDir, 'skills', 'cyorg-bad-body'), { recursive: true });
    fs.mkdirSync(path.join(tmpDir, '.cyorg', 'hot'), { recursive: true });

    // Exactly 1500 tokens violates strictly < 1500 rule on rules/AGENTS.md
    fs.writeFileSync(path.join(tmpDir, 'rules', 'AGENTS.md'), 'X'.repeat(PROSE_BILL_LIMITS.agentsTokens * 4), 'utf8');
    // 601 tokens violates <= 600 rule on core/ORG_PRINCIPLES.md
    fs.writeFileSync(
      path.join(tmpDir, 'core', 'ORG_PRINCIPLES.md'),
      'P'.repeat(PROSE_BILL_LIMITS.principlesTokens * 4 + 4),
      'utf8'
    );

    // SKILL.md with description > 1024 chars (using YAML block scalar)
    fs.writeFileSync(
      path.join(tmpDir, 'skills', 'cyorg-bad-desc', 'SKILL.md'),
      `---\nname: cyorg-bad-desc\ndescription: >\n  ${'D'.repeat(PROSE_BILL_LIMITS.skillDescChars + 12)}\n---\n\n# Body\n`,
      'utf8'
    );

    // SKILL.md with body > 2500 tokens
    fs.writeFileSync(
      path.join(tmpDir, 'skills', 'cyorg-bad-body', 'SKILL.md'),
      `---\nname: cyorg-bad-body\ndescription: "Short valid description."\n---\n\n${'B'.repeat(PROSE_BILL_LIMITS.skillTokens * 4 + 40)}\n`,
      'utf8'
    );

    // .cyorg/hot/ > 2000 tokens
    fs.writeFileSync(
      path.join(tmpDir, '.cyorg', 'hot', 'REALITY_AND_STATE.md'),
      'H'.repeat(PROSE_BILL_LIMITS.hotIndexTokens * 4 + 20),
      'utf8'
    );

    const res = checkProseBill(tmpDir);
    assert.equal(res.ok, false);
    assert.equal(res.violations.length, 5);

    const files = res.violations.map((v) => v.file);
    assert.ok(files.includes('rules/AGENTS.md'));
    assert.ok(files.includes('core/ORG_PRINCIPLES.md'));
    assert.ok(files.includes('skills/cyorg-bad-desc/SKILL.md'));
    assert.ok(files.includes('skills/cyorg-bad-body/SKILL.md'));
    assert.ok(files.includes('.cyorg/hot/'));

    // Also reject YAML frontmatter in rules/AGENTS.md and missing frontmatter / missing description in SKILL.md
    const fmFixture = path.join(tmpDir, 'fm-fixture');
    fs.mkdirSync(path.join(fmFixture, 'rules'), { recursive: true });
    fs.mkdirSync(path.join(fmFixture, 'skills', 'no-fm'), { recursive: true });
    fs.mkdirSync(path.join(fmFixture, 'skills', 'empty-desc'), { recursive: true });
    fs.mkdirSync(path.join(fmFixture, 'skills', 'missing-desc'), { recursive: true });

    fs.writeFileSync(path.join(fmFixture, 'rules', 'AGENTS.md'), '---\ntitle: invalid\n---\n# Kernel\n', 'utf8');
    fs.writeFileSync(path.join(fmFixture, 'skills', 'no-fm', 'SKILL.md'), '# Missing frontmatter\n', 'utf8');
    fs.writeFileSync(
      path.join(fmFixture, 'skills', 'empty-desc', 'SKILL.md'),
      '---\nname: empty-desc\ndescription: "   "\n---\n# Empty desc\n',
      'utf8'
    );
    fs.writeFileSync(
      path.join(fmFixture, 'skills', 'missing-desc', 'SKILL.md'),
      '---\nname: missing-desc\n---\n# Missing desc\n',
      'utf8'
    );

    const fmRes = checkProseBill(fmFixture);
    assert.equal(fmRes.ok, false);
    assert.equal(fmRes.violations.length, 4);
    assert.ok(fmRes.violations.some((v) => v.file === 'rules/AGENTS.md' && /frontmatter/i.test(v.reason)));
    assert.ok(fmRes.violations.some((v) => v.file === 'skills/no-fm/SKILL.md' && /frontmatter/i.test(v.reason)));
    assert.ok(fmRes.violations.some((v) => v.file === 'skills/empty-desc/SKILL.md' && /description/i.test(v.reason)));
    assert.ok(fmRes.violations.some((v) => v.file === 'skills/missing-desc/SKILL.md' && /description/i.test(v.reason)));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('core/schemas/*.json validate real founder-config, chunk-state, and live recordSpan() JSONL lines', () => {
  const founderSchema = JSON.parse(
    fs.readFileSync(path.join(REPO_ROOT, 'core', 'schemas', 'founder-config.schema.json'), 'utf8')
  );
  const chunkSchema = JSON.parse(
    fs.readFileSync(path.join(REPO_ROOT, 'core', 'schemas', 'chunk-state.schema.json'), 'utf8')
  );
  const spanSchema = JSON.parse(
    fs.readFileSync(path.join(REPO_ROOT, 'core', 'schemas', 'otel-span.schema.json'), 'utf8')
  );

  const validFounderConfig = {
    schemaVersion: '1.0.0',
    founder: { name: 'Justin', briefStyle: 'concise-executive', pushbackBluntness: 'direct' },
    budget: { posture: 'balanced', requireApprovalForExternalSpend: true, maxCoalitionSize: 5, maxStopRetries: 2 },
    domains: { software: { competence: 'blind_spot', defaultGear: 'autonomous_exec' } },
    permissions: {
      fileDelete: 'force_ask',
      gitPush: 'allow',
      gitForcePush: 'force_ask',
      toolOrMcpInstall: 'force_ask',
      externalSpend: 'force_ask',
      constitutionEdit: 'force_ask',
    },
  };
  assert.deepEqual(validateAgainstSchema(validFounderConfig, founderSchema), []);
  assert.ok(
    validateAgainstSchema({ ...validFounderConfig, budget: { ...validFounderConfig.budget, maxCoalitionSize: 9 } }, founderSchema).length > 0
  );

  const validChunkState = {
    schemaVersion: '1.0.0',
    chunkId: '01-kill-risk',
    compressionMode: 'major',
    activePhase: 6,
    status: 'IN_PROGRESS',
    blindSpotExecution: true,
    coalition: [{ role: 'Backend Engineer', gear: 'autonomous_exec', orthogonalScope: 'src/' }],
    requiresAudit: true,
    auditVerdict: 'PENDING',
    attemptCount: 0,
    consecutiveErrorCount: 0,
  };
  assert.deepEqual(validateAgainstSchema(validChunkState, chunkSchema), []);
  assert.ok(validateAgainstSchema({ ...validChunkState, attemptCount: 4 }, chunkSchema).length > 0);

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cyorg-schema-span-'));
  try {
    const tracePath = path.join(tmpDir, 'trace.jsonl');
    recordSpan(tracePath, {
      ts: '2026-12-07T12:00:00Z',
      chunkId: '01-kill-risk',
      organ: 'executor',
      phase: 6,
      tool: 'run_command',
      status: 'ok',
      durationMs: 42,
      tokens: { input: 120, output: 30, cacheCreation: 0, cacheRead: 90 },
    });
    recordSpan(tracePath, {
      ts: '2026-12-07T12:00:05Z',
      chunkId: '01-kill-risk',
      organ: 'auditor',
      phase: 7,
      tool: 'read_file',
      status: 'error',
      error: 'ENOENT',
      durationMs: 12,
      tokens: { input: 50, output: 10, cacheCreation: 0, cacheRead: 0 },
    });

    const lines = fs.readFileSync(tracePath, 'utf8').trim().split(/\r?\n/);
    assert.equal(lines.length, 2);
    for (const line of lines) {
      const parsed = JSON.parse(line);
      assert.deepEqual(validateAgainstSchema(parsed, spanSchema), []);
    }
    assert.ok(
      validateAgainstSchema({ ...JSON.parse(lines[0]), phase: 9 }, spanSchema).length > 0
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
