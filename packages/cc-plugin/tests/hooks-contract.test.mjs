// Contract tests for the built CC hook bundles (dist/hooks/*.js) — the exact
// files users execute. Each test spawns the bundle as Claude Code would.
//
// The invariants that matter for a hook with network egress:
//   1. It NEVER breaks the host tool: every failure mode exits 0, fast.
//   2. It sends exactly what it documents, only when it should.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { startMockServer, runHook, waitForRequest, waitFor, countRequests, delay } from './helpers.mjs';

const pkgDir = join(fileURLToPath(import.meta.url), '..', '..');
const UPS = join(pkgDir, 'dist', 'hooks', 'user-prompt-submit.js');
const STOP = join(pkgDir, 'dist', 'hooks', 'stop.js');
const SESSION_END = join(pkgDir, 'dist', 'hooks', 'session-end.js');

let mock;
const tmpDirs = [];

function freshHome() {
  const d = mkdtempSync(join(tmpdir(), 'nc-hook-test-'));
  tmpDirs.push(d);
  return d;
}

function baseEnv(home = freshHome()) {
  return {
    HOME: home,
    NC_PLUGIN_API_KEY: 'nc_pk_test_contract',
    NC_API_BASE_URL: `http://127.0.0.1:${mock.port}`,
  };
}

const MEMORY = { id: 'mem-11111111aaaa', content: 'Prior session: widget pattern decided.', timestamp: '2026-07-10T00:00:00Z' };

before(async () => {
  mock = await startMockServer({ ok: true, memories: [MEMORY], persona_name: 'jack', persona_hint: "get_persona_definition('jack')" });
});

after(async () => {
  await mock.close();
  for (const d of tmpDirs) rmSync(d, { recursive: true, force: true });
});

const event = (overrides = {}) => JSON.stringify({
  session_id: 'sess-contract',
  cwd: tmpdir(),
  prompt: 'Continue the widget refactor where we left off yesterday',
  ...overrides,
});

// --- happy path -----------------------------------------------------------

test('UserPromptSubmit: injects <nc-context> from recall, exits 0, exits fast', async () => {
  const countBefore = mock.requests.length;
  const r = await runHook(UPS, { stdin: event(), env: baseEnv() });

  assert.equal(r.code, 0);
  assert.ok(r.stdout.includes('<nc-context>'), `stdout: ${r.stdout}`);
  assert.ok(r.stdout.includes('widget pattern decided'));
  assert.ok(r.ms < 2500, `hook took ${r.ms}ms — the 3s stdin-timer floor is back`);

  const req = mock.requests[countBefore];
  assert.equal(req.url, '/api/v1/hook/recall');
  assert.equal(req.headers.authorization, 'Bearer nc_pk_test_contract');
  assert.equal(req.body.tool, 'claude-code');
  assert.equal(req.body.query, 'Continue the widget refactor where we left off yesterday');
  // session start requests the recent-memory briefing
  assert.equal(req.body.include_recent_count, 3);
});

test('UserPromptSubmit: second turn excludes already-injected memory ids', async () => {
  const home = freshHome();
  await runHook(UPS, { stdin: event({ session_id: 'sess-dedupe' }), env: baseEnv(home) });
  const countBefore = mock.requests.length;
  await runHook(UPS, {
    stdin: event({ session_id: 'sess-dedupe', prompt: 'Now wire the widget into the settings page' }),
    env: baseEnv(home),
  });

  const second = mock.requests[countBefore];
  assert.deepEqual(second.body.exclude_ids, [MEMORY.id]);
  assert.equal(second.body.include_recent_count, undefined, 'briefing is session-start only');
});

// --- "never break the host tool" failure modes -----------------------------

test('UserPromptSubmit: trivial ack prompt makes no network call and injects nothing', async () => {
  const countBefore = mock.requests.length;
  const r = await runHook(UPS, { stdin: event({ prompt: 'yes' }), env: baseEnv() });
  assert.equal(r.code, 0);
  assert.equal(r.stdout, '');
  assert.equal(mock.requests.length, countBefore, 'no request should have been sent');
});

test('UserPromptSubmit: NC_HOOK_DISABLE=1 makes no network call', async () => {
  const countBefore = mock.requests.length;
  const r = await runHook(UPS, { stdin: event(), env: { ...baseEnv(), NC_HOOK_DISABLE: '1' } });
  assert.equal(r.code, 0);
  assert.equal(r.stdout, '');
  assert.equal(mock.requests.length, countBefore);
});

test('UserPromptSubmit: missing API key exits 0 silently (no crash, no output)', async () => {
  const env = baseEnv();
  delete env.NC_PLUGIN_API_KEY;
  const r = await runHook(UPS, { stdin: event(), env });
  assert.equal(r.code, 0);
  assert.equal(r.stdout, '');
});

