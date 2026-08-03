// Tests run against the built dist/ output — the same code the bundles inline.
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { loadConfig, readSharedConfig } = require('../dist/index.js');

const ENV_KEYS = ['NC_PLUGIN_API_KEY', 'NC_API_BASE_URL', 'NC_MAX_RESULTS', 'HOME'];
const saved = {};
let home;

beforeEach(() => {
  for (const k of ENV_KEYS) {
    saved[k] = process.env[k];
    delete process.env[k];
  }
  home = mkdtempSync(join(tmpdir(), 'nc-config-test-'));
  process.env.HOME = home;
});

afterEach(() => {
  for (const k of ENV_KEYS) {
    if (saved[k] === undefined) delete process.env[k];
    else process.env[k] = saved[k];
  }
  rmSync(home, { recursive: true, force: true });
});

function writeShared(obj) {
  const dir = join(home, '.nexus-catalyst');
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'config.json'), JSON.stringify(obj));
}

test('throws with setup guidance when no key is configured anywhere', () => {
  assert.throws(() => loadConfig(), /NC_PLUGIN_API_KEY is not set[\s\S]*nc-cc set-key/);
});

test('env var key wins over shared config', () => {
  writeShared({ apiKey: 'nc_pk_test_shared' });
  process.env.NC_PLUGIN_API_KEY = 'nc_pk_test_env';
  assert.equal(loadConfig().apiKey, 'nc_pk_test_env');
});

test('falls back to ~/.nexus-catalyst/config.json when env is unset', () => {
  writeShared({ apiKey: 'nc_pk_test_shared', baseUrl: 'https://alt.example', maxResults: 9 });
  const cfg = loadConfig();
  assert.equal(cfg.apiKey, 'nc_pk_test_shared');
  assert.equal(cfg.baseUrl, 'https://alt.example');
  assert.equal(cfg.maxResults, 9);
});

test('defaults: prod base URL and maxResults 5', () => {
  process.env.NC_PLUGIN_API_KEY = 'k';
  const cfg = loadConfig();
  assert.equal(cfg.baseUrl, 'https://mcp.nexus-catalyst.com');
  assert.equal(cfg.maxResults, 5);
  assert.ok(cfg.pluginVersion.length > 0);
});

test('strips trailing slash from base URL', () => {
  process.env.NC_PLUGIN_API_KEY = 'k';
  process.env.NC_API_BASE_URL = 'https://x.example/';
  assert.equal(loadConfig().baseUrl, 'https://x.example');
});

test('malformed shared config is treated as empty, not a crash', () => {
  const dir = join(home, '.nexus-catalyst');
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'config.json'), '{not json');
  assert.deepEqual(readSharedConfig(), {});
  assert.throws(() => loadConfig(), /NC_PLUGIN_API_KEY is not set/);
});

test('env NC_MAX_RESULTS overrides shared config', () => {
  writeShared({ apiKey: 'k', maxResults: 9 });
  process.env.NC_MAX_RESULTS = '2';
  assert.equal(loadConfig().maxResults, 2);
});
