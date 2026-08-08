// Tests run against the built dist/ output — the same code `nc-codex print-config` emits.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { mcpConfigBlock } = require('../dist/index.js');

test('names the server nexus-catalyst and points at the streamable-HTTP endpoint', () => {
  const block = mcpConfigBlock();
  assert.match(block, /^\[mcp_servers\.nexus-catalyst\]$/m);
  assert.match(block, /^url = "https:\/\/mcp\.nexus-catalyst\.com\/mcp"$/m);
  assert.match(block, /^bearer_token_env_var = "NC_PLUGIN_API_KEY"$/m);
});

// Regression guard: the block once shipped without this key, so a user who followed the
// README got a config that worked interactively and was silently DEAD under
// `codex exec` — every recall/store came back "user cancelled MCP tool call".
// Proven by an A/B on one real `codex exec` run against the live NC MCP:
//   default_tools_approval_mode="prompt"  -> recall_context (failed),    RESULT=DENIED
//   default_tools_approval_mode="approve" -> recall_context (completed), RESULT=10
test('sets tool approval to approve so headless `codex exec` is not auto-denied', () => {
  assert.match(mcpConfigBlock(), /^default_tools_approval_mode = "approve"$/m);
});

test('raises the startup timeout above the 10s default for a remote server', () => {
  const block = mcpConfigBlock();
  const match = block.match(/^startup_timeout_sec = (\d+)$/m);
  assert.ok(match, 'startup_timeout_sec must be set');
  assert.ok(Number(match[1]) >= 20, `expected >= 20, got ${match[1]}`);
});

// The block is documented as pipeable into config.toml, so it has to parse as TOML:
// every non-comment, non-blank line is either the table header or a key = value pair.
test('emits valid TOML — comments only, no stray prose', () => {
  const lines = mcpConfigBlock().split('\n').filter((l) => l.trim() && !l.startsWith('#'));
  assert.equal(lines[0], '[mcp_servers.nexus-catalyst]');
  for (const line of lines.slice(1)) {
    assert.match(line, /^[a-z_]+ = .+$/, `not a key = value pair: ${line}`);
  }
});
