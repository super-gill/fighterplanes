// node tools/flight.mjs <saved flight> [at T | hands T0 T1 | table WHO T0 T1 [EVERY] [columns] | picture T0 T1 [EVERY] | columns | tacview OUT]
import { build } from 'esbuild';
import { mkdirSync } from 'fs';
import { dirname, resolve } from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..'), out = resolve(root, '.tmp/flight.mjs');
mkdirSync(dirname(out), { recursive: true });
await build({ entryPoints: [resolve(root, 'tools/flight.ts')], bundle: true, platform: 'node', format: 'esm', outfile: out, logLevel: 'error' });
await import(pathToFileURL(out).href);
