/**
 * The man with the bats at the stern, in words: what he makes of an approach, one call at a time, the one that matters most first.
 * He sees height, line-up and how close the aircraft is to hanging on its airscrew, as the real one did, and has no figures.
 * The band he accepts is an estimate: a path that comes down about 1 m for every 8 towards the ship, down to some 5 m over the stern.
 */
import type { Machine } from '../sim/machine';
import type { Platform } from '../sim/platform';
import { DECK } from '../vehicles/essex';

export interface Call { text: string; bad: boolean }
/** where the wheels should meet the deck, among the wires, and the slope of the way there */
const SPOT = -85, SLOPE = 1 / 8;
/** s: he calls where it will be, not where it is, since what the pilot does takes this long to show */
const AHEAD = 2.5;
/** `most`: angle of attack where the wing gives the most lift. `down`: how far the wheels hang below the middle of the machine. `off`: what shuts the throttle */
export function call(m: Machine, ship: Platform, most: number, down: number, off: string): Call | null {
  const q = ship.local(m.pos), d = SPOT - q[0], v = m.R[0] * ship.R[0] + m.R[6] * ship.R[6]; if (m.touching || d < 15 || d > 1500 || v < 0.7 || Math.abs(q[2]) > 60 + d * 0.3 || q[1] > 250) return null;
  const say = (text: string, bad = false): Call => ({ text: `Batsman: ${text}`, bad }), high = q[1] - DECK.top - down, close = Math.max(5, (m.vel[0] - ship.vel[0]) * ship.R[0] + (m.vel[2] - ship.vel[2]) * ship.R[6]),
    err = high - d * SLOPE + AHEAD * (m.vel[1] + close * SLOPE), room = 1.3 + 0.03 * d, left = d - (SPOT - DECK.stern), lean = m.alpha / most;
  if (m.actuator('gear') < 0.95) return say('WHEELS are up (G)', true); if (m.inputs.arrester < 0.5) return say('HOOK is up (H)', true);
  if (left < 130 && left > 0 && (high < 1 || (left < 60 && (high > d * SLOPE + 5 || Math.abs(q[2]) > 9)))) return say('WAVE OFF. Full throttle and go round', true);
  if (left < 14) return Math.abs(q[2]) < 9 && high < 13 ? say(`CUT. Throttle off (${off}), hold the nose up`) : say('WAVE OFF. Full throttle and go round', true);
  if (lean > 0.85) return say('TOO SLOW, more throttle', true); if (err < -room) return say('LOW, more throttle', err < -2 * room);
  if (Math.abs(q[2]) > 3 + 0.065 * d) return say(q[2] > 0 ? 'come LEFT' : 'come RIGHT'); if (err > 1.3 * room) return say(lean < 0.2 ? 'HIGH and FAST, throttle right back' : 'HIGH, less throttle'); if (lean < 0.2) return say('FAST, nose up and less throttle');
  return say('good, keep that');
}