test('UserPromptSubmit: malformed stdin JSON exits 0', async () => {
  const r = await runHook(UPS, { stdin: 'this is not json{{', env: baseEnv() });
  assert.equal(r.code, 0);
  assert.equal(r.stdout, '');
});

test('UserPromptSubmit: API unreachable fails open — exit 0, nothing on stdout', async () => {
  const env = { ...baseEnv(), NC_API_BASE_URL: 'http://127.0.0.1:1' };
  const r = await runHook(UPS, { stdin: event(), env });
  assert.equal(r.code, 0);
  assert.equal(r.stdout, '');
  assert.match(r.stderr, /recall failed/);
});

test('UserPromptSubmit: API 500 fails open', async () => {
  mock.setResponder(() => ({ status: 500, body: { error: 'server melted' } }));
  try {
    const r = await runHook(UPS, { stdin: event(), env: baseEnv() });
    assert.equal(r.code, 0);
    assert.equal(r.stdout, '');
    assert.match(r.stderr, /recall failed/);
  } finally {
    mock.setResponder(() => ({ status: 200, body: { ok: true, memories: [MEMORY], persona_name: 'jack' } }));
  }
});

// --- Previous-turn store via UPS + SessionEnd backstop (final design) --

const PREV_EXCHANGE = [
  { type: 'user', message: { role: 'user', content: 'previous turn prompt about widgets' } },
  { type: 'assistant', message: { role: 'assistant', content: [{ type: 'text', text: 'Previous turn full answer, flushed and complete.' }] } },
  // CC appends the just-submitted prompt BEFORE firing UPS — the store must
  // skip this unanswered prompt and take the completed exchange above.
  { type: 'user', message: { role: 'user', content: 'the brand new prompt with no answer yet' } },
];

test('UPS: stores the previous turn from transcript_path alongside recall, deduped on rerun', async () => {
  const home = freshHome();
  const tPath = join(home, 't.jsonl');
  writeFileSync(tPath, PREV_EXCHANGE.map((l) => JSON.stringify(l)).join('\n') + '\n');

  const countBefore = mock.requests.length;
  const r = await runHook(UPS, {
    stdin: event({ session_id: 'sess-prevstore', transcript_path: tPath }),
    env: baseEnv(home),
  });
  assert.equal(r.code, 0);

  const reqs = mock.requests.slice(countBefore);
  const stores = reqs.filter((q) => q.url === '/api/v1/hook/store');
  const recalls = reqs.filter((q) => q.url === '/api/v1/hook/recall');
  assert.equal(stores.length, 1, 'exactly one store for the previous exchange');
  assert.equal(recalls.length, 1, 'recall still happens');
  assert.equal(stores[0].body.prompt, 'previous turn prompt about widgets');
  assert.ok(stores[0].body.response_summary.includes('flushed and complete'));

  // Same session, same transcript → fingerprint dedup: recall only, no re-store
  const countMid = mock.requests.length;
  await runHook(UPS, {
    stdin: event({ session_id: 'sess-prevstore', transcript_path: tPath, prompt: 'another different question here' }),
    env: baseEnv(home),
  });
  const reqs2 = mock.requests.slice(countMid);
  assert.equal(reqs2.filter((q) => q.url === '/api/v1/hook/store').length, 0, 'no duplicate store');
  assert.equal(reqs2.filter((q) => q.url === '/api/v1/hook/recall').length, 1);
});

test('SessionEnd: stores the final exchange with a stabilized read, dedups after UPS already stored', async () => {
  const home = freshHome();
  const tPath = join(home, 't.jsonl');
  writeFileSync(tPath, PREV_EXCHANGE.map((l) => JSON.stringify(l)).join('\n') + '\n');
  const sessionId = 'sess-end';
  const endEvent = JSON.stringify({
    hook_event_name: 'SessionEnd',
    session_id: sessionId,
    reason: 'prompt_input_exit',
    transcript_path: tPath,
    cwd: tmpdir(),
  });
  // SessionEnd hands the store to a DETACHED worker and exits inside CC's
  // /exit grace period. So the hook returns before the store lands — poll for it.
  const fpFile = join(home, '.cache', 'nc-plugin', 'sessions', `${sessionId}.json`);

  const countBefore = mock.requests.length;
  const r = await runHook(SESSION_END, { stdin: endEvent, env: baseEnv(home) });
  assert.equal(r.code, 0, 'hook exits 0 immediately, before the worker stores');

  const store = await waitForRequest(mock, (q) => q.url === '/api/v1/hook/store', { sinceIndex: countBefore });
  assert.equal(store.body.prompt, 'previous turn prompt about widgets');
  assert.equal(
    countRequests(mock, (q) => q.url === '/api/v1/hook/store', { sinceIndex: countBefore }),
    1,
    'exactly one store from the first worker',
  );

  // Wait until the first worker has persisted the fingerprint, so the rerun's
  // worker is guaranteed to load it and dedup (this makes the negative below
  // deterministic — the second worker then CANNOT store, whenever it runs).
  await waitFor(() => existsSync(fpFile) && readFileSync(fpFile, 'utf8').includes('lastStoredFingerprint'),
    { label: 'first worker persists fingerprint' });

  // Rerun → fingerprint already recorded → no duplicate store, ever.
  const countMid = mock.requests.length;
  const r2 = await runHook(SESSION_END, { stdin: endEvent, env: baseEnv(home) });
  assert.equal(r2.code, 0);
  await delay(500); // give the second worker time to run and choose to skip
  assert.equal(
    countRequests(mock, (q) => q.url === '/api/v1/hook/store', { sinceIndex: countMid }),
    0,
    'no duplicate store from the rerun',
  );
});

