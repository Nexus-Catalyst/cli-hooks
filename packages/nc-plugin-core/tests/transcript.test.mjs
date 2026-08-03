// Fixtures mirror REAL Claude Code transcript JSONL shapes, verified against
// live session files on 2026-07-11 (the previous inline-transcript
// assumption was never what CC sends).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { readTranscriptLines, readStableTranscriptLines, extractLastExchange, buildTranscriptWindow, textOfContent } = require('../dist/index.js');

const L = {
  meta: { type: 'custom-title', customTitle: 'x' },
  reminder: { type: 'user', message: { role: 'user', content: '<system-reminder>\ninjected context\n</system-reminder>' } },
  userStr: (s) => ({ type: 'user', message: { role: 'user', content: s } }),
  toolResult: { type: 'user', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: 'x', content: 'ok' }] } },
  asst: (...blocks) => ({ type: 'assistant', message: { role: 'assistant', content: blocks } }),
  text: (t) => ({ type: 'text', text: t }),
  thinking: { type: 'thinking', thinking: 'private reasoning' },
  toolUse: { type: 'tool_use', id: 'x', name: 'Bash', input: {} },
};

function writeJsonl(lines) {
  const dir = mkdtempSync(join(tmpdir(), 'nc-transcript-test-'));
  const p = join(dir, 'session.jsonl');
  writeFileSync(p, lines.map((l) => JSON.stringify(l)).join('\n') + '\nnot json at all\n');
  return { path: p, cleanup: () => rmSync(dir, { recursive: true, force: true }) };
}

test('readTranscriptLines keeps only user/assistant lines, survives junk lines', () => {
  const { path, cleanup } = writeJsonl([L.meta, L.userStr('hello there'), L.asst(L.text('hi'))]);
  try {
    const lines = readTranscriptLines(path);
    assert.equal(lines.length, 2);
    assert.equal(lines[0].type, 'user');
  } finally {
    cleanup();
  }
});

test('readTranscriptLines returns [] for a missing file (fail-open)', () => {
  assert.deepEqual(readTranscriptLines('/nonexistent/path.jsonl'), []);
});

test('extractLastExchange: last real prompt + all assistant text after it, across tool calls', () => {
  const { path, cleanup } = writeJsonl([
    L.userStr('first prompt'),
    L.asst(L.text('first answer')),
    L.reminder,
    L.userStr('refactor the widget module'),
    L.asst(L.thinking, L.text('Starting the refactor.'), L.toolUse),
    L.toolResult,
    L.asst(L.text('Done — widget refactored.')),
  ]);
  try {
    const { prompt, response } = extractLastExchange(readTranscriptLines(path));
    assert.equal(prompt, 'refactor the widget module');
    assert.equal(response, 'Starting the refactor.\n\nDone — widget refactored.');
    assert.ok(!response.includes('private reasoning'), 'thinking blocks must not be stored');
  } finally {
    cleanup();
  }
});

test('extractLastExchange skips system-reminder and tool_result user lines when finding the prompt', () => {
  const { path, cleanup } = writeJsonl([
    L.userStr('the actual ask'),
    L.asst(L.text('answer'), L.toolUse),
    L.toolResult,
    L.reminder,
    L.asst(L.text('more answer')),
  ]);
  try {
    const { prompt, response } = extractLastExchange(readTranscriptLines(path));
    assert.equal(prompt, 'the actual ask');
    assert.equal(response, 'answer\n\nmore answer');
  } finally {
    cleanup();
  }
});

test('extractLastExchange returns empties when there is no real prompt', () => {
  const { path, cleanup } = writeJsonl([L.reminder, L.toolResult, L.asst(L.text('hi'))]);
  try {
    assert.deepEqual(extractLastExchange(readTranscriptLines(path)), { prompt: '', response: '' });
  } finally {
    cleanup();
  }
});

test('buildTranscriptWindow labels roles, keeps newest content, respects the cap', () => {
  const { path, cleanup } = writeJsonl([
    L.userStr('OLD '.repeat(200)),
    L.asst(L.text('old answer')),
    L.userStr('newest prompt'),
    L.asst(L.text('newest answer')),
  ]);
  try {
    const win = buildTranscriptWindow(readTranscriptLines(path), 80);
    assert.ok(win.includes('User: newest prompt'));
    assert.ok(win.includes('Assistant: newest answer'));
    assert.ok(win.length <= 120, 'window respects the cap (plus small label overhead)');
  } finally {
    cleanup();
  }
});

test('readStableTranscriptLines waits out a file still being flushed (CC Stop fires early)', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'nc-transcript-race-'));
  const p = join(dir, 'session.jsonl');
  try {
    const early = [L.userStr('the prompt'), L.asst(L.text('partial answer'))];
    writeFileSync(p, early.map((l) => JSON.stringify(l)).join('\n') + '\n');
    // Simulate CC flushing the final wrap-up message ~300ms after Stop fires
    const finalLine = JSON.stringify(L.asst(L.text('the full wrap-up that the naive read misses')));
    setTimeout(() => writeFileSync(p, finalLine + '\n', { flag: 'a' }), 300);

    const lines = await readStableTranscriptLines(p, 250, 8);
    const { response } = extractLastExchange(lines);
    assert.ok(response.includes('the full wrap-up'), `stable read must include the late flush; got: ${response}`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('readStableTranscriptLines returns [] for a missing file', async () => {
  assert.deepEqual(await readStableTranscriptLines('/nonexistent/nowhere.jsonl', 50, 3), []);
});

test('textOfContent handles strings, block arrays, and garbage', () => {
  assert.equal(textOfContent('plain'), 'plain');
  assert.equal(textOfContent([L.text('a'), L.toolUse, L.text('b')]), 'a\nb');
  assert.equal(textOfContent(null), '');
  assert.equal(textOfContent({ nope: true }), '');
});
