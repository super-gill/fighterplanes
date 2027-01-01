/** Where the eyes go without a mouse. Tracking keeps them on a target; the right stick turns them away from there, or from straight ahead, and lets them spring back. */
import type { Machine } from '../sim/machine';
import { type V3, clamp, dot, sub, toBody, toWorld, unit } from '../sim/math';

/** m: no further than the name tags are shown */
const FAR = 12000;
/** radians the stick turns the view: sideways nearly right behind, up, and down */
const SIDE = 2.8, UP = 1.3, DOWN = 0.7;
export class Lookout {
  private at: Machine | null = null; private ahead = 0; private was = false; private chosen = false;
  /** keeping the eyes on the target */
  on = false;
  /** where the right stick has the eyes, away from where they would be looking: radians right and up */
  offset: [number, number] = [0, 0];
  reset() { this.at = null; this.chosen = this.on = false; }
  /** the target being watched, if any */
  get target() { return this.at; }
  private near(me: Machine, who: Machine[]) { const far = (m: Machine) => Math.hypot(...sub(m.pos, me.pos)); return who.filter((m) => far(m) < FAR).sort((a, b) => far(a) - far(b)); }
  /** the next one further away, and from the last one back to the nearest */
  next(me: Machine, who: Machine[]) { const l = this.near(me, who); this.at = l[(this.at ? l.indexOf(this.at) + 1 : 0) % Math.max(1, l.length)] ?? null; this.chosen = !this.was; }
  /**
   * Direction to look in, or nothing for straight ahead. `stick`: right and back, -1 to 1. `view`: where the view points now. `front`: where it would go by itself.
   * `seated`: from the cockpit the stick turns the head about the aircraft's own axes, from outside about the horizon. */
  look(stick: readonly [number, number], me: Machine, who: Machine[], view: V3, front: V3, seated = false): V3 | null {
    const on = this.on, fresh = on && !this.was; this.was = on;
    if (on) {
      // at first the one in the middle of the view if there is one, or else the one watched before, or else the nearest. One picked with the button stays
      const l = this.near(me, who), lost = !this.at || !l.includes(this.at);
      if (lost && !fresh) this.reset(); // it is down or gone: back to looking ahead, not off to somebody else unasked
      else if (lost || !this.chosen && fresh) { const to = (m: Machine) => dot(unit(sub(m.pos, me.pos)), view), seen = l.filter((m) => to(m) > 0.94).sort((a, b) => to(b) - to(a)); this.at = seen[0] ?? (lost ? l[0] : this.at) ?? null; }
      if (fresh) this.chosen = false;
    }
    const to = this.on && this.at ? unit(sub(this.at.pos, me.pos)) : null, [x, y] = stick; this.offset = [x * SIDE, -y * (y < 0 ? UP : DOWN)];
    if (Math.abs(front[1]) < 0.9) this.ahead = Math.atan2(front[2], front[0]); // near the vertical "sideways" would jump about: keep what it was
    if (!x && !y) return to;
    if (seated) { const e = toBody(me.R, to ?? front), a = Math.atan2(e[2], e[0]) + this.offset[0], up = clamp(Math.asin(clamp(e[1], -1, 1)) + this.offset[1], -1.35, 1.35); return toWorld(me.R, [Math.cos(a) * Math.cos(up), Math.sin(up), Math.sin(a) * Math.cos(up)]); }
    const from = to ?? front, a = (Math.abs(from[1]) < 0.9 ? Math.atan2(from[2], from[0]) : this.ahead) + this.offset[0], up = clamp(Math.asin(clamp(from[1], -1, 1)) + this.offset[1], -1.35, 1.35);
    return [Math.cos(a) * Math.cos(up), Math.sin(up), Math.sin(a) * Math.cos(up)];
  }
}
