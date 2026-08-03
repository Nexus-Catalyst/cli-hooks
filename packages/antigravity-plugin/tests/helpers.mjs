import { createServer } from 'node:http';
import { spawn } from 'node:child_process';

/** Local HTTP server that captures every request the hook sends. */
export async function startMockServer(defaultBody = { ok: true, memories: [] }) {
  const requests = [];
  let responder = () => ({ status: 200, body: defaultBody });
  const server = createServer((req, res) => {
    let data = '';
    req.on('data', (c) => (data += c));
    req.on('end', () => {
      requests.push({ url: req.url, headers: req.headers, body: data ? JSON.parse(data) : null });
      const { status, body } = responder(req.url, requests.length);
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(body));
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return {
    port: server.address().port,
    requests,
    setResponder(fn) { responder = fn; },
    close: () => new Promise((r) => server.close(r)),
  };
}

/**
 * Run a built hook bundle exactly as agy would: spawn node, write the event
 * to stdin, close stdin, collect output. Env is explicit — nothing leaks in
 * from the developer's shell.
 */
export function runHook(scriptPath, { stdin = '', env = {}, timeoutMs = 10000 } = {}) {
  return new Promise((resolve, reject) => {
    const t0 = Date.now();
    const child = spawn(process.execPath, [scriptPath], {
      env: { PATH: process.env.PATH, ...env },
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (c) => (stdout += c));
    child.stderr.on('data', (c) => (stderr += c));
    const killer = setTimeout(() => {
      child.kill('SIGKILL');
      reject(new Error(`hook did not exit within ${timeoutMs}ms; stdout=${stdout} stderr=${stderr}`));
    }, timeoutMs);
    child.on('close', (code) => {
      clearTimeout(killer);
      resolve({ code, stdout, stderr, ms: Date.now() - t0 });
    });
    child.stdin.write(stdin);
    child.stdin.end();
  });
}
