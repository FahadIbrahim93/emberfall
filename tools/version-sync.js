#!/usr/bin/env node
/* Keep release version strings in sync. The game's changelog NOTES[0].v is the
   source of truth; the title-screen literals and the service-worker cache name
   must match it, so an offline player cannot see two different versions. */
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const fail = msg => { console.error('version-sync: ' + msg); process.exit(1); };

const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const notes = html.match(/const NOTES = \[\s*\{\s*v: '(\d+\.\d+\.\d+)'/);
if (!notes) fail('could not find the newest NOTES entry in index.html');
const version = notes[1];

const footline = html.match(/EMBERFALL v(\d+\.\d+\.\d+)/);
if (!footline || footline[1] !== version) fail('index.html footer version ' + (footline && footline[1]) + ' != ' + version);
const comment = html.match(/EMBERFALL v(\d+\.\d+\.\d+) —/);
if (!comment || comment[1] !== version) fail('index.html header comment version ' + (comment && comment[1]) + ' != ' + version);

const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
const cache = sw.match(/const CACHE = 'emberfall-(v\d+\.\d+\.\d+)'/);
if (!cache || cache[1] !== 'v' + version) fail('sw.js CACHE ' + (cache && cache[1]) + ' != v' + version);

console.log('VERSION-SYNC OK: v' + version + ' matches index.html and sw.js');
