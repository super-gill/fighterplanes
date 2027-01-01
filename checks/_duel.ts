/** One fight between two pilots, flown out and counted. */
import { World, RATE } from '../src/sim/world';
import { Machine } from '../src/sim/machine';
import { attitude, dice, dot, len, sub, unit, type V3 } from '../src/sim/math';
import { finished } from '../src/sim/fate';
import { Replay } from '../src/sim/replay';
import type { Blueprint } from '../src/sim/parts';
import { Pilot } from '../src/pilot/pilot';
import { nose } from '../src/pilot/instructor';
import { land } from '../src/game/land';

/** what a fight needs of a pilot, so that an older one can be put in too */
export interface Fighter { readonly m: Machine; fly(dt: number, w: World, all: never[]): void; readonly alive: boolean; readonly left: string }
export type Make = (m: Machine, side: number, skill: number) => Fighter;
const height = (m: Machine) => Replay.energy(m.pos[1], m.speed);

/**
 * Somebody who fights in the vertical, as a player does: a head on pass, then up at 5 to 6 g until slow, over the top, and down on whoever is below.
 */
export const zoomer = (Base: typeof Pilot) => class extends Base {
  up = false; near = 1e9; from: V3 = [0, 0, 0];
  override fly(dt: number, w: World, all: Pilot[]) {
    const t = this.target?.m, m = this.m; if (t && this.alive && !m.body?.out) {
      const r = sub(t.pos, m.pos), d = len(r), ahead = dot(unit(r), [m.R[0], m.R[3], m.R[6]]);
      if (!this.up && this.near < 700 && d > this.near + 20 && ahead < 0.2 && m.ias > 105) { this.up = true; const l = Math.hypot(m.vel[0], m.vel[2]); this.from = [m.vel[0] / l, 0, m.vel[2] / l]; }
      this.near = d > 1200 ? 1e9 : Math.min(this.near, d);
      if (this.up && (m.ias < 75 || m.pos[1] > t.pos[1] + 1300)) { this.up = false; this.near = 1e9; }
      if (this.up) { m.inputs.throttle = 1.1; m.inputs.guns = m.inputs.cannon = 0; this.hands.gMost = 5.5; this.hands.fly(dt, unit([this.from[0] * 0.25, 1, this.from[2] * 0.25]), { pitch: 0, roll: 0, yaw: 0 }); this.look(w, all); return; }
    }
    super.fly(dt, w, all);
  }
  look(w: World, all: Pilot[]) { void w; if (!this.target?.alive) this.target = all.find((p) => p.side !== this.side && p.alive) ?? null; }
};

export interface Result { end: 'won' | 'lost' | 'both' | 'none'; t: number; over: (number | null)[]; spent: number | null; crash: boolean; /** seconds with the other close ahead of the guns, and the other way round */ aimed: number; under: number; /** in the 25 s after the first pass: height given away, m, and seconds until the nose was on the other again within 900 m, or 25 */ dive: number; met: number }
/**
 * How it starts. `meet`: head on from 4 km. `cold`: the same, but nobody shoots before the first pass is over, which is mostly luck.
 * `zoomed`: just past each other at about 550 km/h with the nose a little down, and `b` is pulling up into a zoom. `above`: `a` 1,500 m above and behind `b`, who knows it.
 */
export type Start = 'meet' | 'cold' | 'zoomed' | 'above';
/** `a` meets `b`; heights, sideways gap and speeds differ by the seed. The result is `a`'s. */
export function duel(planA: () => Blueprint, planB: () => Blueprint, a: Make, b: Make, skill: number, seed: number, secs = 240, how: Start = 'meet', watch?: (t: number, a: Fighter, b: Fighter) => void): Result {
  const r = dice(seed * 7919 + 13), w = new World(land, seed + 1), off = () => (r() - 0.5) * 2, alt = 2500 + off() * 500;
  const put = (plan: Blueprint, pos: V3, way: number, climb: number, v: number) => { const c = Math.cos(climb), m = new Machine(plan, pos, attitude(way, climb), [Math.cos(way) * c * v, Math.sin(climb) * v, Math.sin(way) * c * v]).vary(w.random); m.running(0.92, 85); w.machines.push(m); return m; };
  const z = how === 'zoomed', up = how === 'above', A = a(up ? put(planA(), [0, alt + 2000, off() * 250], 0, 0, 150) : z ? put(planA(), [0, alt, 0], 0, -0.4, 152 + off() * 8) : put(planA(), [0, alt + off() * 120, off() * 250], 0, 0, 125 + off() * 12), 0, skill), B = b(up ? put(planB(), [1500, alt + 500, off() * 250], 0, 0, 125 + off() * 8) : z ? put(planB(), [-150, alt - 100, off() * 80], Math.PI, 0.15, 150 + off() * 8) : put(planB(), [4200, alt + off() * 120, off() * 250], Math.PI, 0, 125 + off() * 12), 1, skill), all = [A, B] as never[], over: (number | null)[] = [null, null, null];
  let pass = 0, near = 1e9, at = 0, spent: number | null = null, downA = 0, downB = 0, t = 0, crash = false, aimed = 0, under = 0, dive = 0, met = 25, high = 0; const struck = new Set<Machine>();
  if (z) { pass = 1e-3; at = height(A.m); high = A.m.pos[1]; const k = B as unknown as { up?: boolean; from?: V3; target: unknown }; if (k.from) { k.up = true; k.from = [-1, 0, 0]; k.target = A; } }
  const lost = (p: Fighter) => p.left || finished(p.m) || p.m.brainless || (p.m.touching && p.m.speed < 60);
  for (let i = 0; i < secs * RATE; i++) {
    if (i % 4 === 0) { A.fly(4 / RATE, w, all); B.fly(4 / RATE, w, all); if (how === 'cold' && !pass) for (const m of w.machines) m.inputs.guns = m.inputs.cannon = 0; } w.step(); for (const e of w.events) if (e.type === 'hit') struck.add(e.who); w.events.length = 0; if (i % 24) continue;
    t = i / RATE; watch?.(t, A, B); const d = len(sub(A.m.pos, B.m.pos)); if (!pass) { if (d > near && near < 900) { pass = t; at = height(A.m); high = A.m.pos[1]; } near = Math.min(near, d); }
    if (!downA && !downB && pass && d < 600) { const u = unit(sub(B.m.pos, A.m.pos)); if (dot(nose(A.m), u) > 0.985) aimed += 0.1; if (dot(nose(B.m), u) < -0.985) under += 0.1; }
    if (!downA && !downB && pass && t > pass + 3 && t < pass + 25) { dive = Math.max(dive, high - A.m.pos[1]); if (met === 25 && d < 900 && dot(nose(A.m), unit(sub(B.m.pos, A.m.pos))) > 0.97) met = t - pass; }
    if (!downA && !downB) { if (pass && spent === null && t > pass + 15) spent = at - height(A.m); [20, 40, 60].forEach((s, k) => { if (pass && over[k] === null && t > pass + s) over[k] = height(A.m) - height(B.m); }); }
    if (!downA && lost(A)) { downA = t; crash = !struck.has(A.m); } if (!downB && lost(B)) downB = t;
    if ((downA || downB) && t > Math.max(downA, downB) + 5) break;
  }
  return { end: downA && downB ? 'both' : downA ? 'lost' : downB ? 'won' : 'none', t: downA || downB ? Math.min(downA || 1e9, downB || 1e9) : t, over, spent, crash, aimed, under, dive, met };
}
