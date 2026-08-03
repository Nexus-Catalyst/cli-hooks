# Grok support

**Last verified:** Grok (xAI CLI) `0.2.101`, 2026-07-15.

Grok is a **hybrid** surface. It fires Claude-Code-style hooks and reads `~/.claude`
config, but the two halves of memory work through different mechanisms because of a
hard limit in grok:

| | Mechanism | Guaranteed by |
|---|---|---|
| **Recall** | model calls `recall_context` via MCP | an `AGENTS.md` rule |
| **Store** | `stop` hook → detached worker reads the transcript | the hook (no model cooperation) |

Install both with `nc-grok install`.

## Why recall is MCP-driven, not hook-driven

Grok fires a `user_prompt_submit` hook, but **it does not inject that hook's stdout
into the model's context** — verified 2026-07-15 with a canary: the hook ran, but the
secret token it printed never reached the model (tested both plain stdout and Claude
Code's `hookSpecificOutput.additionalContext` JSON). So a hook cannot do recall here.

Grok already reads the Nexus-Catalyst MCP server from `~/.claude.json`, so recall runs
the same way it does for Cursor and Codex: the `AGENTS.md` rule tells the model to call
`recall_context` before answering. (Grok reads `AGENTS.md` as project rules — the same
file Codex uses.)

## Why store IS hook-driven (and how the race is handled)

Grok's `stop` event carries a real `transcriptPath` (`~/.grok/sessions/.../updates.jsonl`,
an ACP session-update log), so capture does not depend on the model. But two timing
facts shape the implementation:

- In headless `grok -p`, **only `Stop` fires** — no `SessionEnd`.
- Grok flushes `updates.jsonl` at session **teardown, after** the Stop hook returns. An
  inline hook — even one that polls for 3s — often reads an empty tail.

So the Stop hook returns immediately (unblocking teardown) and hands the store to a
**detached worker** that outlives the hook: it waits for the flush, polls the transcript
for the completed exchange (~10s budget), then stores. Verified 4/4 headless runs stored
after this change (was intermittent before). Turns are deduped on `sessionId` + `promptId`.

## Install

```bash
nc-grok install            # writes the AGENTS.md rule + ~/.grok/hooks/nc-nexus-catalyst.json
nc-grok status
nc-grok uninstall
```

The recall rule is merged into the project's `AGENTS.md` between `<!-- nc-memory -->`
markers (existing content is preserved). The store hook is written to `~/.grok/hooks/`.

## Note: the Claude Code plugin steps aside under grok

Grok also reads `~/.claude/settings.json`, so it would otherwise fire the **cc-plugin's**
`UserPromptSubmit` hook too — a wasted recall, since grok ignores hook stdout. The
cc-plugin detects grok's event shape (camelCase `hookEventName` / `workspaceRoot`) and
exits, leaving grok to the grok-plugin. No double-fire, no wasted round-trip.

## Self-check

```bash
NC_HOOK_DEBUG=1 grok -p "what did we decide about X?"
# recall: the model should call recall_context (visible in its narration)
# store:  wait a few seconds, then:
tail /tmp/nc-grok-hook.log     # look for "stored memory ... workspace=<project>"
```
