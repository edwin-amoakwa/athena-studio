import { build, context } from 'esbuild';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const watch = process.argv.includes('--watch');

// Built straight into the Angular app's public/ folder: `ng serve` exposes it at
// /widget/athena-widget.js during development, and `ng build` copies it into
// dist/athena-studio/browser/widget/ via the existing assets glob — so the script is
// served from this project's own origin with no separate copy step.
const outdir = resolve(root, '..', 'public/widget');

const shared = {
  entryPoints: [resolve(root, 'src/index.ts')],
  bundle: true,
  target: ['es2019'],
  minify: !watch,
  sourcemap: watch,
  logLevel: 'info',
};

const builds = [
  // No globalName: src/index.ts assigns window.AthenaWidget itself, and esbuild's
  // globalName assignment would clobber it with the module namespace ({ default: … }).
  { ...shared, format: 'iife', outfile: resolve(outdir, 'athena-widget.js') },
  { ...shared, format: 'esm', outfile: resolve(outdir, 'athena-widget.esm.js') },
];

if (watch) {
  const contexts = await Promise.all(builds.map((options) => context(options)));
  await Promise.all(contexts.map((ctx) => ctx.watch()));
  console.log('[athena-widget] watching for changes…');
} else {
  await Promise.all(builds.map((options) => build(options)));
}
