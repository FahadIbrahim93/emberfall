import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const SCRIPT = fileURLToPath(new URL('./stats-snapshot.mjs', import.meta.url));

function serve(handler) {
  return new Promise(resolve => {
    const server = http.createServer(handler);
    server.listen(0, '127.0.0.1', () => resolve({
      url: `http://127.0.0.1:${server.address().port}`,
      close: () => new Promise(done => {
        server.close(done);
        if (typeof server.closeAllConnections === 'function') server.closeAllConnections();
      })
    }));
  });
}

function run(args, env) {
  return new Promise(resolve => {
    const child = spawn(process.execPath, [SCRIPT, ...args], {
      env: { ...process.env, SUPABASE_ANON_KEY: 'test-key', ...env },
      stdio: ['ignore', 'pipe', 'pipe']
    });
    let stdout = '', stderr = '';
    child.stdout.on('data', d => { stdout += d; });
    child.stderr.on('data', d => { stderr += d; });
    const started = Date.now();
    const killer = setTimeout(() => child.kill('SIGKILL'), 5000);
    child.on('close', (code, signal) => {
      clearTimeout(killer);
      resolve({ code: code === null ? signal : code, stdout, stderr, ms: Date.now() - started });
    });
  });
}

test('stats-snapshot gives up on a stalled mirror instead of hanging', async () => {
  const stalled = await serve(() => { /* never answer */ });
  try {
    const r = await run(['--check'], { SUPABASE_URL: stalled.url, STATS_SNAPSHOT_TIMEOUT_MS: '200' });
    assert.equal(r.code, 1);
    assert.match(r.stderr, /timed out after 200 ms/);
    assert.ok(r.ms < 5000, `took ${r.ms} ms`);
  } finally { await stalled.close(); }
});

test('stats-snapshot gives up when the mirror stalls while sending the body', async () => {
  const stalled = await serve((req, res) => {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.write('['); /* headers arrived; body never finishes */
  });
  try {
    const r = await run(['--check'], { SUPABASE_URL: stalled.url, STATS_SNAPSHOT_TIMEOUT_MS: '200' });
    assert.equal(r.code, 1);
    assert.match(r.stderr, /timed out after 200 ms/);
    assert.ok(r.ms < 5000, `took ${r.ms} ms`);
  } finally { await stalled.close(); }
});

test('stats-snapshot --check fails when docs/stats.json is stale', async () => {
  const mirror = await serve((req, res) => {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify([{ pilots: 99, runs: 100, top_score: 123, updated_at: '2030-01-01T00:00:00+00:00' }]));
  });
  try {
    const r = await run(['--check'], { SUPABASE_URL: mirror.url, STATS_SNAPSHOT_TIMEOUT_MS: '2000' });
    assert.equal(r.code, 1);
    assert.match(r.stderr, /stale/);
  } finally { await mirror.close(); }
});
