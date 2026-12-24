// node checks/go.mjs [name ...]   bundles and runs checks/<name>.ts, all of them by default
import { build } from 'esbuild';
import { readdirSync, mkdirSync } from 'fs';
import { spawnSync } from 'child_process';
const want = process.argv.slice(2), all = readdirSync('checks').filter((f) => f.endsWith('.ts') && !f.startsWith('_')).map((f) => f.slice(0, -3));
mkdirSync('.tmp', { recursive: true });
let bad = 0;
for (const n of want.length ? want : all) {
  await build({ entryPoints: [`checks/${n}.ts`], bundle: true, platform: 'node', format: 'esm', outfile: `.tmp/${n}.mjs`, logLevel: 'error' });
  console.log(`\n== ${n}`); if (spawnSync(process.execPath, [`.tmp/${n}.mjs`], { stdio: 'inherit' }).status) bad++;
}
process.exit(bad ? 1 : 0);
