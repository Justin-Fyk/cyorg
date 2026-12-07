import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { CONTRACT_SECTIONS } from '../core/lib/gates.mjs';
import { checkProseBill } from '../core/lib/telemetry.mjs';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('CI prose-bill ceilings pass on rules/AGENTS.md and core/ORG_PRINCIPLES.md', () => {
  const bill = checkProseBill(REPO_ROOT);
  assert.equal(bill.ok, true, `Prose bill exceeded: ${JSON.stringify(bill.violations)}`);
  assert.ok(bill.report.agents && bill.report.agents.tokens < 1500);
  assert.ok(bill.report.principles && bill.report.principles.tokens <= 600);

  const agentsText = fs.readFileSync(path.join(REPO_ROOT, 'rules', 'AGENTS.md'), 'utf8');
  assert.equal(agentsText.trimStart().startsWith('---'), false, 'rules/AGENTS.md must not include YAML frontmatter');
});

test('all manifests, schemas, and hooks.json parse cleanly and point to real targets', () => {
  const jsonPaths = [
    'package.json',
    'plugin.json',
    '.antigravity-plugin/plugin.json',
    '.claude-plugin/plugin.json',
    '.cursor-plugin/plugin.json',
    '.codex-plugin/plugin.json',
    'hooks.json',
    'core/schemas/founder-config.schema.json',
    'core/schemas/chunk-state.schema.json',
    'core/schemas/otel-span.schema.json',
  ];

  for (const rel of jsonPaths) {
    const abs = path.join(REPO_ROOT, rel);
    assert.equal(fs.existsSync(abs), true, `Missing JSON file: ${rel}`);
    JSON.parse(fs.readFileSync(abs, 'utf8'));
  }

  const hooksCfg = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'hooks.json'), 'utf8'));
  const group = hooksCfg['cyorg-lifecycle'];
  assert.ok(group, 'Missing top-level cyorg-lifecycle group in hooks.json');

  // SessionStart and Stop must be flat arrays of handlers (no matcher)
  for (const flatEvent of ['SessionStart', 'Stop']) {
    assert.ok(Array.isArray(group[flatEvent]), `${flatEvent} must be an array`);
    for (const handler of group[flatEvent]) {
      assert.equal(handler.matcher, undefined, `${flatEvent} handlers must not use matcher wrapper`);
      const match = /^node\s+\.\/(hooks\/[^\s]+\.mjs)$/.exec(handler.command || '');
      assert.ok(match, `Invalid hook command in ${flatEvent}: ${handler.command}`);
      assert.equal(fs.existsSync(path.join(REPO_ROOT, match[1])), true);
    }
  }

  // PreToolUse and PostToolUse use matcher + hooks array
  for (const matchedEvent of ['PreToolUse', 'PostToolUse']) {
    assert.ok(Array.isArray(group[matchedEvent]), `${matchedEvent} must be an array`);
    for (const entry of group[matchedEvent]) {
      assert.equal(typeof entry.matcher, 'string');
      assert.ok(Array.isArray(entry.hooks));
      for (const handler of entry.hooks) {
        const match = /^node\s+\.\/(hooks\/[^\s]+\.mjs)$/.exec(handler.command || '');
        assert.ok(match, `Invalid hook command in ${matchedEvent}: ${handler.command}`);
        assert.equal(fs.existsSync(path.join(REPO_ROOT, match[1])), true);
      }
    }
  }
});

test('all 6 core/contracts/*.md files match CONTRACT_SECTIONS headings', () => {
  for (const [contractType, requiredHeadings] of Object.entries(CONTRACT_SECTIONS)) {
    const filePath = path.join(REPO_ROOT, 'core', 'contracts', `${contractType}.md`);
    assert.equal(fs.existsSync(filePath), true, `Missing contract file: ${contractType}.md`);
    const content = fs.readFileSync(filePath, 'utf8');
    for (const heading of requiredHeadings) {
      assert.match(content, new RegExp(`^## ${heading.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*$`, 'm'));
    }
  }
});
