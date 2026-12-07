import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { CONTRACT_SECTIONS } from '../core/lib/gates.mjs';
import { PROSE_BILL_LIMITS, checkProseBill } from '../core/lib/telemetry.mjs';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const EXPECTED_SKILLS = ['cyorg-init', 'cyorg-run', 'cyorg-hr', 'cyorg-ops', 'cyorg-audit'];

function parseSkillFrontmatter(markdown) {
  const normalized = String(markdown || '').replace(/\r\n/g, '\n');
  const match = /^---\n([\s\S]*?)\n---(?:\n|$)/.exec(normalized);
  if (!match) return null;

  const lines = match[1].split('\n');
  const data = {};

  for (let i = 0; i < lines.length; i += 1) {
    const kv = /^([a-zA-Z0-9_-]+):\s*(.*)$/.exec(lines[i]);
    if (!kv) continue;
    const key = kv[1];
    const rawVal = kv[2].trim();

    if (/^[|>][-+]?$/.test(rawVal)) {
      const block = [];
      for (let j = i + 1; j < lines.length; j += 1) {
        if (/^[ \t]+/.test(lines[j]) || lines[j].trim() === '') {
          block.push(lines[j].trim());
          i = j;
        } else {
          break;
        }
      }
      data[key] = block.join(' ').trim();
    } else if (
      (rawVal.startsWith('"') && rawVal.endsWith('"') && rawVal.length >= 2) ||
      (rawVal.startsWith("'") && rawVal.endsWith("'") && rawVal.length >= 2)
    ) {
      data[key] = rawVal.slice(1, -1);
    } else {
      const multi = [rawVal];
      for (let j = i + 1; j < lines.length; j += 1) {
        if (/^[ \t]+\S/.test(lines[j])) {
          multi.push(lines[j].trim());
          i = j;
        } else {
          break;
        }
      }
      data[key] = multi.filter(Boolean).join(' ');
    }
  }
  return data;
}

