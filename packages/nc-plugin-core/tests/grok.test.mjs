import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { readGrokLastExchange } = require('../dist/index.js');

// Real grok updates.jsonl shape (verified 2026-07-15): ACP session/update events,
// user_message_chunk = prompt, agent_message_chunk = response, agent_thought_chunk = skip.
function line(kind, text) {
  return JSON.stringify({ method: 'session/update', params: { update: { sessionUpdate: kind, content: { type: 'text', text } } } });
}

function transcript(lines) {
  const dir = mkdtempSync(join(tmpdir(), 'nc-grok-'));
  const path = join(dir, 'updates.jsonl');
  writeFileSync(path, lines.join('\n'), 'utf8');
  return { dir, path };
}

test('readGrokLastExchange pairs the prompt with the joined agent message, skipping thoughts', () => {
  const { dir, path } = transcript([
    line('user_message_chunk', 'What broke the deploy?'),
    line('agent_thought_chunk', 'Let me reason about this.'),
    line('agent_message_chunk', 'The migration '),
    line('agent_message_chunk', 'did.'),
  ]);
  try {
    assert.deepEqual(readGrokLastExchange(path), { prompt: 'What broke the deploy?', response: 'The migration did.' });
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('readGrokLastExchange returns only the final turn', () => {
  const { dir, path } = transcript([
    line('user_message_chunk', 'first question'),
    line('agent_message_chunk', 'first answer'),
    line('user_message_chunk', 'second question'),
    line('agent_message_chunk', 'second answer'),
  ]);
  try {
    assert.deepEqual(readGrokLastExchange(path), { prompt: 'second question', response: 'second answer' });
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('readGrokLastExchange returns undefined for an incomplete turn (prompt, no answer)', () => {
  const { dir, path } = transcript([line('user_message_chunk', 'hanging question')]);
  try {
    assert.equal(readGrokLastExchange(path), undefined);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('readGrokLastExchange returns undefined when there is no transcript', () => {
  assert.equal(readGrokLastExchange(undefined), undefined);
  assert.equal(readGrokLastExchange('/nonexistent/updates.jsonl'), undefined);
});
