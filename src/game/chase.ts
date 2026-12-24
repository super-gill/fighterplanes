/** The mouse moves an aim point fixed in the world. The camera swings after it; the instructor flies after it. */
import { type V3, add, clamp, cross, dot, mul, sub, unit } from '../sim/math';

const about = (v: V3, k: V3, a: number): V3 => { const c = Math.cos(a), s = Math.sin(a), x = cross(k, v), d = dot(k, v) * (1 - c); return [v[0] * c + x[0] * s + k[0] * d, v[1] * c + x[1] * s + k[1] * d, v[2] * c + x[2] * s + k[2] * d]; };
export class Chase {
  aim: V3 = [1, 0, 0]; look: V3 = [1, 0, 0]; up: V3 = [0, 1, 0]; fov = 70; free = false; private yaw = 0; private tilt = 0; private rest = 9;
  reset(d: V3) { this.aim = unit(d); this.look = unit(d); this.up = unit(sub([0, 1, 0], mul(this.look, this.look[1]))); this.yaw = this.tilt = 0; }
  mouse(dx: number, dy: number, gain: number) {
    const k = 0.0016 * gain * this.fov / 70;
    if (this.free) { this.yaw -= dx * k * 1.6; this.tilt = clamp(this.tilt - dy * k * 1.6, -1.5, 1.5); return; }
    if (Math.abs(dy) > 1) this.rest = 0;
    const right = cross(this.look, this.up); this.aim = unit(about(about(this.aim, this.up, -dx * k), right, -dy * k));
    const off = Math.acos(clamp(dot(this.aim, this.look), -1, 1)), most = this.fov * 0.0063; // stays on the screen
    if (off > most) { const side = unit(sub(this.aim, mul(this.look, dot(this.aim, this.look)))); this.aim = unit(add(mul(this.look, Math.cos(most)), mul(side, Math.sin(most)))); }
  }
  step(dt: number, zoom: boolean) {
    this.rest += dt; const was = this.look, k = 1 - Math.exp(-dt * 6.5); this.look = unit(add(this.look, mul(sub(this.aim, this.look), k)));
    const ax = cross(was, this.look), l = Math.hypot(...ax); if (l > 1e-7) this.up = about(this.up, mul(ax, 1 / l), Math.asin(Math.min(1, l)));
    this.up = unit(sub(this.up, mul(this.look, dot(this.up, this.look))));
    // come back level, but not while looking nearly straight up or down, nor upside down with the mouse still moving, so loops go over the top cleanly
    const flat = 1 - this.look[1] * this.look[1]; if (flat > 0.02) { const want = unit(sub([0, 1, 0], mul(this.look, this.look[1]))), c = dot(this.up, want), s = dot(cross(this.up, want), this.look), a = Math.atan2(s, c); this.up = about(this.up, this.look, clamp(a, -1.4, 1.4) * (1 - Math.exp(-dt * (c < 0.1 ? (this.rest > 0.5 ? 2.4 : 0) : 3.2) * flat * flat))); }
    this.fov += ((zoom ? 26 : 70) - this.fov) * (1 - Math.exp(-dt * 12)); if (!this.free) { const e = Math.exp(-dt * 9); this.yaw *= e; this.tilt *= e; }
  }
  /** direction and up to draw with, including any look around */
  eye(): [V3, V3] { if (Math.abs(this.yaw) + Math.abs(this.tilt) < 1e-3) return [this.look, this.up]; const f = about(this.look, this.up, this.yaw), r = cross(f, this.up); return [unit(about(f, r, this.tilt)), unit(about(this.up, r, this.tilt))]; }
}
