import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const {
  loadPluginSession,
  savePluginSession,
  claimOnce,
  capSeenIds,
  MAX_SEEN_IDS,
} = require('../dist/index.js');

let home;
let savedHome;

beforeEach(() => {
  savedHome = process.env.HOME;
  home = mkdtempSync(join(tmpdir(), 'nc-session-test-'));
  process.env.HOME = home;
});

afterEach(() => {
  process.env.HOME = savedHome;
  rmSync(home, { recursive: true, force: true });
});

const sessionsDir = () => join(home, '.cache', 'nc-plugin', 'sessions');

test('unknown session id returns a fresh state', () => {
  const s = loadPluginSession('never-seen');
  assert.deepEqual(s.seenIds, []);
  assert.equal(s.turn, 0);
  assert.equal(s.lastPersona, undefined);
});

test('save/load roundtrip preserves state', () => {
  const state = { seenIds: ['a', 'b'], lastPersona: 'jack', turn: 3, startedAt: Date.now() };
  savePluginSession('sess-1', state);
  assert.deepEqual(loadPluginSession('sess-1'), state);
});

test('sessions older than 24h TTL reset to fresh', () => {
  savePluginSession('old', {
    seenIds: ['a'],
    lastPersona: 'jack',
    turn: 9,
    startedAt: Date.now() - 25 * 60 * 60 * 1000,
  });
  const s = loadPluginSession('old');
  assert.equal(s.turn, 0);
  assert.deepEqual(s.seenIds, []);
});

test('hostile session ids are sanitized — no path traversal outside the sessions dir', () => {
  savePluginSession('../../../evil', { seenIds: [], lastPersona: undefined, turn: 1, startedAt: Date.now() });
  const files = readdirSync(sessionsDir());
  assert.equal(files.length, 1);
  assert.match(files[0], /^[a-zA-Z0-9_-]+\.json$/);
  assert.ok(!existsSync(join(home, 'evil.json')));
  assert.ok(!existsSync(join(home, '.cache', 'evil.json')));
  // and the sanitized id loads back the same state
  assert.equal(loadPluginSession('../../../evil').turn, 1);
});

test('corrupt session file returns fresh instead of crashing', () => {
  savePluginSession('corrupt-me', { seenIds: [], lastPersona: undefined, turn: 5, startedAt: Date.now() });
  const file = join(sessionsDir(), readdirSync(sessionsDir())[0]);
  require('node:fs').writeFileSync(file, '{broken');
  assert.equal(loadPluginSession('corrupt-me').turn, 0);
});

// --- claimOnce (double-fire guard) ---------------------------------

test('claimOnce lets exactly one caller through for the same key', () => {
  const key = `test-claim-${process.pid}-${Date.now()}`;
  assert.equal(claimOnce(key), true, 'first caller should win the claim');
  assert.equal(claimOnce(key), false, 'second caller must be turned away');
  assert.equal(claimOnce(key), false, 'and every caller after it');
});

test('claimOnce treats distinct turns as distinct claims', () => {
  const base = `test-claim-${process.pid}-${Date.now()}`;
  assert.equal(claimOnce(`${base}-0`), true);
  assert.equal(claimOnce(`${base}-1`), true, 'the next invocationNum is a new claim');
});

// --- capSeenIds ---------------------------------------------------

test('capSeenIds keeps the most recent ids so exclusions cannot grow without bound', () => {
  // A long-lived IDE conversation reuses one conversationId, so an uncapped
  // exclude_ids list eventually excludes everything worth recalling.
  const ids = Array.from({ length: 60 }, (_, i) => `id-${i}`);
  const capped = capSeenIds(ids);
  assert.equal(capped.length, MAX_SEEN_IDS);
  assert.equal(capped.at(-1), 'id-59', 'newest id survives');
  assert.equal(capped.includes('id-0'), false, 'oldest ids are dropped');
});

test('capSeenIds leaves a short list untouched', () => {
  assert.deepEqual(capSeenIds(['a', 'b']), ['a', 'b']);
});
