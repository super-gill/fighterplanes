/** The mouse moves an aim point fixed in the world. The camera swings after it; the instructor flies after it. */
import { type V3, add, clamp, cross, dot, mul, sub, unit } from '../sim/math';

const about = (v: V3, k: V3, a: number): V3 => { const c = Math.cos(a), s = Math.sin(a), x = cross(k, v), d = dot(k, v) * (1 - c); return [v[0] * c + x[0] * s + k[0] * d, v[1] * c + x[1] * s + k[1] * d, v[2] * c + x[2] * s + k[2] * d]; };
const smooth = (x: number) => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); };
/** turn about the line of sight that would bring the view level: how far `up` leans from the horizon */
const lean = (look: V3, up: V3) => { const flat = sub([0, 1, 0], mul(look, look[1])); return Math.atan2(dot(cross(flat, up), look), dot(flat, up)); };
/** how quickly the view follows, and how quickly it rolls level, both without overshoot */
const FOLLOW = 9.5, LEVEL = 3.5;
export class Chase {
  aim: V3 = [1, 0, 0]; look: V3 = [1, 0, 0]; up: V3 = [0, 1, 0]; fov = 70;
  /** looking around: the mouse turns the view and leaves the aim alone */
  free = false;
  /** on the way back from a look around */
  private back = false; private since = 1; private rest = 9;
  /** how fast the view is turning, and rolling towards level */
  private spin: V3 = [0, 0, 0]; private roll = 0; private swing: [number, number] = [0, 0];
  reset(d: V3) { this.aim = unit(d); this.look = unit(d); this.up = unit(sub([0, 1, 0], mul(this.look, this.look[1]))); this.spin = [0, 0, 0]; this.roll = 0; this.back = false; }
  /** the nose is being pulled round by hand and takes the aim with it */
  drag(aim: V3) { this.aim = aim; this.rest = 0; }
  mouse(dx: number, dy: number, gain: number) {
    const k = 0.0016 * gain * this.fov / 70;
    if (this.free) { // a head on a neck: round and up and down, never tipped over
      const high = Math.asin(clamp(this.look[1], -1, 1)), to = clamp(high - dy * k * 1.6, Math.min(high, -1.4), Math.max(high, 1.4)), side = unit(cross(this.look, [0, 1, 0]));
      this.turn(side, to - high); this.turn([0, 1, 0], -dx * k * 1.6); this.spin = [0, 0, 0]; return;
    }
    if (Math.abs(dy) > 1) this.rest = 0;
    // while the view is still coming back the aim is moved as if the view were there already, and nothing pulls it towards where the player was looking
    const up = this.back ? unit(sub(this.up, mul(this.aim, dot(this.up, this.aim)))) : this.up, right = cross(this.back ? this.aim : this.look, up); this.aim = unit(about(about(this.aim, up, -dx * k), right, -dy * k));
    if (this.back) return;
    const off = Math.acos(clamp(dot(this.aim, this.look), -1, 1)), most = this.fov * 0.0063; // stays on the screen
    if (off > most) { const side = unit(sub(this.aim, mul(this.look, dot(this.aim, this.look)))); this.aim = unit(add(mul(this.look, Math.cos(most)), mul(side, Math.sin(most)))); }
  }
  private turn(axis: V3, a: number) { this.look = unit(about(this.look, axis, a)); this.up = about(this.up, axis, a); }
  step(dt: number, zoom: boolean) {
    this.rest += dt; if (this.free) { this.back = true; this.since = 0; this.swing = [0, 0]; }
    const parts = Math.max(1, Math.ceil(dt * 120)), h = dt / parts;
    for (let i = 0; i < parts; i++) {
      const before = lean(this.look, this.up), was = this.look;
      if (this.back && !this.free) {
        // coming back from a look around: round the horizon by the short way, and up or down, level all the while
        this.since += h; const side = unit(cross(this.look, [0, 1, 0])), high = Math.asin(clamp(this.look[1], -1, 1)), to = clamp(Math.asin(clamp(this.aim[1], -1, 1)), -1.4, 1.4) - high;
        const p = Math.atan2(-this.aim[2], this.aim[0]) - Math.atan2(-this.look[2], this.look[0]), round = Math.atan2(Math.sin(p), Math.cos(p)), k = FOLLOW * FOLLOW * smooth(this.since / 0.25);
        this.swing[0] += (clamp(round, -1.1, 1.1) * k - 2 * FOLLOW * this.swing[0]) * h; this.swing[1] += (clamp(to, -1.1, 1.1) * k - 2 * FOLLOW * this.swing[1]) * h;
        this.turn(side, this.swing[1] * h); this.turn([0, 1, 0], this.swing[0] * h);
        if (Math.abs(to) < 0.06 && Math.abs(round) * Math.cos(high) < 0.06) { this.back = false; this.spin = [side[0] * this.swing[1], this.swing[0], side[2] * this.swing[1]]; }
      } else if (!this.free) {
        // the view is a weight on a damped spring: it gathers speed, slows down, and never starts or stops with a jerk
        const x = cross(this.look, this.aim), l = Math.hypot(...x), a = Math.atan2(l, dot(this.look, this.aim)), g = l > 1e-9 ? Math.min(a, 1.1) / l * FOLLOW * FOLLOW : 0;
        for (let j = 0; j < 3; j++) this.spin[j] += (x[j] * g - 2 * FOLLOW * this.spin[j]) * h;
        const w = Math.hypot(...this.spin); if (w > 1e-7) this.turn(mul(this.spin, 1 / w), w * h);
      }
      this.up = unit(sub(this.up, mul(this.look, dot(this.up, this.look))));
      // The horizon stays level. Towards straight up or down, where "level" has no meaning, that fades out and the view just goes with the turn;
      // whatever lean it comes away with is rolled off gently. Going over the top it stays upside down while the player keeps pulling.
      const steep = Math.max(Math.abs(was[1]), Math.abs(this.look[1])), hold = this.back ? 1 : 1 - smooth((steep - 0.89) / 0.09), now = lean(this.look, this.up), drift = Math.atan2(Math.sin(now - before), Math.cos(now - before));
      const over = Math.abs(now) > 2.3 && this.rest < 0.25; this.roll += (over ? -2 * LEVEL * this.roll : LEVEL * LEVEL * clamp(-now, -1.1, 1.1) * hold - 2 * LEVEL * this.roll) * h;
      this.up = about(this.up, this.look, this.roll * h - drift * hold);
    }
    this.fov += ((zoom ? 26 : 70) - this.fov) * (1 - Math.exp(-dt * 12));
  }
  /** direction and up to draw with */
  eye(): [V3, V3] { return [this.look, this.up]; }
}
