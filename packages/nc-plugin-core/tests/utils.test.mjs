import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { join, basename } from 'node:path';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const {
  isTrivialQuery,
  findProjectSlug,
  formatContextBlock,
  isHookDisabled,
  resolveWorkspacePath,
  agyTurnKey,
  PERSONAS,
} = require('../dist/index.js');

// --- isTrivialQuery -------------------------------------------------------

test('trivial: short strings and bare acks skip the recall round-trip', () => {
  for (const q of ['yes', 'ok', 'go', 'sounds good!', 'yes, please do that', 'looks good.']) {
    assert.equal(isTrivialQuery(q), true, `expected trivial: "${q}"`);
  }
});

test('non-trivial: short but meaningful task prompts still recall', () => {
  for (const q of [
    'Now work on ticket 102',
    'fix the login bug',
    'deploy the staging stack and run the smoke tests before noon',
  ]) {
    assert.equal(isTrivialQuery(q), false, `expected non-trivial: "${q}"`);
  }
});

// --- findProjectSlug ------------------------------------------------------

test('findProjectSlug walks up to the git root so subdirs share a workspace', () => {
  const base = mkdtempSync(join(tmpdir(), 'nc-slug-test-'));
  try {
    const repo = join(base, 'my-repo');
    mkdirSync(join(repo, '.git'), { recursive: true });
    const nested = join(repo, 'packages', 'deep', 'dir');
    mkdirSync(nested, { recursive: true });
    assert.equal(findProjectSlug(nested), 'my-repo');
    assert.equal(findProjectSlug(repo), 'my-repo');
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});

test('findProjectSlug falls back to cwd basename outside a repo', () => {
  const dir = mkdtempSync(join(tmpdir(), 'nc-noslug-test-'));
  try {
    assert.equal(findProjectSlug(dir), basename(dir));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('findProjectSlug never returns ".agents" — the IDE invokes project hooks from the marker dir', () => {
  const base = mkdtempSync(join(tmpdir(), 'nc-agents-test-'));
  try {
    // Non-repo project (the observed case: /path/to/project has no .git):
    // IDE hands us <project>/.agents, slug must be the project, not the marker dir.
    const project = join(base, 'pipeline');
    mkdirSync(join(project, '.agents'), { recursive: true });
    assert.equal(findProjectSlug(join(project, '.agents')), 'pipeline');

    // Repo project: walking up from .agents still lands on the git root.
    const repo = join(base, 'my-repo');
    mkdirSync(join(repo, '.git'), { recursive: true });
    mkdirSync(join(repo, '.agents'), { recursive: true });
    assert.equal(findProjectSlug(join(repo, '.agents')), 'my-repo');
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});

// --- formatContextBlock ---------------------------------------------------

const MEMS = [
  { id: 'abcdef1234567890', content: 'Remember the widget pattern.' },
  { id: undefined, content: 'A memory without an id.' },
];

test('context block wraps memories in <nc-context> with 8-char id prefixes', () => {
  const block = formatContextBlock(MEMS, undefined, undefined, false);
  assert.ok(block.startsWith('<nc-context>'));
  assert.ok(block.endsWith('</nc-context>'));
  assert.match(block, /\[abcdef12\] Remember the widget pattern\./);
  assert.match(block, /- A memory without an id\./);
  assert.match(block, /get_memory_detail/);
});

test('injectRole=true with a known persona renders the full role header', () => {
  const name = Object.keys(PERSONAS)[0];
  const entry = PERSONAS[name];
  const block = formatContextBlock(MEMS, `get_persona_definition('${name}')`, name, true);
  assert.ok(block.includes(`→ Role: ${entry.fullName} (${entry.role})`));
});

test('injectRole=false renders only the short persona line', () => {
  const block = formatContextBlock(MEMS, "get_persona_definition('jack')", 'jack', false);
  assert.match(block, /→ Persona: jack/);
  assert.ok(!block.includes('→ Role:'));
});

// --- env toggles ----------------------------------------------------------

test('NC_HOOK_DISABLE accepts 1/true/yes/on (trimmed, case-insensitive), rejects others', () => {
  const saved = process.env.NC_HOOK_DISABLE;
  try {
    for (const v of ['1', 'true', 'YES', ' on ']) {
      process.env.NC_HOOK_DISABLE = v;
      assert.equal(isHookDisabled(), true, `expected disabled for "${v}"`);
    }
    for (const v of ['0', 'false', '', 'off']) {
      process.env.NC_HOOK_DISABLE = v;
      assert.equal(isHookDisabled(), false, `expected enabled for "${v}"`);
    }
    delete process.env.NC_HOOK_DISABLE;
    assert.equal(isHookDisabled(), false);
  } finally {
    if (saved === undefined) delete process.env.NC_HOOK_DISABLE;
    else process.env.NC_HOOK_DISABLE = saved;
  }
});

// --- resolveWorkspacePath ----------------------------------------

test('resolveWorkspacePath prefers agy stdin workspacePaths over cwd', () => {
  // The regression that caused agy runs a plugin-scope hook with cwd set
  // to the plugin's own install dir, so cwd must never win over the real project.
  const prev = process.env.GEMINI_CLI_IDE_WORKSPACE_PATH;
  delete process.env.GEMINI_CLI_IDE_WORKSPACE_PATH;
  try {
    assert.equal(
      resolveWorkspacePath(['/home/dev/my-project']),
      '/home/dev/my-project',
    );
  } finally {
    if (prev !== undefined) process.env.GEMINI_CLI_IDE_WORKSPACE_PATH = prev;
  }
});

test('resolveWorkspacePath falls back to the IDE env var when agy sends no workspace', () => {
  const prev = process.env.GEMINI_CLI_IDE_WORKSPACE_PATH;
  process.env.GEMINI_CLI_IDE_WORKSPACE_PATH = '/home/dev/ide-project';
  try {
    assert.equal(resolveWorkspacePath([]), '/home/dev/ide-project');
    assert.equal(resolveWorkspacePath(undefined), '/home/dev/ide-project');
  } finally {
    if (prev === undefined) delete process.env.GEMINI_CLI_IDE_WORKSPACE_PATH;
    else process.env.GEMINI_CLI_IDE_WORKSPACE_PATH = prev;
  }
});

test('resolveWorkspacePath falls back to cwd only when nothing else is available', () => {
  const prev = process.env.GEMINI_CLI_IDE_WORKSPACE_PATH;
  delete process.env.GEMINI_CLI_IDE_WORKSPACE_PATH;
  try {
    assert.equal(resolveWorkspacePath([]), process.cwd());
    assert.equal(resolveWorkspacePath(['']), process.cwd());
  } finally {
    if (prev !== undefined) process.env.GEMINI_CLI_IDE_WORKSPACE_PATH = prev;
  }
});

// --- agyTurnKey ---------------------------------------------------

test('agyTurnKey is identical for the hook copies that fire for one turn', () => {
  const turn = { conversationId: 'conv-1', invocationNum: 0, initialNumSteps: 6 };
  assert.equal(agyTurnKey({ ...turn }), agyTurnKey({ ...turn }));
});

test('agyTurnKey does not collide across resumed turns (agy -c resets invocationNum)', () => {
  // Live-caught: `agy -c` resumes a conversation with invocationNum back at 0, so
  // keying on conversationId+invocationNum alone made a real turn look like a
  // duplicate and the memory was silently never stored. initialNumSteps grows.
  const first = agyTurnKey({ conversationId: 'conv-1', invocationNum: 0, initialNumSteps: 1 });
  const resumed = agyTurnKey({ conversationId: 'conv-1', invocationNum: 0, initialNumSteps: 6 });
  assert.notEqual(first, resumed);
});

test('agyTurnKey returns undefined when agy gives us nothing to key on', () => {
  // Callers must then do the work rather than risk dropping the turn.
  assert.equal(agyTurnKey({}), undefined);
  assert.equal(agyTurnKey({ conversationId: 'conv-1' }), undefined);
});
