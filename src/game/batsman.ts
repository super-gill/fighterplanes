/**
 * The man with the bats at the stern, in words: what he makes of an approach, one call at a time, the one that matters most first.
 * He sees height, line-up and how close the aircraft is to hanging on its airscrew, as the real one did, and how fast it sinks, and has no figures.
 * The band he accepts is an estimate: a path that comes down about 1 m for every 8 towards the ship, down to some 5 m over the stern.
 */
import type { Machine } from '../sim/machine';
import type { Platform } from '../sim/platform';
import { DECK } from '../vehicles/essex';

/** `word`: what he would shout, for the ear */
export interface Call { text: string; word: string; bad: boolean }
/** where the wheels should meet the deck, among the wires, and the slope of the way there: at the usual closing speed some 3 m/s, as in trials of the Seafire F.47 (600 ft a minute) */
const SPOT = -85, SLOPE = 1 / 8;
/** s: he calls where it will be, not where it is, since what the pilot does takes this long to show */
const AHEAD = 2.5;
/**
 * m/s faster than the slope asks that he calls out, and m/s towards the deck that he will not let onto it. A Spitfire's legs were designed for 7 ft/s (2.1 m/s) and a Corsair's
 * for 12 (3.7), as quoted by enthusiasts, no document seen; raising the nose at the cut takes off up to half of it. Both are estimates.
 */
const SINKS = 1.6, TOO_HARD = 5;
/** `most`: angle of attack where the wing gives the most lift. `down`: how far the wheels hang below the middle of the machine. `off`: what shuts the throttle */
export function call(m: Machine, ship: Platform, most: number, down: number, off: string): Call | null {
  // he judges by the horizon, not by a deck that tilts: along and across her way, and up from where the deck lies on average
  const h = ship.voyage.heading, fx = Math.cos(h), fz = Math.sin(h), dx = m.pos[0] - ship.pos[0], dz = m.pos[2] - ship.pos[2], along = dx * fx + dz * fz, side = dz * fx - dx * fz;
  const d = SPOT - along, v = m.R[0] * fx + m.R[6] * fz, high = m.pos[1] - DECK.top - down; if (m.touching || d < 15 || d > 1500 || v < 0.7 || Math.abs(side) > 60 + d * 0.3 || high > 250) return null;
  const say = (text: string, word: string, bad = false): Call => ({ text: `Batsman: ${text}`, word, bad });
  const close = Math.max(5, (m.vel[0] - ship.vel[0]) * fx + (m.vel[2] - ship.vel[2]) * fz), now = high - d * SLOPE, sink = -m.vel[1], steep = sink - close * SLOPE, err = now - AHEAD * steep, room = 1.3 + 0.03 * d, left = d - (SPOT - DECK.stern), lean = m.alpha / most;
  const near = left < 130, up = (k: string) => m.inputs[k] < 0.5 || (near && m.actuator(k) < 0.95);
  // over the stern itself what counts is where the deck is now
  const over = m.pos[1] - ship.place([DECK.stern, DECK.top, 0])[1] - down;
  const away = () => say('WAVE OFF. Full throttle and go round', 'Wave off! Wave off!', true);
  if (up('gear')) return near ? away() : say('WHEELS are up (G)', 'Wheels!', true); if (up('arrester')) return say('HOOK is up (H)', 'Hook!', true); if (m.inputs.flaps < 0.5) return say('FLAPS are up (F)', 'Flaps!', true);
  if (near && left > 0 && (over < 1 || (left < 60 && (high > d * SLOPE + 5 || Math.abs(side) > 9 || (left < 45 && sink > TOO_HARD))))) return away();
  if (left < 14) return Math.abs(side) < 9 && high < 13 && sink < TOO_HARD ? say(`CUT. Throttle off (${off}), hold the nose up`, 'Cut!') : away();
  if (lean > 0.85) return say('TOO SLOW, more throttle', 'Too slow. More power', true);
  if (steep > SINKS && now < room && d < 700) return say('SINKING too fast, more throttle', 'Sinking! More power', true);
  if (err < -room) return say('LOW, more throttle', 'Low. More power', err < -2 * room);
  if (Math.abs(side) > 3 + 0.065 * d) return side > 0 ? say('come LEFT', 'Come left') : say('come RIGHT', 'Come right');
  if (err > 1.3 * room && now > 0) return lean < 0.2 ? say('HIGH and FAST, throttle right back', 'High and fast') : say('HIGH, less throttle', 'High');
  if (lean < 0.2) return say('FAST, nose up and less throttle', 'Fast');
  return say('good, keep that', 'Good');
}
/** A wave off and a cut are both final: he does not change his mind about either, and whoever has cut has nothing left to go round with. `had` is his last call of this approach. */
export const settled = (had: Call | null, now: Call | null) => (had && now && /WAVE|CUT/.test(had.text) ? had : now);
