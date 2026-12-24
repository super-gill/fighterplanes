/**
 * How height and speed are traded. No trial with these numbers was found for this mark, so apart from the last line nothing is judged:
 * they are here to show what a change to the model does. What backs them is the climb and level speed in `trials`, which fix spare power at both ends.
 */
import { rig, RATE } from './_lab';
import { unit, type V3 } from '../src/sim/math';
import { spitfire } from '../src/vehicles/spitfire';
import { bf109 } from '../src/vehicles/bf109';
import { fw190 } from '../src/vehicles/fw190';
const MPH = 0.44704, FT = 0.3048; let bad = 0;
for (const [name, plan] of [['Spitfire', () => spitfire(1)], ['Bf 109', () => bf109(1)], ['Fw 190', () => fw190(1)]] as const) {
  const at = 5000 * FT, out: string[] = [];
  const level = (m: { pos: V3; vel: V3 }): V3 => unit([1, (at - m.pos[1]) * 0.002 - m.vel[1] * 0.01, 0]);
  { const { m, run } = rig(plan(), at, 195 * MPH); let a = 0, b = 0; run(90, () => level(m), (t) => { if (!a && m.speed > 200 * MPH) a = t; if (!b && m.speed > 300 * MPH) b = t; }); out.push(`200 to 300 mph level, full power ${(b - a).toFixed(1)} s`); }
  { const { m, run } = rig(plan(), at, 355 * MPH, 0); let a = 0, b = 0; run(90, () => level(m), (t) => { if (!a && m.speed < 350 * MPH) a = t; if (!b && m.speed < 200 * MPH) b = t; }); out.push(`350 to 200 mph, throttle shut ${(b - a).toFixed(1)} s`); }
  { const { m, run } = rig(plan(), at, 400 * MPH); let top = 0, done = false; run(40, () => unit([1, 1, 0]), () => { if (m.speed < 150 * MPH) done = true; if (!done) top = m.pos[1]; }); out.push(`45 degree zoom from 400 to 150 mph gains ${((top - at) / FT).toFixed(0)} ft`); }
  { const { m, run } = rig(plan(), 15000 * FT, 220 * MPH); let v = 0; run(20, () => unit([Math.cos(0.7), -Math.sin(0.7), 0]), () => { v = m.speed; }); out.push(`40 degree dive from 220 mph at 15,000 ft, after 20 s ${(v / MPH).toFixed(0)} mph`); }
  { const { m, run } = rig(plan(), at, 350 * MPH); let e0 = 0, e = 0, g = 0, n = 0, lead = 0.3;
    run(12, () => { lead = Math.min(1.2, Math.max(0.05, lead + (5 - m.load[1]) * 0.004)); const l = Math.hypot(m.vel[0], m.vel[2]), x = m.vel[0] / l, z = m.vel[2] / l; return unit([x * Math.cos(lead) - z * Math.sin(lead), (at - m.pos[1]) * 0.002 - m.vel[1] * 0.01, z * Math.cos(lead) + x * Math.sin(lead)]); },
      (t) => { if (t > 2) { e = m.pos[1] + m.speed ** 2 / 19.6133; e0 ||= e; g += m.load[1]; n++; } }); out.push(`hard turn from 350 mph: ${(g / n).toFixed(1)} g for 10 s costs ${((e0 - e) / FT).toFixed(0)} ft of energy, leaves ${(m.speed / MPH).toFixed(0)} mph`); }
  { let best = 1e9, V = 0, ratio = 0; for (const v of [110, 125, 140, 155, 170]) { const { m, run } = rig(plan(), at, v * MPH, 0); let e0 = 0, e = 0, n = 0, s = -0.1;
      run(30, () => { const d = m.speed - v * MPH; s = Math.max(-0.5, Math.min(0.2, s + d * 0.0002)); return unit([1, s + d * 0.03, 0]); }, (t) => { if (t > 15) { e = m.pos[1] + m.speed ** 2 / 19.6133; e0 ||= e; n++; } });
      const sink = (e0 - e) / (n / RATE); if (sink < best) { best = sink; V = v; ratio = v * MPH / sink; } } out.push(`throttle shut, least sink ${(best / FT * 60).toFixed(0)} ft/min at ${V} mph, glide ${ratio.toFixed(1)} to 1, airscrew turning`); }
  // the machine's own reading of energy won or lost, added up through a hard turn, a dive and a zoom, against height and speed themselves
  let apart = 0, least = 0, most = 0; { const { m, run } = rig(plan(), at, 350 * MPH); let sum = 0; const e0 = m.pos[1] + m.speed ** 2 / 19.6133; run(24, (t) => t < 6 ? unit([Math.cos(t * 0.5), 0.05, Math.sin(t * 0.5)]) : t < 14 ? unit([m.vel[0], -m.speed * 0.6, m.vel[2]]) : unit([m.vel[0], m.speed * 0.5, m.vel[2]]), () => { sum += m.gain / RATE; least = Math.min(least, m.gain); most = Math.max(most, m.gain); apart = Math.max(apart, Math.abs(m.pos[1] + m.speed ** 2 / 19.6133 - e0 - sum)); }); }
  const told = apart < 12; if (!told) bad++;
  // throttle chopped and slammed open again: the airscrew has to bite, at any height
  let worst = 1; for (const [h, v] of [[500, 60], [500, 120], [4000, 88], [5500, 100], [8000, 110]]) { const { m, run } = rig(plan(), h, v, 0); run(5, () => unit([1, 0, 0])); m.inputs.throttle = 1.1; run(6, () => unit([1, 0.05, 0])); worst = Math.min(worst, m.rotors[0].thrust * m.speed / m.motors[0].power); }
  const ok = worst > 0.7; if (!ok) bad++;
  console.log(`${name}\n  ${out.join('\n  ')}\n  ${ok ? 'ok ' : 'BAD'} six seconds after throttle shut then full, the airscrew turns at least ${(worst * 100).toFixed(0)}% of the power into thrust\n  ${told ? 'ok ' : 'BAD'} energy as the machine reads it, ${least.toFixed(0)} to ${most.toFixed(0)} m/s, stays within ${apart.toFixed(1)} m of its height and speed over 24 s`);
}
process.exit(bad ? 1 : 0);
