/**
 * How the player really flies: roll in, hold full elevator on a key through the turn, often looking around, then let go and
 * finish on the mouse. The key must give everything the aircraft has, and nothing may jump when the mouse takes over.
 */
import { rig, RATE } from './_lab';
import { type V3, clamp, dot, unit } from '../src/sim/math';
import { Chase } from '../src/game/chase';
import { spitfire } from '../src/vehicles/spitfire';
import { bf109 } from '../src/vehicles/bf109';
import { fw190 } from '../src/vehicles/fw190';
import { p47 } from '../src/vehicles/p47';
import { a6m2 } from '../src/vehicles/a6m2';
let bad = 0; const deg = 57.2958, say = (ok: boolean, t: string) => { console.log(`  ${ok ? 'ok ' : 'BAD'} ${t}`); if (!ok) bad++; };
for (const make of [spitfire, bf109, fw190, p47, a6m2]) for (const look of [false, true]) {
  const { m, w, pilot, run } = rig(make(), 2500, make === a6m2 ? 80 : 115, 1.1), c = new Chase(), name = `${make().name}${look ? ', C held' : ''}`; run(2, () => unit([1, 0.02, 0])); c.reset([m.R[0], m.R[3], m.R[6]]);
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
// while the stick key is held the roll is the player's: the bank stays where A and D put it, wherever the mouse is looking, and on letting go the mouse takes over without a jerk
for (const make of [spitfire, bf109, fw190, p47, a6m2]) for (const roll of [1, -1]) {
  const banks: number[][] = []; let unasked = 0, jump = 0, slow = 0, tapped = 0;
  for (const look of [0, 1.2, -1.2, 2.6]) {
    const { m, w, pilot, run } = rig(make(), 3000, make === a6m2 ? 95 : 140, 1.1), seen: number[] = []; run(1, () => unit([1, 0.02, 0])); let last = 0, there = 99, aim = unit([1, 0.02, 0]), was = 0;
    for (let i = 0; i < 11 * 60; i++) {
      const t = i / 60, pull = t > 0.6 && t < 3.6, key = t < 0.7 || (t > 2 && t < 2.4) ? roll : 0; if (t < 3.6) { const h = Math.atan2(m.R[6], m.R[0]) + look; aim = unit([Math.cos(h), 0.05, Math.sin(h)]); } // eyes on something that keeps its place beside the nose
      pilot.fly(1 / 60, aim, { pitch: pull ? 1 : 0, roll: key, yaw: 0 }); for (let k = 0; k < RATE / 60; k++) w.step(); const bank = Math.atan2(-m.R[5], m.R[4]) * deg;
      if (t > 1.2 && t < 3.6) seen.push(bank); if (Math.abs(t - 2) < 0.005) was = bank; if (Math.abs(t - 2.7) < 0.005) tapped = (bank - was) * roll; if (t > 1.2 && t < 2) unasked = Math.max(unasked, Math.abs(m.inputs.roll));
      if (t > 3.6) { jump = Math.max(jump, Math.abs(m.inputs.roll - last)); if (there > 98 && dot(aim, [m.R[0], m.R[3], m.R[6]]) > 0.999) there = t - 3.6; } last = m.inputs.roll;
    }
    banks.push(seen); if (Math.abs(look) < 2) slow = Math.max(slow, there); // from right behind there is not the time
  }
  const apart = Math.max(...banks[0].map((_, i) => Math.max(...banks.map((b) => b[i])) - Math.min(...banks.map((b) => b[i])))), drift = Math.max(...banks.map((b) => Math.max(...b.slice(0, 48)) - Math.min(...b.slice(0, 48))));
  say(apart < 6 && drift < 8 && unasked < 0.3 && jump < 0.35 && tapped > 4 && slow < 7, `${make().name}, S held and a tap of ${roll > 0 ? 'D' : 'A'}, looking ahead, to both sides and behind: banks within ${apart.toFixed(1)} of each other, bank holds to ${drift.toFixed(1)}, ailerons ${unasked.toFixed(2)} unasked, the tap adds ${tapped.toFixed(0)}; let go: ailerons step by ${jump.toFixed(2)} at most, on an aim 70 degrees off in ${slow.toFixed(1)} s`);
}
// a tap of A or D counts, level or in a steep climbing or diving turn: it adds bank to what the turn would have had without it. And a long roll stops where it is let go
// (the same tap gives more on the 190, which rolls half as fast again as the other two)
for (const make of [spitfire, bf109, fw190, p47, a6m2]) {
  const gains: number[] = []; let back = 0; const secs = 1 / 60;
  for (const slope of [0, 0.75, -0.75]) for (const side of [1, -1]) for (const tap of [1, -1]) {
    const roll = [0, 0]; for (const with1 of [0, 1]) {
      const { m, w, pilot, run } = rig(make(), 4000, 150, 1.1); run(3, () => unit([Math.cos(slope), Math.sin(slope), 0])); // then roll in, pull, and tap once for a fifth of a second
      for (let i = 0; i < 3.2 / secs; i++) { const t = i * secs, key = t < 0.6 ? side : with1 && t >= 2 && t < 2.2 ? tap : 0; pilot.fly(secs, unit([Math.cos(slope), Math.sin(slope), 0]), { pitch: t > 0.5 ? 1 : 0, roll: key, yaw: 0 }); for (let k = 0; k < RATE / 60; k++) { w.step(); if (t >= 2) roll[with1] += m.omega[0] / RATE * deg; } }
    }
    gains.push((roll[1] - roll[0]) * tap);
  }
  for (const side of [1, -1]) { const { m, w, pilot, run } = rig(make(), 4000, 140, 1.1); run(1, () => unit([1, 0.02, 0])); let sum = 0, far = 0; for (let i = 0; i < 3.4 / secs; i++) { const t = i * secs; pilot.fly(secs, unit([1, 0, 0]), { pitch: 1, roll: t > 0.5 && t < 1.6 ? side : 0, yaw: 0 }); for (let k = 0; k < RATE / 60; k++) { w.step(); if (t > 1.6) sum += m.omega[0] * side / RATE * deg; } far = Math.max(far, sum); if (t < 2.6) back = Math.max(back, far - sum); } }
  say(Math.min(...gains) > 4 && Math.max(...gains) < (make === fw190 ? 26 : 22) && back < 7, `${make().name}, S held, a tap of a fifth of a second adds ${Math.min(...gains).toFixed(0)} to ${Math.max(...gains).toFixed(0)} degrees of bank, level, climbing and diving; after a long roll it swings back ${back.toFixed(1)}`);
}
process.exit(bad ? 1 : 0);
