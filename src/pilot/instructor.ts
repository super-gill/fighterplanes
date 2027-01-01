/**
 * The instructor: looks at where the player wants to point, and moves stick, rudder and nothing else.
 * It sits outside the sim and has only the inputs a pilot has. It learns how each machine answers its controls
 * by trying them once, so a new machine needs no tuning here.
 */
import { type V3, clamp, toBody, toWorld, unit } from '../sim/math';
import { Machine } from '../sim/machine';
import { G } from '../sim/air';
import type { Blueprint } from '../sim/parts';

interface Touch { pitch: number; roll: number; yaw: number; most: number; least: number; /** the most lift there is, in g per Pa */ lift: number }
const known = new Map<string, Touch>();
/** Try the controls on a spare copy: angular acceleration per unit input and per Pa, and the angles where lift peaks. */
function learn(plan: Blueprint): Touch {
  const had = known.get(plan.name); if (had) return had;
  const m = new Machine(plan, [0, 1000, 0], [0, 0, 0, 1], [110, 0, 0]);
  const pitch = m.feel('pitch', 2), roll = m.feel('roll', 0), yaw = m.feel('yaw', 1), q = m.q̄;
  let most = 0.1, least = -0.1, top = 0, bottom = 0;
  for (let a = 0.04; a < 0.5; a += 0.01) { const n = m.lift(a, 110); if (n > top * 1.004) { top = n; most = a; } }
  for (let a = -0.04; a > -0.4; a -= 0.01) { const n = m.lift(a, 110); if (n < bottom * 1.004) { bottom = n; least = a; } }
  const t = { pitch: pitch / q, roll: roll / q, yaw: yaw / q, most, least, lift: top / q };
  known.set(plan.name, t); return t;
}

export interface Keys { pitch: number; roll: number; yaw: number }
/**
 * A key is on or off, a hand is not. The stick starts gently and gathers pace, so a tap is a nudge (a tenth of a second
 * is about a seventh of full stick) and holding on gives all of it in just over a third of a second.
 */
export const press = (now: number, key: number, dt: number) => {
  if (key && now * key >= 0) return clamp(now + key * (1.2 + 4 * Math.abs(now)) * dt, -1, 1);
  const back = 5 * dt; return Math.abs(now) <= back ? 0 : now - Math.sign(now) * back;
};
const ease = (x: number) => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); };
export class Instructor {
  readonly touch: Touch;
  /** g the pilot is willing to pull and push */
  gMost = 8; gLeast = -3;
  /** sideslip it will hold for a pilot standing on the rudder, radians */
  slipMost = 0.33;
  /** share of the stalling angle it will use */
  edge = 0.93;
  /** what is holding the nose back right now, if anything: the wing, the pilot's body, or air loads on the controls */
  limit: '' | 'lift' | 'g' | 'heavy' = '';
  /** the aim as the pilot follows it: the mouse with its jumps and tremor taken out, and how fast that is moving */
  private eye: V3 | null = null; private pace: V3 = [0, 0, 0];
  /** how far each key has moved its control */
  readonly hand: Keys = { pitch: 0, roll: 0, yaw: 0 };
  /**
   * How much of the roll belongs to the player's keys, 0 to 1. While the stick is pulled or pushed by key, all of it: the bank stays where A and D
   * put it, and the mouse is free to look about and steers nothing. When the key is let go the mouse gets the roll back smoothly.
   */
  private mine = 0;
  /** bank that a press of A or D has asked for and the aircraft has yet to give, radians. Near the stall it answers slowly, so a tap is paid out after the key is up */
  private owed = 0;
  /** the rate of roll being asked for, and how fast that is changing */
  private p = 0; private dp = 0;
  private over = false; private skid = false; private yawing = false;
  /** what each loop has learnt to hold: stick, aileron and rudder */
  private iq = 0; private ip = 0; private ir = 0;
  constructor(readonly m: Machine) { this.touch = learn(m.plan); }
  reset() { this.eye = null; this.pace = [0, 0, 0]; this.iq = this.ip = this.ir = 0; this.p = this.m.omega[0]; this.dp = 0; this.mine = this.owed = 0; }

