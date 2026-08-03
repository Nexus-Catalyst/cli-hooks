// esbuild bundles each hook script into a self-contained CJS file.
// No node_modules dependency at runtime — hooks start in ~50ms.
import { build } from 'esbuild';
import { mkdir } from 'fs/promises';

await mkdir('dist/hooks', { recursive: true });

const shared = {
  bundle: true,
  platform: 'node',
  target: 'node18',
  format: 'cjs',
  sourcemap: false,
  minify: false,
  banner: {
    js: '// GENERATED FILE — do not edit. Source: src/. Rebuild: npm run build (CI verifies this file matches src/).',
  },
};

await Promise.all([
  build({
    ...shared,
    entryPoints: ['src/hooks/user-prompt-submit.ts'],
    outfile: 'dist/hooks/user-prompt-submit.js',
  }),
  build({
    ...shared,
    entryPoints: ['src/hooks/stop.ts'],
    outfile: 'dist/hooks/stop.js',
  }),
  build({
    ...shared,
    entryPoints: ['src/hooks/stop-periodic.ts'],
    outfile: 'dist/hooks/stop-periodic.js',
  }),
  build({
    ...shared,
    entryPoints: ['src/hooks/session-end.ts'],
    outfile: 'dist/hooks/session-end.js',
  }),
  build({
    ...shared,
    entryPoints: ['src/cli.ts'],
    outfile: 'dist/cli.js',
  }),
]);

console.log('cc-plugin build complete');
