"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getNcConfigPath = getNcConfigPath;
exports.readSharedConfig = readSharedConfig;
exports.writeSharedConfig = writeSharedConfig;
exports.loadConfig = loadConfig;
const fs_1 = require("fs");
const path_1 = require("path");
const os_1 = require("os");
const NC_PLUGIN_VERSION = '0.1.0';
const DEFAULT_BASE_URL = 'https://mcp.nexus-catalyst.com';
const DEFAULT_MAX_RESULTS = 5;
function getNcConfigPath() {
    return (0, path_1.join)((0, os_1.homedir)(), '.nexus-catalyst', 'config.json');
}
function readSharedConfig() {
    const configPath = getNcConfigPath();
    if (!(0, fs_1.existsSync)(configPath))
        return {};
    try {
        const raw = (0, fs_1.readFileSync)(configPath, 'utf8').trim();
        if (!raw)
            return {};
        return JSON.parse(raw);
    }
    catch {
        return {};
    }
}
function writeSharedConfig(updates) {
    const configPath = getNcConfigPath();
    const configDir = (0, path_1.dirname)(configPath);
    if (!(0, fs_1.existsSync)(configDir)) {
        (0, fs_1.mkdirSync)(configDir, { recursive: true });
    }
    const existing = readSharedConfig();
    const merged = { ...existing, ...updates };
    (0, fs_1.writeFileSync)(configPath, JSON.stringify(merged, null, 2) + '\n', 'utf8');
}
function loadConfig() {
    // 1. Env var — set by CC via settings.json env block, or by the user's shell
    let apiKey = process.env.NC_PLUGIN_API_KEY;
    let baseUrl = process.env.NC_API_BASE_URL;
    let maxResults = process.env.NC_MAX_RESULTS;
    // 2. Shared config fallback (~/.nexus-catalyst/config.json)
    //    Covers Cursor/Codex/Gemini users, and CC users whose env block isn't set yet.
    if (!apiKey) {
        const shared = readSharedConfig();
        if (shared.apiKey)
            apiKey = shared.apiKey;
        if (!baseUrl && shared.baseUrl)
            baseUrl = shared.baseUrl;
        if (!maxResults && shared.maxResults != null)
            maxResults = String(shared.maxResults);
    }
    if (!apiKey) {
        throw new Error('NC_PLUGIN_API_KEY is not set.\n' +
            'Run: nc-cc set-key "nc_pk_live_..."\n' +
            'Get your key at https://app.nexus-catalyst.com/dashboard/account?tab=api-keys');
    }
    return {
        apiKey,
        baseUrl: (baseUrl ?? DEFAULT_BASE_URL).replace(/\/$/, ''),
        maxResults: parseInt(maxResults ?? String(DEFAULT_MAX_RESULTS), 10),
        pluginVersion: NC_PLUGIN_VERSION,
    };
}
//# sourceMappingURL=config.js.map