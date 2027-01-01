/**
 * Is it the instructor or the aircraft? In a turn, with the nose on the aim, the aim jumps. How long until the nose is back on it,
 * against the quickest that any movement of stick and rudder could have done it.
 */
import { rig } from './_lab';
import { best, keep, measure } from './_best';
import { type V3, unit, dot } from '../src/sim/math';
import { spitfire } from '../src/vehicles/spitfire';
import { bf109 } from '../src/vehicles/bf109';
import { fw190 } from '../src/vehicles/fw190';
import { p47 } from '../src/vehicles/p47';
import { a6m2 } from '../src/vehicles/a6m2';
const deg = 57.2958, only = process.env.ONE?.split(','); let bad = 0;
const CASES: [string, typeof spitfire, number, number, number][] = [['Spitfire 400', spitfire, 111, 14, 1], ['Spitfire 300', spitfire, 84, 12, 1], ['Spitfire level', spitfire, 111, 0, 1], ['Spitfire 550', spitfire, 150, 10, 1], ['Bf 109 400', bf109, 111, 13, 1], ['Fw 190 400', fw190, 111, 11, 1], ['Spitfire dive', spitfire, 125, 18, -22], ['Bf 109 dive', bf109, 125, 17, -22], ['Fw 190 dive', fw190, 125, 14, -22], ['P-47 400', p47, 111, 12, 1], ['P-47 550', p47, 150, 10, 1], ['Zero 300', a6m2, 84, 12, 1], ['Zero 400', a6m2, 111, 8, 1], ['Zero dive', a6m2, 125, 8, -22]];
const JUMPS: [string, number, number][] = [['3 into the turn', 3, 0], ['3 out', -3, 0], ['3 above', 0, 3], ['3 below', 0, -3], ['10 into the turn', 10, 0], ['10 out', -10, 0], ['12 above', 0, 12], ['25 into the turn', 25, 0]];
for (const [name, make, V, rate, slope] of CASES) { if (only && !only.includes(name)) continue;
  for (const [jump, dx, dy] of JUMPS) {
    const { w, m, pilot } = rig(make(), 4000, V, 1.1), none = { pitch: 0, roll: 0, yaw: 0 }; const T0 = slope < 0 ? 7.5 : 5, secs = 2.6;
    const aim = (t: number): V3 => { const h = (rate * (t < 1 ? 0 : t < 2 ? (t - 1) ** 2 / 2 : t - 1.5) + (t > T0 ? dx : 0)) / deg, v = (1 + (slope - 1) * Math.min(1, Math.max(0, t - 1.2) / 3) + (t > T0 ? dy : 0)) / deg; return [Math.cos(h) * Math.cos(v), Math.sin(v), Math.sin(h) * Math.cos(v)]; };
    let i = 0; for (; i < T0 * 240; i++) { if (i % 4 === 0) pilot.fly(4 / 240, aim(i / 240), none); w.step(); }
    const base: V3[] = [], bank = Math.atan2(-m.R[5], m.R[4]) * deg, V0 = m.speed, g0 = m.load[1], back = keep([w, pilot]), after = (t: number) => aim(T0 + 0.001 + t), errs: number[] = [], betas: number[] = []; let peakG = 0, cost = 0, cross0 = 0;
    // which way the aim lies at first: going past it counts as overshoot
    const n0: V3 = [m.R[0], m.R[3], m.R[6]], gap = unit([after(0)[0] - n0[0], after(0)[1] - n0[1], after(0)[2] - n0[2]]);
    for (let k = 0; k < secs * 240; k++) { if (k % 4 === 0) pilot.fly(4 / 240, after(k / 240), none); base.push([m.inputs.pitch, m.inputs.roll, m.inputs.yaw]); w.step(); const a = after(k / 240), n: V3 = [m.R[0], m.R[3], m.R[6]], e = Math.acos(Math.min(1, dot(n, a))); errs.push(e); cost += e / 240; betas.push(m.beta); peakG = Math.max(peakG, m.load[1]); const past = -dot([a[0] - n[0], a[1] - n[1], a[2] - n[2]], gap); cross0 = Math.max(cross0, past);
      if (process.env.T && k % 48 === 0) console.log(`      t${(k / 240).toFixed(1)} off ${(e * deg).toFixed(1)} beta ${(m.beta * deg).toFixed(1)} alpha ${(m.alpha * deg).toFixed(1)} bank ${(Math.atan2(-m.R[5], m.R[4]) * deg).toFixed(0)} roll ${(m.omega[0] * deg).toFixed(0)}/s stick ${m.inputs.pitch.toFixed(2)} ${m.inputs.roll.toFixed(2)} ${m.inputs.yaw.toFixed(2)}`); }
    back(); const b = best(w, m, after, secs, base, pilot.gMost), top = (l: number[]) => Math.max(...l.map(Math.abs)) * deg;
    const there = measure(errs), slow = cost / b.cost; if (slow > 9) bad++;
    if (jump === JUMPS[0][0]) console.log(`  ${name}: ${(V0 * 3.6).toFixed(0)} km/h, banked ${bank.toFixed(0)}, pulling ${g0.toFixed(1)} g`);
    console.log(`  ${name.padEnd(14)} aim ${jump.padEnd(17)} there in ${there.toFixed(2)} s, could be ${b.there.toFixed(2)}; error x${slow.toFixed(2)} of best; past it by ${(cross0 * deg).toFixed(1)}; sideslip up to ${top(betas).toFixed(1)} (best ${top(b.beta).toFixed(1)}); left ${(errs[errs.length - 1] * deg).toFixed(2)}`);
  }
}
process.exit(bad ? 1 : 0);
