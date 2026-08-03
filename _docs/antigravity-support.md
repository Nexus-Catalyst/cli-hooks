# Antigravity support matrix (CLI + IDE)

Antigravity ships as two products that share a config file but not a plugin system.
Nexus-Catalyst supports both, at **different support levels**, and this page says
plainly which is which — a memory product that silently drops memories is worse than
one that tells you where it is on solid ground.

**Last verified:** Antigravity CLI (`agy`) **1.1.2**, Antigravity IDE **2.1.1**, on
2026-07-14. Re-date this line on every re-test; re-test on Antigravity releases.

| | Antigravity CLI (`agy`) | Antigravity IDE (Agent Window) |
|---|---|---|
| Support level | **Supported** | **Best-effort** |
| Install | `nc-antigravity install` (plugin-scope `hooks.json`) | project-scope `.agents/hooks.json`, per project |
| Hook API | documented (PreInvocation / PostInvocation) | same hook runner, **not documented by Google for the IDE** |
| Recall (context injection) | yes | yes |
| Store (memory capture) | yes | yes |
| Memories tagged | `antigravity` | `antigravity-ide` |

Both surfaces capture the turn verbatim, recall on your actual prompt every turn, and
scope memories to the project you are working in.

> **Cursor is a different tier again — see [Cursor](./cursor-support.md).** Its hooks
> cannot inject context, so recall and capture there are model-driven (MCP tools via an
> always-apply rule) rather than guaranteed by a hook.

## Why the IDE is "best-effort"

The IDE's Agent Window runs the same agent loop and honours the same project-scope
`.agents/hooks.json`, which is how NC works there at all. But Google documents that
hook behavior only for the CLI, so the IDE could change it in a release without
calling it a breaking change. Nothing about it is fragile *today* — it is verified
working — but the contract is not one we can hold them to. Hence: pinned version
above, a self-check below, and a fallback.

The IDE does **not** load the CLI's plugins. Its own plugin dir
(`~/.gemini/antigravity-ide/plugins/`) takes a skills-only format with no hook
support, which is why the IDE is configured per project instead of once globally.

## Setting up the IDE (per project)

Create `.agents/hooks.json` in the project root:

```json
{
  "nc-nexus-catalyst": {
    "PreInvocation": [
      { "type": "command", "command": "node /absolute/path/to/.gemini/config/plugins/nc-nexus-catalyst/hooks/user-prompt-submit.js" }
    ],
    "PostInvocation": [
      { "type": "command", "command": "node /absolute/path/to/.gemini/config/plugins/nc-nexus-catalyst/hooks/stop.js" }
    ]
  }
}
```

Paths must be absolute: the IDE invokes project hooks with the working directory set
to the `.agents` dir itself, not the project root.

## 30-second self-check

Run the surface with `NC_DEBUG=1` and send any prompt:

```bash
NC_DEBUG=1 agy          # CLI
# IDE: launch it with NC_DEBUG=1 in the hook command (see the snippet above)
tail -20 /tmp/nc-agy-hook.log
```

A healthy run shows the workspace, the surface, and an injection:

```
session=agy-<conversationId> turn=0 seen=0 tool=antigravity-ide inv=0 query_len=87 from_prompt=true
stdout_injection workspace=<your-project> memories=10 injectRole=true
```

What to look for:

- `workspace=` is **your project**, not `nc-nexus-catalyst` and not `.agents`. Either
  of those means the hook could not see the project (if it happens,
  the hook is not receiving `workspacePaths`).
- `from_prompt=true` — the hook recalled on your prompt. `false` means it fell back to
  the workspace name as a stand-in and recall quality will be poor.
- `tool=` matches the surface you are actually on.

`/tmp/nc-agy-hook-stop.log` is the matching log for capture; a healthy turn ends with
`successfully stored memory for workspace=<your-project>`.

## Running both surfaces on one machine

This is a supported configuration and needs no special setup. Both the plugin-scope
(CLI) and project-scope (IDE) hooks are registered, and agy runs **both** copies for
the same turn — the hooks detect this and let exactly one of them recall and store, so
you get one memory per turn, not two. In the debug log the loser says
`another hook copy already recalled this turn`.

## Fallback: if the IDE stops honouring project hooks

Antigravity's `~/.gemini/settings.json` — which holds MCP servers and agent
instructions — **is** shared across the CLI and the IDE. So NC still works there as an
MCP server even if hooks stop firing: re-add the store/recall instructions to
`settings.json` and the model will call the NC tools itself.

Two things to know before you do that:

- It is **instruction-following, not a hook**: capture depends on the model choosing to
  call the tool, so it is less reliable than the hook path and misses turns.
- Because `settings.json` is shared, re-enabling instructions turns the **CLI** into a
  dual-writer (hook *and* instructions both storing). Prefer scoping the instructions
  to the workspace where you need them.

## Config topology (for support and debugging)

`~/.gemini` holds three product dirs — `antigravity` (2.0 builder), `antigravity-cli`,
and `antigravity-ide`:

- `~/.gemini/settings.json` — **shared**: MCP servers, agent instructions.
- `~/.gemini/config/plugins/` — **CLI only**: plugins with hook support. This is where
  `nc-antigravity install` writes.
- `~/.gemini/antigravity-ide/plugins/` — **IDE only**: skills-only format, no hooks.
- `<project>/.agents/hooks.json` — project-scope hooks. Honoured by **both** surfaces.

Conversation state lives under each product's own `brain/` dir
(`antigravity-cli/brain/…` vs `antigravity-ide/brain/…`) — which is how the hook knows
which surface it is on, since neither surface sets a distinguishing environment variable.
