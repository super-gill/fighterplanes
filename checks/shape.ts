/** Is the drawn aircraft the shape of the real one, and does it agree with the one the sim flies? */
import { Quaternion, Vector3 } from 'three';
import { spitfire as drawing } from '../src/render/spitfire';
import type { Kit } from '../src/render/kit';
import { spitfire } from '../src/vehicles/spitfire';
import type { Foil } from '../src/sim/parts';
import { side, plan, wing } from './shapes/spitfire9';
let bad = 0; const say = (ok: boolean, t: string) => { console.log(`  ${ok ? 'ok ' : 'BAD'} ${t}`); if (!ok) bad++; };
const sim = spitfire(), kit: Kit = drawing(sim);

/** every triangle at rest, wheels up, without the airscrew blades */
const add = (to: number[], p: number[], at: readonly number[] = [0, 0, 0]) => { for (let i = 0; i < p.length; i++) to.push(p[i] + at[i % 3]); };
const only = (group: string) => { const to: number[] = []; for (const p of kit.pieces) if (group ? p.id?.startsWith(group) : !p.id?.startsWith('20 mm')) add(to, p.skin.pos, p.hinge?.at); return to; };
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
const FIN = -5.35; judge('top line from the side', side.filter(([x]) => x > FIN).map(([x, t]): [number, number] => [x, cut(all, 0, x, 1)[1] - t]).filter(known), 0.04, 0.1);
judge('bottom line from the side', side.map(([x, , b]): [number, number] => [x, cut(all, 0, x, 1)[0] - b]).filter(known), 0.04, 0.1);
judge('front of the fin', side.filter(([x, t]) => x < FIN && t > 0.4).map(([x, t]) => [t, cut(fins, 1, t, 0)[1] - x]), 0.1, 0.13);
judge('body and tailplane from above', plan.map(([x, h]) => [x, cut(all, 0, x, 2)[1] - h]), 0.045, 0.12);
judge('wing leading edge', wing.map(([z, l]) => [z, cut(wings, 2, z, 0)[1] - l]), 0.03, 0.08);
// the print's wing is 2.64 m deep at the root where Supermarine's is 100 inches, so its depth is brought to the published size first
const deep = 2.54 / 2.64; judge('wing depth', wing.map(([z, l, t]) => { const [a, b] = cut(wings, 2, z, 0); return [z, b - a - (l - t) * deep]; }), 0.05, 0.12);

console.log('against published sizes');
const span = (axis: number) => { let lo = Infinity, hi = -Infinity; for (let i = axis; i < all.length; i += 3) { lo = Math.min(lo, all[i]); hi = Math.max(hi, all[i]); } return hi - lo; };
const size = (name: string, got: number, want: number, tol: number) => say(Math.abs(got / want - 1) < tol, `${name}: ${got.toFixed(2)}, real ${want.toFixed(2)}`);
size('span, m', span(2), 11.227, 0.005); size('length, m', span(0), 9.47, 0.01);

console.log('against the aircraft the sim flies');
/** area of the drawn pieces seen along an axis; every skin is two sided */
const area = (group: string, axis: number) => { let s = 0; const [u, v] = [0, 1, 2].filter((i) => i !== axis); for (const p of kit.pieces) if (p.id?.startsWith(group)) { const q = p.skin.pos; for (let i = 0; i < q.length; i += 9) { const a = Math.abs((q[i + 3 + u] - q[i + u]) * (q[i + 6 + v] - q[i + v]) - (q[i + 6 + u] - q[i + u]) * (q[i + 3 + v] - q[i + v])) / 2; s += a; } } return s / 2; };
const foils = sim.parts.filter((p): p is Foil => p.kind === 'foil'), real = (g: string) => foils.filter((f) => f.group === g).reduce((s, f) => s + f.area, 0);
size('tailplane, m2', area('tailplane', 1), real('tailplane'), 0.06); size('fin and rudder, m2', area('fin', 2), real('fin'), 0.06);
for (const f of foils) if (f.group === 'wing' && f.at[2] > 0.8) { const [lo, hi] = cut(wings, 2, f.at[2], 0), quarter = hi - (hi - lo) / 4; say(Math.abs((hi - lo) / f.chord - 1) < 0.06 && Math.abs(quarter - f.at[0]) < 0.12, `${f.id}: chord ${(hi - lo).toFixed(2)} drawn, ${f.chord.toFixed(2)} flown; quarter chord ${((quarter - f.at[0]) * 100).toFixed(0)} cm apart`); }
// wheels up: how far they stand out of the wing
for (const l of kit.legs) {
  const q = new Quaternion().setFromAxisAngle(new Vector3(...l.axis), l.angle); let out = 0;
  for (let i = 0; i < l.skin.pos.length; i += 3) { const v = new Vector3(l.skin.pos[i], l.skin.pos[i + 1], l.skin.pos[i + 2]).applyQuaternion(q), x = v.x + l.at[0], y = v.y + l.at[1], z = v.z + l.at[2]; let skin = Infinity; for (const p of kit.pieces) if (p.id?.startsWith('wing') && !p.hinge) skin = Math.min(skin, under(p.skin.pos, x, z)); if (skin < Infinity) out = Math.max(out, skin - y); }
  say(out > 0 && out < 0.05, `${l.id} folded away stands ${(out * 100).toFixed(1)} cm out of the wing`);
}
const ids = new Set(sim.parts.map((p) => p.id)), lost = kit.pieces.filter((p) => p.id && !ids.has(p.id)).map((p) => p.id); say(!lost.length, `every piece belongs to a part of the machine${lost.length ? ': not ' + lost : ''}`);
let count = 0; for (const p of kit.pieces) count += p.skin.size + (p.paint?.size ?? 0); say(count < 14000, `${count} triangles`);
process.exit(bad ? 1 : 0);
