/* deadscan-xss.test.mjs — the innerHTML gate's own test.
   The gate it replaced passed any sink with esc( somewhere in the expression,
   so the board's raw wave and the tour wall's raw record reached innerHTML
   from a pasted save code while deadscan printed clean. Each fixture below
   is the real sink text from js/net.js before and after the fix; the repo
   copy cases run deadscan itself in a throwaway dir (the real tree is never
   written to). */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const { auditExpression, auditSource } = require('./xss-audit.js');

const BOARD_BEFORE = `list.map((r, i) => {
    const h = HULLS.find(x => x.id === r.k);
    return '<div class="row' + (mine ? ' me' : '') + '">' +
      '<span class="rk">' + pad2(i + 1) + '</span>' +
      '<span class="nm">' + dot + (mine ? star : '') + esc(r.n).slice(0, 12) + (h ? ' · ' + esc(h.name) : '') + (r.f ? fitChip(r.f) : '') + '</span>' +
      '<span class="sc">' + padN(r.s, 7) + '</span>' +
      '<span class="wv">W' + pad2(r.w || 1) + '</span></div>';
  }).join('')`;
const BOARD_AFTER = BOARD_BEFORE.replace('pad2(r.w || 1)', 'pad2(Math.max(1, Math.trunc(+r.w) || 1))');

const TOUR_BEFORE = `'<b>' + esc(s.name) + '</b><span>' +
        (sealed ? 'sealed · wave ' + ((META.tourRecords || {})['w' + i] || s.waves) : 'unsealed') + '</span>'`;
const TOUR_AFTER = TOUR_BEFORE.replace("((META.tourRecords || {})['w' + i] || s.waves)",
  "(Math.trunc(+(META.tourRecords || {})['w' + i]) || s.waves)");

const SKY_BEFORE = `rows.map(e => {
    const kind = KIND[e.k] || KIND.comet;
    return '<span class="nm">' + esc(e.m) + ' W' + pad2(e.w) + '</span>';
  }).join('')`;

test('the real board sink fails before the fix and passes after', () => {
  assert.deepEqual(auditExpression(BOARD_BEFORE), ['pad2(r.w||1)']);
  assert.deepEqual(auditExpression(BOARD_AFTER), []);
});

test('the real tour-wall sink fails before the fix and passes after', () => {
  assert.deepEqual(auditExpression(TOUR_BEFORE), ["(META.tourRecords||{})['w'+i]", 's.waves']);
  assert.deepEqual(auditExpression(TOUR_AFTER), ['s.waves'], 'only the repo constant remains, for the allowlist');
});

test('a raw field beside an escaped one is a finding (the old whole-expression bypass)', () => {
  assert.deepEqual(auditExpression(`'<b>' + esc(r.n) + '</b>' + r.w`), ['r.w']);
  assert.deepEqual(auditExpression(SKY_BEFORE), ['pad2(e.w)']);
});

test('a raw value on a ternary arm, an || fallback or the bare sink value is a finding', () => {
  assert.deepEqual(auditExpression(`ok ? '<i>' + n + '</i>' : r.label`), ['r.label']);
  assert.deepEqual(auditExpression(`'<b>' + (r.title || 'none') + '</b>'`), ['r.title']);
  assert.deepEqual(auditExpression(`row.html`), ['row.html']);
  assert.deepEqual(auditExpression('`<b>${r.n}</b>`'), ['`<b>${r.n}</b>`']);
});

test('escaped, numeric and constant operands pass', () => {
  for (const expr of [
    `'<b>' + esc('M' + t.lvl + ' · ' + t.name) + '</b>'`,
    `'<i style="width:' + Math.round(c.prog[i] / x.target * 100) + '%"></i>'`,
    `'<p>' + fmt(w.prog) + ' / ' + fmt(wo.target) + '</p>'`,
    `'<span>' + done + ' of ' + FEATS.length + ' earned</span>'`,
    `'<span class="rk">' + (Math.trunc(+all.place) || '—') + '</span>'`,
    `bits.length ? esc(label) + ': ' + parts : ''`,
    `''`,
  ]) assert.deepEqual(auditExpression(expr), [], expr);
});

test('trusted markup helpers have their return values audited', () => {
  const src = `const rowHtml = (r2, i) => {
      const place = Number.isFinite(+r2.place) ? Math.trunc(+r2.place) : (i + 1);
      return '<span class="rk">' + r2.place + '</span>';
    };`;
  assert.deepEqual(auditSource(src, 'js/x.js'), ['js/x.js:1 (rowHtml): unescaped operand `r2.place`']);
  assert.deepEqual(auditSource(src.replace("+ r2.place +", "+ place +"), 'js/x.js'), []);
});

function fixture(mutate) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'deadscan-xss-'));
  for (const f of ['index.html', 'check.sh', '.vercelignore']) fs.copyFileSync(path.join(ROOT, f), path.join(dir, f));
  fs.cpSync(path.join(ROOT, 'js'), path.join(dir, 'js'), { recursive: true });
  if (mutate) mutate(dir);
  const r = spawnSync(process.execPath, [path.join(ROOT, 'deadscan.js'), '--check'], { cwd: dir, encoding: 'utf8' });
  fs.rmSync(dir, { recursive: true, force: true });
  return r;
}
function edit(dir, file, from, to) {
  const p = path.join(dir, file), s = fs.readFileSync(p, 'utf8');
  assert.ok(s.includes(from), file + ' no longer contains the fixture anchor: ' + from);
  fs.writeFileSync(p, s.replace(from, to));
}

test('deadscan --check is clean on the shipped tree', () => {
  const r = fixture();
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /xss\+exposure audited/);
});

test('deadscan --check goes red when the board wave sink is reverted', () => {
  const r = fixture(dir => edit(dir, 'js/net.js', 'pad2(Math.max(1, Math.trunc(+r.w) || 1))', 'pad2(r.w || 1)'));
  assert.equal(r.status, 1);
  assert.match(r.stderr, /XSS SINKS: js\/net\.js:\d+: unescaped operand `pad2\(r\.w\|\|1\)`/);
});

test('deadscan --check goes red when an allowlist entry stops matching', () => {
  const r = fixture(dir => edit(dir, 'js/hangar.js', `'<i class="' + t.cls + '">`, `'<i class="' + esc(t.cls) + '">`));
  assert.equal(r.status, 1);
  assert.match(r.stderr, /stale XSS_ALLOW entry js\/hangar\.js t\.cls/);
});
