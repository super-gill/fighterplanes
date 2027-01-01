/** Is the cockpit true to the machine it belongs to? The sight points where the rounds go, the dials say what the sim says, and the view from the seat does not jump. */
import { World, RATE } from '../src/sim/world';
import { Machine } from '../src/sim/machine';
import { attitude, dot, sub, table, toBody, toWorld, unit, type V3 } from '../src/sim/math';
import { spitfire } from '../src/vehicles/spitfire';
import { interior, type Dial } from '../src/render/cockpit';
import { beam, FRAMES } from '../src/render/spitfire';
import { Head } from '../src/game/head';
import { rig, sky } from './_lab';
let bad = 0; const say = (ok: boolean, t: string) => { console.log(`  ${ok ? 'ok ' : 'BAD'} ${t}`); if (!ok) bad++; }, DEG = 180 / Math.PI;

const { m, w, run } = rig(spitfire(), 2000, 134 * Math.sqrt(1.225 / 1.0066)), room = interior(m)!, R = 250 * 0.9144;
{ // 1. fire at 300 mph indicated, flying level, and see from the seat where the rounds are as they pass 250 yards: that is where a target flying ahead at the same speed would be hit
  run(4, () => [1, 0, 0]); m.inputs.guns = m.inputs.cannon = 1; const eye = room.eye, at: Record<string, [number, number][]> = {}; let fired = 0;
  const was = new Map<object, number>(); for (let i = 0; i < RATE * 2; i++) { if (i === 24) m.inputs.guns = m.inputs.cannon = 0; w.step(); fired = Math.max(fired, w.rounds.length);
    for (const r of w.rounds) { const o = toBody(m.R, sub(r.pos, m.place(eye))), old = was.get(r); was.set(r, o[0]); if (old !== undefined && old < R && o[0] >= R) (at[r.kind.size > 1 ? 'shell' : 'bullet'] ??= []).push([o[1] / o[0], o[2] / o[0]]); } }
  const all = Object.entries(at).map(([k, l]) => ({ k, n: l.length, up: l.reduce((s, v) => s + v[0], 0) / l.length, side: l.reduce((s, v) => s + v[1], 0) / l.length })), up = all.reduce((s, v) => s + v.up, 0) / all.length;
  say(all.length === 2 && Math.abs(up - room.sight.up) < 0.0015 && all.every((v) => Math.abs(v.side) < 0.002), `the sight looks ${(room.sight.up * 1000).toFixed(1)} mrad above the thrust line; at 250 yards and ${(m.ias * 2.237).toFixed(0)} mph the rounds are at ${all.map((v) => `${(v.up * 1000).toFixed(1)} up and ${(v.side * 1000).toFixed(1)} across (${v.n} of ${v.k})`).join(', ')}`);
}
{ // 2. the dials
  const turn = (d: Dial, i = 0) => table(d.hands![i].at, d.hands![i].read(m)), back = (d: Dial, i = 0) => { const a = d.hands![i].at, t = turn(d, i); return table([...a].map(([v, g]): [number, number] => [g, v]).sort((p, q) => p[0] - q[0]), t); }, [speed, , climb, height] = room.dials, rpm = room.dials[6], boost = room.dials[7];
  say(Math.abs(back(speed) / 2.23694 - m.ias) < 0.5 && Math.abs(back(height, 2) / 3.28084 - m.pos[1]) < 5 && Math.abs(back(climb) / 196.85 - m.vel[1]) < 0.3, `speed ${back(speed).toFixed(0)} mph, height ${back(height, 2).toFixed(0)} ft, climb ${back(climb).toFixed(0)} ft/min`);
  const show = (alt: number, throttle: number) => { const q = rig(spitfire(), alt, 140, throttle); q.run(6, () => [1, 0, 0]); return boost.hands![0].read(q.m); }, low = show(1000, 1.1), cruise = show(1000, 1), high = show(9500, 1.1);
  say(Math.abs(low - 18) < 0.3 && Math.abs(cruise - 12) < 1 && high < 8 && high > -2, `boost at 1,000 m: ${low.toFixed(1)} lb at full power, ${cruise.toFixed(1)} at 100%; at 9,500 m it has faded to ${high.toFixed(1)}. Engine at ${back(rpm).toFixed(0)} rpm`);
  const top = Math.max(...FRAMES.map((f) => f[3])), clash: string[] = []; room.dials.forEach((a, i) => { if (Math.abs(a.z) + a.r > beam(room.panel, a.y) + 0.01 || a.y + a.r > top) clash.push(`${i} outside`); room.dials.slice(i + 1).forEach((b, j) => { if (Math.hypot(a.z - b.z, a.y - b.y) < a.r + b.r) clash.push(`${i} on ${i + j + 1}`); }); }); say(!clash.length, `${room.dials.length} dials fit on the panel${clash.length ? ': ' + clash : ''}`);
}
{ // 3. the eye is under the hood, sees over the nose, and the picture never jumps, whatever the eyes follow
  const e = room.eye, nose = Math.min(...FRAMES.filter((f) => f[0] > e[0] + 0.8).map((f) => Math.atan2(e[1] - f[3], f[0] - e[0]))) * DEG; say(nose > 2 && nose < 6, `over the nose one sees ${nose.toFixed(1)} degrees down`);
  const world = new World(sky), p = new Machine(spitfire(), [0, 2000, 0], attitude(0)), head = new Head(), dt = 1 / 60; world.machines.push(p); let worst = 0, last: V3 | null = null, far = 0;
  const paths: ((t: number) => V3)[] = [(t) => [Math.cos(t), 0.1, Math.sin(t)], (t) => [Math.cos(t), Math.sin(t), 0.02], (t) => [Math.cos(t), Math.sin(t), 0.3], (t) => [0.05 * Math.cos(3 * t), 1, 0.05 * Math.sin(3 * t)]];
  for (const way of paths) { head.reset(); last = null; for (let t = 0; t < 7; t += dt) { const look = unit(way(t)), s = head.see(p, e, look, dt, 0), o = toBody(p.R, sub(s.eye, p.place(e))); far = Math.max(far, Math.hypot(...o)); if (last) worst = Math.max(worst, Math.acos(Math.min(1, dot(last, s.up)))); last = s.up; if (Math.abs(dot(s.up, look)) > 1e-6) worst = 9; } }
  say(worst * DEG < 15, `following something round, over the top and straight above, the picture turns ${(worst * DEG).toFixed(1)} degrees between two pictures at most, and the head moves ${(far * 100).toFixed(0)} cm`);
  const level = head.see(new Machine(spitfire(), [0, 2000, 0], attitude(0.4, 0.1, 1)), e, toWorld(new Machine(spitfire(), [0, 2000, 0], attitude(0.4, 0.1, 1)).R, [1, 0, 0]), dt, 0); say(Math.abs(Math.acos(level.up[1]) * DEG - 57.4) < 2, 'banked 57 degrees, the horizon leans by as much');
}
process.exit(bad ? 1 : 0);
