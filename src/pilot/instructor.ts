/**
 * The instructor: looks at where the player wants to point, and moves stick, rudder and nothing else.
 * It sits outside the sim and has only the inputs a pilot has. It learns how each machine answers its controls
 * by trying them once, so a new machine needs no tuning here.
 */
import { type V3, clamp, toBody } from '../sim/math';
import { Machine } from '../sim/machine';
import { G } from '../sim/air';
import type { Blueprint } from '../sim/parts';

interface Touch { pitch: number; roll: number; yaw: number; most: number; least: number }
const known = new Map<string, Touch>();
/** Try the controls on a spare copy: angular acceleration per unit input and per Pa, and the angles where lift peaks. */
function learn(plan: Blueprint): Touch {
  const had = known.get(plan.name); if (had) return had;
  const m = new Machine(plan, [0, 1000, 0], [0, 0, 0, 1], [110, 0, 0]);
  const pitch = m.feel('pitch', 2), roll = m.feel('roll', 0), yaw = m.feel('yaw', 1), q = m.q̄;
  let most = 0.1, least = -0.1, top = 0, bottom = 0;
  for (let a = 0.04; a < 0.5; a += 0.01) { const n = m.lift(a, 110); if (n > top * 1.004) { top = n; most = a; } }
  for (let a = -0.04; a > -0.4; a -= 0.01) { const n = m.lift(a, 110); if (n < bottom * 1.004) { bottom = n; least = a; } }
  const t = { pitch: pitch / q, roll: roll / q, yaw: yaw / q, most, least };
  known.set(plan.name, t); return t;
}

export interface Keys { pitch: number; roll: number; yaw: number }
export class Instructor {
  readonly touch: Touch;
  /** g the pilot is willing to pull and push */
  gMost = 8; gLeast = -3;
  /** sideslip it will hold for a pilot standing on the rudder, radians */
  slipMost = 0.33;
  /** share of the stalling angle it will use */
  edge = 0.93;
  /** how fast the aim itself is moving, body axes, smoothed */
  private sweep: V3 = [0, 0, 0]; private last: V3 | null = null;
  private skid = false; private yawing = false;
  private iq = 0; private ip = 0; private ir = 0;
  constructor(readonly m: Machine) { this.touch = learn(m.plan); }
  reset() { this.last = null; this.iq = this.ip = this.ir = 0; }

