/**
 * The best an airframe can do. Given a machine in some state and a moving aim, search for the stick and rudder movements that
 * bring the nose onto the aim soonest, by trying hundreds of changes to what the instructor did, in the real sim. Whatever
 * it gains is something the aircraft could do and the instructor did not.
 */
import { type World } from '../src/sim/world';
import { Machine } from '../src/sim/machine';
import { type V3, clamp, dice, dot } from '../src/sim/math';

/** Everything that changes, so a state can be gone back to. */
export function keep(root: object) {
  const seen = new Set<any>(), all: [any, any][] = [];
  const walk = (o: any) => { if (!o || typeof o !== 'object' || seen.has(o)) return; seen.add(o); if (ArrayBuffer.isView(o)) { all.push([o, (o as any).slice()]); return; } all.push([o, Array.isArray(o) ? [...o] : { ...o }]); for (const k of Object.keys(o)) if (k !== 'plan' && k !== 'part' && k !== 'ground') walk(o[k]); };
  walk(root);
  return () => { for (const [o, was] of all) { if (ArrayBuffer.isView(o)) (o as any).set(was); else { if (Array.isArray(o)) o.length = was.length; Object.assign(o, was); } } };
}
const off = (m: Machine, a: V3) => Math.acos(clamp(dot([m.R[0], m.R[3], m.R[6]], a), -1, 1));
export interface Path { cost: number; error: number[]; beta: number[]; g: number[]; there: number }
const DEG = 57.2958, STEP = 0.2;
export const measure = (errs: number[], close = 0.6) => { let there = 0; errs.forEach((e, i) => { if (e * DEG > close) there = (i + 1) / 240; }); return there; };
export function best(w: World, m: Machine, aim: (t: number) => V3, secs: number, base: V3[], gMost = 8, rounds = 24, crowd = 36): Path {
  const back = keep(w), knots = Math.ceil(secs / STEP) + 1, n = knots * 3, roll = dice(7), bell = () => Math.sqrt(-2 * Math.log(1 - roll())) * Math.cos(6.2832 * roll());
  const at = (u: number[], k: number, t: number) => { const x = t / STEP, i = Math.min(knots - 2, Math.floor(x)), f = x - i; return clamp(base[Math.min(base.length - 1, Math.round(t * 240))][k] + u[k * knots + i] * (1 - f) + u[k * knots + i + 1] * f, -1, 1); };
  const go = (u: number[]): Path => {
    back(); let cost = 0; const error: number[] = [], beta: number[] = [], g: number[] = [];
    for (let i = 0; i < secs * 240; i++) { const t = i / 240; m.inputs.pitch = at(u, 0, t); m.inputs.roll = at(u, 1, t); m.inputs.yaw = at(u, 2, t); w.step(); const e = off(m, aim(t)); error.push(e); beta.push(m.beta); g.push(m.load[1]); cost += e / 240 + (Math.max(0, m.load[1] - gMost) ** 2 + Math.max(0, -3 - m.load[1]) ** 2) * 0.05 / 240; }
    return { cost, error, beta, g, there: measure(error) };
  };
  let mean: number[] = Array(n).fill(0), wide = Array.from({ length: n }, (_, i) => (i < knots ? 0.12 : 0.35)), top = go(mean), topU = mean;
  for (let r = 0; r < rounds; r++) {
    const all: { u: number[]; p: Path }[] = [{ u: topU, p: top }];
    for (let c = 0; c < crowd; c++) { const u = mean.map((v, i) => v + wide[i] * bell()); all.push({ u, p: go(u) }); }
    all.sort((a, b) => a.p.cost - b.p.cost); top = all[0].p; topU = all[0].u; const e = all.slice(0, 7);
    mean = mean.map((_, i) => e.reduce((s, x) => s + x.u[i], 0) / e.length); wide = wide.map((v, i) => 0.3 * v + 0.7 * Math.sqrt(e.reduce((s, x) => s + (x.u[i] - mean[i]) ** 2, 0) / e.length) + 0.002);
  }
  back(); return top;
}
