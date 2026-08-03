# Local development & testing (cc-plugin with Claude Code)

How to run a plugin straight from a clone of this monorepo, without a global install.
Replace `<repo>` with the path to your checkout and `<project>` with any project directory.

## Step 1 — Set your API key

```bash
export NC_PLUGIN_API_KEY="your-plugin-key"
```

Without this, hooks exit silently by design — nothing breaks, but no memories flow.

## Step 2 — Install the hooks into your Claude Code settings

```bash
cd <repo>
node packages/cc-plugin/bin/nc-cc install
```

This merges two entries into `~/.claude/settings.json`:
- `UserPromptSubmit` → runs `dist/hooks/user-prompt-submit.js` (recall before each prompt)
- `Stop` → runs `dist/hooks/stop.js` (store after each turn)

## Step 3 — Verify

```bash
node packages/cc-plugin/bin/nc-cc status
```

## Step 4 — Test the hooks manually (without starting a full session)

Recall hook — pipe a fake `UserPromptSubmit` event:

```bash
echo '{"prompt":"how do I add a new route?","cwd":"<project>"}' \
  | NC_PLUGIN_API_KEY="your-key" node packages/cc-plugin/dist/hooks/user-prompt-submit.js
```

If the NC API is up and has memories, you'll see the `<nc-context>` block on stdout.

Store hook — pipe a fake `Stop` event:

```bash
echo '{"cwd":"<project>","transcript":[{"role":"user","content":"test prompt"},{"role":"assistant","content":"test response"}]}' \
  | NC_PLUGIN_API_KEY="your-key" node packages/cc-plugin/dist/hooks/stop.js
```

## Step 5 — Live test

Start a normal Claude Code session in any directory. If installed and the key is set, the
hooks fire automatically every turn. Watch for `[nc-plugin]` on stderr if anything goes wrong.

---

**Injection format:** the `UserPromptSubmit` hook writes a raw `<nc-context>` text block to
stdout, which Claude Code injects into the model's context. (Claude Code and Antigravity are
the two tools that inject hook stdout directly; the others recall via MCP tool calls — see
the per-tool support docs.) The formatter is `formatMemoriesBlock` in
`packages/cc-plugin/src/hooks/user-prompt-submit.ts`; edit and rebuild if the format changes.
