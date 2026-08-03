# Cursor support

**Last verified:** Cursor `2026.06.02-8c11d9f` (`cursor-agent`), 2026-07-14.

Cursor sits at a different support tier from Claude Code and Antigravity, and the
reason is a hard limit in Cursor itself rather than a gap in our plugin.

| | Claude Code / Antigravity | **Cursor** |
|---|---|---|
| Recall (context injection) | hook injects it — cannot be skipped | **model calls `recall_context`** |
| Store (memory capture) | hook captures the turn | **model calls `store_context`** |
| Reliability | guaranteed by the runtime | depends on the model following the rule |
| Install | `nc-cc` / `nc-antigravity install` | `nc-cursor install` (writes the rule) |

## Why hooks can't do it here

Cursor's hooks run, and they receive rich payloads — but **no Cursor hook can add
context to the model's window**. Verified against Cursor's own hook runner, not just
its docs: the result of `beforeSubmitPrompt` is inspected for exactly one thing —
`continue === false`, which *blocks* the submission — and the user's prompt is then
passed to the model unchanged. There is no field for injecting context and no way to
rewrite the prompt. The only other output channel, `stop`'s `followup_message`,
auto-submits a **new user message**, which is not memory injection.

Recall therefore has to run through the NC MCP tools, and the model has to call them.
The rule installed by `nc-cursor install` is what tells it to.

Worth knowing: capture *could* be hook-driven — Cursor's `stop` hook does receive a
real `transcript_path`. We currently drive capture through the rule instead, which
keeps one consistent contract, at the cost of depending on the model to make the call.

## Install

```bash
nc-cursor install            # writes .cursor/rules/nexus-catalyst.mdc into the project
nc-cursor status             # installed? current?
nc-cursor uninstall
```

The rule is installed **per project**, not into `~/.cursor/rules`, because Cursor's
Cloud agents load project rules but ignore user-level ones — a global install would
silently do nothing there.

The Nexus-Catalyst MCP server must also be configured (`.cursor/mcp.json` or the user's
`~/.cursor/mcp.json`). The rule is the instruction; MCP is the transport.

## Self-check

Ask Cursor something that only memory can answer ("what did we decide about X?"). Then
look at the session transcript under
`~/.cursor/projects/<project>/agent-transcripts/<id>/<id>.jsonl`:

```bash
grep -o "recall_context\|store_context" <transcript>.jsonl | sort | uniq -c
```

A healthy turn shows `recall_context` before the answer and `store_context` after it,
with `conversation_id` of the form `cursor-<workspace>-<YYYY-MM-DD>` — the same
convention the CC and Antigravity hooks write, so every surface lands in one thread.

Verified 2026-07-14: a single prompt produced `recall_context` ×1,
`get_persona_definition` ×1, `get_memory_detail` ×3, `store_context` ×1, with
`conversation_id=cursor-pipeline-2026-07-14`, `client_project=pipeline`.

## The failure mode to watch

If the model skips the calls, **the turn is simply lost** — no error, no warning, and
nobody notices until context is missing weeks later. A silent write path that stores nothing while appearing to work is the failure mode
to guard against. The self-check above is how you catch it; run it after Cursor upgrades and
after any change to the rule.

## Hook support in `cursor-agent` (headless), for reference

Hooks fire in the Cursor IDE and in interactive `cursor-agent`. In headless
`cursor-agent -p`, only `sessionStart` was observed to fire (2026-07-14) — another
reason not to build the memory path on Cursor hooks.
