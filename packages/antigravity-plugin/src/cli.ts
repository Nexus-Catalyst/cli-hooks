import { install } from './install';
import { uninstall } from './uninstall';

const [, , command] = process.argv;

switch (command) {
  case 'install':
    try {
      install();
    } catch (err) {
      console.error('Install failed:', err instanceof Error ? err.message : err);
      process.exit(1);
    }
    break;

  case 'uninstall':
    try {
      uninstall();
    } catch (err) {
      console.error('Uninstall failed:', err instanceof Error ? err.message : err);
      process.exit(1);
    }
    break;

  case 'set-key':
    setKeyCommand();
    break;

  case 'status':
    statusCommand();
    break;

  default:
    printHelp();
    process.exit(command ? 1 : 0);
}

function setKeyCommand(): void {
  const key = process.argv[3];
  if (!key) {
    console.error('Usage: nc-antigravity set-key <your-plugin-key>');
    console.error('Get your key at: https://app.nexus-catalyst.com/dashboard/account?tab=api-keys');
    process.exit(1);
  }

  const { writeSharedConfig, getNcConfigPath } =
    require('@nexus-catalyst/nc-plugin-core') as typeof import('@nexus-catalyst/nc-plugin-core');

  writeSharedConfig({ apiKey: key });
  console.log('✓ Key saved to', getNcConfigPath());
  console.log('  One key works across all NC tool plugins (Claude Code, Cursor, etc.)');
}

function statusCommand(): void {
  const { execSync } = require('child_process') as typeof import('child_process');
  const { readSharedConfig, getNcConfigPath } =
    require('@nexus-catalyst/nc-plugin-core') as typeof import('@nexus-catalyst/nc-plugin-core');

  try {
    const list = execSync('agy plugin list 2>/dev/null', { encoding: 'utf8' });
    const data = JSON.parse(list) as { imports?: Array<{ name: string }> };
    const installed = data.imports?.some(p => p.name === 'nc-nexus-catalyst');
    console.log('Plugin:', installed ? '✓ installed' : '✗ not installed (run: nc-antigravity install)');
  } catch {
    console.log('Plugin: unknown (agy not found or error)');
  }

  const apiKey = process.env.NC_PLUGIN_API_KEY;
  const shared = readSharedConfig();
  if (apiKey) {
    console.log('NC_PLUGIN_API_KEY: (set via env)');
  } else if (shared.apiKey) {
    console.log('NC_PLUGIN_API_KEY: (set via', getNcConfigPath() + ')');
  } else {
    console.log('NC_PLUGIN_API_KEY: not set — run `nc-antigravity set-key "nc_pk_live_..."`');
  }
}

function printHelp(): void {
  console.log(`
Nexus-Catalyst Antigravity CLI Plugin

Usage:
  nc-antigravity install            Install NC memory plugin via agy
  nc-antigravity set-key <key>      Save your plugin API key
  nc-antigravity uninstall          Uninstall the NC plugin
  nc-antigravity status             Show installation state and key status

Quick start:
  nc-antigravity install
  nc-antigravity set-key "nc_pk_live_..."

Get your key at: https://app.nexus-catalyst.com/dashboard/account?tab=api-keys
`);
}
