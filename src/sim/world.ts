/** Everything that moves, stepped at a fixed rate. Same start and same inputs always give the same result. */
import { type V3, add, sub, mul, dot, len, dice } from './math';
import { airAt, RHO0, G, type Air } from './air';
import { Machine, type Ground, type Shot, type SimEvent, type Surroundings } from './machine';
import type { Launcher, Round as Kind } from './parts';
import { strike } from './harm';
import type { Platform } from './platform';

export interface Round { from: Machine; kind: Kind; /** m/s it left at */ speed: number; pos: V3; was: V3; vel: V3; age: number }

export const RATE = 240;
/** Somebody taking notes. They may look at everything and touch nothing. */
export interface Watcher {
  fired(r: Round, l: Launcher): void;
  /** 0 fell away, 1 hit `whom`, 2 met the ground */
  ended(r: Round, how: 0 | 1 | 2, whom: Machine | null): void;
  /** everything has moved, and whatever happened is still in `events` */
  tick(w: World): void;
}
/** One step of a round through the air. */
export function coast(r: Round, dt: number, air: Air) {
  const p = r.kind, v = r.vel, sp = len(v); airAt(r.pos[1], air);
  const k = 1 - Math.min(0.5, 0.5 * air.rho * sp * p.drag / p.mass * dt);
  r.was[0] = r.pos[0]; r.was[1] = r.pos[1]; r.was[2] = r.pos[2];
  v[0] *= k; v[1] = v[1] * k - G * dt; v[2] *= k;
  r.pos[0] += v[0] * dt; r.pos[1] += v[1] * dt; r.pos[2] += v[2] * dt; r.age += dt; return sp;
}
export class World implements Surroundings {
  machines: Machine[] = []; platforms: Platform[] = []; rounds: Round[] = []; shots: Shot[] = []; events: SimEvent[] = [];
  watcher?: Watcher; time = 0; random: () => number; /** wind 10 m up */ breeze: V3 = [0, 0, 0];
  private air: Air = { rho: RHO0, p: 0, T: 0, a: 0 };
  constructor(readonly ground: Ground, seed = 1) { this.random = dice(seed); }
  /** Slower close to the surface, by the power 0.11 found over open sea (Hsu, 1994), and steady from 300 m up, with whatever a platform stirs up. */
  wind(p: V3): V3 {
    const b = this.breeze; if (!b[0] && !b[1] && !b[2] && !this.platforms.length) return b; const k = Math.pow(Math.max(1, Math.min(300, p[1])) / 10, 0.11); let w = mul(b, k);
    for (const f of this.platforms) { const s = f.stir(p, w); if (s) w = add(w, s); } return w;
  }
  /** Height of what is under a point, platforms included; what is more than `slack` above the point does not count. */
  under(p: V3, slack = 3) { let h = this.ground.height(p[0], p[2]); for (const f of this.platforms) if (f.near(p, 50)) h = Math.max(h, f.under(p, slack)); return h; }

  /** One tick of 1/RATE s. Events pile up until somebody takes them. */
  step() {
    const dt = 1 / RATE; this.time += dt; for (const p of this.platforms) p.step(this.time, dt);
    for (const m of this.machines) if (m.awake) m.step(dt, this);
    this.bump(dt);
    for (const s of this.shots) { const r: Round = { from: s.from, kind: s.round, speed: s.round.speed ?? s.launcher.speed, pos: s.pos, was: [...s.pos], vel: s.vel, age: 0 }; this.rounds.push(r); this.watcher?.fired(r, s.launcher); }
    this.shots.length = 0;
    this.fly(dt); this.watcher?.tick(this);
  }

  private fly(dt: number) {
    let keep = 0;
    for (const r of this.rounds) {
      const p = r.kind, sp = coast(r, dt, this.air);
      if (r.age > p.life) { this.watcher?.ended(r, 0, null); continue; }
      let hit = false;
      for (const m of this.machines) {
        if (m === r.from || !m.awake) continue;
        const d = sub(r.pos, m.pos), reach = m.reach + sp * dt;
        if (dot(d, d) > reach * reach) continue;
        if (strike(r, m, this)) { hit = true; this.watcher?.ended(r, 1, m); break; }
      }
      if (hit) continue;
      if ((r.pos[1] < 2500 && r.pos[1] < this.ground.height(r.pos[0], r.pos[2])) || this.platforms.some((f) => f.near(r.pos, 0) && f.meet(r.pos, r.vel, null))) { this.events.push({ type: 'ground', pos: [...r.pos], blast: p.blast ?? 0 }); this.watcher?.ended(r, 2, null); continue; }
      this.rounds[keep++] = r;
    }
    this.rounds.length = keep;
  }

  /** Two machines in the same place: push apart and break what met. */
  private bump(dt: number) {
    const ms = this.machines;
    for (let i = 0; i < ms.length; i++) for (let j = i + 1; j < ms.length; j++) {
      const a = ms[i], b = ms[j]; if (!a.awake || !b.awake) continue; const d = sub(b.pos, a.pos), D = dot(d, d);
      if (D > 49 || D < 0.01) continue;
      const l = Math.sqrt(D), n = mul(d, 1 / l), closing = dot(sub(a.vel, b.vel), n);
      if (l > 4.5 || closing < 0) continue;
      const J = closing * 0.6 / (1 / a.mass + 1 / b.mass);
      a.vel = sub(a.vel, mul(n, J / a.mass)); b.vel = add(b.vel, mul(n, J / b.mass));
      if (closing > 6) { const mid = mul(add(a.pos, b.pos), 0.5); for (const m of [a, b]) m.plan.parts.forEach((p, i) => { const q = len(sub(m.place((p.zone ?? p).at), mid)); if (q < 1.6) m.hurt(i, closing * 6 * (1 - q / 1.6), this); }); }
    }
    void dt;
  }
}