  /**
   * While the stick is pulled by hand the nose leaves the aim behind. Bring the aim along, ahead of the nose by just the
   * distance that asks for the turn already being flown, and little by little straight ahead of it, so that when the key is let go nothing jumps.
   * The mouse stays the player's all the while: it can take the aim anywhere, right round behind, and is never pulled back against its movement.
   * `still` is how long the mouse has been at rest.
   */
  carry(aim: V3, dt: number, still = 9): V3 {
    if (!this.hand.pitch) return aim; const m = this.m, e = toBody(m.R, aim), way = Math.sign(this.hand.pitch), rate = m.omega[2] * way, lead = clamp(rate / 3.4, 0, 0.35), gap = lead - Math.atan2(e[1] * way, e[0]);
    if (gap <= 0 || e[0] <= 0) return aim;
    // the nose takes along what lies ahead of it, and lets go smoothly of what is out to the side or behind
    const ahead = ease(e[0] / 0.4), rest = ease(still / 0.3), near = 1 - ease(gap / 0.6), a = Math.min(gap, (Math.max(0, rate) + gap * (2 + 28 * rest) * near) * dt) * ahead * way, c = Math.cos(a), s = Math.sin(a);
    const z = e[2] * (1 - 1.8 * dt * rest * ahead * (1 - ease(Math.abs(e[2]) / 0.3))), f = Math.sqrt((1 - z * z) / Math.max(1e-9, 1 - e[2] * e[2]));
    return unit(toWorld(m.R, [(e[0] * c - e[1] * s) * f, (e[0] * s + e[1] * c) * f, z]));
  }

  private lead = 0;
  /** Where the turn being flown is going: ahead of the nose by as much as asks for that turn, as in `carry`. For `steer`, which has no aim of its own. */
  ahead(dt: number): V3 {
    this.lead += (clamp(this.m.omega[2] / 3.4, -0.1, 0.35) - this.lead) * (1 - Math.exp(-dt * 6)); return unit(toWorld(this.m.R, [Math.cos(this.lead), Math.sin(this.lead), 0]));
  }

