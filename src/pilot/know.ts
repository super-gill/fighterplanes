/**
 * What a pilot knows about a type of machine: how slowly it flies, how fast it climbs, what a hard turn costs. Found by flying a spare copy
 * for a few seconds, the same way for every machine, so nothing here has to be written for a new one. Pilots of the time knew the enemy's types too.
 */
import { type V3, attitude, clamp, table } from '../sim/math';
import { World } from '../sim/world';
import { Machine } from '../sim/machine';
import { G, RHO0, airAt } from '../sim/air';
import type { Blueprint } from '../sim/parts';
import { Instructor } from './instructor';

/**
 * Where it is tried: a middling height for a fight, and one high up. Speeds are kept as indicated, which carries most of the change with height, but not
 * what the engine does: a blower or turbo made for thin air can turn the order of two machines round.
 */
const HIGH = 2000, THIN = 8000, BETWEEN = 5000, FROM = 60, STEP = 30, TRIES = 6, HARD = 4;
const idle = { pitch: 0, roll: 0, yaw: 0 }, open = { height: () => -1e6, firm: () => 1 };
export interface Know {
  /** slowest speed that carries it at 1 g, and the speed it climbs best at, m/s indicated */
  slow: number; climb: number;
  /** quickest turn that costs no height or speed: radians a second, and the speed for it */
  turn: number; turnAt: number;
  /** rate of roll with the stick hard over, radians a second. At speed the ailerons get heavy, and then the wing twists against them */
  rolls(ias: number): number;
  /** the speed where that has sunk to half a radian a second: past here it goes where it is already going */
  fast: number;
  /** the speed it holds level at full power */
  level: number;
  /** energy won or lost in m of height a second, at a speed and a load */
  spare(ias: number, load: number): number;
  /** the load at that speed which costs `rate` m/s of energy */
  load(ias: number, rate: number): number;
}
const known = new Map<string, Know>();
/** Which of the two heights to go by. */
export const layer = (height: number) => (height > BETWEEN ? THIN : HIGH);
/** The first time takes a fifth of a second or so for each height, so ask before the fight for whatever will be needed in it. */
export function know(plan: Blueprint, high = HIGH): Know {
  const key = `${plan.name} ${high}`, had = known.get(key); if (had) return had; const tas = high === HIGH ? 1.103 : Math.sqrt(RHO0 / airAt(high, { rho: 0, p: 0, T: 0, a: 0 }).rho); // true speed for each m/s indicated
  const level: [number, number][] = [], cost: [number, number][] = [], roll: [number, number][] = []; let slow = 50;
  for (let k = 0; k < TRIES; k++) {
    const got = [1, HARD].map((load) => {
      const ias = FROM + k * STEP, w = new World(open), m = new Machine(plan, [0, high, 0], attitude(0, 0.03, load > 1 ? 1.3 : 0), [ias * tas, 0, 0]), hands = new Instructor(m);
      if (!k) slow = 110 / Math.sqrt(Math.max(1, new Machine(plan, [0, 1000, 0], [0, 0, 0, 1], [110, 0, 0]).lift(hands.touch.most, 110))) * 0.953; // 0.953: from the density at 1,000 m
      m.running(0.95, 85); m.inputs.throttle = 1.1; w.machines.push(m); hands.gMost = load; let e = 0, g2 = 0, v = 0, n = 0;
      for (let i = 0; i < 216; i++) {
        if (i % 4 === 0) { const c = Math.hypot(m.vel[0], m.vel[2]), aim: V3 = load > 1 ? [-m.vel[2] / c, 0.1, m.vel[0] / c] : [1, 0.02, 0]; hands.fly(4 / 240, aim, idle); }
        w.step(); if (i >= 144) { e += m.gain; g2 += m.load[1] ** 2; v += m.ias; n++; }
      }
      if (load === 1) { for (let i = 0; i < 100; i++) { m.inputs.roll = 1; w.step(); } roll.push([m.ias, m.omega[0]]); }
      return { e: e / n, g2: g2 / n, v: v / n };
    });
    level.push([got[0].v, got[0].e]); cost.push([got[1].v, Math.max(0.05, (got[0].e - got[1].e) / Math.max(1, got[1].g2 - got[0].g2))]);
  }
  const spare = (ias: number, load: number) => table(level, ias) - table(cost, ias) * (load * load - 1), load = (ias: number, rate: number) => Math.sqrt(Math.max(1, 1 + (table(level, ias) + rate) / table(cost, ias)));
  let climb = 0, most = -1e9, turn = 0, turnAt = 0;
  for (let v = slow * 1.2; v < 200; v += 2) {
    const s = spare(v, 1); if (s > most) { most = s; climb = v; }
    const n = Math.min(load(v, 0), (v / slow) ** 2), rate = G * Math.sqrt(Math.max(0, n * n - 1)) / (v * tas); if (rate > turn) { turn = rate; turnAt = v; }
  }
  const rolls = (ias: number) => table(roll, ias); let top = climb; while (top < 230 && spare(top, 1) > 0) top++;
  let fast = roll.reduce((a, b) => b[1] > a[1] ? b : a)[0]; while (fast < 230 && rolls(fast) > 0.5) fast += 2; // from where it rolls best: a heavy one is slow to roll when it flies slowly too
  const k = { level: top, slow, rolls, fast, climb: clamp(climb, slow * 1.35, 200), turn, turnAt, spare, load }; known.set(key, k); return k;
}
