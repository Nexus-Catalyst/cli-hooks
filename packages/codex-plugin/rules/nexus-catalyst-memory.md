<!-- nc-memory:begin -->
## Nexus-Catalyst memory

You have a Nexus-Catalyst memory MCP server (`nexus-catalyst`). Use it every turn —
prior sessions hold decisions, constraints, and rationale that are not in the code.

**Before answering**, call `recall_context`:

```
recall_context(
  conversation_id: "codex-<workspace>-<YYYY-MM-DD>",
  query: "<short topic label>",
  user_query_full: "<the user's COMPLETE, verbatim message>",
  program_tool: "codex"
)
```

`user_query_full` matters — recall matches on it rather than the short label,
which measurably improves retrieval. If the response carries a `persona_hint`,
call `get_persona_definition` and adopt that persona. Read a truncated memory in
full with `get_memory_detail(memory_id)`.

**After answering**, call `store_context` with the same `conversation_id` to record
what was asked and decided. On Codex there is no capture hook yet, so the memory is
only kept if you make this call — do not skip it.

Use `conversation_id` = `codex-<workspace-slug>-<YYYY-MM-DD>`; this matches what the
Claude Code, Cursor, and Antigravity surfaces write, so every tool threads into one
memory. If a memory call fails, note it briefly and continue — never block the user's
work.
<!-- nc-memory:end -->
