/** An AI pilot. It gets no favours: it picks a point to aim at, a throttle and a trigger, and the same instructor flies it there. */
import { type V3, add, clamp, dot, len, mul, sub, unit, cross } from '../sim/math';
import { Machine } from '../sim/machine';
import type { World } from '../sim/world';
import { Instructor, nose } from './instructor';
import { Body } from './body';
import { hopeless } from './fate';

const idle = { pitch: 0, roll: 0, yaw: 0 };
/** Where to point so that a round and the target arrive together. */
export function lead(me: Machine, him: Machine, speed: number): V3 {
  const rel = sub(him.pos, me.pos), v = sub(him.vel, me.vel); let t = len(rel) / speed;
  for (let i = 0; i < 3; i++) t = len(add(rel, mul(v, t))) / (speed * (1 - 0.12 * Math.min(t, 2)));
  return unit([rel[0] + v[0] * t, rel[1] + v[1] * t + 4.9 * t * t, rel[2] + v[2] * t]);
}
export class Pilot {
  readonly hands: Instructor; readonly body = new Body(); private bold: number; private saving = false;
  target: Pilot | null = null;
  mood: 'hunt' | 'break' | 'climb' | 'pull up' | 'home' = 'hunt';
  private think = 0; private until = 0; private aim: V3; private way: V3 = [0, 0, 0]; private clock = 0; private burst = 0; private wobble: V3 = [0, 0, 0]; private seed: number;
  /** skill 0 to 1 */
  constructor(readonly m: Machine, readonly side: number, public skill = 0.6) {
    this.hands = new Instructor(m); this.hands.gMost = this.bold = 5.5 + 2 * skill; this.hands.edge = 0.8 + 0.12 * skill; this.aim = nose(m); this.seed = (Math.abs(m.pos[0] * 13 + m.pos[2] * 7) % 100) / 10;
  }
  get alive() { return !this.m.brainless && this.m.awake; }
  /** why he jumped, if he did */
  left = ''; private dread = 0;

  fly(dt: number, w: World, everyone: Pilot[]) {
    const m = this.m; if (!this.alive) return;
    this.clock += dt; this.think -= dt;
    if (this.think <= 0) { this.think = 0.35 - 0.2 * this.skill + 0.1 * w.random(); this.decide(w, everyone); }
    const i = m.inputs; let want = this.aim, b = this.body; b.step(dt, m.load[1], (m.supply('blood')?.left ?? 5) / 5);
    // shut off what leaks, and get out a few seconds after there is nothing left to save
    i.cut = 1; const end = hopeless(m); this.dread = end ? this.dread + dt : 0; if (this.dread > 3) { this.left = end; m.brainless = true; return; }
    if (b.out) { i.pitch = i.roll = i.yaw = i.guns = i.cannon = 0; this.hands.reset(); return; }
    this.hands.gMost = Math.min(this.bold, this.mood === 'home' ? 3 : 9, b.holds + (this.bold - b.holds) * clamp((b.sight - 0.7) / 0.3, 0, 1)) * Math.max(0.3, m.strong);
    // a hard pull while the eyes still have something in store, and back to what can be held before they run dry; nobody hauls round when there is nobody to fight
    // full power is rationed: rest the engine once its time is nearly up, until half of it is back
    const r = m.motors[0]?.ratings.find((k) => k.part.by === 'power'); if (r) this.saving = r.spent > r.part.for * (this.saving ? 0.5 : 0.95);
    i.throttle = this.saving ? 1 : 1.1; i.gear = 0; i.flaps = 0; i.guns = i.cannon = 0;
    if (m.motors[0] && m.motors[0].temp > m.motors[0].part.heat.limit - 5) i.throttle = 0.95;
    const t = this.target;
    if (this.mood === 'hunt' && t) {
      const gun = m.launchers[m.launchers.length - 1], d = len(sub(t.m.pos, m.pos)), pure = unit(sub(t.m.pos, m.pos));
      want = d < 900 && gun ? lead(m, t.m, gun.part.speed) : pure;
      const k = (1 - this.skill) * 0.035; want = unit(add(want, mul([Math.sin(this.clock * 1.7 + this.seed), Math.sin(this.clock * 1.3 + 2 * this.seed), Math.sin(this.clock * 1.1 + 3 * this.seed)], k)));
      // do not hang on the airscrew chasing somebody uphill, and do not ram
      if (m.ias < 80 && want[1] > 0.1) want = unit([want[0], 0.1 * (m.ias - 55) / 25, want[2]]);
      const closing = dot(sub(m.vel, t.m.vel), pure);
      if (d < 90 + closing * 0.9 && closing > 20) want = unit(add(want, mul(unit(add(cross(pure, [0, 1, 0]), [0, 0.8, 0])), 0.5)));
      else if (d < 180 && closing > 0) i.throttle = clamp(0.9 - closing / 60, 0.3, 1);
      const off = Math.acos(clamp(dot(nose(m), want), -1, 1));
      if (d < 420 && off < 0.012 + 4 / Math.max(d, 60)) this.burst = 0.35;
      if ((this.burst -= dt) > 0 && d < 500) i.guns = i.cannon = 1;
    } else want = this.way;
    if (this.mood === 'break') { const s = Math.sin(this.clock * 1.1 + this.seed); want = unit(add(this.way, [0, 0.25 * s, 0])); }
    // the ground comes first
    const alt = m.pos[1] - Math.max(w.ground.height(m.pos[0], m.pos[2]), w.ground.height(m.pos[0] + m.vel[0] * 4, m.pos[2] + m.vel[2] * 4));
    const sink = -m.vel[1], V = m.speed, room = 110 + (sink > 0 ? sink * 1.5 + V * V / 42 * (1 - Math.sqrt(Math.max(0, 1 - (sink / V) ** 2))) * 1.3 : 0);
    if (alt < room) { const f = unit([m.vel[0], 0, m.vel[2]]); want = unit([f[0], clamp((room - alt) / 200, 0.12, 0.8), f[2]]); i.guns = i.cannon = 0; if (sink > 60 && m.ias > 160) i.throttle = 0.3; }
    this.hands.fly(dt, want, idle);
  }

