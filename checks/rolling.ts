/**
 * Rolling while pulling. Near the stall the flow lets go in patches about as wide as the chord, and takes hold again when the wing is eased. No sliver of wing may
 * stall by itself and stay so, dragging against the roll, and it must not matter how finely the wing is cut up for the sums.
 */
import { rig, RATE } from './_lab';
import { type V3, add, clamp, mul, unit } from '../src/sim/math';
import type { Blueprint, Foil } from '../src/sim/parts';
import { spitfire } from '../src/vehicles/spitfire';
import { bf109 } from '../src/vehicles/bf109';
import { fw190 } from '../src/vehicles/fw190';
import { p47 } from '../src/vehicles/p47';
import { a6m2 } from '../src/vehicles/a6m2';
let bad = 0; const deg = 57.2958, say = (ok: boolean, t: string) => { console.log(`  ${ok ? 'ok ' : 'BAD'} ${t}`); if (!ok) bad++; };
/** the same machine with every foil cut into `n` side by side, for what the air does: they are not made to break */
const finer = (p: Blueprint, n: number): Blueprint => ({ ...p, parts: p.parts.flatMap((f) => f.kind !== 'foil' || n < 2 ? [f] : Array.from({ length: n }, (_, i): Foil => ({
  ...f, id: i ? `${f.id} cut ${i}` : f.id, at: add(f.at, mul(f.half, (2 * i + 1) / n - 1)) as V3, half: mul(f.half, 1 / n), area: f.area / n, mass: (f.mass ?? 0) / n, strength: undefined, twist: undefined, hp: undefined }))) });
/** Pull to `first` degrees, settle at `then`, and roll with full aileron: rate after a second and a half. */
function roll(plan: Blueprint, mps: number, first: number, then: number, way: number) {
  const { m, w, run } = rig(plan, 2500, mps, 1.1); run(0.5, () => unit([1, 0.02, 0]));
  for (let i = 0; i < 3 * RATE; i++) {
    const t = i / RATE, want = (t < 1 ? first : then) / deg; m.inputs.roll = t > 1.5 ? way : clamp(-m.omega[0] * 2, -1, 1);
    m.inputs.pitch = clamp(0.1 + (want - m.alpha) * 8 - (m.omega[2] - m.load[1] * 9.8 / m.speed) * 0.9, -1, 1); m.inputs.yaw = clamp(m.beta * 4 + m.omega[1] * 0.8, -1, 1); w.step();
  }
  return m.omega[0] * way * deg;
}
for (const [make, stalls] of [[spitfire, 13], [bf109, 15], [fw190, 15], [p47, 15], [a6m2, 15]] as const) for (const way of [1, -1]) {
  const side = way > 0 ? 'right' : 'left', fresh = roll(make(), 78, 8, 8, way), after = roll(make(), 78, stalls, 8, way), cut = [2, 3].map((n) => roll(finer(make(), n), 78, stalls, 8, way));
  say(after > 0.85 * fresh && cut.every((c) => Math.abs(c / after - 1) < 0.15), `${make().name}, ${side} at 8 degrees of attack: ${fresh.toFixed(0)} deg/s, ${after.toFixed(0)} after touching the stall; ${cut.map((c) => c.toFixed(0)).join(' and ')} with the wing cut 2 and 3 times as fine`);
}
process.exit(bad ? 1 : 0);
