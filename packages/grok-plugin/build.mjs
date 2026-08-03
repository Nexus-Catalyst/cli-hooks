// Hooks + cli bundle to dist/ (self-contained, like antigravity-plugin).
import { build } from 'esbuild';
import { mkdir } from 'fs/promises';
await mkdir('dist/hooks', { recursive: true });
const shared = {
  bundle: true, platform: 'node', target: 'node18', format: 'cjs',
  banner: { js: '// GENERATED FILE — do not edit. Source: src/. Rebuild: npm run build.' },
};
await Promise.all([
  build({ ...shared, entryPoints: ['src/hooks/stop.ts'], outfile: 'dist/hooks/stop.js' }),
  build({ ...shared, entryPoints: ['src/cli.ts'], outfile: 'dist/cli.js' }),
  build({ ...shared, entryPoints: ['src/index.ts'], outfile: 'dist/index.js' }),
]);
console.log('grok-plugin build complete');
