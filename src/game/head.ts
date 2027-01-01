/** The pilot's head: where the eyes are, and which way is up for somebody strapped into the machine. */
import { type V3, add, clamp, cross, dot, matFrom, mul, sub, toBody, toWorld, unit } from '../sim/math';
import type { Machine } from '../sim/machine';
import { turned } from '../render/model';

const about = (v: V3, k: V3, a: number): V3 => { const c = Math.cos(a); return add(add(mul(v, c), mul(cross(k, v), Math.sin(a))), mul(k, dot(k, v) * (1 - c))); };
export class Head {
  private look: V3 = [1, 0, 0]; private up: V3 = [0, 1, 0]; private of: Machine | null = null; private R = new Float64Array(9);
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
  reset() { this.of = null; }
}
