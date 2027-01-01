/** Are the drawn aircraft the shape of the real ones, and do they agree with the ones the sim flies? */
import { Quaternion, Vector3 } from 'three';
import { spitfire as drawSpitfire } from '../src/render/spitfire';
import { bf109 as draw109 } from '../src/render/bf109';
import { fw190 as draw190 } from '../src/render/fw190';
import type { Kit } from '../src/render/kit';
import { spitfire } from '../src/vehicles/spitfire';
import type { Blueprint, Foil } from '../src/sim/parts';
import { bf109 } from '../src/vehicles/bf109';
import { fw190 } from '../src/vehicles/fw190';
import { p47 } from '../src/vehicles/p47';
import { p47 as draw47 } from '../src/render/p47';
import { a6m2 } from '../src/vehicles/a6m2';
import { a6m2 as drawZero } from '../src/render/a6m2';
import * as zero from './shapes/a6m2';
import * as thunder from './shapes/p47d';
import * as nine from './shapes/spitfire9';
import * as gustav from './shapes/bf109g6';
import * as anton from './shapes/fw190a5';
let bad = 0; const say = (ok: boolean, t: string) => { console.log(`  ${ok ? 'ok ' : 'BAD'} ${t}`); if (!ok) bad++; };
type Row = [number, number, number];
/** `fin` is where the tail fin starts, `rudder` where its back edge does if the source has the right one, `deep` brings the wing's depth in the source to the published size, `guns` are pieces the outlines leave out */
interface Case { sim: Blueprint; draw: (p: Blueprint) => Kit; real: { side: Row[]; plan: [number, number][]; wing: Row[]; tail?: Row[] }; fin: number; rudder?: number; deep: number; span: number; length: number; guns?: string }
const cases: Case[] = [
  // the print's wing is 2.64 m deep at the root where Supermarine's is 100 inches
  { sim: spitfire(), draw: drawSpitfire, real: nine, fin: -5.35, deep: 2.54 / 2.64, span: 11.227, length: 9.47, guns: '20 mm' },
  { sim: bf109(), draw: draw109, real: gustav, fin: -4.8, rudder: -6, deep: 1, span: 9.924, length: 9.02 },
  // the silhouette's wing is 1.8% shallower than the 2.30 m the handbook gives at the body
  { sim: fw190(), draw: draw190, real: anton, fin: -4.98, rudder: -6.1, deep: 1.018, span: 10.506, length: 9.0, guns: 'MG' },
  { sim: p47(), draw: draw47, real: thunder, fin: -5.8, rudder: -7, deep: 1 / 1.022, span: 12.43, length: 11.02, guns: '.50' },
  { sim: a6m2(), draw: drawZero, real: zero, fin: -4.45, rudder: -6.1, deep: 0.976, span: 12, length: 9.06, guns: '20 mm' },
];
function look({ sim, draw, real: { side, plan, wing, tail }, fin: FIN, rudder, deep, span: SPAN, length: LENGTH, guns }: Case) {
const kit = draw(sim); console.log(`\n${sim.name}`);

/** every triangle at rest, wheels up, without the airscrew blades */
const add = (to: number[], p: number[], at: readonly number[] = [0, 0, 0]) => { for (let i = 0; i < p.length; i++) to.push(p[i] + at[i % 3]); };
const only = (group: string) => { const to: number[] = []; for (const p of kit.pieces) if (group ? p.id?.startsWith(group) : !(guns && p.id?.startsWith(guns))) add(to, p.skin.pos, p.hinge?.at); return to; };
const all = only(''), wings = only('wing'), fins = only('fin'); add(all, kit.glass.pos); add(all, kit.airscrew.spinner.pos, kit.airscrew.at);
/** lowest and highest value of one axis where the drawing is cut across another */
function cut(all: number[], axis: number, at: number, along: number): [number, number] {
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < all.length; i += 9) for (let e = 0; e < 3; e++) { const a = i + e * 3, b = i + ((e + 1) % 3) * 3, u = all[a + axis] - at, v = all[b + axis] - at; if (u * v > 0 || u === v) continue; const y = all[a + along] + (all[b + along] - all[a + along]) * u / (u - v); lo = Math.min(lo, y); hi = Math.max(hi, y); }
  return [lo, hi];
}
/** lowest skin above or below a point on the ground plan */
function under(p: number[], x: number, z: number) {
  let low = Infinity;
  for (let i = 0; i < p.length; i += 9) { const [ax, ay, az, bx, by, bz, cx, cy, cz] = p.slice(i, i + 9), d = (bx - ax) * (cz - az) - (cx - ax) * (bz - az); if (Math.abs(d) < 1e-9) continue; const u = ((x - ax) * (cz - az) - (cx - ax) * (z - az)) / d, v = ((bx - ax) * (z - az) - (x - ax) * (bz - az)) / d; if (u >= 0 && v >= 0 && u + v <= 1) low = Math.min(low, ay + u * (by - ay) + v * (cy - ay)); }
  return low;
}
const judge = (name: string, d: [number, number][], mean: number, most: number) => { const m = d.reduce((s, v) => s + Math.abs(v[1]), 0) / d.length, w = d.reduce((a, b) => (Math.abs(b[1]) > Math.abs(a[1]) ? b : a)); say(m < mean && Math.abs(w[1]) < most, `${name}: ${(m * 100).toFixed(1)} cm out on average, ${(w[1] * 100).toFixed(0)} cm at worst (at ${w[0].toFixed(2)}), over ${d.length} places`); if (process.argv.includes('-v')) console.log(d.map((v) => `${v[0].toFixed(2)}:${(v[1] * 100).toFixed(0)}`).join(' ')); };