  /** aim is a world direction. Keys take over one axis each, as far as they are pressed. */
  fly(dt: number, aim: V3, keys: Keys, /** a pedal goes as far as it is pushed, a key does not know how far */ pedal?: number, /** how the aim is turning, radians a second about the world's axes, if that is known: it need not be worked out from where it has been, which takes a tenth of a second */ going?: V3) {
    const m = this.m, t = this.touch, V = Math.max(m.speed, 25), R = m.R, w = m.omega, q = Math.max(m.q̄, 350), hand = this.hand;
    hand.pitch = press(hand.pitch, keys.pitch, dt); hand.roll = press(hand.roll, keys.roll, dt); hand.yaw = pedal ?? press(hand.yaw, keys.yaw, dt);
    // rudder held near the aim is a wish to skid: keep the wings level and the height of the nose, and do not pull it back sideways
    const flatNose = Math.hypot(R[0], R[6]), flatAim = Math.hypot(aim[0], aim[2]);
    if (!keys.yaw) this.skid = false; else if (!this.yawing) this.skid = aim[0] * R[0] + aim[1] * R[3] + aim[2] * R[6] > 0.94 && flatNose > 0.3 && Math.abs(R[5]) < 0.5;
    this.yawing = !!keys.yaw;
    if (this.skid) { aim = [R[0] / flatNose * flatAim, aim[1], R[6] / flatNose * flatAim]; this.eye = null; }

    // follow the aim as an eye does, quickly but never in a jump. Its speed is kept, so a steady movement is followed without lag
    let sweep: V3 = [0, 0, 0], seen = aim;
    if (going) { this.eye = [aim[0], aim[1], aim[2]]; const v: V3 = [going[1] * aim[2] - going[2] * aim[1], going[2] * aim[0] - going[0] * aim[2], going[0] * aim[1] - going[1] * aim[0]]; this.pace = v; sweep = toBody(R, going); for (let j = 0; j < 3; j++) sweep[j] = clamp(sweep[j], -1.2, 1.2); }
    else if (!this.eye) { this.eye = [aim[0], aim[1], aim[2]]; this.pace = [0, 0, 0]; } else {
      const E = this.eye, P = this.pace, f = 28; for (let j = 0; j < 3; j++) { P[j] += (f * f * (aim[j] - E[j]) - 2 * 1.35 * f * P[j]) * dt; E[j] += P[j] * dt; }
      const l = Math.hypot(...E) || 1; for (let j = 0; j < 3; j++) E[j] /= l;
      sweep = toBody(R, [E[1] * P[2] - E[2] * P[1], E[2] * P[0] - E[0] * P[2], E[0] * P[1] - E[1] * P[0]]); for (let j = 0; j < 3; j++) sweep[j] = clamp(sweep[j], -1.2, 1.2);
      const lead = 2 * 1.35 / f - 1.4 * dt; seen = [E[0] + P[0] * lead, E[1] + P[1] * lead, E[2] + P[2] * lead]; // looking ahead by as much as the eye trails
    }
    const far = Math.acos(clamp(aim[0] * R[0] + aim[1] * R[3] + aim[2] * R[6], -1, 1));
    const e = toBody(R, seen), side = Math.hypot(e[1], e[2]), off = Math.atan2(side, e[0]);
    const ey = side > 1e-6 ? off * e[1] / side : 0, ez = side > 1e-6 ? off * e[2] / side : 0;
    const up: V3 = [R[3], R[4], R[5]]; // world up in body axes
    const ground = m.touching && m.speed < 75;
    // near the aim the nose is pointed, further away the aircraft is turned
    const close = Math.exp(-far * far / 0.02), near = Math.exp(-far * far / 0.03);
    // which way should the lift point: turn the path towards the aim, and hold the weight.
    // the rudder puts the nose on the aim at once; the wings then bring the path round after the nose, which takes the slip out
    const ep = ez - m.beta * near * (this.skid || ground ? 0 : 1);
    let ay = V * (2.0 * ey + sweep[2] * close), az = V * ((2.0 + (clamp(0.05 * Math.max(m.load[1], 1) + Math.abs(m.beta) * 6, 0, 0.7) - 2) * near) * ep - sweep[1] * close);
    // below the nose there are two ways down: push, or roll over and pull. Pick one and stay with it
    const under = Math.max(0, -(ey * up[1] + ez * up[2]));
    if (this.over ? under < 0.12 && off < 0.3 : under > 0.6) this.over = !this.over;
    let shove = 0;
    if (!this.over) { // wings near level: what lies straight down is for the push, not a reason to roll
      const level = Math.hypot(up[1], up[2]) || 1, d = (ay * up[1] + az * up[2]) / level, most = (d + 0.75 * G * level) * clamp((up[1] - 0.35) / 0.3, 0, 1);
      if (most < 0) { shove = -most; ay -= most * up[1] / level; az -= most * up[2] / level; }
    }
    // pushing suits an aim straight below. The more it is off to the side the more the wings must stay loaded to turn there
    const dip = clamp(1.6 - Math.abs(az + G * up[2]) / G, 0, 1); if (!this.over) az *= clamp(m.load[1] * 1.6 - 0.3, 0, 1);
    ay += G * up[1]; az += G * up[2]; if (!this.over) ay = Math.max(ay, 0.9 * G + 0.4 * shove);
    const size = Math.hypot(ay, az), much = Math.abs(hand.pitch);
    this.mine = clamp(this.mine + (keys.pitch ? 12 : -5) * dt, 0, 1); const mine = ease(this.mine);
    // with the stick moved by hand the turn is the player's: hold the bank
    const whole = Math.atan2(az, ay), lean = whole * (1 - mine), turn = Math.abs(lean);
    // roll in quickly and ease out: the rate that can still be stopped in the angle that is left
    // a machine whose ailerons are weak for its weight is rolled in with less haste: asking for more would only throw the stick about
    const able = clamp((t.roll * 7500 / 10) ** 1.5, 0.3, 1), quick = 7 * able, k = 2.5, knee = quick / (k * k), pWant = ground ? up[2] * 3 : Math.sign(lean) * Math.min(3.2, turn < knee ? k * turn : Math.sqrt(2 * quick * (turn - knee / 2))) * Math.min(1, size / 4);
    // a turn that climbs or dives needs a steady roll to keep its bank: the part of the turning that lies along the nose
    const flat = up[1] * up[1] + up[2] * up[2], along = up[0] / Math.max(0.15, flat), about = (sweep[1] * up[1] + sweep[2] * up[2]) * along * close * (1 - mine) + (w[1] * up[1] + w[2] * up[2]) * along * mine * clamp(flat * 4 - 0.6, 0, 1);
    // A and D while the stick key is held: each asks for bank on top of the turn already being held, at once and faster the longer it is down
    const keyed = mine > 0.5 && !ground, ask = keyed ? keys.roll : 0;
    if (!keyed || ask * this.owed < 0) this.owed = 0;
    if (ask) this.owed = clamp(this.owed + (ask * (0.6 + 1.6 * Math.abs(hand.roll)) - (w[0] - about)) * dt, ask > 0 ? 0 : -0.12, ask > 0 ? 0.12 : 0);
    else if (this.owed) { const way = Math.sign(this.owed); this.owed = way * Math.max(0, way * (this.owed - (w[0] - about) * dt)); }
    if (keyed) this.p = clamp(this.p, w[0] - 0.6, w[0] + 0.6); // never far ahead of what the aircraft is doing, or it would roll on after the key is up
    const push = clamp((pWant + (ground ? 0 : about) + 5 * this.owed + ask * 0.6 - this.p) * 14 * able, -9 * able, 9 * able); this.dp += (push - this.dp) * Math.min(1, dt * 26 * able); this.p += this.dp * dt;
    if (hand.roll && !keyed) { this.p = w[0]; this.dp = 0; }

    // path rates already being flown
    const path = (m.load[1] * G - G * up[1]) / V, drift = (m.load[2] * G - G * up[2]) / V;
    let qWant = 3.4 * ey * (off > 0.35 ? Math.pow(Math.max(0, Math.cos(whole)), 3) : 1) + sweep[2] * close;
    const wing = path + 5 * (t.most * this.edge - m.alpha), body = (this.gMost * G - G * up[1]) / V;
    const hi = Math.min(wing, body), lo = Math.max(path + 5 * (t.least * 0.85 - m.alpha), ((hand.pitch < 0 ? this.gLeast : Math.max(this.gLeast, this.over ? -1 : 0.6 - 1.7 * dip)) * G - G * up[1]) / V);
    if (hand.pitch) qWant = clamp(qWant, lo, hi) * (1 - Math.abs(hand.pitch)) + (hand.pitch > 0 ? hi : lo) * Math.abs(hand.pitch);
    this.limit = qWant >= hi && !ground ? (body < wing ? 'g' : 'lift') : '';
    qWant = clamp(qWant, lo, hi);
    // far off, only keep the turn clean. Close in, put the nose on the aim: how fast the aim moves, plus what is left to go
    // and never at the price of much slip, which is only drag
    const point = near * (1 - much), slip = Math.sign(m.beta) * Math.max(0, Math.abs(m.beta) - 0.05);
    const rWant = (1 - point) * (-drift - 3.5 * m.beta) + point * (-slip + sweep[1] - 3.4 * clamp(ez, -0.12, 0.12));

    const i = m.inputs;
    const reach = (input: string) => this.reach(input, q), drive = (want: number, is: number, kp: number, ki: number, power: number, sum: number, most: number) => this.drive(dt, want, is, kp, ki, power, sum, most);
    const mostRoll = reach('roll'), mostPitch = reach('pitch'); let u: number; [u, this.ip] = drive(this.p, w[0], 7, keyed && hand.roll ? 0 : 9, t.roll * q, this.ip, mostRoll); i.roll = ask && hand.roll * ask > 0 ? hand.roll + Math.max(0, ask * u) * (ask - hand.roll) : u * (1 - Math.abs(hand.roll)) + hand.roll; if (hand.roll) this.ip *= 1 - dt * 3 * (keyed ? Math.abs(hand.roll) : 1);
    if (ground && !keys.pitch) { i.pitch = clamp(m.speed < 16 ? 0.4 : (ey - 0.02) * 3 - w[2] * 1.2, -0.85, 0.6); this.iq = 0; } else [i.pitch, this.iq] = drive(qWant, w[2], 9, 45, t.pitch * q, this.iq, mostPitch);
    if (!this.limit && !ground && (Math.abs(i.pitch) >= mostPitch || (Math.abs(i.roll) >= mostRoll && mostRoll < 0.98))) this.limit = 'heavy';
    // slow on the ground the rudder does little, so steer with one brake at a time
    const foot = ground && m.speed < 32 && m.speed > 1 ? (keys.yaw || clamp(ez * 5 + w[1] * 4, -1, 1)) * (keys.yaw ? 0.6 : 0.5) : 0;
    i.brakeR = Math.max(0, foot); i.brakeL = Math.max(0, -foot);
    if (ground) { i.yaw = hand.yaw || clamp(ez * 5 + w[1] * 4 + this.ir, -1, 1); this.ir = hand.yaw ? 0 : clamp(this.ir + ez * 1.5 * dt, -0.6, 0.6); return; }
    const was = this.ir; [u, this.ir] = drive(rWant, w[1], 4.6, 18, t.yaw * q, this.ir, reach('yaw'));
    if (hand.yaw) { this.ir = was * (1 - dt * 3); u = this.foot(hand.yaw, u); }
    i.yaw = clamp(u, -1, 1);
  }
  /** as far as the pilot can move it against the air */
  private reach(input: string, q: number) { const m = this.m, a = m.plan.actuators.findIndex((x) => x.input === input); return a < 0 ? 1 : Math.min(1, m.holds(a) / q); }
  /** One control: how far to move it to get a rate, and what it has learnt to hold. */
  private drive(dt: number, want: number, is: number, kp: number, ki: number, power: number, sum: number, most: number): [number, number] {
    const err = want - is, raw = kp * err / power + sum, u = clamp(raw, -most, most);
    if (raw === u || raw * err * power < 0) sum = clamp(sum + ki * err * dt / power, -0.8, 0.8);
    return [u, sum];
  }
  /** As much rudder as the foot asks for, until the slip is about as much as the ailerons can hold level, then only enough to keep it there. `u` is the rudder there would be without it. */
  private foot(yaw: number, u: number) {
    const m = this.m, way = Math.sign(yaw), push = Math.abs(yaw), now = -m.beta * way, rate = -m.omega[1] * way;
    return u * (1 - push) + way * clamp((this.slipMost * push * clamp(1.25 - 2.5 * Math.abs(m.R[5]), 0.25, 1) - now - rate * 0.3) * 9, -0.2, push);
  }

