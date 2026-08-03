import { execSync } from 'child_process';
import { resolve, dirname } from 'path';

/** Absolute path to the plugin root (where plugin.json lives). */
export function pluginSourceDir(): string {
  // Compiled to dist/cli.js → go up one level to get package root.
  return resolve(dirname(resolve(__filename)), '..');
}

export function install(): void {
  const dir = pluginSourceDir();
  try {
    execSync(`agy plugin install ${dir}`, { stdio: 'inherit' });
  } catch {
    throw new Error('agy plugin install failed — is agy installed? (https://antigravity.dev)');
  }
}

export function uninstall(): void {
  try {
    execSync('agy plugin uninstall nc-nexus-catalyst', { stdio: 'inherit' });
  } catch {
    throw new Error('agy plugin uninstall failed — is agy installed?');
  }
}
