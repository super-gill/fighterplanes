import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'fs';
import { execFileSync } from 'child_process';

// The stamp in the corner of the screen: which build this is, when it was made (London time) and from which commit.
// Only the publish workflow on main makes a LIVE one. Anything else is a TEST build, named with --name "damage model",
// or by its last commit if nobody named it. "+ edits" means it holds changes that are not in that commit.
const git = (...a) => { try { return execFileSync('git', a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return ''; } };
function stamp() {
  const live = process.env.GITHUB_ACTIONS === 'true' && process.env.GITHUB_REF === 'refs/heads/main', at = process.argv.indexOf('--name');
  const name = (at > 0 && process.argv[at + 1]) || git('log', '-1', '--format=%s') || 'unnamed', short = name.length > 40 ? name.slice(0, 39).trimEnd() + '…' : name;
  const when = new Date().toLocaleString('en-GB', { timeZone: 'Europe/London', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).replace(',', '');
  return [live ? 'LIVE' : `TEST: ${short}`, when, (git('rev-parse', '--short=7', 'HEAD') || 'no commit') + (git('status', '--porcelain') ? ' + edits' : '')].join(' · ');
}
const same = { bundle: true, minify: !process.argv.includes('--dev'), charset: 'utf8', format: 'iife', target: 'es2020', write: false };
const tile = (await build({ ...same, entryPoints: ['src/render/tile.worker.ts'] })).outputFiles[0].text;
const r = await build({ ...same, entryPoints: ['src/main.ts'], define: { __TILE_WORKER__: JSON.stringify(tile) } });
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
// the tab icon goes inside the page, so the one file stays complete when it is handed over on its own
const icon = 'data:image/svg+xml;base64,' + Buffer.from(readFileSync('src/favicon.svg', 'utf8').replace(/<!--[^]*?-->\s*/g, '')).toString('base64');
mkdirSync('dist', { recursive: true });
const mark = stamp(), safe = mark.replace(/&/g, '&amp;').replace(/</g, '&lt;');
writeFileSync('dist/fighterplanes.html', readFileSync('src/index.html', 'utf8').replace('__ICON__', () => icon).replace('__STAMP__', () => safe).replace('__SCRIPT__', () => js));
console.log('dist/fighterplanes.html', (js.length / 1024).toFixed(0) + ' KB', mark);
