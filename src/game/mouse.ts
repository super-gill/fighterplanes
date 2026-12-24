/**
 * Tells a real movement of the mouse from one the browser made up.
 *
 * While the game holds the mouse, Windows still has a hidden cursor, and the browser puts it back in the middle of the window whenever it
 * gets near an edge. That should show as a movement of nothing. Now and then it comes with a false one, which repeats everything the mouse has
 * done since the cursor was last put back: half a window in no time at all, once or twice over. A flight Jason saved had six in three minutes.
 */
import { clamp } from '../sim/math';

interface Move { t: number; x: number; y: number }
export class Mouse {
  /** where the hidden cursor has got to since it was last in the middle, and where it was when it was last put back */
  private x = 0; private y = 0; private put: Move = { t: -9, x: 0, y: 0 };
  /** the last tenth of a second of real movement, as speeds */
  private lately: { t: number; speed: number }[] = []; private last = -9;
  /** the mouse has only just been taken hold of */
  reset() { this.x = this.y = 0; this.put = { t: -9, x: 0, y: 0 }; this.lately = []; this.last = -9; }
  /** Is this movement real? `t` in seconds, the window's size in the same units as the movement. */
  real(t: number, dx: number, dy: number, width: number, height: number): boolean {
    if (!dx && !dy) { if (this.x || this.y) this.put = { t, x: this.x, y: this.y }; this.x = this.y = 0; return true; }
    const size = Math.hypot(dx, dy), far = Math.abs(dx) > width * 0.35 || Math.abs(dy) > height * 0.35, like = (x: number, y: number) => Math.hypot(dx - x, dy - y) < 8;
    // the same journey over again, just before or just after the cursor is put back
    if (far && (like(this.x, this.y) || (t - this.put.t < 0.05 && like(this.put.x, this.put.y)))) return false;
    // in case a put back went unseen: a leap that nothing before it was leading up to. After a late frame a lot is handed over at once, and that is real
    this.lately = this.lately.filter((m) => t - m.t < 0.1); const since = t - this.last, speed = size / clamp(since, 0.016, 0.25), before = Math.max(2500, ...this.lately.map((m) => m.speed));
    if (far && since < 0.025 && speed > before * 3) return false;
    this.lately.push({ t, speed }); this.last = t; this.x += dx; this.y += dy; return true;
  }
}
