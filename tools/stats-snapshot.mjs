#!/usr/bin/env node
/* ═══════════════════════════════════════════════════════════════════════
   stats-snapshot.mjs — the README's living badge, keyless.

   Reads the PUBLIC deck totals from the Supabase mirror through the
   PUBLISHABLE key (safe by design: RLS grants anon read-only) and writes
   docs/stats.json so shields.io's dynamic-json badge can render it.

   No secrets: the URL and key below are the public ones (ADR 0001 —
   the world may read; no one may write).

     node tools/stats-snapshot.mjs            # refresh docs/stats.json
     node tools/stats-snapshot.mjs --check    # exit 1 if it would change (CI drift gate)

   A stalled mirror must not hang the run: the read gives up after
   STATS_SNAPSHOT_TIMEOUT_MS (default 15000).
   ═══════════════════════════════════════════════════════════════════════ */
'use strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(__dirname, '..', 'docs', 'stats.json');
const URL_ = (process.env.SUPABASE_URL || 'https://rgmbexmodebegllahotc.supabase.co').replace(/\/$/, '');
const KEY = process.env.SUPABASE_ANON_KEY || 'sb_publishable_AXsBx7XpoUMLPVTyb4Rkhg_EDt_gB1Y';
const TIMEOUT_MS = Math.max(1, Number(process.env.STATS_SNAPSHOT_TIMEOUT_MS) || 15000);

const ctl = new AbortController();
const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
let res, rows;
try {
  /* Keep the abort deadline active until the body is consumed. fetch()
     resolves when headers arrive; a mirror that stalls mid-body would
     otherwise hang on res.json() after the timer was already cleared. */
  res = await fetch(`${URL_}/rest/v1/deck_stats?select=pilots,runs,top_score,updated_at`, {
    headers: { apikey: KEY }, signal: ctl.signal
  });
  if (!res.ok) {
    console.error(`stats-snapshot: mirror read failed ${res.status}`);
    process.exit(1);
  }
  rows = await res.json();
} catch (e) {
  console.error(ctl.signal.aborted
    ? `stats-snapshot: mirror read timed out after ${TIMEOUT_MS} ms`
    : `stats-snapshot: mirror read failed (${String(e && e.message || e).slice(0, 120)})`);
  process.exit(1);
} finally {
  clearTimeout(timer);
}
if (!Array.isArray(rows) || !rows.length) {
  console.error('stats-snapshot: no deck_stats row — is the leaderboard migration applied?');
  process.exit(1);
}
const next = JSON.stringify({
  pilots: rows[0].pilots,
  runs: rows[0].runs,
  topScore: rows[0].top_score,
  asOf: rows[0].updated_at
}, null, 2) + '\n';

const prev = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
if (prev === next) {
  console.log('stats-snapshot: docs/stats.json already current (' + next.replace(/\n/g, ' ').trim() + ')');
  process.exit(0);
}
if (process.argv[2] === '--check') {
  console.error('stats-snapshot: docs/stats.json is stale — run tools/stats-snapshot.mjs and commit');
  process.exit(1);
}
fs.writeFileSync(OUT, next);
console.log('stats-snapshot: docs/stats.json ← ' + next.replace(/\n/g, ' ').trim());
