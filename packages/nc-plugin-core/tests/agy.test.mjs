import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { detectAgySurface, readAgyPrompt, readAgyLastExchange } = require('../dist/index.js');

// --- detectAgySurface ------------------------------------------------------

test('detectAgySurface reads the surface from the product dir agy hands us', () => {
  // Verified against both surfaces 2026-07-14: the CLI and IDE keep state under
  // distinct product dirs, and neither sets GEMINI_CLI_IDE_WORKSPACE_PATH.
  assert.equal(
    detectAgySurface({ artifactDirectoryPath: '/home/u/.gemini/antigravity-ide/brain/c98' }),
    'antigravity-ide',
  );
  assert.equal(
    detectAgySurface({ artifactDirectoryPath: '/home/u/.gemini/antigravity-cli/brain/e24' }),
    'antigravity',
  );
});

test('detectAgySurface falls back to the CLI tag when agy tells us nothing', () => {
  assert.equal(detectAgySurface({}), 'antigravity');
});

// --- readAgyPrompt ---------------------------------------------------------

function writeTranscript(lines) {
  const dir = mkdtempSync(join(tmpdir(), 'nc-agy-test-'));
  const path = join(dir, 'transcript.jsonl');
  writeFileSync(path, lines.map(l => JSON.stringify(l)).join('\n'), 'utf8');
  return { dir, path };
}

test('readAgyPrompt unwraps <USER_REQUEST> and drops the appended metadata', () => {
  const { dir, path } = writeTranscript([
    { type: 'USER_INPUT', content: '<USER_REQUEST>\nfix the deploy\n</USER_REQUEST>\n<ADDITIONAL_METADATA>\nThe current local time is: 2026-07-14T06:13:31-04:00.\n</ADDITIONAL_METADATA>' },
  ]);
  try {
    assert.equal(readAgyPrompt(path), 'fix the deploy');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('readAgyPrompt returns the newest prompt, not the first', () => {
  const { dir, path } = writeTranscript([
    { type: 'USER_INPUT', content: '<USER_REQUEST>old</USER_REQUEST>' },
    { type: 'PLANNER_RESPONSE', content: 'sure' },
    { type: 'USER_INPUT', content: '<USER_REQUEST>current</USER_REQUEST>' },
  ]);
  try {
    assert.equal(readAgyPrompt(path), 'current');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('readAgyPrompt is empty when there is no transcript to read', () => {
  assert.equal(readAgyPrompt(undefined), '');
  assert.equal(readAgyPrompt('/nonexistent/transcript.jsonl'), '');
});

// --- readAgyLastExchange ---------------------------------------------------

test('readAgyLastExchange pairs the prompt with the final response', () => {
  const { dir, path } = writeTranscript([
    { type: 'USER_INPUT', content: '<USER_REQUEST>what broke?</USER_REQUEST>' },
    { type: 'PLANNER_RESPONSE', content: 'the deploy did' },
  ]);
  try {
    assert.deepEqual(readAgyLastExchange(path), {
      prompt: 'what broke?',
      response: 'the deploy did',
    });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('readAgyLastExchange stores nothing for an intermediate tool-calling step', () => {
  const { dir, path } = writeTranscript([
    { type: 'USER_INPUT', content: '<USER_REQUEST>what broke?</USER_REQUEST>' },
    { type: 'PLANNER_RESPONSE', content: 'let me look', tool_calls: [{ name: 'read_file' }] },
  ]);
  try {
    assert.equal(readAgyLastExchange(path), undefined);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
