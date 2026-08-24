# Codex CLI support

**Status:** recall path built and locally exercised (2026-07-22). Live end-to-end
validation on a real Codex install is pending — see "What still needs a live
Codex" below.

Codex sits at the same support tier as Cursor and Grok: **MCP-driven recall**. The
model calls `recall_context` / `store_context` through the Nexus-Catalyst MCP server;
an `AGENTS.md` rule is what tells it to. Codex reads `AGENTS.md` natively (it is the
tool the AGENTS.md convention came from), and — unlike Grok — it has a first-class MCP
config of its own, so wiring is cleaner than any other non-CC surface.

| | Claude Code / Antigravity | **Codex** |
|---|---|---|
| Recall (context injection) | hook injects it — cannot be skipped | **model calls `recall_context`** |
| Store (memory capture) | hook captures the turn | **model calls `store_context`** |
| Reliability | guaranteed by the runtime | depends on the model following the rule |
| Install | `nc-cc` / `nc-antigravity install` | `nc-codex install` + one config.toml block |

## Why recall is MCP-driven, not hook-driven

Codex has no pre-request hook that can add context to the model's window — the same
hard limit as Cursor and Grok. So recall has to run through the NC MCP tools, and the
model has to call them. The rule installed by `nc-codex install` is what tells it to.

## Why store is model-driven (for now)

Codex has no *validated* capture hook, so — like Cursor — store depends on the model
calling `store_context` at end of turn (the rule instructs it). This has a silent-loss
failure mode: if the model skips the call, the turn is lost with
no error. Hook-driven capture is a follow-up to investigate (Codex's `notify` program
hook and any turn/session-end lifecycle event with a transcript path — mirror the Grok
`stop`-hook detached-worker pattern if one exists).

## Install

Two pieces — the rule (instruction) and the MCP server (transport). Both are required.

```bash
nc-codex install            # merges the recall rule into the project's AGENTS.md
nc-codex status             # rule installed? current?
nc-codex print-config       # prints the [mcp_servers] block for config.toml
nc-codex uninstall          # removes only the NC rule block (leaves config.toml alone)
```

Then add the MCP server to `~/.codex/config.toml` (or a project `.codex/config.toml`)
and export your plugin key:

```toml
[mcp_servers.nexus-catalyst]
url = "https://mcp.nexus-catalyst.com/mcp"
bearer_token_env_var = "NC_PLUGIN_API_KEY"
# Remote server over streamable HTTP — the 10s default can lose a cold start.
startup_timeout_sec = 20
# Load-bearing for headless `codex exec` — see below.
default_tools_approval_mode = "approve"
```

`default_tools_approval_mode` is not optional if you ever run Codex non-interactively.
It defaults to `"prompt"`, and `codex exec` has nobody to prompt, so it auto-**denies**
every NC tool call — the run reports `recall_context (failed)` / `user cancelled MCP tool
call` and carries on with no memory. Interactive `codex` merely asks, so the omission
stays invisible until the first scripted run. The key is scoped to this one server.

```bash
export NC_PLUGIN_API_KEY=nc_pk_live_...   # get one at app.nexus-catalyst.com → Account → API Keys
```

Codex's `StreamableHttp` MCP transport (`url` + `bearer_token_env_var`) is a built-in
variant of its `mcp_servers` config — no experimental flag — so the remote NC MCP
server connects natively over streamable HTTP. The rule is merged into `AGENTS.md`
between `<!-- nc-memory:begin -->` / `<!-- nc-memory:end -->` markers; existing content
is preserved, and re-running `install` replaces the block in place (idempotent).

The rule is installed **per project**, matching the Cursor convention, so the memory
thread (`conversation_id = codex-<workspace-slug>-<YYYY-MM-DD>`) is scoped to the repo
and lands in the same thread the CC/Cursor/Antigravity surfaces write.

## Self-check

Ask Codex something only memory can answer ("what did we decide about X?"), then look
for the tool calls in the session. A healthy turn shows `recall_context` before the
answer and `store_context` after it, with `conversation_id` of the form
`codex-<workspace>-<YYYY-MM-DD>`.

## What still needs a live Codex

1. Confirm `AGENTS.md` is picked up and the model actually calls `recall_context`
   before answering (rule adherence).
2. Confirm the streamable-HTTP MCP connection authenticates with the plugin key as a
   bearer token against the **prod** MCP endpoint (verify the exact URL path — `/mcp`
   is assumed; the stage bearer endpoint is `.../bearer`).
3. Confirm `store_context` fires and threads on the shared `conversation_id`.
4. Investigate whether a reliable hook-driven store exists (see "Why store is
   model-driven" above); if so, upgrade Codex to the Grok tier.
