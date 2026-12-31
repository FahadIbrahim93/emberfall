/* stats-badge-wiring.test.mjs — the living badge's wiring, proved, not assumed.

   tools/stats-snapshot.mjs has promised two things since it landed: "a
   scheduled GitHub Action commits the file when it changes" and "shields.io's
   dynamic-json badge renders it on the README". Neither existed, so the file
   kept its 2026-09-30 reading (0 pilots, 0 runs) while the public mirror held
   real numbers, and nothing failed: a missing schedule and a missing badge are
   absent, not red. These tests make the absence red.

   stats-snapshot.test.mjs covers the tool itself (timeouts, staleness). */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import { checkWorkflow } from './check-actions.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const WORKFLOW = '.github/workflows/stats.yml';
const read = file => fs.readFileSync(path.join(ROOT, file), 'utf8');

function workflowSource() {
  assert.ok(fs.existsSync(path.join(ROOT, WORKFLOW)),
    `${WORKFLOW} is missing — nothing refreshes docs/stats.json`);
  return read(WORKFLOW);
}

/* every step's run text, all jobs flattened */
function runText(doc) {
  return Object.values(doc.jobs || {})
    .flatMap(job => job.steps || [])
    .map(step => String(step.run || '')).join('\n');
}

test('a scheduled workflow refreshes the snapshot on main', () => {
  const source = workflowSource();
  /* repo policy: every action pinned to a full commit SHA */
  assert.deepEqual(checkWorkflow(source, WORKFLOW), []);
  const doc = parse(source);
  const on = doc.on || doc.true;   /* YAML 1.1 parsers read `on` as true */
  assert.ok(on && on.schedule, 'no schedule: the snapshot never refreshes by itself');
  assert.equal(on.schedule.length, 1);
  assert.match(on.schedule[0].cron, /^[\d*/,\- ]+$/);
  /* a bare `workflow_dispatch:` parses to null, so test the key, not the value */
  assert.ok('workflow_dispatch' in on, 'a manual run must be possible after a merge');
  assert.equal(doc.permissions && doc.permissions.contents, 'write',
    'the commit step needs contents: write');
  assert.ok(doc.concurrency, 'overlapping runs must not fight over the file');
  const runs = runText(doc);
  assert.match(runs, /node tools\/stats-snapshot\.mjs/);
  /* commit only when the read changed something, then push */
  assert.match(runs, /git diff --quiet/);
  assert.match(runs, /docs\/stats\.json/);
  assert.match(runs, /git push/);
  /* a pull request must never trigger a push back to the branch */
  assert.ok(!on.pull_request, 'the stats job must not run on pull requests');
});

test('the README shows the snapshot through a shields dynamic badge', () => {
  const readme = read('README.md');
  const badge = readme.match(/https:\/\/img\.shields\.io\/badge\/dynamic\/json\?[^)\s]*/);
  assert.ok(badge, 'the README has no dynamic-json badge for docs/stats.json');
  const target = decodeURIComponent(badge[0]);
  assert.match(target, /raw\.githubusercontent\.com\/FahadIbrahim93\/emberfall\/main\/docs\/stats\.json/);
  assert.match(target, /query=\$\.pilots/);
});

test('docs/stats.json keeps the shape the badge and the tool agree on', () => {
  const doc = JSON.parse(read('docs/stats.json'));
  for (const key of ['pilots', 'runs', 'topScore']) {
    assert.equal(typeof doc[key], 'number', `${key} must be a number`);
    assert.ok(Number.isInteger(doc[key]) && doc[key] >= 0, `${key} must be a whole count`);
  }
  assert.ok(!Number.isNaN(Date.parse(doc.asOf)), 'asOf must be a timestamp');
});
