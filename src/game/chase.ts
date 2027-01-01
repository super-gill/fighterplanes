/** The mouse moves an aim point fixed in the world. The camera swings after it; the instructor flies after it. */
import { type V3, add, clamp, cross, dot, mul, sub, unit } from '../sim/math';

const about = (v: V3, k: V3, a: number): V3 => { const c = Math.cos(a), s = Math.sin(a), x = cross(k, v), d = dot(k, v) * (1 - c); return [v[0] * c + x[0] * s + k[0] * d, v[1] * c + x[1] * s + k[1] * d, v[2] * c + x[2] * s + k[2] * d]; };
const smooth = (x: number) => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); };
/** turn about the line of sight that would bring the view level: how far `up` leans from the horizon */
const lean = (look: V3, up: V3) => { const flat = sub([0, 1, 0], mul(look, look[1])); return Math.atan2(dot(cross(flat, up), look), dot(flat, up)); };
/** how much "level" means for a direction: all of it up to about 60 degrees, none close to straight up or down */
const level = (d: V3) => 1 - smooth((Math.abs(d[1]) - 0.87) / 0.11);
/** The one turn that takes one pair of look and up onto another: its axis, as long as its angle. */
function between(a: [V3, V3], b: [V3, V3]): V3 {
  const A = [...a, cross(a[0], a[1])], B = [...b, cross(b[0], b[1])], m = (i: number, j: number) => A[0][j] * B[0][i] + A[1][j] * B[1][i] + A[2][j] * B[2][i];
  const t = m(0, 0) + m(1, 1) + m(2, 2), v: V3 = [m(2, 1) - m(1, 2), m(0, 2) - m(2, 0), m(1, 0) - m(0, 1)], s = Math.hypot(...v), angle = Math.atan2(s, t - 1);
  if (s > 1e-5) return mul(v, angle / s); if (t > 0) return [0, 0, 0];
  // exactly half way round: the axis is what the turn leaves alone
  const d = [m(0, 0), m(1, 1), m(2, 2)], i = d.indexOf(Math.max(...d)), n = unit([0, 1, 2].map((j) => m(i, j) + (i === j ? 1 : 0)) as V3); return mul(n, Math.PI);
}
/** how quickly the view follows, and how quickly it rolls level, both without overshoot */
const FOLLOW = 9.5, LEVEL = 3.5;
export class Chase {
  aim: V3 = [1, 0, 0]; look: V3 = [1, 0, 0]; up: V3 = [0, 1, 0]; fov = 70;
  /** looking around: the mouse turns the view and leaves the aim alone */
  free = false;
  /** a direction to watch instead of the aim, for a controller: a target, or a side. Afterwards the view comes back as from a look around */
  gaze: V3 | null = null;
  /** where the pilot's head has got to on the way to that, seen from the seat: the view goes along with it instead of swinging by itself */
  held: V3 | null = null;
  /** how far the picture is rolled from this view, clockwise, when it is seen from a seat that leans with the aircraft: the mouse goes by the picture */
  tilt = 0;
  /** on the way back from a look around */
  private back = false; private since = 1;
  /** seconds since the mouse last moved */
  still = 9;
  /** looking around that the mouse has asked for and the view has yet to do: a few hundredths of a second of it, to take the steps out */
  private glance: [number, number] = [0, 0];
  /** how fast the view is turning, and rolling towards level */
  private spin: V3 = [0, 0, 0]; private roll = 0;
  /**
   * When the view levels: always, however busy the player's hands are, with two exceptions that end by themselves.
   * `loose` (0 to 1): the mouse is sweeping the view about near the vertical, where the horizon would only tug at it once every time round.
   * `through`: one unbroken sweep of the mouse is carrying the view over the top or under the bottom. It may stay upside down until the
   * sweep slows, ends or turns, four seconds at most, because rolling upright half way would turn the player's up into down.
   */
  private loose = 0; private aloft = false; private away = 9; private through: [number, number] | null = null;
  /** how the mouse is moving, radians a second, and how briskly on the whole */
  private moved: [number, number] = [0, 0]; private hand: [number, number] = [0, 0]; private brisk = 0;
  reset(d: V3) { this.aim = unit(d); this.look = unit(d); this.up = unit(sub([0, 1, 0], mul(this.look, this.look[1]))); this.spin = [0, 0, 0]; this.roll = 0; this.back = false; this.gaze = this.held = null; this.loose = 0; this.aloft = false; this.through = null; this.moved = [0, 0]; this.hand = [0, 0]; this.brisk = 0; }
  /** the nose is being pulled round by hand and takes the aim with it */
  drag(aim: V3) { this.aim = aim; }
  mouse(dx: number, dy: number, gain: number) {
    const k = 0.0016 * gain * this.fov / 70;
    if (this.tilt) { const c = Math.cos(this.tilt), s = Math.sin(this.tilt); [dx, dy] = [dx * c - dy * s, dx * s + dy * c]; }
    if (dx || dy) this.still = 0; this.moved[0] += dx * k; this.moved[1] += dy * k;
    if (this.free) { this.glance[0] += dx * k * 1.6; this.glance[1] += dy * k * 1.6; return; }
    // while the view is still coming back the aim is moved as if the view were there already, and nothing pulls it towards where the player was looking
    const up = this.back ? unit(sub(this.up, mul(this.aim, dot(this.up, this.aim)))) : this.up, right = cross(this.back ? this.aim : this.look, up); this.aim = unit(about(about(this.aim, up, -dx * k), right, -dy * k));
    if (this.back) return;
    const off = Math.acos(clamp(dot(this.aim, this.look), -1, 1)), most = 2; // the view is towed along behind it, see step(); this only keeps it from getting right round behind the view
    if (off > most) { const side = unit(sub(this.aim, mul(this.look, dot(this.aim, this.look)))); this.aim = unit(add(mul(this.look, Math.cos(most)), mul(side, Math.sin(most)))); }
  }
  private turn(axis: V3, a: number) { this.look = unit(about(this.look, axis, a)); this.up = about(this.up, axis, a); }
  /** Swing to a direction and stay on it, with the same damped spring as everything else. Something far round is reached along the horizon, not over the top. */
  private watch(to: V3, h: number) {
    const far = Math.acos(clamp(dot(this.look, to), -1, 1)); let at = to;
    if (far > 1.6 && Math.hypot(this.look[0], this.look[2]) > 0.3) { const a = Math.atan2(this.look[2], this.look[0]), by = Math.atan2(to[2], to[0]) - a, d = Math.atan2(Math.sin(by), Math.cos(by)), b = a + Math.sign(d || 1) * Math.min(Math.abs(d), 1.4), y = clamp(to[1], -0.5, 0.5), c = Math.sqrt(1 - y * y); at = [Math.cos(b) * c, y, Math.sin(b) * c]; }
    const x = cross(this.look, at), l = Math.hypot(...x), a = Math.atan2(l, dot(this.look, at)), g = l > 1e-9 ? Math.min(a, 1.1) / l * FOLLOW * FOLLOW : 0;
    for (let j = 0; j < 3; j++) this.spin[j] += (x[j] * g - 2 * FOLLOW * this.spin[j]) * h;
    const w = Math.hypot(...this.spin); if (w > 1e-7) this.turn(mul(this.spin, 1 / w), w * h);
  }
  step(dt: number, zoom: boolean) {
    this.still += dt; if (this.free || this.gaze) { this.back = true; this.since = 0; }
    const parts = Math.max(1, Math.ceil(dt * 120)), h = dt / parts;
    if (!this.free) this.glance = [0, 0];
    for (let j = 0; j < 2; j++) this.hand[j] += (this.moved[j] / Math.max(dt, 1e-4) - this.hand[j]) * (1 - Math.exp(-dt * 12)); this.moved = [0, 0];
    for (let i = 0; i < parts; i++) {
      const tall = Math.abs(this.look[1]), pace = Math.hypot(...this.hand); this.brisk += (pace - this.brisk) * (1 - Math.exp(-h * 5));
      this.away = tall > 0.87 ? 0 : this.away + h; this.aloft = tall > 0.87 || (this.aloft && tall > 0.7 && this.away < 0.8);
      const want = this.aloft ? smooth((this.brisk - 0.12) / 0.25) : 0; this.loose += (want - this.loose) * (1 - Math.exp(-h * (want > this.loose ? 12 : 6)));
      if (tall > 0.87) this.through = pace > 0.15 ? [this.hand[0] / pace, this.hand[1] / pace] : null;
      else if (this.through && (this.away > 4 || pace < 0.35 || this.hand[0] * this.through[0] + this.hand[1] * this.through[1] < pace * 0.8)) this.through = null;
      if (this.free) {
        // Straight up and down are no wall: the view goes on through. Near the horizon sideways goes along the horizon, towards the vertical it goes across the view.
        const y = this.up[1], flat = (1 - this.loose) * level(this.look) * Math.min(1, Math.abs(y) * 2), axis = unit(add(mul(this.up, 1 - flat), [0, (y < 0 ? -1 : 1) * flat, 0])), part = 1 - Math.exp(-h * 30), [a, b] = this.glance;
        this.turn(cross(this.look, this.up), -b * part); this.turn(axis, -a * part); this.glance = [a * (1 - part), b * (1 - part)]; this.spin = [0, 0, 0];
      }
      const before = lean(this.look, this.up), was = this.look;
      if (this.gaze && this.held && !this.free) { const x = cross(this.look, this.held), l = Math.hypot(...x); if (l > 1e-9) this.turn(mul(x, 1 / l), Math.atan2(l, dot(this.look, this.held))); this.spin = [0, 0, 0]; }
      else if (this.gaze && !this.free) this.watch(this.gaze, h);
      else if (this.back && !this.free) {
        // coming back from a look around: one turn, the shortest there is, that ends on the aim and upright, from wherever the view had got to
        this.since += h; const L = level(this.aim), flat = unit(sub([0, 1, 0], mul(this.aim, this.aim[1]))), kept = sub(this.up, mul(this.aim, dot(this.up, this.aim))), up = unit(add(mul(flat, L), mul(kept, 1 - L)));
        const x = between([this.look, this.up], [this.aim, up]), a = Math.hypot(...x), g = a > 1e-9 ? Math.min(a, 1.1) / a * FOLLOW * FOLLOW * smooth(this.since / 0.25) : 0;
        for (let j = 0; j < 3; j++) this.spin[j] += (x[j] * g - 2 * FOLLOW * this.spin[j]) * h;
        const w = Math.hypot(...this.spin); if (w > 1e-7) this.turn(mul(this.spin, 1 / w), w * h);
        this.up = unit(sub(this.up, mul(this.look, dot(this.up, this.look))));
        if (a < 0.06 || this.since > 1.2) { this.back = false; this.roll = dot(this.spin, this.look); this.spin = sub(this.spin, mul(this.look, this.roll)); }
        continue;
      } else if (!this.free) {
        // the view is a weight on a damped spring: it gathers speed, slows down, and never starts or stops with a jerk
        const x = cross(this.look, this.aim), l = Math.hypot(...x), a = Math.atan2(l, dot(this.look, this.aim)); const g = l > 1e-9 ? Math.min(a, 1.1) / l * FOLLOW * FOLLOW : 0;
        for (let j = 0; j < 3; j++) this.spin[j] += (x[j] * g - 2 * FOLLOW * this.spin[j]) * h;
        const w = Math.hypot(...this.spin); if (w > 1e-7) this.turn(mul(this.spin, 1 / w), w * h);
        // a big swing takes the aim to the edge of the screen: from there it tows the view along as fast as the mouse goes, so none of the swing is lost
        const y = cross(this.look, this.aim), n = Math.hypot(...y), past = Math.atan2(n, dot(this.look, this.aim)) - this.fov * 0.0063; if (past > 0 && n > 1e-6) this.turn(mul(y, 1 / n), past * (1 - Math.exp(-h * 30)));
      }
      this.up = unit(sub(this.up, mul(this.look, dot(this.up, this.look))));
      // The horizon stays level. Towards straight up or down, where "level" has no meaning, that fades out and the view just goes with the turn;
      // whatever lean it comes away with is rolled off gently.
      const steep = Math.max(Math.abs(was[1]), Math.abs(this.look[1])), hold = (1 - this.loose) * (1 - smooth((steep - 0.89) / 0.09)), now = lean(this.look, this.up), drift = Math.atan2(Math.sin(now - before), Math.cos(now - before));
      const over = Math.abs(now) > 2 && !!this.through, way = Math.abs(now) > 2.6 && Math.abs(this.roll) > 0.05 ? Math.sign(this.roll) * 1.4 : clamp(-now, -1.4, 1.4); this.roll += (over ? -2 * LEVEL * this.roll : LEVEL * LEVEL * way * hold - 2 * LEVEL * this.roll) * h;
      this.up = about(this.up, this.look, this.roll * h - drift * hold);
    }
    this.fov += ((zoom ? 26 : 70) - this.fov) * (1 - Math.exp(-dt * 12));
  }
  /** what it is in the middle of, for the recording */
  state() { return { back: this.back, loose: this.loose, through: !!this.through, aloft: this.aloft }; }
  /** direction and up to draw with */
  eye(): [V3, V3] { return [this.look, this.up]; }
}
