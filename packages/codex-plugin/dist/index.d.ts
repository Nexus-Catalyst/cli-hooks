/**
 * Codex CLI plugin — Nexus-Catalyst memory.
 *
 * Codex is an MCP-driven recall surface, like Cursor and Grok:
 *   - Recall: the model calls `recall_context` via the NC MCP server. An `AGENTS.md`
 *     rule (which Codex reads natively) tells it to. Codex has no pre-request hook
 *     that can inject context into the model window, so recall cannot be hook-driven.
 *   - Store: the model calls `store_context` at end of turn (same rule). Codex has no
 *     validated capture hook yet, so — like Cursor — store depends on the model.
 *     Hook-driven capture is a follow-up (see _docs/codex-support.md).
 *
 * Unlike Grok (which piggybacks on `~/.claude.json`), Codex has its own MCP config in
 * `~/.codex/config.toml` and supports remote streamable-HTTP MCP servers first-class.
 * `install()` writes the AGENTS.md recall rule and prints the exact `[mcp_servers]`
 * block to add. The rule is the instruction; the MCP server is the transport — both
 * are required.
 */
/** The `[mcp_servers]` block a user adds to ~/.codex/config.toml (or .codex/config.toml). */
export declare function mcpConfigBlock(): string;
/** Install the recall rule into a project's AGENTS.md and print the MCP config to add. */
export declare function install(projectRoot?: string): void;
export declare function uninstall(projectRoot?: string): void;
/** Is the rule installed, and is it the version we ship? */
export declare function status(projectRoot?: string): void;
/** Print just the config.toml block, for piping/appending. */
export declare function printConfig(): void;
//# sourceMappingURL=index.d.ts.map