console.log('against the outline of the real aircraft');
const known = (v: [number, number]) => !Number.isNaN(v[1]);
judge('top line from the side', side.filter(([x, t]) => x > FIN || (rudder && x > rudder && t > 1.4)).map(([x, t]): [number, number] => [x, cut(all, 0, x, 1)[1] - t]).filter(known), 0.04, 0.1);
judge('bottom line from the side', side.map(([x, , b]): [number, number] => [x, cut(all, 0, x, 1)[0] - b]).filter(known), 0.04, 0.1);
judge('front of the fin', side.filter(([x, t]) => x < FIN && t > 0.4 && (!rudder || x > rudder && t < 1.4)).map(([x, t]) => [t, cut(fins, 1, t, 0)[1] - x]), 0.1, 0.13);
if (rudder) judge('back of the rudder', side.filter(([x, t]) => x < rudder && t > 0.4).map(([x, t]) => [t, cut(fins, 1, t, 0)[0] - x]), 0.05, 0.1);
judge('body and tailplane from above', plan.map(([x, h]) => [x, cut(all, 0, x, 2)[1] - h]), 0.045, 0.12);
judge('wing leading edge', wing.map(([z, l]) => [z, cut(wings, 2, z, 0)[1] - l]), 0.03, 0.08);
judge('wing depth', wing.map(([z, l, t]) => { const [a, b] = cut(wings, 2, z, 0); return [z, b - a - (l - t) * deep]; }), 0.05, 0.12);
if (tail) { const planes = only('tailplane'); judge('tailplane leading edge', tail.map(([z, l]) => [z, cut(planes, 2, z, 0)[1] - l]), 0.03, 0.08); judge('tailplane trailing edge', tail.map(([z, , t]) => [z, cut(planes, 2, z, 0)[0] - t]), 0.03, 0.08); }

