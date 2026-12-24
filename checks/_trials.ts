/** Flies any list of trials (see trials/kinds.ts) and returns what the sim did beside what was recorded. */
import { rig, RATE, turn, roll } from './_lab';
import { clamp, table, unit } from '../src/sim/math';
import type { Machine } from '../src/sim/machine';
import type { Blueprint } from '../src/sim/parts';
import type { ClimbTrial, DiveTrial, LevelTrial, Trial } from './trials/kinds';

export const FT = 0.3048, MPH = 0.44704, LB = 0.45359237, G = 9.80665;
export interface Row { at: string; x: number; trial: number; sim: number }
export interface Result { trial: Trial; unit: string; rows: Row[]; /** typical miss, and miss on average, percent */ miss: number; lean: number }

/** Bring the weight to that of the trial by what is in the tank; the rig then keeps it there. */
function ready(plan: Blueprint, lb: number, ft: number, mps: number, vents = -1) {
  const r = rig(plan, ft * FT, mps);
  r.m.stores.fuel += lb * LB - r.m.mass; r.m.weigh(); r.hold();
  r.m.inputs.vents = vents;
  return r;
}
/** Height rate on the way up at the trial's own speeds, so the cost of gaining true speed with height is in it. */
function climbOn(plan: Blueprint, t: ClimbTrial): Row[] {
  const speeds = t.rows.map(([ft, mph]) => [ft * FT, mph * MPH] as const), first = t.rows[0][0], last = t.rows[t.rows.length - 1][0], from = first - 1700;
  const V = (h: number) => { const [a, b] = speeds; return h < a[0] ? a[1] + (h - a[0]) * (b[1] - a[1]) / (b[0] - a[0]) : table(speeds, h); };
  const { m, run } = ready(plan, t.lb, from, V(from * FT), t.vents), seen: [number, number][] = []; let slope = 0.25, done = false;
  for (let k = 0; k < 80 && !done; k++) run(20, () => { const e = m.speed - V(m.pos[1]); slope = clamp(slope + e * 0.012 * 4 / RATE, 0, 0.6); return unit([1, slope + e * 0.03, 0]); },
    () => { seen.push([m.pos[1], m.speed]); done = m.pos[1] > (last + 350) * FT; });
  return t.rows.map(([ft, , rate]) => {
    const a = seen.findIndex(([h]) => h > (ft - 300) * FT), b = seen.findIndex(([h]) => h > (ft + 300) * FT);
    // energy height against the schedule's own gain of speed
    const e = (i: number) => seen[i][0] + seen[i][1] ** 2 / 2 / G, gain = 1 + (V((ft + 300) * FT) ** 2 - V((ft - 300) * FT) ** 2) / (2 * G * 600 * FT);
    return { at: `${ft} ft`, x: ft, trial: rate, sim: a < 0 || b < 0 ? 0 : (e(b) - e(a)) / ((b - a) / RATE) / gain / FT * 60 };
  });
}
/** Steady rate of climb at one height and speed, from the gain of energy. */
export function excess(plan: Blueprint, lb: number, ft: number, mps: number, vents: number) {
  const { m, run } = ready(plan, lb, ft - 1800, mps, vents); let slope = 0.2, e0 = 0, n = 0, e = 0;
  run(40, () => { const d = m.speed - mps; slope = clamp(slope + d * 0.012 * 4 / RATE, -0.5, 0.6); return unit([1, slope + d * 0.03, 0]); },
    (t) => { if (t > 20) { e = m.pos[1] + m.speed ** 2 / 2 / G; if (!n) e0 = e; n++; } });
  return (e - e0) / (n / RATE);
}
export function topSpeed(plan: Blueprint, lb: number, ft: number, mps: number, secs = 240) {
  const { m, run } = ready(plan, lb, ft, mps); let trim = 0; const alt = ft * FT;
  run(secs, () => { trim = clamp(trim + ((alt - m.pos[1]) * 0.0006 - m.vel[1] * 0.006) * 4 / RATE, -0.2, 0.2); return unit([1, trim - m.vel[1] * 0.002, 0]); });
  return m.speed;
}
/** Drag and lift with the airscrew off and nothing accelerating, at an angle of attack. */
export function tunnel(plan: Blueprint, ft: number, area: number) {
  const { m } = rig({ ...plan, parts: plan.parts.filter((p) => p.kind !== 'rotor') }, ft * FT, 100);
  return (alpha: number, mps: number) => { const [lift, drag] = m.blow(alpha, mps), q = 0.5 * m.air.rho * mps * mps * area; return { cl: lift / q, cd: drag / q, mach: mps / m.air.a }; };
}
/** The angle that gives a lift coefficient. */
function trimTo(at: (a: number, v: number) => { cl: number; cd: number }, cl: number, v: number) {
  let lo = -0.1, hi = 0.2; for (let i = 0; i < 30; i++) { const mid = (lo + hi) / 2; if (at(mid, v).cl < cl) lo = mid; else hi = mid; }
  return at(lo, v);
}
/** Push over to an angle and hold it, full throttle, noting Mach on the way down. */
function diveOn(plan: Blueprint, t: DiveTrial): Row[] {
  const a = t.angle / 57.2958, { m, run } = ready(plan, t.lb, t.ft, t.mach * 295), seen: [number, number][] = [], low = Math.min(...t.rows.map((r) => r[0])) - 500;
  let done = false; for (let k = 0; k < 20 && !done; k++) run(5, () => unit([Math.cos(a), -Math.sin(a), 0]), () => { seen.push([m.pos[1], m.mach]); done = m.pos[1] < low * FT; });
  return t.rows.map(([ft, mach]) => ({ at: `${ft} ft`, x: ft, trial: mach, sim: seen.find(([h]) => h < ft * FT)?.[1] ?? 0 }));
}
export function fly(plan: () => Blueprint, t: Trial): Result {
  const fresh = () => t.fit ? t.fit(plan()) : plan(); let rows: Row[], unitName = '';
  switch (t.kind) {
    case 'climb': rows = climbOn(fresh(), t); unitName = 'ft/min'; break;
    case 'spot': rows = t.rows.map((r) => ({ at: `flaps ${r.vents > 0 ? 'open' : 'shut'}`, x: r.vents, trial: r.rate, sim: excess(fresh(), t.lb, r.ft, r.mph * MPH, r.vents) / FT * 60 })); unitName = 'ft/min'; break;
    case 'level': rows = (t as LevelTrial).rows.map(([ft, mph]) => ({ at: `${ft} ft`, x: ft, trial: mph, sim: topSpeed(fresh(), t.lb, ft, mph * MPH) / MPH })); unitName = 'mph'; break;
    case 'roll': rows = t.rows.map(([mph, rate]) => ({ at: `${mph} mph`, x: mph, trial: rate, sim: roll(fresh(), t.ft * FT, mph * MPH) * 57.2958 })); unitName = 'deg/s'; break;
    case 'lift': { const at = tunnel(fresh(), t.ft, t.area); let best = 0; for (let a = 6; a < 24; a += 0.25) best = Math.max(best, at(a / 57.2958, t.mph * MPH).cl); rows = [{ at: `${t.mph} mph`, x: t.mph, trial: t.value, sim: best }]; break; }
    case 'wave': { const at = tunnel(fresh(), 20000, t.area), a = 316, low = trimTo(at, t.cl, 0.3 * a); rows = t.rows.map(([M, ratio]) => ({ at: `Mach ${M}`, x: M, trial: ratio, sim: trimTo(at, t.cl, M * a).cd / low.cd })); break; }
    case 'drag': { const at = tunnel(fresh(), 6000, t.area); rows = [{ at: 'low speed', x: 0, trial: t.value, sim: trimTo(at, 0, 90).cd * t.area / FT / FT }]; unitName = 'sq ft'; break; }
    case 'turn': { const p = fresh(), r = turn(p, t.ft * FT); rows = [{ at: `${t.ft} ft`, x: t.ft, trial: t.seconds, sim: r.time }]; unitName = 's'; break; }
    case 'dive': rows = diveOn(fresh(), t); unitName = 'Mach'; break;
  }
  const off = rows.map((r) => (r.sim / r.trial - 1) * 100);
  return { trial: t, unit: unitName, rows, miss: Math.sqrt(off.reduce((a, b) => a + b * b, 0) / off.length), lean: off.reduce((a, b) => a + b, 0) / off.length };
}
export type { Machine };
