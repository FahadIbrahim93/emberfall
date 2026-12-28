import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const SCRIPT = fileURLToPath(new URL('./release.mjs', import.meta.url));

const INDEX = `<!doctype html>
<!-- EMBERFALL v4.32.0 — zero-build orbital -->
<span>EMBERFALL v4.32.0</span>
<script>
const NOTES = [
  {
    v: '4.32.0',
    items: ['note']
  },
];
if (NOTES[0].v === '4.32.0') {}
</script>
`;
const README = `# test

Current release: **v4.32.0** (2026-11-16). See [what's new](#whats-new-in-v4320).

## What's new in v4.32.0 — "One Simulation"

text
`;
const SW = `const CACHE = 'emberfall-v4.69';\n`;

function fixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'emberfall-release-'));
  fs.mkdirSync(path.join(root, 'tools'));
  fs.copyFileSync(SCRIPT, path.join(root, 'tools', 'release.mjs'));
  fs.writeFileSync(path.join(root, 'index.html'), INDEX);
  fs.writeFileSync(path.join(root, 'README.md'), README);
  fs.writeFileSync(path.join(root, 'sw.js'), SW);
  return root;
}

function run(root, args) {
  return spawnSync(process.execPath, ['tools/release.mjs', ...args], { cwd: root, encoding: 'utf8' });
}

function snapshot(root) {
  return ['index.html', 'README.md', 'sw.js'].map(name => fs.readFileSync(path.join(root, name), 'utf8'));
}

test('release stamp rejects malformed versions and leaves every file untouched', () => {
  for (const version of ['foo4.16.0', '4.16.0x', 'v4.16.0', '4.16']) {
    const root = fixture();
    const before = snapshot(root);
    const r = run(root, ['stamp', version, 'Glass', 'A note']);
    assert.notEqual(r.status, 0, `version ${version} was accepted`);
    assert.match(r.stderr, /version must look like/);
    assert.deepEqual(snapshot(root), before);
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('release stamp rejects markup and newlines in the codename or note', () => {
  for (const args of [['4.33.0', 'Bad "name"', 'A note'], ['4.33.0', 'Glass', 'A <b>note</b>'], ['4.33.0', 'Glass', 'line\nbreak']]) {
    const root = fixture();
    const before = snapshot(root);
    const r = run(root, ['stamp', ...args]);
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /must be plain prose/);
    assert.deepEqual(snapshot(root), before);
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('release stamp rejects JavaScript escapes that would become markup', () => {
  const escaped = '\\u003csvg onload=alert(1)\\u003e';
  for (const args of [['4.33.0', 'Glass', escaped], ['4.33.0', escaped, 'A note']]) {
    const root = fixture();
    const before = snapshot(root);
    const r = run(root, ['stamp', ...args]);
    assert.notEqual(r.status, 0, 'escaped markup was accepted');
    assert.match(r.stderr, /must be plain prose/);
    assert.deepEqual(snapshot(root), before);
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('release stamp refuses to go backwards or repeat the current version', () => {
  for (const version of ['4.32.0', '4.31.9', '4.9.0', '3.99.99']) {
    const root = fixture();
    const before = snapshot(root);
    const r = run(root, ['stamp', version, 'Glass', 'A note']);
    assert.notEqual(r.status, 0, `version ${version} was accepted over v4.32.0`);
    assert.match(r.stderr, /must be newer than the current release v4\.32\.0/);
    assert.deepEqual(snapshot(root), before);
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('release stamp accepts the next patch, minor and major versions', () => {
  for (const version of ['4.32.1', '4.33.0', '5.0.0']) {
    const root = fixture();
    const r = run(root, ['stamp', version, 'Glass', 'A calm release']);
    assert.equal(r.status, 0, r.stderr + r.stdout);
    assert.match(fs.readFileSync(path.join(root, 'index.html'), 'utf8'), new RegExp('<span>EMBERFALL v' + version.replace(/\./g, '\\.') + '</span>'));
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('renderNotes keeps existing bold changelog markup and entities', () => {
  const index = fs.readFileSync(fileURLToPath(new URL('../index.html', import.meta.url)), 'utf8');
  const notes = index.match(/const NOTES = \[([\s\S]*?)\n\];/);
  assert.ok(notes, 'NOTES array is missing');
  assert.match(notes[1], /<b>/);
  assert.match(notes[1], /&#39;|&apos;/);
  const render = index.match(/function renderNotes\(\) \{[\s\S]*?\n\}/);
  assert.ok(render, 'renderNotes() is missing');
  assert.match(render[0], /noteHtml\(esc\(it\)\)/);
  assert.doesNotMatch(render[0], /\+ esc\(it\) \+/);
  assert.doesNotMatch(render[0], /\+ it \+/);

  const escSrc = index.match(/function esc\(s\) \{[\s\S]*?\n\}/);
  const noteSrc = index.match(/function noteHtml\(escaped\) \{[\s\S]*?\n\}/);
  assert.ok(escSrc && noteSrc, 'esc() or noteHtml() is missing');
  const noteHtml = new Function(escSrc[0] + '\n' + noteSrc[0] + '\nreturn noteHtml;')();
  const esc = new Function(escSrc[0] + '\nreturn esc;')();

  const bold = '<b>Pinned boots stay pinned</b> — the operator&apos;s intent and the world&#39;s key.';
  const rendered = noteHtml(esc(bold));
  assert.match(rendered, /<b>Pinned boots stay pinned<\/b>/);
  assert.doesNotMatch(rendered, /&lt;b&gt;/);
  assert.match(rendered, /operator&apos;s/);
  assert.match(rendered, /world&#39;s/);
  assert.doesNotMatch(rendered, /&amp;apos;|&amp;#39;/);

  const decodedEscape = '\u003csvg onload=alert(1)\u003e';
  const blocked = noteHtml(esc(decodedEscape));
  assert.equal(blocked, '&lt;svg onload=alert(1)&gt;');
  assert.doesNotMatch(blocked, /<svg/i);
});

test('release stamp bumps every site and the audit passes afterwards', () => {
  const root = fixture();
  const r = run(root, ['stamp', '4.33.0', 'Glass', 'A calm release']);
  assert.equal(r.status, 0, r.stderr + r.stdout);
  const index = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.match(index, /<span>EMBERFALL v4\.33\.0<\/span>/);
  assert.match(index, /EMBERFALL v4\.33\.0 — zero-build orbital/);
  assert.match(index, /v: '4\.33\.0'/);
  assert.match(index, /NOTES\[0\]\.v === '4\.33\.0'/);
  assert.match(fs.readFileSync(path.join(root, 'sw.js'), 'utf8'), /emberfall-v4\.70/);
  const readme = fs.readFileSync(path.join(root, 'README.md'), 'utf8');
  assert.match(readme, /Current release: \*\*v4\.33\.0\*\*/);
  assert.match(readme, /## What's new in v4\.33\.0 — "Glass"/);
  const audit = run(root, ['audit']);
  assert.equal(audit.status, 0, audit.stderr);
  fs.rmSync(root, { recursive: true, force: true });
});
