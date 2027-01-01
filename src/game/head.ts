/** The pilot's head: where the eyes are, and which way is up for somebody strapped into the machine. */
import { type V3, add, clamp, cross, dot, matFrom, mul, sub, toBody, toWorld, unit } from '../sim/math';
import type { Machine } from '../sim/machine';
import { turned } from '../render/model';

const about = (v: V3, k: V3, a: number): V3 => { const c = Math.cos(a); return add(add(mul(v, c), mul(cross(k, v), Math.sin(a))), mul(k, dot(k, v) * (1 - c))); };
/**
 * How far a strapped in pilot can look round, in radians: to either side, and down past the cockpit side. A neck turns about 80 degrees and the
 * eyes another 50 in comfort; the shoulders twist for the rest. Estimates: fighter pilots do report seeing their own fin, but not both sides of it at once.
 * From 45 degrees up it is the head tipped back instead, and there the way behind is open.
 */
const ROUND = 2.62, DOWN = -1.05, FAST = 9.5;
const limited = (d: V3): V3 => { const y = Math.asin(clamp(d[1], -1, 1)), high = clamp((y - 0.79) / 0.5, 0, 1), most = ROUND + (Math.PI - ROUND) * high, a = clamp(Math.atan2(d[2], d[0]), -most, most), e = Math.max(y, DOWN); return [Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)]; };
const around = (d: V3) => Math.atan2(d[2], d[0]);
export class Head {
  private at: V3 = [1, 0, 0]; private goal: V3 = [1, 0, 0]; private turning: V3 = [0, 0, 0]; private along: V3 = [0, 0, 0]; private right = true; private watching = false;
  /**
   * Turning the head towards `want`, a direction in the world, as far as a neck goes, and keeping on it while the aircraft moves underneath. Something that
   * passes behind is followed to the one side, let go, and picked up on the other by way of the front. Gives the direction in the world the eyes have got to.
   * With nothing wanted it only remembers where the view is, `look`, to start from there.
   */
  face(m: Machine, want: V3 | null, look: V3, dt: number, over: number): V3 | null {
    matFrom(turned(m, over), this.N); if (!want) { this.at = unit(toBody(this.N, look)); this.watching = false; return null; }
    if (!this.watching) { this.turning = [0, 0, 0]; this.at = unit(toBody(this.N, look)); }
    let d = unit(toBody(this.N, want)); const a = around(d), low = d[1] < 0.87; if (!this.watching) this.right = (Math.abs(a) > 2.44 && Math.abs(around(this.at)) > 0.2 ? around(this.at) : a) >= 0;
    // right behind: stay on the side it went out of sight on until it is well round on the other
    if (low && a >= 0 !== this.right && Math.abs(a) > 2.44) d = [-Math.hypot(d[0], d[2]), d[1], this.right ? 1e-9 : -1e-9]; else this.right = a >= 0; d = limited(d);
    const jump = Math.acos(clamp(dot(d, this.goal), -1, 1)), same = this.watching && jump < 6 * Math.max(dt, 1e-3), x0 = cross(this.goal, d), n0 = Math.hypot(...x0), rate: V3 = same && n0 > 1e-9 ? mul(x0, jump / n0 / Math.max(dt, 1e-3)) : [0, 0, 0];
    this.goal = d; this.watching = true; const parts = Math.max(1, Math.ceil(dt * 120)), h = dt / parts;
    for (let i = 0; i < parts; i++) {
      // the way there is round the front, never through the headrest
      const from = around(this.at), by = around(d) - from, flat = Math.hypot(this.at[0], this.at[2]) > 0.5 && low; let to = d;
      if (flat && Math.abs(by) > 1.6) { const b = from + Math.sign(by) * 1.4, e = clamp(Math.asin(clamp(d[1], -1, 1)), -0.5, 0.5); to = [Math.cos(b) * Math.cos(e), Math.sin(e), Math.sin(b) * Math.cos(e)]; }
      const x = cross(this.at, to), l = Math.hypot(...x), off = Math.atan2(l, dot(this.at, to)), g = l > 1e-9 ? Math.min(off, 1.1) / l * FAST * FAST : 0;
      for (let j = 0; j < 3; j++) { this.along[j] += (rate[j] - this.along[j]) * (1 - Math.exp(-h * 25)); this.turning[j] += (x[j] * g - 2 * FAST * (this.turning[j] - this.along[j])) * h; }
      const w = Math.hypot(...this.turning); if (w > 1e-7) this.at = unit(about(this.at, mul(this.turning, 1 / w), w * h));
    }
    return unit(toWorld(this.N, this.at));
  }
  private look: V3 = [1, 0, 0]; private up: V3 = [0, 1, 0]; private of: Machine | null = null; private R = new Float64Array(9); private N = new Float64Array(9);
  /** Looking along `look`, `over` seconds after the last tick, from a seat with the eyes at `at`. Gives the eye as it is seen and the up of the picture. */
  see(m: Machine, at: V3, look: V3, dt: number, over: number): { eye: V3; up: V3 } {
    matFrom(turned(m, over), this.R); const l = unit(toBody(this.R, look)), flat = Math.hypot(l[0], l[2]), level = (): V3 => unit(sub([0, 1, 0], mul(l, l[1])));
    if (this.of !== m) { this.of = m; const u: V3 = flat > 0.05 ? [0, 1, 0] : [-Math.sign(l[1]), 0, 0]; this.up = unit(sub(u, mul(l, dot(u, l)))); }
    else { // the head turns the short way with the eyes, and then rights itself on the neck; not while looking straight up, where "upright" would spin it round
      const x = cross(this.look, l), s = Math.hypot(...x); if (s > 1e-7) this.up = about(this.up, mul(x, 1 / s), Math.atan2(s, dot(this.look, l))); this.up = unit(sub(this.up, mul(l, dot(this.up, l))));
      if (flat > 0.02) { const to = level(), off = Math.atan2(dot(cross(this.up, to), l), dot(this.up, to)); this.up = about(this.up, l, off * (1 - Math.exp(-dt * 9 * flat * flat))); }
    }
    this.look = l;
    // to see past the headrest one leans out to that side: 9 cm at most, as much as the hood leaves room for. An estimate
    const back = clamp(-l[0] / 0.8 + 0.2, 0, 1), lean: V3 = [0.04 * back, 0, clamp(l[2], -0.6, 0.6) / 0.6 * 0.09 * back];
    return { eye: add(add(m.pos, mul(m.vel, over)), toWorld(this.R, sub(add(at, lean), m.cg))), up: unit(toWorld(this.R, this.up)) };
  }
  /** start again upright */
  reset() { this.of = null; this.watching = false; }
}
