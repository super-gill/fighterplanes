/** The situations on the menu: does everybody start flying well, does a bounce surprise, and does the test range measure what the aircraft does? */
import { World, RATE } from '../src/sim/world';
import { Machine } from '../src/sim/machine';
import { attitude, clamp, dice, len, sub, unit, type V3 } from '../src/sim/math';
import { airAt } from '../src/sim/air';
import { Instructor } from '../src/pilot/instructor';
import { Pilot } from '../src/pilot/pilot';
import { SCENES, place, type Start } from '../src/game/scenes';
import { MIXES, skilled } from '../src/game/ranks';
import { Range, HEIGHTS, speeds, type Best } from '../src/game/range';
import { land } from '../src/game/land';
import { spitfire } from '../src/vehicles/spitfire';
import { bf109 } from '../src/vehicles/bf109';
import { fw190 } from '../src/vehicles/fw190';
import { p47 } from '../src/vehicles/p47';
import { a6m2 } from '../src/vehicles/a6m2';
import type { Blueprint } from '../src/sim/parts';

let bad = 0; const say = (ok: boolean, t: string) => { console.log(`  ${ok ? 'ok ' : 'BAD'} ${t}`); if (!ok) bad++; };
const CRAFT = [spitfire, bf109, fw190, p47, a6m2], none = { pitch: 0, roll: 0, yaw: 0 };
const put = (w: World, plan: Blueprint, s: Start, pitch = 0) => { const m = new Machine(plan, place(s, 0), attitude(s.way, pitch), [Math.cos(s.way) * s.fast, 0, Math.sin(s.way) * s.fast]); m.running(0.92, 85); m.inputs.throttle = 1; w.machines.push(m); return m; };

// Held level at 100% from where it starts: nobody may sink, stall or be thrown about, whatever they fly and whatever height and speed is picked on the range
const starts: [string, Start][] = SCENES.filter((s) => !s.ground && !s.range && !s.ship).flatMap((s) => [[s.name, s.mine], [s.name, s.theirs]] as [string, Start][]);
for (const h of HEIGHTS) for (const k of speeds(h)) starts.push([`range at ${h} m, ${k.ias} km/h`, { x: 0, high: h, fast: k.fast, way: 0 }]);
const poor: string[] = []; for (const [name, s] of starts) for (const f of CRAFT) {
  if (f === a6m2 && / 700 km/.test(name)) continue; // past what it is allowed, so the range does not offer it
  const w = new World(land, 1), m = put(w, f(), s, name.startsWith('range') ? new Machine(f(), [0, s.high, 0], [0, 0, 0, 1]).bearing(s.fast) : 0), hands = new Instructor(m), c = Math.cos(s.way); let worst = 0, hard = 0, top = 0;
  for (let i = 0; i < 6 * RATE; i++) { if (i % 4 === 0) hands.fly(4 / RATE, [c, clamp((s.high - m.pos[1]) * 0.002 - m.vel[1] * 0.008, -0.2, 0.2), 0], none); w.step(); worst = Math.max(worst, Math.abs(m.pos[1] - s.high)); hard = Math.max(hard, Math.abs(m.load[1] - 1)); top = Math.max(top, m.alpha / hands.touch.most); }
  if (worst > 40 || hard > 2 || top > 0.9) poor.push(`${m.plan.name}, ${name}: off by ${worst.toFixed(0)} m, ${hard.toFixed(1)} g, ${(top * 100).toFixed(0)}% of the stalling angle`);
}
say(!poor.length, `${starts.length} starts in five aircraft: all fly on within 40 m of height and 2 g of steady flight${poor.map((p) => `\n        ${p}`).join('')}`);

// Who flies in a bigger fight: a good leader in every four, mostly beginners, and on the whole as good as the slider says. One on his own is exactly that
{
  const r = dice(7), mix = MIXES[1], all = Array.from({ length: 16 }, (_, i) => skilled(0.45, i, 16, mix, r)), good = all.filter((s) => s > 0.75).length, green = all.filter((s) => s < 0.3).length, mean = all.reduce((a, b) => a + b) / 16;
  say(good === 4 && green === 8 && Math.abs(mean - 0.45) < 0.03 && skilled(0.45, 0, 1, mix, r) === 0.45, `sixteen on one side: ${good} good pilots, ${green} beginners, ${mean.toFixed(2)} on average; alone, what the slider says`);
}

// A bounce: flying straight on until somebody is close, or until rounds go past
{
  const s = SCENES.find((k) => k.id === 'bounce')!, run = (shoot: boolean) => {
    const w = new World(land, 5), a = new Pilot(put(w, spitfire(), s.mine), 0, 0.9), b = new Pilot(put(w, bf109(), s.theirs), 1, 0.9), all = [a, b]; b.sees = s.sees!; let at = 0, off = 0, t = 0;
    for (let i = 0; i < 60 * RATE && b.sees < Infinity; i++) { t = i / RATE; if (i % 4 === 0) { if (!shoot) a.fly(4 / RATE, w, all); b.fly(4 / RATE, w, all); }
      if (shoot && i === 5 * RATE) w.rounds.push({ from: a.m, kind: a.m.launchers[0].part.belt[0], speed: 800, pos: [b.m.pos[0] - 200, b.m.pos[1] + 15, b.m.pos[2]], was: [0, 0, 0], vel: [800, 0, 0], age: 0 });
      w.step(); at = len(sub(a.m.pos, b.m.pos)); if (b.sees < Infinity) off = Math.max(off, Math.abs(b.m.pos[1] - s.theirs.high)); } return { at, off, t };
  }, near = run(false), shot = run(true);
  say(near.at > s.sees! - 60 && near.at < s.sees! + 60 && near.off < 30, `bounced: flies on within ${near.off.toFixed(0)} m of height, and wakes with the other ${near.at.toFixed(0)} m away after ${near.t.toFixed(0)} s`);
  say(shot.t > 4.9 && shot.t < 5.6, `bounced: rounds going past wake him too, after ${(shot.t - 5).toFixed(2)} s`);
}

