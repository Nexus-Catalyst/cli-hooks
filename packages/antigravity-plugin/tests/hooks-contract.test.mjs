// Contract smoke tests for the antigravity hook bundles in hooks/ — the
// canonical files agy executes (hooks.json runs `node hooks/user-prompt-submit.js`).
//
// agy delivers stdin={} with no prompt; workspace comes from
// GEMINI_CLI_IDE_WORKSPACE_PATH, and injection happens on turn 0 only via an
// { inject_steps: [...] } JSON envelope on stdout.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { join, basename } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { startMockServer, runHook } from './helpers.mjs';

const pkgDir = join(fileURLToPath(import.meta.url), '..', '..');
const UPS = join(pkgDir, 'hooks', 'user-prompt-submit.js');

let mock;
const tmpDirs = [];

function freshDir(prefix) {
  const d = mkdtempSync(join(tmpdir(), prefix));
  tmpDirs.push(d);
  return d;
}

before(async () => {
  mock = await startMockServer({
    ok: true,
    memories: [{ id: 'mem-agy-0001', content: 'Recent agy work: cascade tests green.', timestamp: '2026-07-10T00:00:00Z' }],
  });
});

after(async () => {
  await mock.close();
  for (const d of tmpDirs) rmSync(d, { recursive: true, force: true });
});

test('turn-0 briefing: recalls recent workspace memories, emits inject_steps envelope, exits fast', async () => {
  const workspace = freshDir('nc-agy-ws-');
  const countBefore = mock.requests.length;
  const r = await runHook(UPS, {
    stdin: '{}',
    env: {
      HOME: freshDir('nc-agy-home-'),
      NC_PLUGIN_API_KEY: 'nc_pk_test_agy',
      NC_API_BASE_URL: `http://127.0.0.1:${mock.port}`,
      GEMINI_CLI_IDE_WORKSPACE_PATH: workspace,
    },
  });

  assert.equal(r.code, 0);
  assert.ok(r.ms < 2500, `hook took ${r.ms}ms — the un-unref'd 3s stdin timer is back`);

  const req = mock.requests[countBefore];
  assert.equal(req.url, '/api/v1/hook/recall');
  assert.equal(req.body.tool, 'antigravity');
  assert.equal(req.body.workspace, basename(workspace));
  assert.equal(req.body.include_recent_count, 5);

  const envelope = JSON.parse(r.stdout);
  const injected = envelope.inject_steps[0].system_message.system_message;
  assert.ok(injected.includes('<nc-context>'));
  assert.ok(injected.includes('cascade tests green'));
});

test('API unreachable fails open — exit 0, nothing on stdout', async () => {
  const r = await runHook(UPS, {
    stdin: '{}',
    env: {
      HOME: freshDir('nc-agy-home-'),
      NC_PLUGIN_API_KEY: 'nc_pk_test_agy',
      NC_API_BASE_URL: 'http://127.0.0.1:1',
      GEMINI_CLI_IDE_WORKSPACE_PATH: freshDir('nc-agy-ws-'),
    },
  });
  assert.equal(r.code, 0);
  assert.equal(r.stdout, '');
  assert.match(r.stderr, /recall failed/);
});

test('missing API key exits 0 silently', async () => {
  const r = await runHook(UPS, {
    stdin: '{}',
    env: {
      HOME: freshDir('nc-agy-home-'),
      NC_API_BASE_URL: `http://127.0.0.1:${mock.port}`,
      GEMINI_CLI_IDE_WORKSPACE_PATH: freshDir('nc-agy-ws-'),
    },
  });
  assert.equal(r.code, 0);
  assert.equal(r.stdout, '');
});