  private decide(w: World, all: Pilot[]) {
    const m = this.m, f = nose(m); let best = 1e9, threat: Pilot | null = null, danger = 0;
    let pick: Pilot | null = null;
    for (const p of all) {
      if (p === this || p.side === this.side || !p.alive || p.m.pos[1] < -5) continue;
      const r = sub(p.m.pos, m.pos), d = len(r); if (d > 25000) continue;
      const u = mul(r, 1 / d); let cost = d * (1.6 - dot(f, u)); if (p === this.target) cost *= 0.7;
      for (const q of all) if (q !== this && q.side === this.side && q.target === p) cost *= 1.35;
      if (cost < best) { best = cost; pick = p; }
      const his = nose(p.m), facing = -dot(his, u);
      if (d < 750 && facing > 0.94 && dot(f, u) < 0.35) { const x = facing * (1 - d / 900); if (x > danger) { danger = x; threat = p; } }
    }
    this.target = pick;
    if (threat && this.clock > this.until - 0.5) {
      // break across his nose, down if slow
      const r = unit(sub(threat.m.pos, m.pos)), side = cross(f, [0, 1, 0]), s = dot(r, side) >= 0 ? 1 : -1;
      this.way = unit(add(add(mul(side, s), mul(f, -0.2)), [0, m.ias < 95 ? -0.35 : 0.1, 0])); this.mood = 'break'; this.until = this.clock + 1.2 + w.random() * 1.5; return;
    }
    if (this.clock < this.until) return;
    if (!pick) { this.mood = 'home'; const h = unit([f[0], 0, f[2]]); this.way = unit([h[0] - 0.4 * h[2], clamp((1500 - m.pos[1]) / 1500, -0.15, 0.15), h[2] + 0.4 * h[0]]); return; }
    if (m.ias < 62 && pick) { this.mood = 'climb'; const h = unit([f[0], 0, f[2]]); this.way = unit([h[0], -0.12, h[2]]); this.until = this.clock + 1.5; return; }
    this.mood = 'hunt';
  }
}
