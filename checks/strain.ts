/** Limits that are not the airframe's: fuel, oil and coolant upside down, time at full power, too many turns, and the person flying. */
import { RATE } from '../src/sim/world';
import { unit } from '../src/sim/math';
import type { Blueprint, Feed } from '../src/sim/parts';
import { Body } from '../src/pilot/body';
import { words } from '../src/game/advice';
import { spitfireBook, bf109Book, diveLimit } from '../src/vehicles/book';
import { spitfire } from '../src/vehicles/spitfire';
import { bf109 } from '../src/vehicles/bf109';
import { rig } from './_lab';

let bad = 0; const say = (ok: boolean, t: string) => { console.log(`  ${ok ? 'ok ' : 'BAD'} ${t}`); if (!ok) bad++; };
const near = (a: number, b: number, by: number) => Math.abs(a - b) <= by;

// 1. the body, against a centrifuge: relaxed people, load rising steadily from 1 g
const spin = (rate: number) => { const b = new Body(false); let g = 1, dark = 0, blind = 0, out = 0, t0 = 0, t = 0; while (!out && g < 20) { g += rate / 60; t += 1 / 60; b.step(1 / 60, g); if (!dark && b.sight < 0.8) { dark = g; t0 = t; } if (!blind && b.sight < 0.1) blind = g; if (b.out) out = g; } return { dark, blind, out, gap: t - t0 }; };
{
  const a = spin(1); say(near(a.dark, 4.1, 0.7) && near(a.blind, 4.7, 0.8) && near(a.out, 5.4, 0.9), `rising 1 g/s: dark at ${a.dark.toFixed(1)} g, blind at ${a.blind.toFixed(1)}, out at ${a.out.toFixed(1)} (1,000 people: 4.1, 4.7, 5.4, spread 0.7 to 0.9)`);
  const b = spin(2.5), c = spin(7); say(near(c.gap, 1, 0.5), `from dark to out: ${c.gap.toFixed(1)} s rising 7 g/s (Stoll 1956: 1.0)`); console.log(`      known gap: ${b.gap.toFixed(1)} s rising 2.5 g/s, where Stoll measured 2.8`);
  const hold = (g: number) => { const p = new Body(); let dark = 0, out = 0; for (let t = 0; t < 90 && !out; t += 1 / 60) { p.step(1 / 60, g); if (!dark && p.sight < 0.5) dark = t; if (p.out) out = t; } return `${g} g: ${dark ? `half dark after ${dark.toFixed(1)} s` : 'keeps sight'}${out ? `, out after ${out.toFixed(1)} s` : ''}`; };
  console.log(`      a trained pilot holding ${[4, 5, 6, 7, 8].map(hold).join('; ')}`);
  const r = new Body(); let red = 0; for (let t = 0; t < 5; t += 1 / 60) r.step(1 / 60, -3); red = r.red; const e = new Body(); for (let t = 0; t < 5; t += 1 / 60) e.step(1 / 60, -1); say(red > 0.5 && e.red < 0.05, `-3 g for 5 s reddens the view (${(red * 100).toFixed(0)}%), hanging upside down at -1 does not`);
}
// 2. engines upside down: held on their backs by hand of god, so that only the supplies are being looked at
const flip = (plan: Blueprint, g: number, secs: number, after = 8) => {
  const { w, m, run } = rig(plan, 3000, 130, 1); run(2, () => unit([1, 0, 0])); const start = m.motors[0].power; let cut = 0, oil = 0, back = 0, boil = 0, top = 0; const e = m.motors[0];
  for (let i = 0; i < RATE * (secs + after); i++) {
    const t = i / RATE; m.load[1] = t < secs ? g : 1; const keep = { v: [...m.vel], q: [...m.q], w: [...m.omega], p: [...m.pos] }; w.step();
    m.vel = keep.v as never; m.q = keep.q as never; m.omega = keep.w as never; m.pos = keep.p as never;
    if (!cut && e.power < start * 0.1) cut = t + 1e-3; if (!oil && m.starved(e, 'oil')) oil = t; if (!boil && e.temp > e.part.heat.limit) boil = t; if (t > secs && !back && e.power > start * 0.6) back = t - secs + 1e-3; top = Math.max(top, m.shafts[0].omega * e.part.gear * 9.549);
  }
  return { cut, oil, boil, back, wear: e.wear, rpm: top };
};
const float = (plan: Blueprint): Blueprint => ({ ...plan, parts: plan.parts.map((p) => p.kind === 'motor' ? { ...p, feeds: [{ id: 'float chamber', what: 'fuel', below: 0.1, lasts: 0.4, back: 3 } as Feed, ...p.feeds!] } : p) });
for (const [name, plan, early] of [['Spitfire LF Mk IX', spitfire(1), false], ['the same with an early float carburettor', float(spitfire(1)), true], ['Bf 109 G-6', bf109(1), false]] as const) {
  const push = flip(plan, -0.5, 3), long = flip(plan, -1, 25);
  say(early ? push.cut > 0 && push.cut < 1.2 && push.back > 2 : !push.cut && push.wear === 0, `${name}: a 3 s push ${push.cut ? `cuts the engine after ${push.cut.toFixed(1)} s, back ${push.back.toFixed(1)} s after pulling` : 'does nothing to the engine'}`);
  say(long.oil > 5 && long.cut > 0 && long.wear > 0.01, `${name}: on its back for 25 s: oil gone at ${long.oil.toFixed(0)} s, fuel at ${long.cut.toFixed(1)} s, ${(long.wear * 100).toFixed(0)}% of power lost for good, most rpm ${long.rpm.toFixed(0)}, ${long.boil ? `boils at ${long.boil.toFixed(0)} s` : 'does not boil'}`);
}
// 3. time at full power
for (const [name, plan, limit] of [['Spitfire', spitfire(1), 300], ['Bf 109', bf109(1), 180]] as const) {
  const { m, run } = rig(plan, 1000, 150, 1.1); run(limit - 10, () => unit([1, (1000 - m.pos[1]) * 0.001 - m.vel[1] * 0.004, 0])); const before = m.motors[0].wear, warned = words(m, new Body(), undefined).some((k) => k.id === 'boost');
  run(70, () => unit([1, (1000 - m.pos[1]) * 0.001 - m.vel[1] * 0.004, 0])); const after = m.motors[0].wear; m.inputs.throttle = 1; run(20, () => unit([1, 0, 0]));
  say(before === 0 && warned && after > 0.02 && after < 0.05 && Math.abs(m.motors[0].wear - after) < 1e-3, `${name}: ${limit / 60} minutes at full power is free (${(before * 100).toFixed(2)}%) and warned of, one more costs ${(after * 100).toFixed(1)}%, and 100% throttle stops it`);
}
// 4. no false alarms in ordinary flying, and the right words in extraordinary flying
for (const [name, make, book] of [['Spitfire', spitfire, spitfireBook], ['Bf 109', bf109, bf109Book]] as const) {
  const { m, run } = rig(make(0.6), 2000, 125, 1.1), b = new Body(), seen = new Set<string>(), look = () => { b.step(1 / RATE, m.load[1]); for (const k of words(m, b, book)) seen.add(k.id); };
  run(30, (t) => unit([Math.cos(t * 0.2), 0.05, Math.sin(t * 0.2)]), look); say(!seen.size, `${name}: 30 s of ordinary turning at full power says nothing${seen.size ? `: ${[...seen]}` : ''}`);
  const r2 = rig(make(0.6), 7000, 170, 1.1), s2 = new Set<string>(); r2.run(25, () => unit([0.5, -0.86, 0]), () => { for (const k of words(r2.m, new Body(), book)) s2.add(k.id); });
  say(s2.has('dive'), `${name}: a full power dive from 7 km warns past ${diveLimit(book, 5000).toFixed(0)} km/h at 5 km (says ${[...s2].join(', ')})`);
}
process.exit(bad ? 1 : 0);