// --- Stop hook (store path) -------------------------------------------------
//
// CC's real Stop payload carries `transcript_path` (JSONL file), NOT an inline
// transcript. Fixtures below mirror live transcript files verified 2026-07-11
// (testing the imagined shape is how the store path stayed dead for
// two months — 7 synthetic Dynamo rows, 0 real ones).

function writeTranscript(lines) {
  const dir = freshHome();
  const p = join(dir, 'session.jsonl');
  writeFileSync(p, lines.map((l) => JSON.stringify(l)).join('\n') + '\n');
  return p;
}

const stopEvent = (transcriptPath, overrides = {}) => JSON.stringify({
  hook_event_name: 'Stop',
  session_id: 'sess-stop',
  stop_hook_active: false,
  transcript_path: transcriptPath,
  cwd: tmpdir(),
  ...overrides,
});

test('Stop: reads transcript_path, stores last prompt + turn text across tool calls, truncates at 8000', async () => {
  const countBefore = mock.requests.length;
  const path = writeTranscript([
    { type: 'user', message: { role: 'user', content: 'first prompt' } },
    { type: 'assistant', message: { role: 'assistant', content: [{ type: 'text', text: 'first answer' }] } },
    { type: 'user', message: { role: 'user', content: 'refactor the widget module' } },
    { type: 'assistant', message: { role: 'assistant', content: [{ type: 'thinking', thinking: 'private' }, { type: 'text', text: 'A'.repeat(9000) }, { type: 'tool_use', id: 'x', name: 'Bash', input: {} }] } },
    { type: 'user', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: 'x', content: 'ok' }] } },
    { type: 'assistant', message: { role: 'assistant', content: [{ type: 'text', text: 'Done.' }] } },
  ]);
  const r = await runHook(STOP, { stdin: stopEvent(path), env: baseEnv() });
  assert.equal(r.code, 0);

  // Stop stores synchronously, so its request is already recorded — but find it
  // by URL rather than by raw index, so a straggler from an earlier detached
  // worker (SessionEnd) can never be mistaken for this hook's store.
  const req = mock.requests.slice(countBefore).find((q) => q.url === '/api/v1/hook/store');
  assert.ok(req, 'Stop made a store request');
  assert.equal(req.body.prompt, 'refactor the widget module');
  assert.equal(req.body.response_summary.length, 8000, 'summary must truncate to 8000 chars');
  assert.ok(req.body.response_summary.startsWith('AAA'));
  assert.ok(!req.body.response_summary.includes('private'), 'thinking blocks must not be stored');
  assert.equal(req.body.tool, 'claude-code');
});

test('Stop: API unreachable fails open — exit 0', async () => {
  const env = { ...baseEnv(), NC_API_BASE_URL: 'http://127.0.0.1:1' };
  const path = writeTranscript([
    { type: 'user', message: { role: 'user', content: 'a real prompt' } },
    { type: 'assistant', message: { role: 'assistant', content: [{ type: 'text', text: 'a real answer' }] } },
  ]);
  const r = await runHook(STOP, { stdin: stopEvent(path), env });
  assert.equal(r.code, 0);
  assert.match(r.stderr, /store failed/);
});

test('Stop: missing transcript_path makes no network call', async () => {
  const countBefore = mock.requests.length;
  const r = await runHook(STOP, { stdin: stopEvent(undefined), env: baseEnv() });
  assert.equal(r.code, 0);
  assert.equal(mock.requests.length, countBefore);
});

test('Stop: unreadable transcript_path fails open, no network call', async () => {
  const countBefore = mock.requests.length;
  const r = await runHook(STOP, { stdin: stopEvent('/nonexistent/nowhere.jsonl'), env: baseEnv() });
  assert.equal(r.code, 0);
  assert.equal(mock.requests.length, countBefore);
});
