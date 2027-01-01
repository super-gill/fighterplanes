/** Do the AI pilots look after their energy? Each case is flown several times, because a pilot rolls dice. `tools/duels.mjs` has the long comparisons. */
import { World } from '../src/sim/world';
import { Machine } from '../src/sim/machine';
import { attitude, dice, type V3 } from '../src/sim/math';
import { Pilot } from '../src/pilot/pilot';
import { Instructor } from '../src/pilot/instructor';
import { know } from '../src/pilot/know';
import { foresee, leaves } from '../src/pilot/foresee';
import { land } from '../src/game/land';
import { spitfire } from '../src/vehicles/spitfire';
import { bf109 } from '../src/vehicles/bf109';
import { fw190 } from '../src/vehicles/fw190';
import { p47 } from '../src/vehicles/p47';
import { a6m2 } from '../src/vehicles/a6m2';
import { duel, zoomer } from './_duel';
import type { Blueprint } from '../src/sim/parts';

let bad = 0; const say = (ok: boolean, t: string) => { console.log(`  ${ok ? 'ok ' : 'BAD'} ${t}`); if (!ok) bad++; };
const put = (w: World, plan: Blueprint, pos: V3, way: number, climb: number, v: number) => { const m = new Machine(plan, pos, attitude(way, climb), [Math.cos(way) * Math.cos(climb) * v, Math.sin(climb) * v, Math.sin(way) * Math.cos(climb) * v]); m.running(0.95, 88); w.machines.push(m); return m; };
const Zoomer = zoomer(Pilot), mean = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length;