console.log('against published sizes');
const span = (axis: number) => { let lo = Infinity, hi = -Infinity; for (let i = axis; i < all.length; i += 3) { lo = Math.min(lo, all[i]); hi = Math.max(hi, all[i]); } return hi - lo; };
const size = (name: string, got: number, want: number, tol: number) => say(Math.abs(got / want - 1) < tol, `${name}: ${got.toFixed(2)}, real ${want.toFixed(2)}`);
size('span, m', span(2), SPAN, 0.005); size('length, m', span(0), LENGTH, 0.01);

console.log('against the aircraft the sim flies');
/** area of the drawn pieces seen along an axis; every skin is two sided */
const area = (group: string, axis: number) => { let s = 0; const [u, v] = [0, 1, 2].filter((i) => i !== axis); for (const p of kit.pieces) if (p.id?.startsWith(group)) { const q = p.skin.pos; for (let i = 0; i < q.length; i += 9) { const a = Math.abs((q[i + 3 + u] - q[i + u]) * (q[i + 6 + v] - q[i + v]) - (q[i + 6 + u] - q[i + u]) * (q[i + 3 + v] - q[i + v])) / 2; s += a; } } return s / 2; };
const foils = sim.parts.filter((p): p is Foil => p.kind === 'foil'), flown = (g: string) => foils.filter((f) => f.group === g).reduce((s, f) => s + f.area, 0);
// the flown tailplane runs straight through the body, so the strip the body hides is added to the drawn one
const planes = only('tailplane'); let hidden = Infinity; for (let i = 2; i < planes.length; i += 3) hidden = Math.min(hidden, Math.abs(planes[i])); const [rear, fore] = cut(planes, 2, hidden + 0.001, 0);
size('tailplane with the part inside the body, m2', area('tailplane', 1) + 2 * hidden * (fore - rear), flown('tailplane'), 0.06); size('fin and rudder, m2', area('fin', 2), flown('fin'), 0.06);
for (const f of foils) if (f.group === 'wing' && f.at[2] > 0.8) { const [lo, hi] = cut(wings, 2, f.at[2], 0), quarter = hi - (hi - lo) / 4; say(Math.abs((hi - lo) / f.chord - 1) < 0.06 && Math.abs(quarter - f.at[0]) < 0.12, `${f.id}: chord ${(hi - lo).toFixed(2)} drawn, ${f.chord.toFixed(2)} flown; quarter chord ${((quarter - f.at[0]) * 100).toFixed(0)} cm apart`); }
// wheels up: how far they stand out of the wing
for (const l of kit.legs) {
  if (!l.at[2]) continue; // a tail wheel goes into the body
  const q = new Quaternion().setFromAxisAngle(new Vector3(...l.axis), l.angle); let out = 0;
  for (let i = 0; i < l.skin.pos.length; i += 3) { const v = new Vector3(l.skin.pos[i], l.skin.pos[i + 1], l.skin.pos[i + 2]).applyQuaternion(q), x = v.x + l.at[0], y = v.y + l.at[1], z = v.z + l.at[2]; let skin = Infinity; for (const p of kit.pieces) if (p.id?.startsWith('wing') && !p.hinge) skin = Math.min(skin, under(p.skin.pos, x, z)); if (skin < Infinity) out = Math.max(out, skin - y); }
  if (!Number.isFinite(out) || !kit.pieces.some((p) => p.id?.startsWith('wing') && under(p.skin.pos, l.at[0], l.at[2]) < Infinity)) continue; // not one that folds into the wing
  say(out > 0 && out < 0.05, `${l.id} folded away stands ${(out * 100).toFixed(1)} cm out of the wing`);
}
const ids = new Set(sim.parts.map((p) => p.id)), lost = kit.pieces.filter((p) => p.id && !ids.has(p.id)).map((p) => p.id); say(!lost.length, `every piece belongs to a part of the machine${lost.length ? ': not ' + lost : ''}`);
let count = 0; for (const p of kit.pieces) count += p.skin.size + (p.paint?.size ?? 0); say(count < 14000, `${count} triangles`);
}
for (const c of cases) look(c);
process.exit(bad ? 1 : 0);
