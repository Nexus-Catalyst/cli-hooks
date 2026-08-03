// Hook scripts go to hooks/ (package root) — this is what agy plugin install copies.
// CLI goes to dist/ — only needed if running nc-antigravity set-key / status locally.
import { build } from 'esbuild';
import { mkdir } from 'fs/promises';

await mkdir('hooks', { recursive: true });
await mkdir('dist', { recursive: true });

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
    outfile: 'hooks/user-prompt-submit.js',
  }),
  build({
    ...shared,
    entryPoints: ['src/hooks/stop.ts'],
    outfile: 'hooks/stop.js',
  }),
  build({
    ...shared,
    entryPoints: ['src/cli.ts'],
    outfile: 'dist/cli.js',
  }),
]);

console.log('antigravity-plugin build complete');
