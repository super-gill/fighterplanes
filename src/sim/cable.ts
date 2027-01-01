/**
 * A cable stretched across the way of something with a hook, and the brake at its ends. Both ends run over a sheave to one brake, so the pull is the same in both
 * and whoever is caught off the middle is not hauled straight. The cable stretches, and what has to be got moving at the far end has weight, so the pull builds up and overshoots as it will.
 */
import { type V3, add, sub, mul, len } from './math';
import type { Brake, Cable as Plan } from './platform';

/** m/s at which slack is wound back in */
const REEL = 2.5;
export class Cable {
  /** let out by the brake, m, and how fast */
  out = 0; speed = 0; /** pull in the cable, N, and the most since it was last caught */ pull = 0; most = 0;
  /** where the hook has it, in the platform's axes */
  at: V3 | null = null; broken = false; /** what the brake is set to, N */ set: number; private was = 0; private readonly span: number;
  constructor(readonly plan: Plan, readonly brake: Brake) { this.set = brake.pull; this.span = len(sub(plan.b, plan.a)); }
  get free() { return !this.at && !this.broken && this.out < 0.5; }
  /** `mass` and `bears` are those of what has been caught: a brake is set for both beforehand, so that it neither stops short nor tears the hook out. */
  take(at: V3, mass: number, bears: number) { this.at = [...at]; this.was = this.long(at); this.out = this.speed = this.pull = this.most = 0; this.set = Math.min(this.brake.pull * mass / this.brake.mass, 0.4 * bears); }
  drop() { this.at = null; this.pull = 0; this.speed = 0; }
  private long(p: V3) { return len(sub(p, this.plan.a)) + len(sub(p, this.plan.b)) - this.span; }

  /** Move the hook to `p` and get the force on it, in the platform's axes. */
  haul(p: V3, dt: number): V3 {
    const b = this.brake, s = this.long(p), rate = (s - this.was) / dt; this.was = s; this.at = [...p];
    const T = this.pull = s > this.out ? Math.max(0, b.stiff * (s - this.out) + 2 * b.damping * Math.sqrt(b.stiff * b.moves) * (rate - this.speed)) : 0; this.most = Math.max(this.most, T);
    if (this.speed > 0 || T > this.set) this.speed = Math.max(0, this.speed + (T - this.set) / b.moves * dt); else if (T < b.back) this.out = Math.max(0, this.out - REEL * dt);
    this.out += this.speed * dt; if (this.out >= b.runs) { this.out = b.runs; this.speed = 0; } // at the end of its travel: from here only the cable gives
    if (T > b.bears) { this.broken = true; this.drop(); return [0, 0, 0]; }
    const u = sub(this.plan.a, p), v = sub(this.plan.b, p); return add(mul(u, T / Math.max(0.1, len(u))), mul(v, T / Math.max(0.1, len(v))));
  }
  /** Nobody on it: back to where it was. */
  rest(dt: number) { if (!this.at && this.out > 0) this.out = Math.max(0, this.out - REEL * dt); }
}
