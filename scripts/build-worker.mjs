import { build } from 'esbuild';
await build({ entryPoints: ['worker/index.ts'], bundle: true, format: 'esm', target: 'es2022', outfile: 'out/_worker.js', minify: true, logLevel: 'info' });
