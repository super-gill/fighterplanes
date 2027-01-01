/** Somebody who can land on a ship and take off from one, for trying decks without a player. Hands on the same controls, through the same instructor. */
import { World, RATE } from '../src/sim/world';
import { Machine } from '../src/sim/machine';
import { attitude, clamp, unit, sub, len } from '../src/sim/math';
import type { Platform } from '../src/sim/platform';
import type { Blueprint } from '../src/sim/parts';
import { Instructor } from '../src/pilot/instructor';
import { sail, SEAS, type Weather } from '../src/game/seas';
import { essex, DECK } from '../src/vehicles/essex';
import { land } from '../src/game/land';
import { astern, spot } from '../src/game/seas';
export { SEAS, DECK };

export interface Out { w: World; m: Machine; ship: Platform; events: string[]; caught: string; fast: number; sink: number; g: number; run: number; still: number; snapped: boolean }
/** Come in at `ias` to touch down `aim` m from the middle of the ship, and stop. `hook` false: leave it up */
export function come(plan: Blueprint, sea: Weather, ias: number, o: { seed?: number; aim?: number; side?: number; sink?: number; hook?: boolean; low?: number; log?: boolean; secs?: number; high?: number; each?: (m: Machine, ship: Platform) => void } = {}): Out {
  const w = new World(land, o.seed ?? 1), ship = sail(w, essex, sea, o.seed ?? 1), at = astern(ship, 900, o.high ?? 75), m = new Machine(plan, at.pos, attitude(0, 0.06), [ias + 1.25 * w.breeze[0], 0, 0]); w.machines.push(m); m.running(0.8, 85);
  for (const k of ['gear', 'flaps', 'arrester']) m.preset(k, k === 'arrester' && o.hook === false ? 0 : 1); m.inputs.throttle = 0.4; m.settle(); const hands = new Instructor(m), out: Out = { w, m, ship, events: [], caught: '', fast: 0, sink: 0, g: 0, run: 0, still: 1e9, snapped: false }; let sum = 0.4, lean = m.alpha, cut = false, down = 0, from = 0;
  for (let i = 0; i < RATE * (o.secs ?? 60); i++) {
    const q = ship.local(m.pos), v = sub(m.vel, ship.vel);
    if (i % 4 === 0) {
      const d = (o.aim ?? -85) - q[0], h = m.pos[1] - DECK.top - 1.7 + (o.low ?? 0), close = Math.max(5, v[0]), want = clamp(-(o.sink ?? 2.6) + 0.5 * ((o.sink ?? 2.6) * d / close - h), -6, 2), e = ias - m.ias;
      sum = clamp(sum + e * 0.02 / 60 * 4, 0, 1); if (q[0] > DECK.stern - 4) cut = true; m.inputs.throttle = cut ? 0 : clamp(sum + e * 0.12 - 0.05 * m.vel[1] + 0.05 * want, 0, 1);
      lean += (m.alpha - lean) * 0.02; const a = Math.atan2(want, m.speed) + lean + 0.02 * (want - m.vel[1]), z = clamp(((o.side ?? 0) - q[2]) * 0.01 - v[2] * 0.03, -0.2, 0.2); hands.fly(4 / RATE, m.touching ? unit([1, 0.15, z]) : unit([1, Math.tan(cut ? Math.max(a, m.alpha) : a), z]), { pitch: 0, roll: 0, yaw: 0 });
      if (o.log && i % 120 === 0) console.log(w.time.toFixed(1), 'd', d.toFixed(0), 'h', h.toFixed(1), 'z', q[2].toFixed(1), 'ias', m.ias.toFixed(1), 'vy', m.vel[1].toFixed(1), 'thr', m.inputs.throttle.toFixed(2), 'al', (m.alpha * 57.3).toFixed(1), 'close', v[0].toFixed(1), 'pitch', (Math.asin(m.R[3]) * 57.3).toFixed(1), m.touching ? 'T' : '', 'bank', (Math.asin(-m.R[5])*57.3).toFixed(0), 'in', m.inputs.roll.toFixed(2), m.inputs.yaw.toFixed(2), 'b', (m.beta*57.3).toFixed(0), 'hook', (m.hooks[0]?.force / 1000).toFixed(0), out.caught);
    }
    if (i % 24 === 0) o.each?.(m, ship);
    w.step(); if (m.touching && !down) { down = w.time; out.sink = -(m.vel[1] - ship.motion(q)[1]); }
    if (out.caught) out.still = Math.min(out.still, len(v)); if (out.caught) out.g = Math.max(out.g, -m.load[0]); 
    for (const e of w.events) { if (e.type === 'catch') { out.caught = e.cable; out.fast = e.fast; from = q[0]; } if (e.type === 'snap') out.snapped = true; if (e.type !== 'scrape') out.events.push(`${w.time.toFixed(1)} ${e.type}${'part' in e ? ' ' + e.part.id : ''}`); } w.events.length = 0;
    if (out.caught) out.run = Math.max(out.run, q[0] - from); if (!m.awake || m.pos[1] < 3 || (out.caught && Math.abs(v[0]) < 0.3 && w.time > down + 4)) break;
  }
  return out;
}
/** Full throttle from a spot `back` m from the stern. */
export function go(plan: Blueprint, sea: Weather, back: number, o: { seed?: number; flaps?: number; log?: boolean } = {}) {
  const w = new World(land, o.seed ?? 1), ship = sail(w, essex, sea, o.seed ?? 1), s = spot(ship, plan, back), m = new Machine(plan, s.pos, s.q, s.vel); w.machines.push(m); m.preset('gear', 1); m.preset('flaps', o.flaps ?? 0); const hands = new Instructor(m); let off = 0, low = 1e9, side = 0, drift = 0;
  const sat = ship.local(m.pos)[0];
  for (let i = 0; i < RATE * 40; i++) {
    const q = ship.local(m.pos), t = w.time; if (i % 4 === 0) { m.inputs.throttle = clamp((t - 5) / 1.4, 0, 1.1); hands.fly(4 / RATE, unit([1, off ? 0.1 : m.ias > 36 ? 0.16 : 0.03, clamp(-q[2] * 0.01, -0.1, 0.1)]), { pitch: 0, roll: 0, yaw: 0 }); if (t < 7) m.inputs.brakeL = m.inputs.brakeR = 1; if (off && m.pos[1] > 25) m.inputs.gear = 0; }
    w.step(); w.events.length = 0; if (t < 5) drift = Math.max(drift, Math.abs(q[0] - sat)); if (o.log && i % 120 === 0) console.log(t.toFixed(1), 'x', q[0].toFixed(0), 'y', (q[1] - DECK.top).toFixed(1), 'z', q[2].toFixed(1), 'ias', m.ias.toFixed(1), 'pitch', (Math.asin(m.R[3]) * 57.3).toFixed(1), m.touching ? 'T' : ''); if (!m.touching && t > 7 && !off) off = q[0]; if (m.touching && off) off = 0; if (!off) side = Math.max(side, Math.abs(q[2])); low = Math.min(low, m.pos[1]); if (!m.awake) break;
  }
  return { w, m, ship, off: off ? off - DECK.stern - back : 0, low, side, drift };
}
