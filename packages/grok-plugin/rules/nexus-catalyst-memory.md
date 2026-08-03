<!-- nc-memory:begin -->
## Nexus-Catalyst memory

You have a Nexus-Catalyst memory MCP server. Use it every turn — prior sessions
hold decisions, constraints, and rationale that are not in the code.

**Before answering**, call `recall_context`:

```
recall_context(
  conversation_id: "grok-<workspace>-<YYYY-MM-DD>",
  query: "<short topic label>",
  user_query_full: "<the user's COMPLETE, verbatim message>",
  program_tool: "grok"
)
```

`user_query_full` matters — recall matches on it rather than the short label,
which measurably improves retrieval. If the response carries a `persona_hint`,
call `get_persona_definition` and adopt that persona. Read a truncated memory in
full with `get_memory_detail(memory_id)`.

**Storing is automatic** — a stop hook captures each turn, so you do **not** need
to call `store_context` yourself. (If the hook is not installed, fall back to
calling `store_context` at the end of the turn with the same `conversation_id`.)

Use `conversation_id` = `grok-<workspace-slug>-<YYYY-MM-DD>`; this matches what
the Claude Code and Antigravity hooks write, so every surface threads together.
If a memory call fails, note it briefly and continue — never block the user's work.
<!-- nc-memory:end -->
