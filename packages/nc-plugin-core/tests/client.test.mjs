// NcApiClient tests against a real local HTTP server — verifies exactly what
// leaves the machine: method, path, headers, and payload.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { NcApiClient, NcApiError } = require('../dist/index.js');

let server;
let port;
const captured = [];
let nextResponse = { status: 200, body: { ok: true, memories: [] } };

before(async () => {
  server = createServer((req, res) => {
    let data = '';
    req.on('data', (c) => (data += c));
    req.on('end', () => {
      captured.push({ method: req.method, url: req.url, headers: req.headers, body: JSON.parse(data) });
      res.writeHead(nextResponse.status, { 'Content-Type': 'application/json' });
      res.end(typeof nextResponse.body === 'string' ? nextResponse.body : JSON.stringify(nextResponse.body));
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  port = server.address().port;
});

after(() => server.close());

const client = () =>
  new NcApiClient({
    apiKey: 'nc_pk_test_abc',
    baseUrl: `http://127.0.0.1:${port}`,
    maxResults: 5,
    pluginVersion: '0.0.0-test',
  });

test('recall POSTs to /api/v1/hook/recall with auth + version headers and the exact payload', async () => {
  nextResponse = { status: 200, body: { ok: true, memories: [] } };
  const req = { query: 'what were we doing', workspace: 'my-repo', tool: 'claude-code', max_results: 5 };
  const res = await client().recall(req);
  assert.equal(res.ok, true);

  const sent = captured.at(-1);
  assert.equal(sent.method, 'POST');
  assert.equal(sent.url, '/api/v1/hook/recall');
  assert.equal(sent.headers.authorization, 'Bearer nc_pk_test_abc');
  assert.equal(sent.headers['x-nc-plugin-version'], '0.0.0-test');
  assert.equal(sent.headers['content-type'], 'application/json');
  // The payload is exactly what was passed — nothing extra leaves the machine.
  assert.deepEqual(sent.body, req);
});

test('store POSTs to /api/v1/hook/store', async () => {
  nextResponse = { status: 200, body: { ok: true } };
  await client().store({ prompt: 'p', response_summary: 'r', workspace: 'w', tool: 'claude-code', timestamp: 't' });
  assert.equal(captured.at(-1).url, '/api/v1/hook/store');
});

test('HTTP error with JSON detail maps to NcApiError with status + detail', async () => {
  nextResponse = { status: 500, body: { error: 'boom detail' } };
  await assert.rejects(
    () => client().recall({ query: 'q', workspace: 'w', tool: 't' }),
    (err) => {
      assert.ok(err instanceof NcApiError);
      assert.equal(err.statusCode, 500);
      assert.match(err.message, /boom detail/);
      return true;
    },
  );
});

test('HTTP error with non-JSON body still maps cleanly (statusText fallback)', async () => {
  nextResponse = { status: 404, body: 'plain text not json' };
  await assert.rejects(
    () => client().recall({ query: 'q', workspace: 'w', tool: 't' }),
    (err) => {
      assert.ok(err instanceof NcApiError);
      assert.equal(err.statusCode, 404);
      return true;
    },
  );
});

test('unreachable server maps to NcApiError statusCode 0 (never a raw throw)', async () => {
  const dead = new NcApiClient({
    apiKey: 'k',
    baseUrl: 'http://127.0.0.1:1',
    maxResults: 5,
    pluginVersion: '0.0.0-test',
  });
  await assert.rejects(
    () => dead.recall({ query: 'q', workspace: 'w', tool: 't' }),
    (err) => {
      assert.ok(err instanceof NcApiError);
      assert.equal(err.statusCode, 0);
      assert.match(err.message, /NC API unreachable/);
      return true;
    },
  );
});