function extractRelativeMarkdownLinks(markdown) {
  const withoutFences = String(markdown || '').replace(/```[\s\S]*?```/g, '');
  const withoutInlineCode = withoutFences.replace(/`[^`\n]+`/g, '');
  const linkRegex = /!?\[[^\]]*\]\(([^)]+)\)/g;
  const targets = [];

  let match;
  while ((match = linkRegex.exec(withoutInlineCode)) !== null) {
    let rawTarget = match[1].trim();
    if (rawTarget.startsWith('<') && rawTarget.endsWith('>')) {
      rawTarget = rawTarget.slice(1, -1).trim();
    }
    rawTarget = rawTarget.split(/\s+/)[0];
    if (
      !rawTarget ||
      rawTarget.startsWith('#') ||
      /^(https?:|mailto:|file:|data:|~\/)/i.test(rawTarget)
    ) {
      continue;
    }
    const cleanTarget = rawTarget.split('#')[0].split('?')[0];
    if (cleanTarget) {
      targets.push(cleanTarget);
    }
  }
  return targets;
}

test('CI prose-bill ceilings pass on rules/AGENTS.md, core/ORG_PRINCIPLES.md, and all 5 skills', () => {
  const bill = checkProseBill(REPO_ROOT);
  assert.equal(bill.ok, true, `Prose bill exceeded: ${JSON.stringify(bill.violations)}`);
  assert.ok(bill.report.agents && bill.report.agents.tokens < PROSE_BILL_LIMITS.agentsTokens);
  assert.ok(bill.report.principles && bill.report.principles.tokens <= PROSE_BILL_LIMITS.principlesTokens);

  const agentsText = fs.readFileSync(path.join(REPO_ROOT, 'rules', 'AGENTS.md'), 'utf8');
  assert.equal(agentsText.trimStart().startsWith('---'), false, 'rules/AGENTS.md must not include YAML frontmatter');

  for (const skillName of EXPECTED_SKILLS) {
    const skillPath = path.join(REPO_ROOT, 'skills', skillName, 'SKILL.md');
    assert.equal(fs.existsSync(skillPath), true, `Missing skill file: skills/${skillName}/SKILL.md`);

    const content = fs.readFileSync(skillPath, 'utf8');
    const fm = parseSkillFrontmatter(content);
    assert.ok(fm, `skills/${skillName}/SKILL.md must contain valid YAML frontmatter`);
    assert.equal(fm.name, skillName, `Frontmatter name must match folder "${skillName}"`);
    assert.ok(
      typeof fm.description === 'string' && fm.description.trim().length > 0,
      `skills/${skillName}/SKILL.md requires non-empty description`
    );
    assert.ok(
      fm.description.length <= PROSE_BILL_LIMITS.skillDescChars,
      `skills/${skillName}/SKILL.md description (${fm.description.length} chars) exceeds ${PROSE_BILL_LIMITS.skillDescChars}`
    );

    const skillEntry = bill.report.skills.find((s) => s.file === `skills/${skillName}/SKILL.md`);
    assert.ok(skillEntry, `Missing checkProseBill report entry for skills/${skillName}/SKILL.md`);
    assert.ok(
      skillEntry.tokens <= PROSE_BILL_LIMITS.skillTokens,
      `skills/${skillName}/SKILL.md (${skillEntry.tokens} tokens) exceeds ${PROSE_BILL_LIMITS.skillTokens}`
    );

    const relativeLinks = extractRelativeMarkdownLinks(content);
    for (const relTarget of relativeLinks) {
      const resolved = path.resolve(path.dirname(skillPath), relTarget);
      assert.equal(
        fs.existsSync(resolved),
        true,
        `Broken relative markdown link in skills/${skillName}/SKILL.md: "${relTarget}" -> ${resolved}`
      );
    }
  }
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

  for (const manifestRel of [
    'plugin.json',
    '.antigravity-plugin/plugin.json',
    '.claude-plugin/plugin.json',
    '.cursor-plugin/plugin.json',
    '.codex-plugin/plugin.json',
  ]) {
    const manifest = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, manifestRel), 'utf8'));
    assert.equal(manifest.name, 'cyorg', `${manifestRel} name must be "cyorg"`);
    if (manifest.skills) {
      assert.equal(fs.existsSync(path.resolve(REPO_ROOT, manifest.skills)), true, `${manifestRel} skills path missing`);
    }
    if (manifest.rules) {
      assert.equal(fs.existsSync(path.resolve(REPO_ROOT, manifest.rules)), true, `${manifestRel} rules path missing`);
    }
    if (manifest.hooks) {
      assert.equal(fs.existsSync(path.resolve(REPO_ROOT, manifest.hooks)), true, `${manifestRel} hooks path missing`);
    }
  }

  const hooksCfg = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'hooks.json'), 'utf8'));
  const group = hooksCfg['cyorg-lifecycle'];
  assert.ok(group, 'Missing top-level cyorg-lifecycle group in hooks.json');

  for (const flatEvent of ['SessionStart', 'Stop']) {
    assert.ok(Array.isArray(group[flatEvent]), `${flatEvent} must be an array`);
    for (const handler of group[flatEvent]) {
      assert.equal(handler.matcher, undefined, `${flatEvent} handlers must not use matcher wrapper`);
      const match = /^node\s+\.\/(hooks\/[^\s]+\.mjs)$/.exec(handler.command || '');
      assert.ok(match, `Invalid hook command in ${flatEvent}: ${handler.command}`);
      assert.equal(fs.existsSync(path.join(REPO_ROOT, match[1])), true);
    }
  }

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

test('all 6 core/contracts/*.md files match CONTRACT_SECTIONS headings and core/templates/*.md exist', () => {
  for (const [contractType, requiredHeadings] of Object.entries(CONTRACT_SECTIONS)) {
    const filePath = path.join(REPO_ROOT, 'core', 'contracts', `${contractType}.md`);
    assert.equal(fs.existsSync(filePath), true, `Missing contract file: ${contractType}.md`);
    const content = fs.readFileSync(filePath, 'utf8');
    for (const heading of requiredHeadings) {
      assert.match(content, new RegExp(`^## ${heading.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*$`, 'm'));
    }
  }

  for (const templateName of ['ADR.md', 'MASK_CHARTER.md', 'STANDARD_CARD.md']) {
    assert.equal(
      fs.existsSync(path.join(REPO_ROOT, 'core', 'templates', templateName)),
      true,
      `Missing template file: core/templates/${templateName}`
    );
  }
});

function collectMarkdownFiles(dirPath) {
  if (!fs.existsSync(dirPath)) return [];
  const results = [];
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectMarkdownFiles(full));
    } else if (entry.isFile() && entry.name.endsWith('.md')) {
      results.push(full);
    }
  }
  return results;
}

test('all relative markdown links across README.md, docs/, rules/, core/, and skills/ resolve on disk', () => {
  const markdownFiles = [
    path.join(REPO_ROOT, 'README.md'),
    ...collectMarkdownFiles(path.join(REPO_ROOT, 'docs')),
    ...collectMarkdownFiles(path.join(REPO_ROOT, 'rules')),
    ...collectMarkdownFiles(path.join(REPO_ROOT, 'core')),
    ...collectMarkdownFiles(path.join(REPO_ROOT, 'skills')),
  ];

  assert.ok(markdownFiles.length >= 15);
  for (const mdPath of markdownFiles) {
    assert.equal(fs.existsSync(mdPath), true, `Missing markdown target: ${mdPath}`);
    const content = fs.readFileSync(mdPath, 'utf8');
    for (const relTarget of extractRelativeMarkdownLinks(content)) {
      const resolved = path.resolve(path.dirname(mdPath), relTarget);
      assert.equal(
        fs.existsSync(resolved),
        true,
        `Broken relative markdown link in ${path.relative(REPO_ROOT, mdPath)}: "${relTarget}" -> ${resolved}`
      );
    }
  }
});