// The range against known movement, and then flown
{
  const w = new World(land, 1), m = put(w, spitfire(), { x: 0, high: 2000, fast: 120, way: 0 }), all = new Map<string, Best>(), r = new Range(m, 'x', 2000, all);
  // moved by hand: a circle in 20 s, height won at 3 m/s, rolling at 90 degrees a second
  for (let i = 1; i <= 60 * 25; i++) { const t = i / 60, a = t * 2 * Math.PI / 20; m.vel = [120 * Math.cos(a), 0, 120 * Math.sin(a)]; m.pos[1] = 2000 + 3 * t; m.omega = [Math.PI / 2, 0, 0]; (m as { speed: number }).speed = 120; r.step(1 / 60); }
  const b = all.get('x')!; say(Math.abs(b.turn!.is - 20) < 0.05 && Math.abs(b.climb!.is - 3) < 0.05 && Math.abs(b.roll!.is - 90) < 0.5, `a made up flight of 20 s, 3 m/s and 90 degrees a second reads ${b.turn!.is.toFixed(2)} s, ${b.climb!.is.toFixed(2)} m/s and ${b.roll!.is.toFixed(1)}`);
  all.clear(); const s = new Range(m, 'x', 2000, all); for (let i = 1; i <= 60 * 25; i++) { const t = i / 60, a = t * 2 * Math.PI / 20; m.vel = [120 * Math.cos(a), 0, 120 * Math.sin(a)]; m.pos[1] = 2200 - 10 * t; s.step(1 / 60); }
  say(!all.get('x')?.turn, 'a circle paid for with 200 m of height does not count');
  m.pos[1] = 2600; s.step(1 / 60); say(s.table(false).last.startsWith('Too far'), 'nothing counts 600 m from the starting height');
}
const flown = (f: () => Blueprint, high: number) => {
  const all = new Map<string, Best>(), thin = Math.sqrt(1.225 / airAt(high, { rho: 0, p: 0, T: 0, a: 0 }).rho);
  const fly = (secs: number, ias: number, aim: (m: Machine, dt: number) => V3, keys = none) => {
    const w = new World(land, 1), m = put(w, f(), { x: 0, high, fast: ias * thin, way: 0 }), hands = new Instructor(m), r = new Range(m, 'x', high, all); m.body = null; m.inputs.throttle = 1.1;
    for (let i = 0; i < secs * RATE; i++) { if (i % 4 === 0) hands.fly(4 / RATE, aim(m, 4 / RATE), keys); w.step(); if (i % 4 === 0) r.step(4 / RATE); }
  };
  fly(24, 83, (m) => [1, clamp(0.12 + (m.ias - 80) * 0.02, 0, 0.5), 0]); fly(4, 111, () => [1, 0, 0], { ...none, roll: 1 });
  for (const ias of f === a6m2 ? [66, 72] : [80, 88]) { // the circle as `turn` in _lab.ts flies it: bank until the speed stays where it is
    let lead = 0.4, was = ias * thin; const V = was;
    fly(65, ias, (m, dt) => { lead = clamp(lead + ((m.speed - V) * 0.05 + (m.speed - was) * 0.25 / dt) * dt, 0.05, 1.5); was = m.speed; const l = Math.hypot(m.vel[0], m.vel[2]), x = m.vel[0] / l, z = m.vel[2] / l;
      return unit([x * Math.cos(lead) - z * Math.sin(lead), clamp((high - m.pos[1]) * 0.01 - m.vel[1] * 0.05, -0.2, 0.2) + 0.02, z * Math.cos(lead) + x * Math.sin(lead)]); });
  } return all.get('x') ?? {};
};
const names = ['Spitfire', 'Bf 109', 'Fw 190', 'P-47', 'Zero'], show = (b: Best) => `${b.climb?.is.toFixed(1)} m/s, ${b.turn ? b.turn.is.toFixed(1) + ' s' : 'no circle'}, ${b.roll?.is.toFixed(0)} deg/s`;
const [low, thin] = [2000, 8000].map((h) => CRAFT.map((f) => flown(f, h))); names.forEach((n, i) => console.log(`      ${n}: ${show(low[i])} at 2,000 m; ${show(thin[i])} at 8,000 m`));
say(low[2].roll!.is > Math.max(low[0].roll!.is, low[1].roll!.is, low[3].roll!.is, low[4].roll!.is), 'the range shows the Fw 190 rolling fastest');
say([1, 2, 3].every((i) => low[0].turn!.is < (low[i].turn?.is ?? 99)) && low[4].turn!.is < low[0].turn!.is, 'and the Zero turning tightest at 2,000 m, the Spitfire next');
const kept = (i: number) => thin[i].climb!.is / low[i].climb!.is; say([0, 1, 2, 4].every((i) => kept(3) > kept(i)), `and the P-47 keeping most of its climb at 8,000 m (${names.map((n, i) => `${n} ${(kept(i) * 100).toFixed(0)}%`).join(', ')})`);
process.exit(bad ? 1 : 0);
