# Nexus-Catalyst hooks

Automatic memory for AI coding tools. These plugins recall relevant context from your past
sessions before each prompt and store each turn — so a new session starts warm instead of
cold, without manual tool calls or fragile standing instructions.

Hooks execute at the tool/host level, so recall and storage are **structural, not optional** —
they fire regardless of what the model decides to do. Where a tool has no usable injection
hook, the plugin falls back to an MCP-driven rule.

## Packages

| Package | Tool | Mechanism |
|---------|------|-----------|
| [`@nexus-catalyst/cc-plugin`](packages/cc-plugin) | Claude Code | Hook-injected (`UserPromptSubmit` + `Stop`) |
| [`@nexus-catalyst/antigravity-plugin`](packages/antigravity-plugin) | Antigravity | Hook-injected (pre-prompt + stop) |
| [`@nexus-catalyst/cursor-plugin`](packages/cursor-plugin) | Cursor | MCP-driven (always-apply rule) |
| [`@nexus-catalyst/codex-plugin`](packages/codex-plugin) | Codex CLI | MCP-driven (`AGENTS.md` rule + streamable-HTTP MCP) |
| [`@nexus-catalyst/grok-plugin`](packages/grok-plugin) | Grok (xAI CLI) | MCP-driven rule + stop hook |
| [`@nexus-catalyst/nc-plugin-core`](packages/nc-plugin-core) | — | Shared HTTP SDK (not installed directly) |

Claude Code and Antigravity can inject a hook's stdout straight into the model's context;
the others recall through NC's MCP tools. See each package's README and the per-tool notes
in [`_docs/`](_docs).

## Quick start

Install the plugin for your tool, then follow its README. For Claude Code:

```bash
npm install -g @nexus-catalyst/cc-plugin
nc-cc install
nc-cc set-key "nc_pk_live_..."
nc-cc status
```

## Requirements

- Node.js 18+
- A Nexus-Catalyst account — [sign up at nexus-catalyst.com](https://nexus-catalyst.com)
- A Plugin API key from [app.nexus-catalyst.com → Account → API Keys](https://app.nexus-catalyst.com/dashboard/account?tab=api-keys)

**One key works across all NC tool plugins.** It is resolved from `NC_PLUGIN_API_KEY` or the
shared `~/.nexus-catalyst/config.json` — set it once and every plugin reads it. Override the
endpoint with `NC_API_BASE_URL` (default `https://mcp.nexus-catalyst.com`).

## Development

This is an npm-workspaces monorepo.

```bash
npm ci          # install
npm run build   # compile every package to dist/
npm run typecheck
npm test
```

CI verifies the committed `dist/` output byte-for-byte against a fresh build of `src/`, so a
change to a hook must ship with its rebuilt bundle. See [`_docs/how_to.md`](_docs/how_to.md)
for running a plugin from a clone without a global install.

## License

MIT — see [LICENSE](LICENSE). The hook scripts are open source; the memory service they talk
to requires a Nexus-Catalyst account.
