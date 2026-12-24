/**
 * A turbo that spins up on the exhaust, and water let into the intake. Speeds of the wheel against those read in flight on P-47D 43-75035
 * (Eng-47-1652-A, October 1943, wwiiaircraftperformance.org/p-47/p-47.html); then what happens when parts of it are shot away, the water is used up, or the engine is worked hard.
 */
import { rig, RATE } from './_lab';
import { unit } from '../src/sim/math';
import { p47 } from '../src/vehicles/p47';
import type { Blueprint } from '../src/sim/parts';
import type { Machine } from '../src/sim/machine';

let bad = 0; const say = (ok: boolean, t: string) => { console.log(`  ${ok ? 'ok ' : 'BAD'} ${t}`); if (!ok) bad++; };
const FT = 0.3048, MPH = 0.44704, HP = 745.7, RPM = 9.5493, hp = (m: Machine) => m.motors[0].power / HP;
/** the engine by itself: held level at one height and speed, whatever the airframe would do */
function bench(ft: number, mph: number, secs: number, lever = 1.1, before?: (m: Machine) => void, each?: (m: Machine, t: number) => void, plan: Blueprint = p47(1)) {
  const { w, m } = rig(plan, ft * FT, mph * MPH, lever); m.running(0.95, 90); before?.(m);
  for (let i = 0; i < secs * RATE; i++) { m.pos = [0, ft * FT, 0]; m.vel = [mph * MPH, 0, 0]; m.q = [0, 0, 0, 1]; m.omega = [0, 0, 0]; w.step(); each?.(m, i / RATE); }
  return m;
}
{ // 1. the wheel's speed: one set of numbers in the plan for all heights
  const rows = [[15000, 390, 13850, 2335], [20000, 406, 16200, 2325], [25000, 421, 18650, 2265], [30000, 433, 21400, 2225], [33000, 430, 22000, 2020], [35000, 422, 22000, 1740], [38000, 404, 22000, 1550]].map(([ft, mph, rpm, power]) => { const m = bench(ft, mph, 8); return { ft, rpm, power, got: m.motors[0].wheel * RPM, gives: hp(m) }; });
  const off = rows.reduce((s, r) => s + Math.abs(r.got / r.rpm - 1), 0) / rows.length * 100, less = rows.reduce((s, r) => s + Math.abs(r.gives / r.power - 1), 0) / rows.length * 100;
  say(off < 8 && less < 5, `turbo speed off by ${off.toFixed(1)}%, power by ${less.toFixed(1)}% over ${rows.length} heights: ${rows.map((r) => `${r.ft} ft ${r.rpm}>${r.got.toFixed(0)} rpm, ${r.power}>${r.gives.toFixed(0)} hp`).join('; ')}`);
}
{ // 2. it takes time to spin up, and lags the throttle
  let back = 0; const m = bench(25000, 300, 45, 0.3, undefined, (m, t) => { if (t > 20) { m.inputs.throttle = 1; if (!back && hp(m) > 1700) back = t - 20; } }), low = bench(25000, 300, 20, 0.3);
  say(back > 1 && back < 15, `at 25,000 ft from 30% to full throttle: wheel from ${(low.motors[0].wheel * RPM).toFixed(0)} to ${(m.motors[0].wheel * RPM).toFixed(0)} rpm, 1,700 hp after ${back.toFixed(1)} s`);
}
{ // 3. hits
  const at = (ft: number, hit?: (m: Machine) => void) => hp(bench(ft, 300, 10, 1, hit)), dead = (m: Machine) => m.hurt(m.index.turbosupercharger, 1e4, { events: [], shots: [], random: () => 0, wind: () => [0, 0, 0], ground: { height: () => -1e6, firm: () => 1 } });
  const low = [at(1000), at(1000, dead)], high = [at(27000), at(27000, dead)];
  say(low[1] > low[0] * 0.85 && high[1] < high[0] * 0.5, `turbo wrecked: ${low.map((v) => v.toFixed(0)).join(' to ')} hp at 1,000 ft, ${high.map((v) => v.toFixed(0)).join(' to ')} at 27,000`);
  const duct = at(27000, (m) => m.pierce(m.index['air duct R'], 3000)), pipe = at(27000, (m) => m.pierce(m.index['exhaust pipe R'], 12000)), nick = at(27000, (m) => m.pierce(m.index['air duct R'], 130));
  say(nick > high[0] * 0.95 && duct < high[0] * 0.95 && pipe < high[0] * 0.95, `at 27,000 ft: one .50 hole in an air duct ${nick.toFixed(0)} hp, a gash of 30 sq cm ${duct.toFixed(0)}, an exhaust pipe torn open ${pipe.toFixed(0)}`);
}
{ // 4. water
  let gone = 0; const m = bench(10000, 350, 540, 1.1, undefined, (m, t) => { m.motors[0].temp = 200; if (!gone && !m.motors[0].wet && t > 1) gone = t; }, { ...p47(1), parts: p47(1).parts.map((p) => p.kind === 'motor' ? { ...p, ratings: [] } : p) }), wet = hp(bench(10000, 350, 5));
  say(gone > 420 && gone < 560 && hp(m) < wet * 0.92, `the water lasts ${(gone / 60).toFixed(1)} minutes (about 8 by the handbook); ${wet.toFixed(0)} hp with it, ${hp(m).toFixed(0)} without`);
}
{ // 5. heat of a radial that nothing but its own way through the air cools
  const real = (ft: number, mph: number, secs: number, lever: number, vents?: number) => { let top = 0; const m = bench(ft, mph, secs, lever, (m) => { m.motors[0].temp = 180; if (vents !== undefined) m.inputs.vents = vents; }, (m) => { top = Math.max(top, m.motors[0].temp); }); return [m.motors[0].temp, top]; };
  const cruise = real(20000, 300, 200, 0.6), fast = real(5000, 350, 280, 1.1), climb = real(15000, 208, 280, 1), stand = real(0, 3, 40, 1);
  say(cruise[0] > 150 && cruise[0] < 232 && fast[0] < 255 && climb[0] < 262 && stand[1] < 265, `cylinder heads: cruise ${cruise[0].toFixed(0)}, flat out low down ${fast[0].toFixed(0)}, military climb ${climb[0].toFixed(0)}, 40 s of full throttle standing still ${stand[1].toFixed(0)} C (232 allowed for good, 260 the red line)`);
}
{ // 6. a dive from high up: past the speed where shocks form it can still be pulled out, and it does not run away
  const { m, run } = rig(p47(0.6), 9500, 190, 0.8); let mach = 0, ias = 0, low = 1e9; m.body = null; run(22, () => unit([0.45, -0.89, 0]), () => { mach = Math.max(mach, m.mach); ias = Math.max(ias, m.ias); }); m.inputs.throttle = 0; const h = m.pos[1]; run(25, () => unit([1, 0.05, 0]), () => { mach = Math.max(mach, m.mach); ias = Math.max(ias, m.ias); low = Math.min(low, m.pos[1]); });
  say(mach > 0.76 && mach < 0.87 && h - low < 3700, `63 degree dive from 31,000 ft: Mach ${mach.toFixed(2)}, ${(ias * 3.6).toFixed(0)} km/h on the dial, levels out ${((h - low) / FT).toFixed(0)} ft lower (12,000 to be allowed by the handbook)`);
}
process.exit(bad ? 1 : 0);
