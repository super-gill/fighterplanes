/**
 * What the sticks of a controller do to an aircraft.
 *
 * Flying: the left stick is the stick, and there is no aim. That is how most of a fight is flown, eyes on the target. Up to EDGE of its travel the instructor
 * keeps the turn short of the stall; beyond, it is the bare stick, and hauling it all the way back stalls the aircraft as it would the real one.
 * Only going back counts for that: rolling in a hard turn does not.
 * Aiming, while Square is held: the left stick moves the aim circle and the instructor brings the nose on to it, just as with the mouse. A simulated thumb
 * with human delay stayed closer to a target that way than with the stick direct (figures in the README).
 * In between nothing may jump, though the same thumb has just been pulling: the turn goes on, and what the stick was doing before does not count.
 */
import { type V3, add, clamp, cross, dot, mul, sub, toWorld, unit } from '../sim/math';
import type { Machine } from '../sim/machine';
import { type Instructor, nose } from '../pilot/instructor';
import type { Chase } from './chase';
import { curve, type Hands } from './pad';

/** radians a second the circle moves with the stick all the way over: the best sustained turns. A harder turn that is being flown goes on by itself when
 * aiming starts, and this comes on top. Slower and more even than it was (0.7, and a third as quick in the middle as at the end): the same thumb stays closer to a target */
const SWEEP = 0.35, EVEN = 0.6;
/** travel of the stick at which the turn is the hardest there is */
export const EDGE = 0.88;
/** radians the circle may get ahead of the nose, which is enough to ask for all there is */
const LEAD = 0.35;
/** What is left of the stick when what it was already doing does not count: nothing where it was, and still everything at the end. */
class Left {
  private was = 0;
  take(now: number) { this.was = now; }
  of(now: number) { if (now * this.was <= 0) this.was = 0; else if (Math.abs(now) < Math.abs(this.was)) this.was = now; return Math.abs(this.was) > 0.99 ? 0 : (now - this.was) / (1 - Math.abs(this.was)); }
  get held() { return this.was !== 0; }
}
export class Thumbs {
  /** the circle is there and the stick moves it */
  aiming = false; private since = 9;
  private x = new Left(); private y = new Left(); private turn: V3 = [0, 0, 0];
  constructor(private m: Machine, private hands: Instructor, private chase: Chase) {}
  /** `bare`: without the instructor */
  fly(dt: number, n: Hands, aim: boolean, bare = false) {
    const i = this.m.inputs, had = [i.pitch, i.roll, i.yaw], was = this.aiming; this.move(dt, n, aim, bare); this.since = was === this.aiming ? this.since + dt : 0;
    // going from one to the other the hands take a moment, no more than it takes the surfaces themselves
    if (this.since < 0.3 && !bare) { const most = 9 * dt; i.pitch = clamp(i.pitch, had[0] - most, had[0] + most); i.roll = clamp(i.roll, had[1] - most, had[1] + most); i.yaw = clamp(i.yaw, had[2] - most, had[2] + most); }
  }
  private move(dt: number, n: Hands, aim: boolean, bare: boolean) {
    const { m, hands, chase } = this, yaw = curve(n.yaw, 0.5);
    aim &&= !bare && !m.touching;
    if (aim !== this.aiming) {
      this.aiming = aim; this.x.take(n.x); this.y.take(aim ? n.y : 0); // afterwards a thumb that was following somebody sideways is no wish to roll, but pulling is pulling
      if (aim) { chase.drag(hands.ahead(dt)); this.turn = toWorld(m.R, [0, m.omega[1], m.omega[2]]); }
    }
    const x = this.x.of(n.x), y = this.y.of(n.y);
    if (bare) { const i = m.inputs; i.pitch = curve(n.y, 0.55); i.roll = curve(n.x, 0.3); i.yaw = yaw; chase.drag(hands.ahead(dt)); return; }
    if (!aim) { hands.steer(dt, { pitch: curve(clamp(y / EDGE, -1, 1), 0.55), roll: curve(x, 0.3), yaw }, clamp((Math.abs(n.haul) - EDGE - 0.02) / 0.08, 0, 1)); chase.drag(hands.ahead(dt)); return; }
    const from = chase.aim;
    // the turn that was being flown goes on for as long as the thumb stays where it was, and then fades
    if (!this.y.held) this.turn = mul(this.turn, Math.exp(-dt / 1.5)); chase.drag(unit(add(chase.aim, mul(cross(this.turn, chase.aim), dt))));
    const count = SWEEP * dt / (0.0016 * chase.fov / 70); if (x || y) chase.mouse(curve(x, EVEN) * count, curve(y, EVEN) * -count, 1);
    const at = nose(m), c = dot(at, chase.aim); if (c < Math.cos(LEAD)) { const side = unit(sub(chase.aim, mul(at, c))); chase.drag(unit(add(mul(at, Math.cos(LEAD)), mul(side, Math.sin(LEAD))))); }
    const pedal = Math.abs(yaw) > 0.05 ? yaw : 0; hands.fly(dt, chase.aim, { pitch: 0, roll: 0, yaw: Math.sign(pedal) }, pedal, mul(cross(from, chase.aim), 1 / dt)); // told how the circle moves, it need not guess, and stops with it
  }
}
