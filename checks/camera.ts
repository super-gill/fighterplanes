/**
 * The view through hard flying: nothing turns, rolls or swings that the player did not ask for, and letting go of C comes
 * straight back to the aim by the short way, however far round the player has looked.
 */
import { rig, RATE } from './_lab';
import { type V3, clamp, cross, dot, mul, sub, unit } from '../src/sim/math';
import { Chase } from '../src/game/chase';
import { spitfire } from '../src/vehicles/spitfire';
let bad = 0; const deg = 57.2958, FPS = 60, say = (ok: boolean, t: string) => { console.log(`  ${ok ? 'ok ' : 'BAD'} ${t}`); if (!ok) bad++; };
interface Do { pull?: number; roll?: number; look?: boolean; mouse?: [number, number] }
interface Seen { t: number; look: V3; up: V3; tilt: number; high: number; roll: number; turn: number; aim: V3 }
const tiltOf = (l: V3, u: V3) => { const w = unit(sub([0, 1, 0], mul(l, l[1]))); return Math.atan2(dot(cross(u, w), l), dot(u, w)) * deg; };
function fly(speed: number, secs: number, act: (t: number) => Do): Seen[] {
  const { m, w, pilot, run } = rig(spitfire(), 3500, speed, 1.1), c = new Chase(); run(1.5, () => unit([1, 0.02, 0])); c.reset([m.R[0], m.R[3], m.R[6]]); const out: Seen[] = []; let [l0, u0] = c.eye();
  for (let f = 0; f < secs * FPS; f++) {
    const t = f / FPS, d = act(t); c.free = !!d.look; if (d.mouse) c.mouse(d.mouse[0], d.mouse[1], 1);
    pilot.fly(1 / FPS, c.aim, { pitch: d.pull ?? 0, roll: d.roll ?? 0, yaw: 0 }); if (d.pull) c.drag(pilot.carry(c.aim, 1 / 60, c.still)); for (let k = 0; k < RATE / FPS; k++) w.step(); c.step(1 / FPS, false);
    const [l, u] = c.eye(), x = cross(l0, l), s = Math.hypot(...x), a = Math.atan2(s, dot(l0, l)); let carried = u0;
    if (s > 1e-9) { const k = mul(x, 1 / s), q = cross(k, u0), e = dot(k, u0) * (1 - Math.cos(a)); carried = [0, 1, 2].map((i) => u0[i] * Math.cos(a) + q[i] * Math.sin(a) + k[i] * e) as V3; }
    out.push({ t, look: l, up: u, tilt: tiltOf(l, u), high: Math.asin(clamp(l[1], -1, 1)) * deg, roll: Math.atan2(dot(cross(carried, u), l), dot(carried, u)) * deg * FPS, turn: a * deg * FPS, aim: c.aim }); l0 = l; u0 = u;
  }
  return out;
}
function judge(name: string, s: Seen[], most: { roll: number; snap: number; tilted: number }) {
  const roll = Math.max(...s.map((v) => Math.abs(v.roll))), snap = Math.max(...s.slice(1).map((v, i) => Math.abs(v.roll - s[i].roll) * FPS)), tilted = s.filter((v) => Math.abs(v.tilt) > 8 && Math.abs(v.high) < 55).length / FPS;
  if (process.env.T) s.forEach((v, i) => { if (i % 12 === 0) console.log(`     t${v.t.toFixed(1)} looks up ${v.high.toFixed(0)} tilt ${v.tilt.toFixed(0)} rolls ${v.roll.toFixed(0)}/s turns ${v.turn.toFixed(0)}/s`); });
  say(roll <= most.roll && snap <= most.snap && tilted <= most.tilted, `${name}: rolls at ${roll.toFixed(0)} deg/s at most, changing at ${snap.toFixed(0)} deg/s2; tilted away from the vertical for ${tilted.toFixed(1)} s; turns at ${Math.max(...s.map((v) => v.turn)).toFixed(0)} deg/s at most`);
}
const L = { roll: 200, snap: 1500, tilted: 2.5 };
judge('loop on the key', fly(150, 14, (t) => ({ pull: t > 0.5 && t < 12.5 ? 1 : 0 })), { ...L, tilted: 7 });
judge('loop on the mouse', fly(150, 14, (t) => ({ mouse: t > 0.5 && t < 11 ? [0, -7] : [0, 0] })), { ...L, tilted: 7 });
judge('slanted loop on the key', fly(150, 14, (t) => ({ roll: t < 0.7 ? 1 : 0, pull: t > 0.6 && t < 12 ? 1 : 0 })), L);
judge('slanted loop on the mouse', fly(150, 14, (t) => ({ mouse: t > 0.5 && t < 11 ? [2.5, -7] : [0, 0] })), { ...L, tilted: 4 });
judge('steep climbing turn', fly(150, 9, (t) => ({ mouse: t < 1 ? [0, -14] : t < 7 ? [10, 0] : [0, 0] })), L);
judge('steep diving turn', fly(110, 9, (t) => ({ mouse: t < 1.2 ? [0, 14] : t < 7 ? [10, 0] : [0, 0] })), L);
judge('rolling scissors', fly(130, 12, (t) => ({ roll: Math.sin(t * 1.6) > 0.3 ? 1 : Math.sin(t * 1.6) < -0.3 ? -1 : 0, pull: t > 0.4 && t < 11 ? 1 : 0 })), L);
judge('pull to the vertical, then let go', fly(150, 8, (t) => ({ pull: t > 0.4 && t < 3.6 ? 1 : 0 })), L);
judge('C and S held round a loop', fly(150, 12, (t) => ({ look: t > 0.6 && t < 9, pull: t > 0.4 && t < 9 ? 1 : 0 })), L);
// looking round while turning, then back to the mouse. x counts of 1000 is about two and a half radians
for (const [name, x, y, secs] of [['a look over the shoulder', 14, 0, 0.9], ['right round once and a bit', 40, 0, 1.2], ['round three times', 90, 0, 1.6], ['up and behind', 18, -9, 1]] as const) for (const pull of [0, 1]) {
  const off = 1 + secs + 0.4, s = fly(125, off + 3, (t) => ({ roll: pull && t < 0.6 ? 1 : 0, pull: pull && t > 0.5 && t < off + 0.2 ? 1 : 0, look: t > 1 && t < off, mouse: t > 1 && t < 1 + secs ? [x, y] : [0, 0] }));
  const back = s.filter((v) => v.t >= off), from = s.filter((v) => v.t < off).pop()!, gap = Math.acos(clamp(dot(from.look, back[0].aim), -1, 1)) * deg; let gone = 0, there = 0; for (const v of back) { gone += v.turn / FPS; if (Math.acos(clamp(dot(v.look, v.aim), -1, 1)) * deg > 5) there = v.t - off; }
  const turn = Math.max(...back.map((v) => v.turn)), roll = Math.max(...back.map((v) => Math.abs(v.roll))), jump = Math.max(...s.slice(1).map((v, i) => (s[i].t < off - 0.1 || v.t > off + 0.3 ? 0 : Math.abs(v.turn - s[i].turn))));
  say(gone < gap + 75 && there < 1.4 && turn < 420 && jump < 60 && Math.max(...back.filter((v) => v.t > off + 1.4).map((v) => Math.abs(v.tilt) * (Math.abs(v.high) < 55 ? 1 : 0))) < 5, `C let go after ${name}${pull ? ', pulling' : ''}: ${gap.toFixed(0)} degrees from the aim, swings ${gone.toFixed(0)}, back in ${there.toFixed(2)} s, at ${turn.toFixed(0)} deg/s at most, rolls ${roll.toFixed(0)}`);
}
// straight up and straight down are places like any other: the view goes on through as fast as the mouse moves it, with no stop and no jump
for (const look of [true, false]) for (const [name, x, y] of [['over the top', 0, -8], ['under the bottom', 0, 8], ['over the top at a slant', 3, -7], ['under the bottom at a slant', -4, 7], ['just past the top', 1, -8], ['round and round near the top', 0, 0]] as const) {
  const s = fly(125, 9, (t) => { const g = Math.min(1, Math.max(0, (t - 0.5) * 4)) * Math.min(1, Math.max(0, (4.6 - t) * 4)); return { look: look && t > 0.4 && t < 7, mouse: x || y ? [x * g, y * g] : t < 2.4 ? [0, (look ? -7 : -11) * g] : [12 * g * Math.cos(t * 5), 12 * g * Math.sin(t * 5)] }; });
  const on = s.filter((v) => v.t > 1.1 && v.t < 4.3), steep = on.filter((v) => Math.abs(v.high) > 60), wish = Math.hypot(x, y) * 0.0016 * (look ? 1.6 : 1) * deg * FPS;
  const slow = x || y ? Math.min(...steep.map((v) => v.turn)) / wish : 1, roll = Math.max(...s.map((v) => Math.abs(v.roll))), snap = Math.max(...s.slice(1).map((v, i) => Math.abs(v.roll - s[i].roll) * FPS)), jump = Math.max(...s.slice(1).map((v, i) => (v.t < 0.7 ? 0 : Math.abs(v.turn - s[i].turn)))), high = Math.max(...s.map((v) => Math.abs(v.high))), last = s[s.length - 1], end = Math.abs(last.high) > 60 ? 0 : Math.abs(last.tilt); // close to the vertical there is no level
  if (process.env.T) s.forEach((v, i) => { if (i % 12 === 0) console.log(`     t${v.t.toFixed(1)} looks up ${v.high.toFixed(0)} tilt ${v.tilt.toFixed(0)} rolls ${v.roll.toFixed(0)}/s turns ${v.turn.toFixed(0)}/s`); });
  say(steep.length > 5 && slow > 0.6 && roll < 165 && snap < 1500 && end < 4, `${look ? 'C held' : 'mouse  '}, ${name}: gets to ${high.toFixed(0)} degrees, moves at ${(slow * 100).toFixed(0)}% of the mouse at the slowest, rolls at ${roll.toFixed(0)} deg/s at most, changing at ${snap.toFixed(0)} deg/s2, biggest step in speed ${jump.toFixed(0)}, ${end.toFixed(1)} off level at the end`);
}
// looking straight up or down and going round and round: every time round is like the last, with no tug once a turn
for (const free of [true, false]) for (const end of [1, -1]) for (const size of [5, 10, 15]) {
  const c = new Chase(), k = 0.0016 * (free ? 1.6 : 1); c.reset([1, 0, 0]); c.free = free; let [l0, u0] = c.eye(); const turns: number[] = [], rolls: number[] = [];
  for (let i = 0; i < 60; i++) { if (i < 40) c.mouse(0, -end * Math.PI / 2 / k / 40, 1); c.step(1 / FPS, false); }
  for (let i = 0; i < 360; i++) {
    [l0, u0] = c.eye(); c.mouse(size * Math.cos(i * Math.PI / 30), size * Math.sin(i * Math.PI / 30), 1); c.step(1 / FPS, false);
    const [l, u] = c.eye(), x = cross(l0, l), s = Math.hypot(...x), a = Math.atan2(s, dot(l0, l)), n = mul(x, 1 / Math.max(s, 1e-12)), q = cross(n, u0), e = dot(n, u0) * (1 - Math.cos(a)), was = [0, 1, 2].map((j) => u0[j] * Math.cos(a) + q[j] * Math.sin(a) + n[j] * e) as V3;
    if (i >= 60) { turns.push(a * deg * FPS); rolls.push(Math.abs(Math.atan2(dot(cross(was, u), l), dot(was, u))) * deg * FPS); }
  }
  const low = Math.min(...turns), high = Math.max(...turns), roll = Math.max(...rolls);
  say(high - low < high * 0.05 && roll < 5, `${free ? 'C held' : 'mouse  '}, straight ${end > 0 ? 'up' : 'down'}, five times round in circles of ${size}: turns at ${low.toFixed(0)} to ${high.toFixed(0)} deg/s, rolls at ${roll.toFixed(1)} at most`);
}
// the mouse alone can take the view right round to look behind, with the stick key held or not, slowly or in a flick: none of the swing is lost and nothing pulls the aim back
for (const [keys, pull, bank] of [['no keys', 0, 0], ['S held', 1, 0], ['S held in a turn', 1, 1]] as const) for (const [name, x, y] of [['right', 1, 0], ['left', -1, 0], ['over', 0, -1], ['under', 0, 1]] as const) {
  let snatch = 0, lost = 0, jerk = 0, flips = 0;
  for (const speed of [20, 45, 90]) {
    const { m, w, pilot, run } = rig(spitfire(), 3500, 130, 1.1), c = new Chase(); run(1, () => unit([1, 0.02, 0])); c.reset([m.R[0], m.R[3], m.R[6]]);
    const secs = Math.PI / (speed * 0.0016) / FPS, between = (a: V3, b: V3) => Math.atan2(Math.hypot(...cross(a, b)), dot(a, b)) * deg; let gone = 0, tugs = 0, last = 0, way = 0;
    for (let f = 0; f < (3 + secs) * FPS; f++) {
      const t = f / FPS, on = t > 1 && t < 1 + secs, was = c.look; if (on) c.mouse(x * speed, y * speed, 1);
      const put = c.aim; pilot.fly(1 / FPS, c.aim, { pitch: pull && t > 0.6 ? 1 : 0, roll: bank && t < 0.8 ? 1 : 0, yaw: 0 }); if (pull && t > 0.6) c.drag(pilot.carry(c.aim, 1 / FPS, c.still));
      const tug = between(put, c.aim); if (t > 1) snatch = Math.max(snatch, tug); if (on) tugs += tug;
      for (let k = 0; k < RATE / FPS; k++) w.step(); c.step(1 / FPS, false); const v = between(was, c.look); if (t > 1 && t < 1 + secs + 0.6) gone += v; if (t > 1.1) jerk = Math.max(jerk, Math.abs(v - last) / Math.max(1, speed / 25)); last = v;
      if (t > 1.5 && Math.abs(m.omega[0]) > 0.6 && Math.sign(m.omega[0]) !== way) { if (way) flips++; way = Math.sign(m.omega[0]); }
    }
    lost = Math.max(lost, 180 - tugs - gone);
  }
  say(snatch < 2 && lost < (pull ? 16 : 12) && jerk < 1.6 && flips < 5, `the mouse to look behind, ${name}, ${keys}: the key moves the aim ${snatch.toFixed(1)} degrees in a frame at most, ${Math.max(0, lost).toFixed(0)} of the 180 lost, view speed steps by ${(jerk * FPS).toFixed(0)} deg/s at most, ${flips} changes of roll in four goes`);
}
// a dogfight: a target weaving close by in every plane, the mouse never still, S and A and D held on and off, C tapped in and out. However busy the hands, the view comes level again
{
  let worst = 0, turned = 0, all = 0; const say2: string[] = [];
  for (let seed = 1; seed <= 12; seed++) {
    let s = seed * 7919, S = false, C = false, roll = 0, now = 0, most = 0, foe: V3 = [300, 5100, 50], go: V3 = [130, 0, 0], axis: V3 = [0, 0, 1]; const any = () => (s = (s * 48271) % 2147483647) / 2147483647, odds = (secs: number) => any() < 1 / (secs * FPS);
    const { m, w, pilot, run } = rig(spitfire(), 5000, 130, 1.1), c = new Chase(); run(1, () => unit([1, 0.02, 0])); c.reset([m.R[0], m.R[3], m.R[6]]); foe = [m.pos[0] + 300, m.pos[1] + 100, 50];
    for (let f = 0; f < 60 * FPS; f++) {
      if (odds(3)) axis = unit([any() - 0.5, (any() - 0.5) * 2, any() - 0.5]); if (odds(S ? 4 : 1.2)) S = !S; if (odds(C ? 0.8 : 4)) C = !C; if (odds(0.7)) roll = any() < 0.6 ? 0 : any() < 0.5 ? -1 : 1;
      const back = sub([m.pos[0], m.pos[1], m.pos[2]], foe), apart = Math.hypot(...back), bend = apart > 700 ? mul(back, 4 / apart) : mul(cross(axis, go), 0.45 / FPS);
      go = mul(unit([go[0] + bend[0], go[1] + bend[1], go[2] + bend[2]]), 130); foe = [foe[0] + go[0] / FPS, foe[1] + go[1] / FPS, foe[2] + go[2] / FPS];
      c.free = C; const [L, U] = c.eye(), from = C ? L : c.aim, to = unit(sub(foe, [m.pos[0], m.pos[1], m.pos[2]])), right = cross(L, U), k = 0.0016 * (C ? 1.6 : 1); let x = dot(to, right) - dot(from, right), y = dot(to, U) - dot(from, U);
      if (dot(from, to) < 0) { const n = Math.hypot(x, y) || 1; x /= n; y /= n; } // behind: swing round towards it
      c.mouse(clamp(x * 0.12 / k, -45, 45) + (any() - 0.5) * 4, clamp(-y * 0.12 / k, -45, 45) + (any() - 0.5) * 4, 1);
      pilot.fly(1 / FPS, c.aim, { pitch: S ? 1 : 0, roll, yaw: 0 }); if (S) c.drag(pilot.carry(c.aim, 1 / FPS, c.still)); for (let j = 0; j < RATE / FPS; j++) w.step(); c.step(1 / FPS, false);
      const [l, u] = c.eye(); all++; if (Math.abs(tiltOf(l, u)) > 90 && Math.abs(l[1]) < 0.85) { now++; turned++; most = Math.max(most, now); } else now = 0;
    }
    worst = Math.max(worst, most / FPS); say2.push((most / FPS).toFixed(1));
  }
  say(worst < 2.5 && turned / all < 0.03, `twelve dogfights of a minute: upside down for ${worst.toFixed(1)} s in one go at most, ${(turned / all * 100).toFixed(1)}% of the time; each fight ${say2.join(' ')}`);
}
process.exit(bad ? 1 : 0);
