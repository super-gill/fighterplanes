/** Where the eyes go without a mouse: R2 keeps them on a target, the D-pad looks to the sides, behind and up. */
import type { Machine } from '../sim/machine';
import { type V3, dot, sub, unit } from '../sim/math';
import { nose } from '../pilot/instructor';

/** s: R2 down for longer than this is a glance, and ends when it is let go; a shorter press stays on */
const GLANCE = 0.4;
/** m: no further than the name tags are shown */
const FAR = 12000;
export class Lookout {
  private at: Machine | null = null; private ahead = 0; private was = false; private chosen = false;
  /** watching, until R2 is pressed again */
  on = false; private since = 0; private opened = false;
  reset() { this.at = null; this.chosen = this.on = false; }
  /** R2 goes down. `t` in seconds */
  press(t: number) { this.opened = !this.on; this.on = true; this.since = t; }
  release(t: number) { if (!this.opened || t - this.since > GLANCE) this.on = false; this.opened = false; }
  /** the target being watched, if any */
  get target() { return this.at; }
  private near(me: Machine, who: Machine[]) { const far = (m: Machine) => Math.hypot(...sub(m.pos, me.pos)); return who.filter((m) => far(m) < FAR).sort((a, b) => far(a) - far(b)); }
  /** the next one further away, and from the last one back to the nearest */
  next(me: Machine, who: Machine[]) { const l = this.near(me, who); this.at = l[(this.at ? l.indexOf(this.at) + 1 : 0) % Math.max(1, l.length)] ?? null; this.chosen = !this.was; }
  /** Direction to look in, or nothing for straight ahead. `look` is where the view points now. */
  look(held: ReadonlySet<string>, me: Machine, who: Machine[], look: V3): V3 | null {
    const n = nose(me); if (Math.abs(n[1]) < 0.9) this.ahead = Math.atan2(n[2], n[0]); // near the vertical "left" would jump about: keep what it was
    const on = this.on, fresh = on && !this.was; this.was = on;
    const side = (held.has('PadRight') ? 1 : 0) - (held.has('PadLeft') ? 1 : 0), back = held.has('PadDown'), up = held.has('PadUp');
    if (side || back || up) { const a = this.ahead + (side ? side * (back ? 2.36 : up ? 0.79 : 1.57) : back ? Math.PI : 0), y = up ? 0.77 : 0.05, c = Math.sqrt(1 - y * y); return [Math.cos(a) * c, y, Math.sin(a) * c]; }
    if (!on) return null;
    // a fresh press takes the one in the middle of the view if there is one, or else the one watched before, or else the nearest. One picked with Cross stays
    const l = this.near(me, who), lost = !this.at || !l.includes(this.at);
    if (lost && !fresh) { this.reset(); return null; } // it is down or gone: back to looking ahead, not off to somebody else unasked
    if (lost || (fresh && !this.chosen)) {
      const to = (m: Machine) => dot(unit(sub(m.pos, me.pos)), look), seen = l.filter((m) => to(m) > 0.94).sort((a, b) => to(b) - to(a)); this.at = seen[0] ?? (lost ? l[0] : this.at) ?? null;
    } if (fresh) this.chosen = false;
    return this.at && unit(sub(this.at.pos, me.pos));
  }
}