// A fast pass, and the other pulls up into a zoom: how Jason beat them on 24 December 2026, when they dived 600 to 800 m, pulled out at 6 g and had spent 500 to 600 m of energy 15 s later
for (const [name, a, b] of [['Spitfire', spitfire, bf109], ['Bf 109', bf109, spitfire], ['Fw 190', fw190, spitfire], ['P-47', p47, bf109], ['Zero', a6m2, p47]] as const) {
  const l = [1, 2, 3, 4, 5, 6, 7, 8].map((s) => duel(a, b, (m, s, k) => new Pilot(m, s, k), (m, s, k) => new Zoomer(m, s, k) as never, 0.9, s, 26, 'zoomed')), low = mean(l.map((r) => r.dive)), lost = mean(l.map((r) => r.spent ?? 0)), nose = l.filter((r) => r.met < 25).length;
  say(low < 350 && lost < 350, `${name}: the other zooms away after a fast pass. It drops ${low.toFixed(0)} m at most, has spent ${lost.toFixed(0)} m of energy after 15 s, and has its nose on him again within 25 s in ${nose} of ${l.length}`);
}
// Out-turned but better at speed: pass, go straight on, come back. Those who stayed to turn lost 5 to 7 of 8 like this. Judged by what each machine can do, never by its name
{
  const k = [spitfire, bf109, fw190, p47, a6m2].map((f) => know(f())); say(k.every((x) => x.fast > x.level), `every pilot knows the machine can be rolled at the speed it reaches level (${k.map((x) => (x.fast * 3.6).toFixed(0)).join(', ')} km/h against ${k.map((x) => (x.level * 3.6).toFixed(0)).join(', ')})`);
  say(!k.some((x) => leaves(k[4], x)) && !k.slice(0, 4).some((x) => leaves(k[0], x)) && !!leaves(k[2], k[0]) && !!leaves(k[3], k[1]) && !!leaves(k[3], k[4]) && !!leaves(k[0], k[4]), 'the best turner stays to turn, and the heavy ones do not; with a Zero even a Spitfire does not');
}
for (const [name, a, b] of [['Fw 190 against a Spitfire', fw190, spitfire], ['P-47 against a Bf 109', p47, bf109]] as const) {
  const l = [1, 2, 3, 4, 5, 6, 7, 8].map((s) => duel(a, b, (m, s, k) => new Pilot(m, s, k), (m, s, k) => new Pilot(m, s, k), 0.9, s, 90, 'cold')), lost = l.filter((r) => r.end === 'lost').length;
  say(lost <= 3, `${name}, 90 s from a level head on start with no shots on the first pass: shot down in ${lost} of ${l.length}`);
}
// Steep dives at 540 to 760 km/h, at any bank. A 109 flew into the ground untouched on 1 January 2027: it was nearly on its back at 650 km/h, where its ailerons
// hardly answer, and went on trying to roll level. Then, of 40 like these in each aircraft, 14 to 18 went in from 1,500 m
for (const [name, make] of [['Spitfire', spitfire], ['Bf 109', bf109], ['Fw 190', fw190], ['P-47', p47], ['Zero', a6m2]] as const) {
  let dead = 0, low = 1e9; const n = 16;
  for (let s = 0; s < n; s++) {
    const r = dice(s * 77 + 3), g = -(0.9 + r() * 0.6), v = 150 + r() * 60, w = new World(land, s + 1), m = new Machine(make(), [0, 1500, 0], attitude(0, g, (r() * 2 - 1) * Math.PI), [Math.cos(g) * v, Math.sin(g) * v, 0]); m.running(0.9, 85); w.machines.push(m);
    const p = new Pilot(m, 0, 0.45); let least = 1e9; for (let i = 0; i < 240 * 16 && least > 5; i++) { if (i % 4 === 0) p.fly(4 / 240, w, [p]); w.step(); w.events.length = 0; least = Math.min(least, m.pos[1] - land.height(m.pos[0], m.pos[2])); }
    if (least <= 5) dead++; else low = Math.min(low, least);
  }
  say(dead <= 1, `${name}: an average pilot gets out of ${n - dead} of ${n} steep dives begun at 1,500 m, the closest by ${low.toFixed(0)} m`);
}
// A bounce: 1,500 m above a Spitfire that runs straight on at full power. From close behind everybody dives on him. From 3 km he will not be caught: an average pilot follows him down all the same, a good one keeps the height
for (const [skill, back] of [[0.45, 1500], [0.9, 1500], [0.45, 3000], [0.9, 3000]]) {
  const w = new World(land, 5), a = put(w, bf109(), [0, 5000, 0], 0, 0, 150), b = put(w, spitfire(), [back, 3500, 0], 0, 0, 125), p = new Pilot(a, 0, skill), hands = new Instructor(b), him = { m: b, side: 1, alive: true, target: null } as unknown as Pilot, tall = (m: Machine) => m.pos[1] + m.speed ** 2 / 19.6; let near = 1e9, lean = 0, n = 0, left = 0;
  for (let i = 0; i < 240 * 40; i++) {
    if (i % 4 === 0) { p.fly(4 / 240, w, [p, him]); b.inputs.throttle = 1.1; hands.fly(4 / 240, [1, 0, 0], { pitch: 0, roll: 0, yaw: 0 }); a.inputs.guns = a.inputs.cannon = 0; } w.step(); w.events.length = 0;
    near = Math.min(near, Math.hypot(a.pos[0] - b.pos[0], a.pos[1] - b.pos[1], a.pos[2] - b.pos[2])); if (i > 240 * 14 && i < 240 * 24) { lean += a.R[5] ** 2; n++; } if (i === 240 * 35) left = tall(a) - tall(b);
  }
  const rocks = Math.sqrt(lean / n) * 57.3, who = `${skill < 0.6 ? 'an average' : 'a good'} 109 pilot ${back} m behind and 1,500 above`;
  if (back < 2000) say(near < 300 && rocks < 10, `${who} dives to ${near.toFixed(0)} m, with the wings within ${rocks.toFixed(0)} degrees of level on the way`);
  else say((skill < 0.6 ? left < 1000 : left > 1400) && rocks < 10, `${who} ${skill < 0.6 ? 'is drawn down' : 'keeps the height'}: ${left.toFixed(0)} m of energy over him after 35 s`);
}
// what it costs to think
{
  const w = new World(land, 3), a = put(w, spitfire(), [0, 2500, 0], 0, 0, 130), b = put(w, bf109(), [900, 2700, 300], 2, 0.3, 120), k = know(a.plan), o = know(b.plan); for (let i = 0; i < 300; i++) foresee(a, k, b, o, 0, 7, 12, 0, null);
  const t = performance.now(), n = 2000; for (let i = 0; i < n; i++) foresee(a, k, b, o, 0, 7, 12, 0, null); const us = (performance.now() - t) / n * 1000; say(us < 400, `one look ahead takes ${us.toFixed(0)} millionths of a second; 64 good pilots at 4 a second take ${(us * 64 * 4 / 1e4).toFixed(1)}% of a core`);
}
process.exit(bad ? 1 : 0);
