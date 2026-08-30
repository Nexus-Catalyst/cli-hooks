# @nexus-catalyst/cursor-plugin

Automatic memory for [Cursor](https://cursor.com). Nexus-Catalyst recalls relevant context
from your past sessions and makes it available to the model — no manual tool calls.

## How it works

Cursor does not expose a per-turn recall hook that can inject context the way Claude Code
does, so this plugin installs an **always-apply MCP memory rule** (`rules/nexus-catalyst.mdc`)
that instructs the model to call NC's `recall_context` / `store_context` MCP tools each turn.
Recall is therefore MCP-driven rather than hook-injected. See
[`_docs/cursor-support.md`](https://github.com/Nexus-Catalyst/cli-hooks/blob/main/_docs/cursor-support.md).

## Prerequisites

- Node.js 18+
- A Nexus-Catalyst account — [sign up at nexus-catalyst.com](https://nexus-catalyst.com)
- A Plugin API key from [app.nexus-catalyst.com → Account → API Keys](https://app.nexus-catalyst.com/dashboard/account?tab=api-keys)
- The Nexus-Catalyst MCP server configured in Cursor (see the support doc)

## Install

```bash
npm install -g @nexus-catalyst/cursor-plugin
nc-cursor install
```

Verify:

```bash
nc-cursor status
```

## Commands

```
nc-cursor install     Install the NC always-apply memory rule
nc-cursor uninstall   Remove the NC rule (nothing else is touched)
nc-cursor status      Show installation state
```

## Configuration

One key works across all NC tool plugins. It is read from `NC_PLUGIN_API_KEY` or
`~/.nexus-catalyst/config.json` (shared — set it once with any plugin's `set-key`).

`NC_API_BASE_URL` overrides the endpoint (default `https://mcp.nexus-catalyst.com`).

## License

MIT — see [LICENSE](https://github.com/Nexus-Catalyst/cli-hooks/blob/main/LICENSE). Part of
the [Nexus-Catalyst/cli-hooks](https://github.com/Nexus-Catalyst/cli-hooks) monorepo. The memory
service requires an NC account.
