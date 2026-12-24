/**
 * How the player really flies: roll in, hold full elevator on a key through the turn, often looking around, then let go and
 * finish on the mouse. The key must give everything the aircraft has, and nothing may jump when the mouse takes over.
 */
import { rig, RATE } from './_lab';
import { type V3, clamp, dot, unit } from '../src/sim/math';
import { Chase } from '../src/game/chase';
import { spitfire } from '../src/vehicles/spitfire';
import { bf109 } from '../src/vehicles/bf109';
let bad = 0; const deg = 57.2958, say = (ok: boolean, t: string) => { console.log(`  ${ok ? 'ok ' : 'BAD'} ${t}`); if (!ok) bad++; };
for (const make of [spitfire, bf109]) for (const look of [false, true]) {
  const { m, w, pilot, run } = rig(make(), 2500, 115, 1.1), c = new Chase(), name = `${make().name}${look ? ', C held' : ''}`; run(2, () => unit([1, 0.02, 0])); c.reset([m.R[0], m.R[3], m.R[6]]);
  const bank = () => Math.atan2(-m.R[5], m.R[4]) * deg, off = () => Math.acos(clamp(dot(c.aim, [m.R[0], m.R[3], m.R[6]]), -1, 1)) * deg;
  let gs = 0, n = 0, full = 9, b0 = 0, wander = 0, rollMost = 0, gJerk = 0, last = 0, end = 0, before = 0, wide = 0, late = 0;
  for (let i = 0; i < 9 * RATE; i++) {
    const t = i / RATE, pull = t > 1 && t < 5;
    if (i % 4 === 0) {
      c.free = look && t > 1.2 && t < 5.1; if (t < 0.9) c.mouse(9, 0, 1); // roll in with the mouse
      if (t > 5.3) { const s = 14 / deg / 60 / 0.0016; c.mouse(s, 0, 1); } // then carry the turn on by mouse
      pilot.fly(4 / RATE, c.aim, { pitch: pull ? 1 : 0, roll: 0, yaw: 0 }); if (pull) c.drag(pilot.carry(c.aim, 1 / 60, c.still)); c.step(1 / 60, false);
    }
    w.step();
    if (pull && m.alpha > pilot.touch.most * 0.85 && full > 8) full = t - 1;
    if (t > 2.5 && t < 5) { if (!n) b0 = bank(); n++; gs += m.load[1]; wander = Math.max(wander, Math.abs(bank() - b0)); wide = Math.max(wide, off()); }
    if (t > 4.9 && t < 5) before = m.load[1];
    if (t > 5 && t < 6.2) { rollMost = Math.max(rollMost, Math.abs(m.omega[0]) * deg); gJerk = Math.max(gJerk, Math.abs(m.load[1] - last) * RATE); }
    if (process.env.T && i % 48 === 0) console.log(t.toFixed(1), 'bank', bank().toFixed(0), 'climb', (Math.asin(m.vel[1] / m.speed) * deg).toFixed(0), 'p', (m.omega[0] * deg).toFixed(0), 'off', off().toFixed(1), 'side', (Math.asin(c.aim[0] * m.R[2] + c.aim[1] * m.R[5] + c.aim[2] * m.R[8]) * deg).toFixed(1), 'g', m.load[1].toFixed(1), 'beta', (m.beta * deg).toFixed(1), 'stick', m.inputs.pitch.toFixed(2), m.inputs.roll.toFixed(2), m.inputs.yaw.toFixed(2), pilot.limit);
    last = m.load[1]; if (t > 8) { end += off() / RATE; late = Math.max(late, off()); }
  }
  say(full < 0.8 && wander < 25 && rollMost < 100 && end < 1.5, `${name}: S held gives full lift in ${full.toFixed(2)} s, ${(gs / n).toFixed(1)} g, bank wanders ${wander.toFixed(0)}, aim rides ${wide.toFixed(0)} ahead; let go: rolls at ${rollMost.toFixed(0)} deg/s at most, g changes at ${gJerk.toFixed(0)} a second (from ${before.toFixed(1)}), then ${end.toFixed(1)} off a moving aim`);
}
process.exit(bad ? 1 : 0);
