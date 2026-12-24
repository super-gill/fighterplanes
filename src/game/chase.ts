/** The mouse moves an aim point fixed in the world. The camera swings after it; the instructor flies after it. */
import { type V3, add, clamp, cross, dot, mul, sub, unit } from '../sim/math';

const about = (v: V3, k: V3, a: number): V3 => { const c = Math.cos(a), s = Math.sin(a), x = cross(k, v), d = dot(k, v) * (1 - c); return [v[0] * c + x[0] * s + k[0] * d, v[1] * c + x[1] * s + k[1] * d, v[2] * c + x[2] * s + k[2] * d]; };
/** sine of 72 degrees */
const STEEP = 0.951;
export class Chase {
  aim: V3 = [1, 0, 0]; look: V3 = [1, 0, 0]; up: V3 = [0, 1, 0]; fov = 70; free = false; private yaw = 0; private tilt = 0; private rest = 9;
  /** how fast the view is turning, and swinging back from a look around */
  private spin: V3 = [0, 0, 0]; private dyaw = 0; private dtilt = 0;
  /** tilt of the view against the horizon, and how fast it is being rolled off */
  private tip = 0; private push = 0;
  reset(d: V3) { this.aim = unit(d); this.look = unit(d); this.up = unit(sub([0, 1, 0], mul(this.look, this.look[1]))); this.yaw = this.tilt = this.tip = this.dyaw = this.dtilt = 0; this.spin = [0, 0, 0]; }
  /** the nose is being pulled round by hand and takes the aim with it */
  drag(aim: V3) { this.aim = aim; this.rest = 0; }
  mouse(dx: number, dy: number, gain: number) {
    const k = 0.0016 * gain * this.fov / 70;
    if (this.free) { this.dyaw = this.dtilt = 0; this.yaw -= dx * k * 1.6; this.tilt = clamp(this.tilt - dy * k * 1.6, -1.5, 1.5); return; }
    if (Math.abs(dy) > 1) this.rest = 0;
    const right = cross(this.look, this.up); this.aim = unit(about(about(this.aim, this.up, -dx * k), right, -dy * k));
    const off = Math.acos(clamp(dot(this.aim, this.look), -1, 1)), most = this.fov * 0.0063; // stays on the screen
    if (off > most) { const side = unit(sub(this.aim, mul(this.look, dot(this.aim, this.look)))); this.aim = unit(add(mul(this.look, Math.cos(most)), mul(side, Math.sin(most)))); }
  }
  step(dt: number, zoom: boolean) {
    this.rest += dt; const was = this.look;
    // the view is a weight on a damped spring: it gathers speed, slows down, and never starts or stops with a jerk
    const parts = Math.max(1, Math.ceil(dt * 120)), h = dt / parts, S = 9.5;
    for (let i = 0; i < parts; i++) {
      const x = cross(this.look, this.aim), l = Math.hypot(...x), a = Math.atan2(l, dot(this.look, this.aim)), g = l > 1e-9 ? a / l * S * S : 0;
      for (let j = 0; j < 3; j++) this.spin[j] += (x[j] * g - 2 * S * this.spin[j]) * h;
      const w = Math.hypot(...this.spin); if (w > 1e-7) { const k = mul(this.spin, 1 / w); this.look = unit(about(this.look, k, w * h)); this.up = about(this.up, k, w * h); }
      if (!this.free) { this.dyaw += (-S * S * this.yaw - 2 * S * this.dyaw) * h; this.dtilt += (-S * S * this.tilt - 2 * S * this.dtilt) * h; this.yaw += this.dyaw * h; this.tilt += this.dtilt * h; }
    }
    const steep = Math.max(Math.abs(was[1]), Math.abs(this.look[1])) > STEEP, flat = unit(sub([0, 1, 0], mul(this.look, this.look[1])));
    // The horizon stays level. Only close to straight up or down, where "level" has no meaning, may the view swing freely;
    // whatever tilt it comes out with is then rolled off. Going over the top it stays upside down while the mouse keeps pushing.
    if (steep) { this.up = unit(sub(this.up, mul(this.look, dot(this.up, this.look)))); this.tip = Math.atan2(dot(cross(flat, this.up), this.look), dot(flat, this.up)); }
    if (!steep || this.rest > 0.25) {
      const over = Math.abs(this.tip) > 1.6 && this.rest < 0.25, open = clamp((1 - this.look[1] * this.look[1]) * 6, 0, 1);
      if (!over) { this.push += (Math.min(4.2, Math.abs(this.tip) * 5) - this.push) * (1 - Math.exp(-dt * 10)); const d = this.push * dt * open; this.tip = Math.abs(this.tip) < Math.max(d, 1e-3) ? 0 : this.tip - Math.sign(this.tip) * d; } else this.push = 0;
      this.up = about(flat, this.look, this.tip);
    }
    this.fov += ((zoom ? 26 : 70) - this.fov) * (1 - Math.exp(-dt * 12));
  }
  /** direction and up to draw with, including any look around */
  eye(): [V3, V3] { if (Math.abs(this.yaw) + Math.abs(this.tilt) < 1e-3) return [this.look, this.up]; const f = about(this.look, this.up, this.yaw), r = cross(f, this.up); return [unit(about(f, r, this.tilt)), unit(about(this.up, r, this.tilt))]; }
}
