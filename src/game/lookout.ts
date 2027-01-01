/** Where the eyes go without a mouse: L1 held keeps them on a target, the D-pad looks to the sides, behind and up. */
import type { Machine } from '../sim/machine';
import { type V3, dot, sub, toWorld, unit } from '../sim/math';
import { nose } from '../pilot/instructor';

/** m: no further than the name tags are shown */
const FAR = 12000;
export class Lookout {
  private at: Machine | null = null; private ahead = 0; private was = false; private chosen = false;
  reset() { this.at = null; this.chosen = false; }
  /** the target being watched, if any */
  get target() { return this.at; }
  private near(me: Machine, who: Machine[]) { const far = (m: Machine) => Math.hypot(...sub(m.pos, me.pos)); return who.filter((m) => far(m) < FAR).sort((a, b) => far(a) - far(b)); }
  /** the next one further away, and from the last one back to the nearest */
  next(me: Machine, who: Machine[]) { const l = this.near(me, who); this.at = l[(this.at ? l.indexOf(this.at) + 1 : 0) % Math.max(1, l.length)] ?? null; this.chosen = !this.was; }
  /** Direction to look in, or nothing for straight ahead. `look` is where the view points now. `seated`: the sides and up are the aircraft's own, for somebody strapped into it. */
  look(held: ReadonlySet<string>, me: Machine, who: Machine[], look: V3, seated = false): V3 | null {
    const n = nose(me); if (Math.abs(n[1]) < 0.9) this.ahead = Math.atan2(n[2], n[0]); // near the vertical "left" would jump about: keep what it was
    const on = held.has('PadL1'), fresh = on && !this.was; this.was = on;
    const side = (held.has('PadRight') ? 1 : 0) - (held.has('PadLeft') ? 1 : 0), back = held.has('PadDown'), up = held.has('PadUp');
    if (side || back || up) { const a = (seated ? 0 : this.ahead) + (side ? side * (back ? 2.36 : up ? 0.79 : 1.57) : back ? Math.PI : 0), y = up ? 0.77 : 0.05, c = Math.sqrt(1 - y * y); const d: V3 = [Math.cos(a) * c, y, Math.sin(a) * c]; return seated ? toWorld(me.R, d) : d; }
    if (!on) return null;
    // a fresh press takes the one in the middle of the view if there is one, or else the one watched before, or else the nearest. One picked with Cross stays
    const l = this.near(me, who), lost = !this.at || !l.includes(this.at); if (lost || (fresh && !this.chosen)) {
      const to = (m: Machine) => dot(unit(sub(m.pos, me.pos)), look), seen = l.filter((m) => to(m) > 0.94).sort((a, b) => to(b) - to(a)); this.at = seen[0] ?? (lost ? l[0] : this.at) ?? null;
    } if (fresh) this.chosen = false;
    return this.at && unit(sub(this.at.pos, me.pos));
  }
}