  /** bank lost with the stick centred, radians: it is put back */
  private lost = 0;
  /** which way to roll along the ground with the feet off the rudder */
  private track: V3 | null = null;
  /**
   * A stick in the player's hand, for a controller: there is no aim, each control goes as far as it is pushed, -1 to 1.
   * Pitch asks for a share of the hardest turn there is right now, so 1 is the same as holding the key: the edge of the stall, or what
   * the pilot can take. `past`, 0 to 1, goes on from there to the bare elevator, with nothing to stop a stall and no help with the wing that drops. Roll is the ailerons themselves. Centred, the nose and the bank stay where they were left. The rudder keeps the turn clean by itself.
   */
  steer(dt: number, stick: Keys, past = 0) {
    const m = this.m, t = this.touch, V = Math.max(m.speed, 25), w = m.omega, q = Math.max(m.q̄, 350), up: V3 = [m.R[3], m.R[4], m.R[5]], i = m.inputs, hand = this.hand, { pitch, roll, yaw } = stick;
    if (m.touching && m.speed < 75) {
      // on the wheels the instructor keeps it straight and the tail where it belongs, and gives way as far as the stick is moved
      const flat = Math.hypot(m.R[0], m.R[6]) || 1; if (!this.track || yaw) this.track = [m.R[0] / flat, 0, m.R[6] / flat]; hand.pitch = hand.roll = hand.yaw = 0;
      this.fly(dt, this.track, { pitch: 0, roll: 0, yaw: 0 }); const give = (a: number, b: number) => clamp(a * (1 - Math.abs(b)) + b, -1, 1);
      i.pitch = give(i.pitch, pitch); i.roll = give(i.roll, roll); i.yaw = give(i.yaw, yaw);
      if (yaw) { const foot = m.speed < 32 && m.speed > 1 ? yaw * 0.6 : 0; i.brakeR = Math.max(0, foot); i.brakeL = Math.max(0, -foot); }
      hand.pitch = pitch; hand.roll = roll; hand.yaw = yaw; return;
    }
    this.track = null; this.eye = null; this.pace = [0, 0, 0]; this.p = w[0]; this.dp = 0; this.mine = this.owed = 0; this.over = this.skid = this.yawing = false; // so that the mouse can take over at any time
    hand.pitch = pitch; hand.roll = roll; hand.yaw = yaw; i.brakeL = i.brakeR = 0;

    const path = (m.load[1] * G - G * up[1]) / V, drift = (m.load[2] * G - G * up[2]) / V, much = Math.abs(pitch), body = ((pitch < 0 ? this.gLeast : this.gMost) * G - G * up[1]) / V;
    const wing = path + 5 * (t.most * this.edge - m.alpha), hi = Math.min(wing, pitch < 0 ? (this.gMost * G - G * up[1]) / V : body), lo = Math.max(path + 5 * (t.least * 0.85 - m.alpha), pitch < 0 ? body : (this.gLeast * G - G * up[1]) / V);
    // a share of the steady turn the wing can give at this speed; towards the end of the travel more and more of whatever gets there soonest
    const steady = pitch < 0 ? body : Math.min(body, (q * t.lift * this.edge * G - G * up[1]) / V), rate = clamp(much * (steady + ((pitch < 0 ? lo : hi) - steady) * much * much), lo, hi);
    this.limit = pitch > 0.9 && rate >= hi - 1e-9 ? (body < wing ? 'g' : 'lift') : '';
    const mostPitch = this.reach('pitch', q), mostRoll = this.reach('roll', q); [i.pitch, this.iq] = this.drive(dt, rate, w[2], 9, 45, t.pitch * q, this.iq, mostPitch);
    if (past) { i.pitch += (Math.sign(pitch) - i.pitch) * past; this.iq *= 1 - dt * 5 * past; }
    // hands off, the ailerons hold the bank and learn what that takes; that much stays in while the stick is out
    // (a turn that climbs or dives needs a steady roll to keep its bank, as in `fly`)
    const flat = up[1] * up[1] + up[2] * up[2], hold = (w[1] * up[1] + w[2] * up[2]) * up[0] / Math.max(0.15, flat) * clamp(flat * 4 - 0.6, 0, 1), off = clamp(1 - Math.abs(roll) / 0.06, 0, 1);
    this.lost = off < 1 || (!this.lost && Math.abs(w[0] - hold) > 0.12) ? 0 : clamp(this.lost + (hold - w[0]) * dt, -0.2, 0.2);
    const had = this.ip, [u, sum] = this.drive(dt, hold + 2.5 * this.lost, w[0], 7, 9, t.roll * q, had, mostRoll); this.ip = had + (sum - had) * off; i.roll = clamp(roll + (had + (u - had) * off) * (1 - past), -1, 1);
    if (!this.limit && (Math.abs(i.pitch) >= mostPitch || (Math.abs(i.roll) >= mostRoll && mostRoll < 0.98))) this.limit = 'heavy';
    const was = this.ir; let [foot, learnt] = this.drive(dt, -drift - 3.5 * m.beta, w[1], 4.6, 18, t.yaw * q, was, this.reach('yaw', q));
    this.ir = learnt; if (yaw) { this.ir = was * (1 - dt * 3 * Math.abs(yaw)); foot = this.foot(yaw, foot); } foot += (yaw - foot) * past; i.yaw = clamp(foot, -1, 1);
  }
}
/** Direction the nose points, in the world. */
export const nose = (m: Machine): V3 => [m.R[0], m.R[3], m.R[6]];
