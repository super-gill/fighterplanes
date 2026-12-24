/** Everything that moves, stepped at a fixed rate. Same start and same inputs always give the same result. */
import { type V3, add, sub, mul, dot, len, toBody, dice, clamp } from './math';
import { airAt, RHO0, G, type Air } from './air';
import { Machine, type Ground, type Shot, type SimEvent, type Surroundings } from './machine';
import type { Launcher, Part } from './parts';

export interface Round { from: Machine; kind: Launcher; pos: V3; was: V3; vel: V3; age: number; tracer: boolean }

export const RATE = 240;
export class World implements Surroundings {
  machines: Machine[] = []; rounds: Round[] = []; shots: Shot[] = []; events: SimEvent[] = [];
  time = 0; random: () => number; breeze: V3 = [0, 0, 0];
  private air: Air = { rho: RHO0, p: 0, T: 0, a: 0 };
  constructor(readonly ground: Ground, seed = 1) { this.random = dice(seed); }
  wind(p: V3): V3 { void p; return this.breeze; }

  /** One tick of 1/RATE s. Events pile up until somebody takes them. */
  step() {
    const dt = 1 / RATE; this.time += dt;
    for (const m of this.machines) if (m.awake) m.step(dt, this);
    this.bump(dt);
    for (const s of this.shots) this.rounds.push({ from: s.from, kind: s.launcher, pos: s.pos, was: [...s.pos], vel: s.vel, age: 0, tracer: s.tracer });
    this.shots.length = 0;
    this.fly(dt);
  }

  private fly(dt: number) {
    let keep = 0;
    for (const r of this.rounds) {
      const p = r.kind.round, v = r.vel, sp = len(v); airAt(r.pos[1], this.air);
      const k = 1 - Math.min(0.5, 0.5 * this.air.rho * sp * p.drag / p.mass * dt);
      r.was[0] = r.pos[0]; r.was[1] = r.pos[1]; r.was[2] = r.pos[2];
      v[0] *= k; v[1] = v[1] * k - G * dt; v[2] *= k;
      r.pos[0] += v[0] * dt; r.pos[1] += v[1] * dt; r.pos[2] += v[2] * dt; r.age += dt;
      if (r.age > p.life) continue;
      let hit = false;
      for (const m of this.machines) {
        if (m === r.from) continue;
        const d = sub(r.pos, m.pos), reach = m.reach + sp * dt;
        if (dot(d, d) > reach * reach) continue;
        if (this.strike(r, m)) { hit = true; break; }
      }
      if (hit) continue;
      if (r.pos[1] < 2500 && r.pos[1] < this.ground.height(r.pos[0], r.pos[2])) { this.events.push({ type: 'ground', pos: [...r.pos], blast: p.blast }); continue; }
      this.rounds[keep++] = r;
    }
    this.rounds.length = keep;
  }

  /** Follow the round through the machine, part by part, in its own axes. */
  private strike(r: Round, m: Machine) {
    const a = add(toBody(m.R, sub(r.was, m.pos)), m.cg), b = add(toBody(m.R, sub(sub(r.pos, mul(m.vel, 1 / RATE)), m.pos)), m.cg), d = sub(b, a);
    let best = 2, which = -1;
    m.plan.parts.forEach((p, i) => { if (m.gone[i] || p.hp === undefined) return; const t = through(p, a, d); if (t < best) { best = t; which = i; } });
    if (which < 0) return false;
    const at = add(a, mul(d, best)), round = r.kind.round, energy = clamp(len(sub(r.vel, m.vel)) / r.kind.speed, 0.2, 1.4), pos = m.place(at);
    this.events.push({ type: 'hit', who: m, by: r.from, part: m.plan.parts[which], pos, blast: round.blast });
    m.hurt(which, round.damage * energy, this);
    // splinters reach what is close by, solid shot may carry on into what is behind
    m.plan.parts.forEach((p, i) => {
      if (i === which || p.hp === undefined || m.gone[i]) return;
      if (round.blast > 0) { const q = len(sub(p.at, at)); if (q < 1.3) m.hurt(i, round.blast * (1 - q / 1.3), this); }
      else if (this.random() < 0.35 && through(p, a, mul(d, 3)) < 3) m.hurt(i, round.damage * 0.5 * energy, this);
    });
    return true;
  }

  /** Two machines in the same place: push apart and break what met. */
  private bump(dt: number) {
    const ms = this.machines;
    for (let i = 0; i < ms.length; i++) for (let j = i + 1; j < ms.length; j++) {
      const a = ms[i], b = ms[j], d = sub(b.pos, a.pos), D = dot(d, d);
      if (D > 49 || D < 0.01) continue;
      const l = Math.sqrt(D), n = mul(d, 1 / l), closing = dot(sub(a.vel, b.vel), n);
      if (l > 4.5 || closing < 0) continue;
      const J = closing * 0.6 / (1 / a.mass + 1 / b.mass);
      a.vel = sub(a.vel, mul(n, J / a.mass)); b.vel = add(b.vel, mul(n, J / b.mass));
      if (closing > 6) for (const m of [a, b]) for (let k = 0; k < 5; k++) m.hurt(Math.floor(this.random() * m.plan.parts.length), closing * 6, this);
    }
    void dt;
  }
}

/** Where along a + t d the path enters a part, or 9 if it misses. */
function through(p: Part, a: V3, d: V3): number {
  if (p.kind === 'foil') {
    const dn = dot(d, p.up); if (Math.abs(dn) < 1e-9) return 9;
    const t = dot(sub(p.at, a), p.up) / dn; if (t < 0 || t > dot(d, d)) { /* checked below */ }
    const h = sub(add(a, mul(d, t)), p.at), l2 = dot(p.half, p.half), s = dot(h, p.half) / l2, c = dot(h, p.fwd) / p.chord;
    return t >= 0 && t <= 1 && Math.abs(s) <= 1 && c < 0.27 && c > -0.77 ? t : 9;
  }
  const s = p.size ?? [0.4, 0.4, 0.4]; let lo = 0, hi = 1;
  for (let i = 0; i < 3; i++) {
    const h = s[i] / 2, o = a[i] - p.at[i];
    if (Math.abs(d[i]) < 1e-9) { if (Math.abs(o) > h) return 9; continue; }
    let t0 = (-h - o) / d[i], t1 = (h - o) / d[i]; if (t0 > t1) [t0, t1] = [t1, t0];
    lo = Math.max(lo, t0); hi = Math.min(hi, t1); if (lo > hi) return 9;
  }
  return lo;
}
