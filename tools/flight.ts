/** Reads a saved flight from the command line. See README.md for what to ask it. */
import { readFileSync, writeFileSync } from 'fs';
import { load } from '../src/game/keep';
import { summary, nameOf, clock } from '../src/game/debrief';
import { tacview } from '../src/game/tacview';
import type { Track } from '../src/sim/track';

const [file, what = 'summary', ...rest] = process.argv.slice(2);
if (!file) { console.log('Which file? node tools/flight.mjs <saved flight> [at | hands | table | picture | pad | columns | tacview]'); process.exit(1); }
const f = await load(readFileSync(file, 'utf8')), num = rest.map(Number), neat = (x: number) => String(+x.toFixed(4));
/** the rows between two times, no closer together than `every` */
function csv(t: Track, a: number, b: number, every: number, want: string[]) {
  const ids = want.length ? want : t.channels.map((c) => c.id).filter((c) => c !== 't'), missing = ids.filter((c) => t.column(c) < 0); if (missing.length) throw new Error(`No column ${missing.join(', ')}. Ask for "columns".`);
  console.log(['t', ...ids].join(',')); let last = -Infinity; for (let r = Math.max(0, t.find(a, f.rate)); r < t.rows; r++) { const at = t.when(r, f.rate); if (at > b) break; if (at - last < every - 1e-4) continue; last = at; console.log([neat(at), ...ids.map((c) => neat(t.get(r, t.column(c))))].join(',')); }
}
const show = (e: object) => Object.entries(e).filter(([k]) => k !== 't' && k !== 'type').map(([k, v]) => `${k}=${typeof v === 'object' ? JSON.stringify(v) : v}`).join(' ');
if (what === 'summary') console.log([JSON.stringify(f.about), `${clock(f.length)} long${f.cut ? ', cut short' : ''}`, '', ...summary(f)].join('\n'));
else if (what === 'columns') { f.crafts.forEach((c, i) => console.log(`${i} ${nameOf(c)} (${c.plan}), every ${(c.track.every / f.rate).toFixed(3)} s: ${c.track.channels.map((k) => k.id).join(' ')}`)); for (const k in f.extra) console.log(`${k}, ${f.extra[k].rows} rows: ${f.extra[k].channels.map((c) => c.id).join(' ')}`); console.log(`entries: ${[...new Set(f.entries.map((e) => e.type))].join(' ')}`); }
else if (what === 'at') {
  const t = num[0]; f.crafts.forEach((c, i) => { const k = c.track, r = Math.max(0, k.find(t, f.rate)); console.log(`\n${i} ${nameOf(c)}: ${k.channels.map((h, j) => `${h.id}=${neat(k.get(r, j))}`).join(' ')}`); });
  for (const n in f.extra) { const k = f.extra[n], r = k.find(t, f.rate); if (r >= 0) console.log(`\n${n}: ${k.channels.map((h, j) => `${h.id}=${neat(k.get(r, j))}`).join(' ')}`); }
  console.log(); for (const e of f.entries) if (Math.abs(e.t - t) < 2) console.log(`${e.t} ${e.type} ${show(e)}`);
} else if (what === 'hands') {
  const [a, b] = num, m = f.extra.mouse, out = f.entries.filter((e) => e.t >= a && e.t <= b && ['key', 'wheel', 'screen', 'call', 'warning', 'pause', 'bookmark'].includes(e.type)).map((e) => ({ t: e.t, s: e.type === 'key' ? `${e.down ? 'press  ' : 'release'} ${e.key}` : `${e.type} ${show(e)}` }));
  if (m) for (let r = Math.max(0, m.find(a, f.rate)); r < m.rows && m.get(r, 0) <= b; r++) if (m.get(r, 0) >= a) out.push({ t: m.get(r, 0), s: `mouse   ${m.get(r, 1)} ${m.get(r, 2)}${m.get(r, m.column('false')) ? '   false, ignored' : ''}` });
  out.sort((x, y) => x.t - y.t).forEach((l) => console.log(`${l.t.toFixed(3)}  ${l.s}`));
} else if (what === 'table') { const every = Number.isFinite(num[3]) ? num[3] : 0; csv(f.crafts[num[0]].track, num[1], num[2], every, rest.slice(Number.isFinite(num[3]) ? 4 : 3)); }
else if (what === 'picture') { if (!f.extra.picture) throw new Error('This recording has no pictures.'); csv(f.extra.picture, num[0], num[1], num[2] || 0, []); }
else if (what === 'pad') { if (!f.extra.pad) throw new Error('No controller was used in this flight.'); csv(f.extra.pad, num[0], num[1], num[2] || 0, []); }
else if (what === 'tacview') { writeFileSync(rest[0], tacview(f)); console.log(`Written to ${rest[0]}`); }
else console.log(`I do not know "${what}".`);
