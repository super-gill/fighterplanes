/** Limits that are not the airframe's: fuel, oil and coolant upside down, time at full power, too many turns, and the person flying. */
import { World, RATE } from '../src/sim/world';
import { Machine } from '../src/sim/machine';
import { attitude, unit } from '../src/sim/math';
import { Pilot } from '../src/pilot/pilot';
import { land } from '../src/game/land';
import type { Blueprint, Feed } from '../src/sim/parts';
import { Body } from '../src/sim/body';
import { words } from '../src/game/advice';
import { spitfireBook, bf109Book, fw190Book, p47Book, a6m2Book, diveLimit } from '../src/vehicles/book';
import { spitfire } from '../src/vehicles/spitfire';
import { bf109 } from '../src/vehicles/bf109';
import { fw190 } from '../src/vehicles/fw190';
import { p47 } from '../src/vehicles/p47';
import { a6m2 } from '../src/vehicles/a6m2';
import { rig } from './_lab';

let bad = 0; const say = (ok: boolean, t: string) => { console.log(`  ${ok ? 'ok ' : 'BAD'} ${t}`); if (!ok) bad++; };
const near = (a: number, b: number, by: number) => Math.abs(a - b) <= by;

// 1. the body, against a centrifuge: relaxed people, load rising steadily from 1 g
const ride = (load: (t: number) => number, secs: number, trained = false) => { const b = new Body(trained); let dark = 0, blind = 0, out = 0; for (let t = 1 / 60; t < secs && !out; t += 1 / 60) { b.step(1 / 60, load(t)); if (!dark && b.sight < 0.8) dark = t; if (!blind && b.sight < 0.1) blind = t; if (b.out) out = t; } return { dark, blind, out }; };
/** the lowest load that does it, put on at 1 g a second and held for 10 s */
const least = (what: 'dark' | 'blind' | 'out') => { let lo = 2, hi = 9; for (let i = 0; i < 9; i++) { const g = (lo + hi) / 2; if (ride((t) => Math.min(g, 1 + t), g + 9)[what]) hi = g; else lo = g; } return hi; };
{
  const [d, b, o] = [least('dark'), least('blind'), least('out')]; say(near(d, 4.1, 0.35) && near(b, 4.7, 0.4) && near(o, 5.4, 0.45), `relaxed, load put on at 1 g/s and held: dark from ${d.toFixed(1)} g, blind from ${b.toFixed(1)}, out from ${o.toFixed(1)} (1,000 people: 4.1, 4.7, 5.4, spread 0.7 to 0.9)`);
  const gaps = ([[2.5, 2.8], [3.5, 2.1], [4.5, 1.7], [5.5, 1.4], [7, 1]] as const).map(([rate, real]) => { const r = ride((t) => Math.min(15, 1 + rate * t), 30); return { rate, real, gap: r.out - r.dark }; });
  say(gaps.every((k) => near(k.gap, k.real, 0.75)), `from dark to out: ${gaps.map((k) => `${k.gap.toFixed(1)} s at ${k.rate} g/s (${k.real})`).join(', ')} (Stoll 1956 in brackets)`);
  const six = ride((t) => Math.min(6, 1 + 3 * t), 30); say(near(six.dark, 2.5, 1) && six.out > 5 && six.out < 8, `relaxed, 6 g put on in 2 s: dark at ${six.dark.toFixed(1)} s, out at ${six.out.toFixed(1)} (2 to 3 and 5 to 8)`);
  const held = [5, 6, 7, 8].map((g) => { const r = ride((t) => Math.min(g, 1 + 6 * t), 120, true), s = (x: number) => (x ? `${x.toFixed(0)} s` : 'never'); return `${g} g: dark ${s(r.dark)}, blind ${s(r.blind)}, out ${s(r.out)}`; });
  console.log(`      a trained pilot from a sharp pull, within 2 minutes: ${held.join('; ')}`);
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
for (const [name, plan, early] of [['Spitfire LF Mk IX', spitfire(1), false], ['the same with an early float carburettor', float(spitfire(1)), true], ['Bf 109 G-6', bf109(1), false], ['Fw 190 A-5', fw190(1), false], ['P-47D-10', p47(1), false], ['A6M2', a6m2(1), true]] as const) {
  const push = flip(plan, -0.5, 3), long = flip(plan, -1, 25);
  say(early ? push.cut > 0 && push.cut < 1.2 && push.back > 2 : !push.cut && push.wear === 0, `${name}: a 3 s push ${push.cut ? `cuts the engine after ${push.cut.toFixed(1)} s, back ${push.back.toFixed(1)} s after pulling` : 'does nothing to the engine'}`);
  say(long.oil > 5 && long.cut > 0 && long.wear > 0.01, `${name}: on its back for 25 s: oil gone at ${long.oil.toFixed(0)} s, fuel at ${long.cut.toFixed(1)} s, ${(long.wear * 100).toFixed(0)}% of power lost for good, most rpm ${long.rpm.toFixed(0)}, ${long.boil ? `boils at ${long.boil.toFixed(0)} s` : 'does not boil'}`);
}
// 3. time at full power
for (const [name, plan, limit] of [['Spitfire', spitfire(1), 300], ['Bf 109', bf109(1), 180], ['Fw 190', fw190(1), 180], ['P-47', p47(1), 300], ['Zero', a6m2(1), 180]] as const) {
  const { m, run } = rig(plan, 1000, 150, 1.1); run(limit - 10, () => unit([1, (1000 - m.pos[1]) * 0.001 - m.vel[1] * 0.004, 0])); const before = m.motors[0].wear, warned = words(m, new Body(), undefined).some((k) => k.id === 'boost');
  run(70, () => unit([1, (1000 - m.pos[1]) * 0.001 - m.vel[1] * 0.004, 0])); const after = m.motors[0].wear; m.inputs.throttle = 1; run(20, () => unit([1, 0, 0]));
  say(before === 0 && warned && after > 0.02 && after < 0.05 && Math.abs(m.motors[0].wear - after) < 1e-3, `${name}: ${limit / 60} minutes at full power is free (${(before * 100).toFixed(2)}%) and warned of, one more costs ${(after * 100).toFixed(1)}%, and 100% throttle stops it`);
}
// 4. no false alarms in ordinary flying, and the right words in extraordinary flying
for (const [name, make, book] of [['Spitfire', spitfire, spitfireBook], ['Bf 109', bf109, bf109Book], ['Fw 190', fw190, fw190Book], ['P-47', p47, p47Book], ['Zero', a6m2, a6m2Book]] as const) {
  const { m, run } = rig(make(0.6), 2000, 125, 1.1), b = new Body(), seen = new Set<string>(), look = () => { b.step(1 / RATE, m.load[1]); for (const k of words(m, b, book)) seen.add(k.id); };
  run(30, (t) => unit([Math.cos(t * 0.2), 0.05, Math.sin(t * 0.2)]), look); say(!seen.size, `${name}: 30 s of ordinary turning at full power says nothing${seen.size ? `: ${[...seen]}` : ''}`);
  const r2 = rig(make(0.6), 7000, 170, 1.1), s2 = new Set<string>(); r2.run(25, () => unit([0.5, -0.86, 0]), () => { for (const k of words(r2.m, new Body(), book)) s2.add(k.id); });
  say(s2.has('dive'), `${name}: a full power dive from 7 km warns past ${diveLimit(book, 5000).toFixed(0)} km/h at 5 km (says ${[...s2].join(', ')})`);
}
// 5. AI pilots plan their pull: in a fight they go to the edge of their sight, and only those bleeding badly go over it
{
  let outs = 0, faint = 0, hard = 0, air = 0;
  for (const seed of [5, 12]) {
    const w = new World(land, seed), ps: Pilot[] = [];
    for (let i = 0; i < 8; i++) { const red = i % 2, m = new Machine(red ? bf109() : spitfire(), [red ? 2100 : -2100, 3000, (i >> 1) * 90], attitude(red ? Math.PI : 0), [red ? -125 : 125, 0, 0]); m.shafts[0].omega = 140; w.machines.push(m); ps.push(new Pilot(m, red, seed === 5 ? 1 : 0.45)); }
    const was = ps.map(() => false);
    for (let i = 0; i < RATE * 150; i++) { if (i % 4 === 0) { for (const p of ps) p.fly(4 / RATE, w, ps); ps.forEach((p, k) => { if (!p.alive) return; air += 4 / RATE; if (p.m.load[1] > 5) hard += 4 / RATE; if (p.m.body!.out && !was[k]) { if ((p.m.supply('blood')?.left ?? 5) / 5 > 0.8) outs++; else faint++; } was[k] = p.m.body!.out; }); } w.step(); w.events.length = 0; }
  }
  say(outs === 0 && hard > 30, `AI pilots, ${(air / 60).toFixed(0)} minutes in the air and ${hard.toFixed(0)} s above 5 g: ${outs} passed out from G, ${faint} from loss of blood`);
}
process.exit(bad ? 1 : 0);
