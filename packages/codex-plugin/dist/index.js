"use strict";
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
Object.defineProperty(exports, "__esModule", { value: true });
exports.mcpConfigBlock = mcpConfigBlock;
exports.install = install;
exports.uninstall = uninstall;
exports.status = status;
exports.printConfig = printConfig;
const fs_1 = require("fs");
const path_1 = require("path");
const RULE_MARKER_BEGIN = '<!-- nc-memory:begin -->';
const RULE_MARKER_END = '<!-- nc-memory:end -->';
/** Canonical NC MCP host (matches nc-plugin-core DEFAULT_BASE_URL). */
const MCP_URL = 'https://mcp.nexus-catalyst.com/mcp';
/** Env var Codex reads for the bearer token; holds an nc_pk_live_... plugin key. */
const BEARER_ENV = 'NC_PLUGIN_API_KEY';
function packagedRulePath() {
    // Resolved relative to the compiled file in dist/, so the rule ships with the package.
    return (0, path_1.join)(__dirname, '..', 'rules', 'nexus-catalyst-memory.md');
}
function projectAgentsPath(projectRoot) {
    return (0, path_1.join)(projectRoot, 'AGENTS.md');
}
/** The `[mcp_servers]` block a user adds to ~/.codex/config.toml (or .codex/config.toml). */
function mcpConfigBlock() {
    return [
        '[mcp_servers.nexus-catalyst]',
        `url = "${MCP_URL}"`,
        `bearer_token_env_var = "${BEARER_ENV}"`,
        '# Remote server over streamable HTTP — the 10s default can lose a cold start.',
        'startup_timeout_sec = 20',
        '# Load-bearing for headless `codex exec`: tool approval defaults to "prompt", and a',
        '# non-interactive run has nobody to ask, so it auto-DENIES every NC call ("user',
        '# cancelled MCP tool call"). Interactive `codex` merely prompts, which is why the',
        '# omission hides until you script it. Scoped to this server only.',
        'default_tools_approval_mode = "approve"',
    ].join('\n');
}
/** Merge the memory rule into a project's AGENTS.md between markers (idempotent). */
function upsertRule(agentsPath) {
    const block = (0, fs_1.readFileSync)(packagedRulePath(), 'utf8').trim();
    let body = (0, fs_1.existsSync)(agentsPath) ? (0, fs_1.readFileSync)(agentsPath, 'utf8') : '';
    const begin = body.indexOf(RULE_MARKER_BEGIN);
    const end = body.indexOf(RULE_MARKER_END);
    if (begin !== -1 && end !== -1) {
        // Replace the existing block in place, preserving everything around it.
        body = body.slice(0, begin) + block + body.slice(end + RULE_MARKER_END.length);
    }
    else {
        body = body.trim() + (body.trim() ? '\n\n' : '') + block + '\n';
    }
    (0, fs_1.mkdirSync)((0, path_1.dirname)(agentsPath), { recursive: true });
    (0, fs_1.writeFileSync)(agentsPath, body, 'utf8');
}
function printMcpGuidance() {
    console.log('[nc-codex] add the Nexus-Catalyst MCP server to ~/.codex/config.toml:');
    console.log('');
    for (const line of mcpConfigBlock().split('\n'))
        console.log('    ' + line);
    console.log('');
    console.log(`[nc-codex] then export your plugin key:  export ${BEARER_ENV}=nc_pk_live_...`);
    console.log('[nc-codex] get a key at https://app.nexus-catalyst.com/dashboard/account?tab=api-keys');
}
/** Install the recall rule into a project's AGENTS.md and print the MCP config to add. */
function install(projectRoot = process.cwd()) {
    const agentsPath = projectAgentsPath(projectRoot);
    upsertRule(agentsPath);
    console.log(`[nc-codex] recall rule -> ${agentsPath}`);
    printMcpGuidance();
}
function uninstall(projectRoot = process.cwd()) {
    const agentsPath = projectAgentsPath(projectRoot);
    if (!(0, fs_1.existsSync)(agentsPath)) {
        console.log('[nc-codex] nothing to remove');
        return;
    }
    const body = (0, fs_1.readFileSync)(agentsPath, 'utf8');
    const begin = body.indexOf(RULE_MARKER_BEGIN);
    const end = body.indexOf(RULE_MARKER_END);
    if (begin === -1 || end === -1) {
        console.log('[nc-codex] no NC rule block found in AGENTS.md — nothing to remove');
        return;
    }
    const cleaned = (body.slice(0, begin) + body.slice(end + RULE_MARKER_END.length))
        .replace(/\n{3,}/g, '\n\n')
        .trim();
    (0, fs_1.writeFileSync)(agentsPath, cleaned ? cleaned + '\n' : '', 'utf8');
    console.log(`[nc-codex] removed rule from ${agentsPath}`);
    console.log('[nc-codex] the [mcp_servers.nexus-catalyst] block in ~/.codex/config.toml is left as-is');
}
/** Is the rule installed, and is it the version we ship? */
function status(projectRoot = process.cwd()) {
    const agentsPath = projectAgentsPath(projectRoot);
    if (!(0, fs_1.existsSync)(agentsPath)) {
        console.log('[nc-codex] recall rule NOT installed (no AGENTS.md) — run: nc-codex install');
        return;
    }
    const installed = (0, fs_1.readFileSync)(agentsPath, 'utf8');
    if (!installed.includes(RULE_MARKER_BEGIN)) {
        console.log(`[nc-codex] recall rule NOT installed in ${agentsPath} — run: nc-codex install`);
        return;
    }
    const packaged = (0, fs_1.readFileSync)(packagedRulePath(), 'utf8').trim();
    const begin = installed.indexOf(RULE_MARKER_BEGIN);
    const end = installed.indexOf(RULE_MARKER_END) + RULE_MARKER_END.length;
    const current = installed.slice(begin, end).trim() === packaged;
    console.log(current
        ? `[nc-codex] recall rule installed and current -> ${agentsPath}`
        : `[nc-codex] recall rule installed but STALE -> ${agentsPath} (re-run: nc-codex install)`);
    console.log('[nc-codex] verify ~/.codex/config.toml has the [mcp_servers.nexus-catalyst] block (nc-codex print-config)');
}
/** Print just the config.toml block, for piping/appending. */
function printConfig() {
    console.log(mcpConfigBlock());
}
//# sourceMappingURL=index.js.map