  /** aim is a world direction. Keys override one axis each while held. */
  fly(dt: number, aim: V3, keys: Keys) {
    const m = this.m, t = this.touch, V = Math.max(m.speed, 25), R = m.R, w = m.omega, q = Math.max(m.q̄, 350);
    // rudder held near the aim is a wish to skid: keep the wings level and the height of the nose, and do not pull it back sideways
    const flatNose = Math.hypot(R[0], R[6]), flatAim = Math.hypot(aim[0], aim[2]);
    if (!keys.yaw) this.skid = false; else if (!this.yawing) this.skid = aim[0] * R[0] + aim[1] * R[3] + aim[2] * R[6] > 0.94 && flatNose > 0.3;
    this.yawing = !!keys.yaw;
    if (this.skid) { aim = [R[0] / flatNose * flatAim, aim[1], R[6] / flatNose * flatAim]; this.last = null; }
    const e = toBody(R, aim), side = Math.hypot(e[1], e[2]), off = Math.atan2(side, e[0]);
    const ey = side > 1e-6 ? off * e[1] / side : 0, ez = side > 1e-6 ? off * e[2] / side : 0;
    const up: V3 = [R[3], R[4], R[5]]; // world up in body axes
    const ground = m.touching && m.speed < 75;

    // a moving aim needs leading, or the nose trails behind it
    const l = this.last ?? aim, k = Math.min(1, dt / 0.12), turn = toBody(R, [(l[1] * aim[2] - l[2] * aim[1]) / dt, (l[2] * aim[0] - l[0] * aim[2]) / dt, (l[0] * aim[1] - l[1] * aim[0]) / dt]);
    for (let j = 0; j < 3; j++) this.sweep[j] += (clamp(turn[j], -1.2, 1.2) - this.sweep[j]) * k;
    this.last = [aim[0], aim[1], aim[2]];
    const close = Math.exp(-off * off / 0.02);

    // which way should the lift point: turn towards the aim, and hold the weight
    // small sideways errors are the rudder's job at once; the wings then bring the path round after the nose
    const near = Math.exp(-(off * off) / 0.03), ep = ez - m.beta * near * (this.skid || ground ? 0 : 1), way = off * off + ep * ep, fine = way / (way + 0.004);
    let ay = V * (2.0 * ey + this.sweep[2] * close), az = V * (2.0 * ep * fine - this.sweep[1] * close);
    if (off < 0.5) { // close to the aim push rather than roll over
      const level = Math.hypot(up[1], up[2]) || 1, d = (ay * up[1] + az * up[2]) / level, least = -0.75 * G * level;
      if (d < least) { ay += (least - d) * up[1] / level; az += (least - d) * up[2] / level; }
    }
    ay += G * up[1]; az += G * up[2];
    const size = Math.hypot(ay, az), lean = Math.atan2(az, ay);
    const pWant = ground ? up[2] * 3 : clamp(4.2 * lean, -3.2, 3.2) * Math.min(1, size / 4);

    // path rates already being flown
    const path = (m.load[1] * G - G * up[1]) / V, drift = (m.load[2] * G - G * up[2]) / V;
    let qWant = 2.6 * ey * (off > 0.35 ? Math.pow(Math.max(0, Math.cos(lean)), 3) : 1);
    qWant += this.sweep[2] * close;
    if (keys.pitch) qWant = keys.pitch * 9;
    const hi = Math.min(path + 5 * (t.most * this.edge - m.alpha), (this.gMost * G - G * up[1]) / V), lo = Math.max(path + 5 * (t.least * 0.85 - m.alpha), (this.gLeast * G - G * up[1]) / V);
    qWant = clamp(qWant, lo, hi);
    const rWant = -drift - (3.5 - 2.7 * near) * m.beta - 5 * clamp(ez, -0.1, 0.1) * near + 0.5 * this.sweep[1] * close;

    const i = m.inputs;
    const drive = (want: number, is: number, kp: number, ki: number, power: number, sum: number): [number, number] => {
      const err = want - is, raw = kp * err / power + sum, u = clamp(raw, -1, 1);
      if (raw === u || raw * err * power < 0) sum = clamp(sum + ki * err * dt / power, -0.8, 0.8);
      return [u, sum];
    };
    if (keys.roll) { i.roll = keys.roll; this.ip *= 1 - dt * 3; } else [i.roll, this.ip] = drive(pWant, w[0], 7, 9, t.roll * q, this.ip);
    if (ground && !keys.pitch) { i.pitch = clamp(m.speed < 16 ? 0.4 : (ey - 0.02) * 3 - w[2] * 1.2, -0.85, 0.6); this.iq = 0; } else [i.pitch, this.iq] = drive(qWant, w[2], 7, 16, t.pitch * q, this.iq);
    // slow on the ground the rudder does little, so steer with one brake at a time
    const foot = ground && m.speed < 32 && m.speed > 1 ? (keys.yaw || clamp(ez * 5 + w[1] * 4, -1, 1)) * (keys.yaw ? 0.6 : 0.5) : 0;
    i.brakeR = Math.max(0, foot); i.brakeL = Math.max(0, -foot);
    if (keys.yaw) {
      // all of the rudder until the slip is about as much as the ailerons can hold level, then only enough to keep it there
      const slip = -m.beta * keys.yaw, rate = -w[1] * keys.yaw;
      i.yaw = ground ? keys.yaw : keys.yaw * clamp((this.slipMost * clamp(1.25 - 2.5 * Math.abs(up[2]), 0.25, 1) - slip - rate * 0.3) * 9, -0.2, 1); this.ir *= 1 - dt * 3;
    } else if (ground) { i.yaw = clamp(ez * 5 + w[1] * 4 + this.ir, -1, 1); this.ir = clamp(this.ir + ez * 1.5 * dt, -0.6, 0.6); } else [i.yaw, this.ir] = drive(rWant, w[1], 6, 8, t.yaw * q, this.ir);
  }
}
/** Direction the nose points, in the world. */
export const nose = (m: Machine): V3 => [m.R[0], m.R[3], m.R[6]];
