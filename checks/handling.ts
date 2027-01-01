/** What a player feels: the camera, the rudder and small corrections. */
import { rig } from './_lab';
import { unit, type V3, dot, cross, sub, mul } from '../src/sim/math';
import { Chase } from '../src/game/chase';
import { spitfire } from '../src/vehicles/spitfire';
import { bf109 } from '../src/vehicles/bf109';
import { fw190 } from '../src/vehicles/fw190';
import { p47 } from '../src/vehicles/p47';
import { a6m2 } from '../src/vehicles/a6m2';
let bad = 0; const deg = 57.2958, say = (ok: boolean, t: string) => { console.log(`  ${ok ? 'ok ' : 'BAD'} ${t}`); if (!ok) bad++; };

// camera: tilt against the horizon, and how fast it ever turns about its own line of sight
const tilt = (c: Chase) => { const l = c.look, w = unit(sub([0, 1, 0], mul(l, l[1]))); return Math.atan2(dot(cross(c.up, w), l), dot(c.up, w)) * deg; };
function wave(name: string, f: (t: number) => [number, number], secs: number, level: boolean) {
  const c = new Chase(); c.reset([1, 0, 0]); let worst = 0, twist = 0, last = c.up, end = 0;
  for (let i = 0; i < secs * 60; i++) { const [x, y] = f(i / 60), l0 = c.look; c.mouse(x, y, 1); c.step(1 / 60, false); worst = Math.max(worst, Math.abs(tilt(c)));
    // turn about the line of sight, leaving out what the swing itself brings
    const u = unit(sub(last, mul(c.look, dot(last, c.look)))); void l0; twist = Math.max(twist, Math.acos(Math.min(1, dot(u, c.up))) * deg * 60); last = c.up; end = Math.abs(tilt(c)); }
  say((!level || worst < 1) && twist < 330 && end < 1, `camera, ${name}: tilts ${worst.toFixed(1)} degrees at most, ${end.toFixed(1)} at the end, rolls at ${twist.toFixed(0)} degrees/s at most`);
}
wave('mouse in circles', (t) => [14 * Math.cos(t * 5), 14 * Math.sin(t * 5)], 8, true);
wave('sweeping round while looking 40 up', (t) => (t < 0.5 ? [0, -14] : [16, 0]), 6, true);
wave('sweeping round while looking 55 down', (t) => (t < 0.7 ? [0, 14] : [16, 0]), 6, true);
wave('up past the vertical and stop', (t) => (t < 1.7 ? [0, -14] : [0, 0]), 6, false);
wave('a whole loop', (t) => (t < 9 ? [0, -8] : [0, 0]), 14, false);
wave('sideways near the vertical', (t) => (t < 1.0 ? [0, -14] : t < 4 ? [14, 0] : t < 5 ? [0, 12] : [0, 0]), 9, false);

const level = (m: { R: Float64Array }) => Math.asin(m.R[5]) * -deg;
for (const make of [spitfire, bf109, fw190, p47, a6m2]) {
  const name = make().name;
  { // stick and wings held, rudder kicked: NACA measured about 25 degrees of sideslip on a Spitfire Va at low speed
    const { m, w, run } = rig(make(), 1500, 53, 0.3); run(4, () => unit([1, 0.06, 0])); let most = 0; const roll = m.inputs.roll;
    for (let i = 0; i < 480; i++) { m.inputs.yaw = 1; m.inputs.roll = roll + Math.max(-1, Math.min(1, (level(m) * 0.05 + m.omega[0] * 0.6) * -1)); w.step(); most = Math.max(most, Math.abs(m.beta)); }
    const spit = make === spitfire; say(!spit || Math.abs(most * deg - 25) < 3, `${name}: rudder kicked hard over at 190 km/h slips ${(most * deg).toFixed(0)} degrees${spit ? ' (NACA measured about 25)' : ''}`);
  }
  for (const kmh of [250, 350, 450]) {
    const { m, run } = rig(make(), 1500, kmh / 3.6 / 0.93, 0.7); run(3, () => unit([1, 0.01, 0])); let peak = 0, held = 99, bank = 0;
    run(4, () => unit([1, 0.01, 0]), (t) => { const h = Math.atan2(m.R[6], m.R[0]) * deg; peak = Math.max(peak, h); if (t > 2.5) held = Math.min(held, h); bank = Math.max(bank, Math.abs(level(m))); }, { pitch: 0, roll: 0, yaw: 1 });
    say(held > 14 && bank < 22, `${name} at ${kmh} km/h, E held: nose goes ${peak.toFixed(0)} degrees right, stays at least ${held.toFixed(0)}, banks ${bank.toFixed(0)}`);
  }
  { // aim jumps 3 degrees sideways
    const { m, run } = rig(make(), 1500, 120, 0.9); run(3, () => unit([1, 0.01, 0])); const a = 3 / deg, aim: V3 = unit([Math.cos(a), 0.01, Math.sin(a)]); let there = 9, over = 0;
    run(4, () => aim, (t) => { const h = Math.atan2(m.R[6], m.R[0]) * deg; over = Math.max(over, h - 3); if (Math.abs(h - 3) > 0.35) there = t + 1 / 240; });
    say(there < 1.6 && over < 0.8, `${name}: nose settles on an aim 3 degrees to the side in ${there.toFixed(2)} s, overshoots ${over.toFixed(1)}`);
  }
}
process.exit(bad ? 1 : 0);
