// node tools/duels.mjs [rounds] [ref] [skills] [tests] [pairs]   sets the AI pilot as it is now against the one at a git ref (main by default) in many simulated fights
import { build } from 'esbuild';
import { execFileSync, spawn } from 'child_process';
import { mkdirSync } from 'fs';
import { cpus } from 'os';
import { resolve } from 'path';
const [n = '40', ref = 'origin/main', skills = '0.45,0.9', tests = 'rival,zoomer', pairs = 'spitfire:bf109,bf109:spitfire'] = process.argv.slice(2);
mkdirSync('.tmp', { recursive: true });
// the old pilot comes with everything beside it as it was then: src/pilot is read from the ref, the rest from the folder
const at = resolve('src/pilot'), rival = { name: 'rival', setup(b) {
  b.onResolve({ filter: /^rival$/ }, () => ({ path: 'pilot', namespace: 'rival' })); b.onResolve({ filter: /^\.\/\w+$/, namespace: 'rival' }, (a) => ({ path: a.path.slice(2), namespace: 'rival' }));
  b.onLoad({ filter: /.*/, namespace: 'rival' }, (a) => ({ contents: execFileSync('git', ['show', `${ref}:src/pilot/${a.path}.ts`], { encoding: 'utf8' }), loader: 'ts', resolveDir: at })); } };
await build({ entryPoints: ['tools/duels.ts'], bundle: true, platform: 'node', format: 'esm', outfile: '.tmp/duels.mjs', logLevel: 'error', plugins: [rival] });
const cores = Math.max(1, cpus().length), rows = [];
await Promise.all(Array.from({ length: cores }, (_, k) => new Promise((done, fail) => {
  const p = spawn(process.execPath, ['.tmp/duels.mjs', n, skills, tests, String(k), String(cores), pairs], { stdio: ['ignore', 'pipe', 'inherit'] }); let out = '';
  p.stdout.on('data', (d) => { out += d; }); p.on('close', (code) => { if (code) fail(new Error(`a worker stopped with ${code}`)); else { rows.push(...out.trim().split('\n').filter(Boolean).map((l) => JSON.parse(l))); done(); } });
})));
const mean = (l, f) => l.reduce((s, x) => s + f(x), 0) / (l.length || 1), keys = [...new Set(rows.map((r) => r.key))].sort();
console.log('who, against whom'.padEnd(58), ' won lost both none | mean s | energy over the other: at 20, 40, 60 s | own energy lost 15 s after the pass | crashed | guns on him, on us, s | height given away, m | nose back on him after, s');
for (const k of keys) { const l = rows.filter((r) => r.key === k), c = (x) => String(l.filter((r) => r.end === x).length).padStart(4);
  console.log(k.padEnd(58), c('won'), c('lost'), c('both'), c('none'), '|', mean(l, (r) => r.t).toFixed(0).padStart(5), ' |', [0, 1, 2].map((i) => mean(l.filter((r) => r.over[i] !== null), (r) => r.over[i]).toFixed(0).padStart(6)).join(''), '|', mean(l.filter((r) => r.spent !== null), (r) => r.spent).toFixed(0).padStart(6), '|', l.filter((r) => r.crash).length, '|', mean(l, (r) => r.aimed).toFixed(1), mean(l, (r) => r.under).toFixed(1), '|', mean(l, (r) => r.dive).toFixed(0), '|', mean(l, (r) => r.met).toFixed(1)); }
