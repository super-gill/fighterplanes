/**
 * The controller: the sticks give everything and nothing leaks, full stick is the same as the held key, hands off holds, and going over to
 * aiming, and back, never jumps. The thumb here is made up, with human delay and a tremor: it says whether aiming works, not how it feels.
 */
import { rig, RATE } from './_lab';
import { type V3, clamp, dot, toBody, unit } from '../src/sim/math';
import { Chase } from '../src/game/chase';
import { Pad, curve, hauled, pedal, flying, recoil, shudder, type Hands } from '../src/game/pad';
import { crc, motors, told } from '../src/game/sony';
import { EDGE, Thumbs } from '../src/game/thumbs';
import { Lookout } from '../src/game/lookout';
import { nose } from '../src/pilot/instructor';
import { spitfire } from '../src/vehicles/spitfire';
import { bf109 } from '../src/vehicles/bf109';
import { fw190 } from '../src/vehicles/fw190';
import { p47 } from '../src/vehicles/p47';
import { a6m2 } from '../src/vehicles/a6m2';
let bad = 0; const deg = 57.2958, say = (ok: boolean, t: string) => { console.log(`  ${ok ? 'ok ' : 'BAD'} ${t}`); if (!ok) bad++; };
const hand = (x = 0, y = 0, yaw = 0): Hands => ({ x, y, haul: y, yaw, lever: 0, look: [0, 0], raw: [0, 0, 0, 0], l2: 0, r2: 0 });
{ // sticks
  const rest = flying(0.06, -0.06), all = flying(0, 0.96), corner = flying(-0.68, 0.68), bit = flying(0.2, 0.94);
  say(rest.every((v) => !v) && all[1] > 0.999 && corner[0] < -0.98 && corner[1] > 0.98 && bit[1] > 0.999 && bit[0] < 0.25, `sticks: at rest nothing, all the way everything, also in the corners (${corner.map((v) => v.toFixed(2))}), and a little roll takes nothing off a full pull`);
  say(pedal(0.05) === 0 && pedal(0.5) > 0.4 && pedal(0.5) < 0.55 && pedal(0.96) === 1, 'triggers as pedals: a resting finger does nothing, half is about half, all the way is everything'); say(curve(1, 0.3) === 1 && curve(-1, 0.3) === -1 && curve(0.3, 0.3) < 0.15, `a third of the travel moves the ailerons ${(curve(0.3, 0.3) * 100).toFixed(0)}%`);
}
{ // which one is in use, and presses come once
  const log: string[] = [], p = new Pad((c) => log.push('+' + c), (c) => log.push('-' + c)), made = (axes: number[], on: number[] = [], mapping = 'standard') => [null, { index: 1, connected: true, mapping, axes, buttons: Array.from({ length: 18 }, (_, i) => ({ pressed: on.includes(i), value: on.includes(i) ? 1 : 0 })) }] as unknown as (Gamepad | null)[], still = [0.05, 0.02, -0.04, 0.03];
  p.poll(made(still)); const idle = p.on; p.poll(made(still, [7, 17])); p.poll(made(still, [7, 17])); const on = p.on; p.leave(); p.poll(made([0, 1, 0, 0])); const kept = p.on; p.poll(made(still)); p.poll(made([0, 1, 0, 0])); const again = p.on, pull = p.now.y; p.push = true; p.poll(made([0, 1, 0, 0])); const other = p.now.y; p.poll([null, null]); const gone = p.on; p.poll(made(still, [], ''));
  say(!idle && on && !kept && again && !gone && p.strange && log.join() === '+PadR2,+PadTouch,-PadR2,-PadTouch' && pull === 1 && other === -1, `a resting controller changes nothing, a press takes over, keys take back even with the stick held, unplugging lets go: ${log.join(' ')}`);
}
{ // straight to a PS5 controller: the messages as Linux's driver writes and reads them, and the sum under them against the standard's own test
  const sum = crc([...'123456789'].map((c) => c.charCodeAt(0))), usb = motors(1, 0.4, false, true, 0), old = motors(1, 0.4, false, false, 0), bt = motors(1, 0.4, true, true, 17);
  say(sum === 0xcbf43926 && usb.length === 47 && usb[0] === 2 && usb[2] === 102 && usb[3] === 255 && usb[38] === 4 && old[0] === 3 && !old[38] && bt.length === 77 && bt[0] === 16 && bt[1] === 16 && bt[5] === 255 && bt[40] === 4 && new DataView(bt.buffer).getUint32(73, true) === crc([0xa2, 0x31, ...bt.subarray(0, 73)]), 'the message for the motors has everything in its place, by cable and by Bluetooth');
  const d = new DataView(new ArrayBuffer(77)); [1, 255, 128, 0, 128, 0, 255, 9, 2 | 32, 1 | 128, 2].forEach((v, i) => d.setUint8(i, v)); const g = told(d), on = g.buttons.flatMap((b, i) => (b.pressed ? [i] : []));
  say(g.axes[0] === 1 && g.axes[3] < 0.01 && g.axes[2] === -1 && on.join() === '0,4,7,11,15,17', `its full Bluetooth message is read: buttons ${on.join(' ')}`);
  const part = (near: number, f: (v: number[]) => number) => f(Array.from({ length: 300 }, (_, i) => shudder(near, i / 100))), mean = (v: number[]) => v.reduce((a, b) => a + b) / v.length, top = (v: number[]) => Math.max(...v), at = [0.82, 0.88, 0.93, 1].map((n) => part(n, mean));
  say(!part(0.79, top) && at.every((v, i) => !i || v > at[i - 1] * 1.2) && part(1, top) > 0.999 && part(0.93, top) < 0.7 && recoil(2)[0] < 0.3 && recoil(1)[0] === 0, `the shudder starts at 80% of the stalling angle and grows: on average ${at.map((v) => v.toFixed(2)).join(', ')} at 82, 88, 93 and 100%; the guns are in the other motor`);
}
const makes = [spitfire, bf109, fw190, p47, a6m2], bankOf = (m: { R: ArrayLike<number> }) => Math.atan2(-m.R[5], m.R[4]) * deg;
for (const make of makes) {
  // the same turn with the key and with the stick
  const g = [0, 0], first = [0, 0]; for (const pad of [0, 1]) {
    const { m, w, pilot, run } = rig(make(), 2500, 125, 1.1), c = new Chase(), th = new Thumbs(m, pilot, c); run(1, () => unit([1, 0.02, 0])); c.reset(nose(m)); let n = 0, at = 9;
    for (let i = 0; i < 4 * 60; i++) { const t = i / 60, r = t < 0.6 ? 1 : 0, y = t > 0.4 ? 1 : 0; if (pad) th.fly(1 / 60, hand(r, y * EDGE), false); else { pilot.fly(1 / 60, c.aim, { pitch: y, roll: r, yaw: 0 }); if (y) c.drag(pilot.carry(c.aim, 1 / 60)); } c.step(1 / 60, false); for (let k = 0; k < RATE / 60; k++) w.step(); if (m.alpha > pilot.touch.most * 0.85 && at > 8) at = t - 0.4; if (t > 1.5) { g[pad] += m.load[1]; n++; } } g[pad] /= n; first[pad] = at;
  }
  // hands off: the nose and the bank stay, level and banked; then the mouse takes over
  const { m, w, pilot, run } = rig(make(), 2500, 130, 1), c = new Chase(), th = new Thumbs(m, pilot, c); run(1, () => unit([1, 0.02, 0])); c.reset(nose(m)); let b0 = 0, lean = 0, step = 0, last = 0, share: number[] = [];
  const go = (secs: number, h: Hands, aim = false, each?: (t: number) => void) => { for (let i = 0; i < secs * 60; i++) { th.fly(1 / 60, h, aim); c.step(1 / 60, aim); for (let k = 0; k < RATE / 60; k++) w.step(); each?.(i / 60); } };
  const n0 = nose(m); go(4, hand()); const moved = Math.acos(clamp(dot(n0, nose(m)), -1, 1)) * deg, level = Math.abs(bankOf(m)); go(0.45, hand(0.9)); go(0.6, hand()); b0 = bankOf(m); go(3, hand(), false, () => { lean = Math.max(lean, Math.abs(bankOf(m) - b0)); });
  for (const y of [0.3, 0.6, 0.88]) { go(1.6, hand(0, y)); share.push(m.load[1]); } go(0.5, hand()); last = m.inputs.roll;
  for (let i = 0; i < 90; i++) { pilot.fly(1 / 60, c.aim, { pitch: 0, roll: 0, yaw: 0 }); step = Math.max(step, Math.abs(m.inputs.roll - last)); last = m.inputs.roll; for (let k = 0; k < RATE / 60; k++) w.step(); }
  say(g[1] > g[0] * 0.97 && first[1] < first[0] + 0.1, `${m.plan.name}: stick back as far as the edge pulls ${g[1].toFixed(2)} g, the key ${g[0].toFixed(2)}; at the edge in ${first[1].toFixed(2)} s against ${first[0].toFixed(2)}`);
  say(moved < 2.5 && level < 3 && lean < 4 && step < 0.35 && share[0] < share[1] && share[1] < share[2], `${m.plan.name}: hands off, the nose moves ${moved.toFixed(1)} in 4 s, wings ${level.toFixed(1)} from level; banked ${Math.abs(b0).toFixed(0)}, that holds to ${lean.toFixed(1)}; 30, 60 and 88% back give ${share.map((v) => v.toFixed(1)).join(', ')} g; the mouse takes over with a step of ${step.toFixed(2)}`);
}
for (const make of makes) { // pulling hard, then L2, with the thumb staying put or let go; then out of it again
  const out: string[] = []; let ok = true; for (const keep of [true, false]) {
    const { m, w, pilot, run } = rig(make(), 2500, 130, 1.1), c = new Chase(), th = new Thumbs(m, pilot, c); run(1, () => unit([1, 0.02, 0])); c.reset(nose(m)); let g0 = 0, low = 99, roll = 0, was = 0, last = 0, off = 0;
    for (let i = 0; i < 6 * 60; i++) { const t = i / 60, r = t < 0.55 ? 1 : 0, aim = t > 2.5 && t < 4, y = t > 0.5 && t < 2.5 ? 0.8 : aim && keep ? 0.8 : 0; if (i === 150) g0 = m.load[1]; was = m.inputs.roll; th.fly(1 / 60, hand(r, y), aim); if (t > 2.45) { roll = Math.max(roll, Math.abs(m.inputs.roll - was)); last = Math.max(last, Math.abs(m.omega[0]) * deg); } c.step(1 / 60, aim); for (let k = 0; k < RATE / 60; k++) w.step(); if (t > 2.5 && t < 3.1) low = Math.min(low, m.load[1]); if (aim) off = Math.max(off, Math.acos(clamp(dot(nose(m), c.aim), -1, 1)) * deg); }
    ok &&= low > g0 * 0.55 && roll < 0.35 && last < 95 && off < 20.5; out.push(`thumb ${keep ? 'kept' : 'let go'}: ${g0.toFixed(1)} g goes to ${low.toFixed(1)} at least, rolls at ${last.toFixed(0)} deg/s at most, ailerons step ${roll.toFixed(2)}`);
  } say(ok, `${make().name}, from a hard turn to aiming and back, ${out.join('; ')}`);
}
for (const make of makes) { // rolling in a hard turn: the sticks of a recorded flight, where the thumb went sideways and no further back, and the turn must stay about as hard as it was
  const most = [0, 0.6].map((over) => { const { m, w, pilot, run } = rig(make(), 2500, 143, 1.1), th = new Thumbs(m, pilot, new Chase()); run(1, () => unit([1, 0.02, 0])); let g = 0; for (let i = 0; i < 210; i++) { const t = i / 60, a = clamp((t - 2) / 0.2, 0, 1), sx = 0.27 + a * (over ? 0.27 : 0), sy = 0.755 - a * (over ? 0.05 : 0), [x, y] = flying(t < 0.5 ? 0.9 : sx, t < 0.5 ? 0 : sy); th.fly(1 / 60, { ...hand(x, y), haul: t < 0.5 ? 0 : hauled(sx, sy) }, false); for (let k = 0; k < RATE / 60; k++) w.step(); if (t > 1.9) g = Math.max(g, m.load[1]); } return g; });
  say(most[1] < most[0] + 0.8, `${make().name}: rolling in a hard turn at ${(143 * 3.6).toFixed(0)} km/h stays at ${most[1].toFixed(1)} g, against ${most[0].toFixed(1)} without`);
}
for (const make of makes) { // the last bit of the travel stalls it, and easing off gets it back; short of that it does not. Two seconds of full stick is a flick roll and a
  // turn of a spin by then, and the trainer NACA spun took one to two turns to come out (checks/spin.ts), so it has a little over two seconds to do it
  const out = [EDGE, 1].map((y) => { const { m, w, pilot, run } = rig(make(), 3500, 130, 1), th = new Thumbs(m, pilot, new Chase()); run(1, () => unit([1, 0.02, 0])); let most = 0, after = 0; for (let i = 0; i < 5.5 * 60; i++) { const t = i / 60; th.fly(1 / 60, hand(0, t < 2.5 ? y : 0), false); for (let k = 0; k < RATE / 60; k++) w.step(); if (t < 2.5) most = Math.max(most, m.alpha / pilot.touch.most); if (t > 4.7) after = Math.max(after, Math.abs(m.alpha) / pilot.touch.most); } return [most, after]; });
  say(out[0][0] < 1.03 && out[1][0] > 1.3 && out[1][1] < 0.7, `${make().name}: back to the edge reaches ${(out[0][0] * 100).toFixed(0)}% of the stalling angle, all the way ${(out[1][0] * 100).toFixed(0)}%; let go, it flies again at ${(out[1][1] * 100).toFixed(0)}%`);
}
for (const make of makes) for (const axis of [0, 1]) { // the circle stops when the thumb lets go, and the nose should too
  const { m, w, pilot, run } = rig(make(), 2500, 120, 1), c = new Chase(), th = new Thumbs(m, pilot, c); run(3, () => unit([1, 0.02, 0])); c.reset(nose(m)); let s = 0, far = 0; const at = (v: V3) => (axis ? Math.asin(v[1]) : Math.atan2(v[2], v[0])) * deg, from = at(nose(m));
  for (let i = 0; i < 150; i++) { s += clamp((i >= 10 && i < 40 ? 0.5 : 0) - s, -0.12, 0.12); th.fly(1 / 60, hand(axis ? 0 : s, axis ? s : 0), true); c.step(1 / 60, true); for (let k = 0; k < RATE / 60; k++) w.step(); far = Math.max(far, at(nose(m)) - from); } const went = at(c.aim) - from;
  say(far - went < (make === p47 ? 0.24 : 0.15) * went /* seven tons swing on sideways for longer */, `${make().name}, a nudge ${axis ? 'up' : 'sideways'} while aiming: the circle moves ${went.toFixed(1)}, the nose goes ${(far - went).toFixed(2)} past it`);
}
/** Somebody to follow: a direction, as time goes. */
const weave = (t: number): V3 => unit([1, 0.03 + 0.05 * Math.sin(t * 0.9), 0.1 * Math.sin(t * 0.7 + 0.6)]), round = (t: number): V3 => { const a = 0.2 * t + 0.07 + 0.03 * Math.sin(t * 1.3); return [Math.cos(a) * 0.9992, 0.04, Math.sin(a) * 0.9992]; };
for (const make of makes) { const got = [weave, round].map((who) => {
  const { m, w, pilot, run } = rig(make(), 2500, 120, 1), c = new Chase(), th = new Thumbs(m, pilot, c); run(1.5, () => who(0)); c.reset(nose(m)); const seen: [number, number][] = []; let sx = 0, sy = 0, lx = 0, ly = 0, sum = 0, n = 0;
  for (let i = 0; i < 16 * 60; i++) { const t = i / 60, to = who(t), a = c.aim; seen.push([Math.atan2(to[2], to[0]) - Math.atan2(a[2], a[0]), Math.asin(to[1]) - Math.asin(a[1])]); const s = seen[Math.max(0, i - 12)], o = seen[Math.max(0, i - 18)], lead = (k: number) => 16 * (s[k] + 1.5 * (s[k] - o[k])); // sees it a fifth of a second late
    sx = clamp(sx + s[0] * 7 / 60, -1, 1); sy = clamp(sy + s[1] * 7 / 60, -1, 1); lx += (clamp(lead(0) + sx, -1, 1) - lx) * 0.2; ly += (clamp(lead(1) + sy, -1, 1) - ly) * 0.2; const shake = 0.02 * Math.sin(t * 23);
    th.fly(1 / 60, hand(lx + shake, ly - shake), true); c.step(1 / 60, true); for (let k = 0; k < RATE / 60; k++) w.step(); if (t > 5) { sum += Math.acos(clamp(toBody(m.R, who(t))[0], -1, 1)) ** 2; n++; } } return Math.sqrt(sum / n) * deg; });
  say(got[0] < 2 && got[1] < 1.5, `${make().name}, aiming by thumb: ${got[0].toFixed(2)} degrees off a weaving target on average, ${got[1].toFixed(2)} off one in a turn of 11 degrees a second`);
}
{ // the camera: on to a target behind, held there, and back, without going over the top
  const c = new Chase(); c.reset([1, 0, 0]); let top = 0, there = 9, home = 9, jerk = 0, was = c.look; const to = unit([-1, 0.1, 0.05]);
  for (let i = 0; i < 4 * 120; i++) { const t = i / 120; c.gaze = t < 2 ? to : null; c.step(1 / 120, false); top = Math.max(top, Math.abs(c.look[1])); jerk = Math.max(jerk, Math.acos(clamp(dot(was, c.look), -1, 1)) * deg * 120); was = c.look; if (t < 2 && there > 8 && dot(c.look, to) > 0.995) there = t; if (t > 2 && home > 8 && dot(c.look, [1, 0, 0]) > 0.995) home = t - 2; }
  say(top < 0.8 && there < 1.4 && home < 1.4 && c.up[1] > 0.99 && jerk < 420, `a target right behind: in view after ${there.toFixed(2)} s, back ahead after ${home.toFixed(2)}, ${jerk.toFixed(0)} deg/s at most, never more than ${(Math.asin(top) * deg).toFixed(0)} degrees up or down, upright at the end`);
  const me = rig(spitfire(), 2000, 100).m, near = rig(bf109(), 2000, 100).m, far = rig(bf109(), 2000, 100).m, l = new Lookout(); near.pos = [-300, 2000, 200]; far.pos = [900, 2000, 0]; const all = [near, far], no: [number, number] = [0, 0], ahead: V3 = [1, 0, 0], one = (who = all, stick = no) => { const to = l.look(stick, me, who, ahead, ahead); return to && l.target; };
  const rest = one(); l.on = true; const a = one(), stays = one(); l.next(me, all); const picked = one(), again = one(), dead = one([far]), after = one([far]), ended = !l.on;
  const right = l.look([1, 0], me, all, ahead, ahead)!, up = l.look([0, -1], me, all, ahead, ahead)!, little = l.look([0.05, 0], me, all, ahead, ahead)!; l.next(me, [near]); l.on = true; const chosen = one(), his = l.look(no, me, all, ahead, ahead)!, beside = l.look([0.05, 0], me, all, ahead, ahead)!;
  say(!rest && a === far && stays === far && picked === near && again === near && !dead && !after && ended && chosen === near, 'tracking takes the one in the middle of the view and stays on it, the button picks another, one that is shot down is let go');
  say(right[0] < -0.9 && right[2] > 0.2 && up[1] > 0.95 && dot(little, ahead) > 0.98 && dot(beside, his) > 0.98 && dot(beside, his) < 0.9999, 'right stick: all the way right looks nearly behind over the right shoulder, up looks up, a little looks a little, away from ahead or from the target');
}
process.exit(bad ? 1 : 0);
