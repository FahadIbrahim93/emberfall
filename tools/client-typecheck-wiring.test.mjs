/* The client type gate only catches a bug if it is wired: a config that
   checks a module, the global declarations it needs, and a gate that runs
   the config. Drop any one of the three and the check silently passes over
   nothing, which is worse than no gate at all. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const read = (rel) => readFileSync(fileURLToPath(new URL('../' + rel, import.meta.url)), 'utf8');
const config = JSON.parse(read('tsconfig.client.json'));

test('the client config type-checks the mirror client without emitting', () => {
  assert.equal(config.compilerOptions.checkJs, true);
  assert.equal(config.compilerOptions.allowJs, true);
  assert.equal(config.compilerOptions.noEmit, true);
  assert.ok(config.files.includes('js/mirror-public.js'), 'module not in files');
  assert.match(read('js/mirror-public.js'), /function mirrorMainRank/, 'wrong module');
});

test('the client config reads the shared global declarations', () => {
  assert.ok(config.files.includes('types/globals.d.ts'), 'globals not in files');
  assert.match(read('types/globals.d.ts'), /EMBERFALL_PORTAL/);
});

test('check.sh runs the client type gate', () => {
  assert.match(read('check.sh'), /tsc -p tsconfig\.client\.json/);
});

test('npm exposes the client type gate on its own', () => {
  const scripts = JSON.parse(read('package.json')).scripts;
  assert.equal(scripts['check:client'], 'tsc -p tsconfig.client.json');
});
