import { NcConfig } from './types';
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'fs';
import { join, dirname } from 'path';
import { homedir } from 'os';

const NC_PLUGIN_VERSION = '0.1.0';
const DEFAULT_BASE_URL = 'https://mcp.nexus-catalyst.com';
const DEFAULT_MAX_RESULTS = 5;

export interface NcSharedConfig {
  apiKey?: string;
  baseUrl?: string;
  maxResults?: number;
}

export function getNcConfigPath(): string {
  return join(homedir(), '.nexus-catalyst', 'config.json');
}

export function readSharedConfig(): NcSharedConfig {
  const configPath = getNcConfigPath();
  if (!existsSync(configPath)) return {};
  try {
    const raw = readFileSync(configPath, 'utf8').trim();
    if (!raw) return {};
    return JSON.parse(raw) as NcSharedConfig;
  } catch {
    return {};
  }
}

export function writeSharedConfig(updates: NcSharedConfig): void {
  const configPath = getNcConfigPath();
  const configDir = dirname(configPath);
  if (!existsSync(configDir)) {
    mkdirSync(configDir, { recursive: true });
  }
  const existing = readSharedConfig();
  const merged = { ...existing, ...updates };
  writeFileSync(configPath, JSON.stringify(merged, null, 2) + '\n', 'utf8');
}

export function loadConfig(): NcConfig {
  // 1. Env var — set by CC via settings.json env block, or by the user's shell
  let apiKey = process.env.NC_PLUGIN_API_KEY;
  let baseUrl = process.env.NC_API_BASE_URL;
  let maxResults = process.env.NC_MAX_RESULTS;

  // 2. Shared config fallback (~/.nexus-catalyst/config.json)
  //    Covers Cursor/Codex/Gemini users, and CC users whose env block isn't set yet.
  if (!apiKey) {
    const shared = readSharedConfig();
    if (shared.apiKey) apiKey = shared.apiKey;
    if (!baseUrl && shared.baseUrl) baseUrl = shared.baseUrl;
    if (!maxResults && shared.maxResults != null) maxResults = String(shared.maxResults);
  }

  if (!apiKey) {
    throw new Error(
      'NC_PLUGIN_API_KEY is not set.\n' +
      'Run: nc-cc set-key "nc_pk_live_..."\n' +
      'Get your key at https://app.nexus-catalyst.com/dashboard/account?tab=api-keys'
    );
  }

  return {
    apiKey,
    baseUrl: (baseUrl ?? DEFAULT_BASE_URL).replace(/\/$/, ''),
    maxResults: parseInt(maxResults ?? String(DEFAULT_MAX_RESULTS), 10),
    pluginVersion: NC_PLUGIN_VERSION,
  };
}
