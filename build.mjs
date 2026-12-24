import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'fs';
const same = { bundle: true, minify: !process.argv.includes('--dev'), charset: 'utf8', format: 'iife', target: 'es2020', write: false };
const tile = (await build({ ...same, entryPoints: ['src/render/tile.worker.ts'] })).outputFiles[0].text;
const r = await build({ ...same, entryPoints: ['src/main.ts'], define: { __TILE_WORKER__: JSON.stringify(tile) } });
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
mkdirSync('dist', { recursive: true });
writeFileSync('dist/fighterplanes.html', readFileSync('src/index.html', 'utf8').replace('__SCRIPT__', () => js));
console.log('dist/fighterplanes.html', (js.length / 1024).toFixed(0) + ' KB');
