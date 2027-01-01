/**
 * The sea, as far as something floating on it can tell: a sum of long crested waves, and how much a hull of some size answers to each of them.
 *
 * Heave and pitch are the closed form expressions of Jensen, Mansour and Olsen (Ocean Engineering 31, 2004), which need no more than length, beam, draught,
 * fullness, speed and heading, and which they checked against model tests. Roll is the usual single equation with the slope of the wave as what drives it.
 */
import { dice } from './math';
import { G } from './air';

/** One train of waves, or the sea a wind raises. `to`: the way it runs, radians, 0 along x and positive towards z. */
export interface Train { /** significant height, m */ high: number; /** s between crests where there is most of it */ period: number; to: number; /** how far single waves stray from that way, radians, standard deviation */ spread: number }
export interface Sea { trains: Train[]; seed: number }
/** What floats, by its size under water. Lengths in m. */
export interface Hull {
  long: number; beam: number; deep: number;
  /** share of the box of that size it fills */
  full: number;
  /** s it takes to roll over and back, and the share of critical damping in that */
  rolls: number; damping: number;
}
/** What one wave does to it: how often, and how far it moves, with its phase. Heave in m, angles in radians. */
interface Answer { rate: number; phase: number; heave: number; pitch: number; roll: number; lag: number }
export interface Sway { heave: number; pitch: number; roll: number; /** the same per second */ dHeave: number; dPitch: number; dRoll: number }

/** What the wind raises once it has blown long enough over enough water (Pierson and Moskowitz, 1964), from its speed 10 m up. */
export const raised = (wind: number, to: number): Train => ({ high: 0.0246 * wind * wind, period: 0.785 * wind, to, spread: 0.45 });

const EACH = 18;
/** `heading` and `speed` are those of the hull. */
export function answers(hull: Hull, sea: Sea, heading: number, speed: number): Answer[] {
  const random = dice(sea.seed), out: Answer[] = [], { long: L, deep: T } = hull, B = hull.beam * hull.full, Fn = speed / Math.sqrt(G * L);
  for (const t of sea.trains) {
    if (t.high <= 0) continue; const top = 2 * Math.PI / t.period, from = 0.6 * top, step = (2.4 - 0.6) * top / EACH;
    for (let i = 0; i < EACH; i++) {
      // somewhere in each slice, so that the whole never repeats
      const w = from + (i + random()) * step, mid = from + (i + 0.5) * step, S = 5 / 16 * t.high ** 2 * top ** 4 / mid ** 5 * Math.exp(-1.25 * (top / mid) ** 4), a = Math.sqrt(2 * S * step);
      const way = t.to - heading + t.spread * (random() + random() + random() - 1.5) * 2, c = Math.cos(way), s = Math.sin(way), phase = random() * 2 * Math.PI;
      const k = w * w / G, met = 1 - Fn * Math.sqrt(k * L) * c, al = Math.max(0.05, Math.abs(met)), ke = Math.max(1e-6, Math.abs(k * c)), u = ke * L / 2;
      const A = 2 * Math.sin(Math.min(Math.PI / 2, k * B * al * al / 2)) * Math.exp(-k * T * al * al), f = Math.hypot(1 - k * T, A * A / (k * B * al ** 3)), share = Math.exp(-ke * T) * f;
      const eta = 1 / Math.hypot(1 - 2 * k * T * al * al, A * A / (k * B * al * al));
      const heave = eta * share * Math.sin(u) / u, pitch = eta * share * 24 / ((ke * L) ** 2 * L) * (Math.sin(u) - u * Math.cos(u)) * Math.sign(c);
      // the slope of the water across it, averaged over its width and draught
      const rate = w * met, r = Math.abs(rate) * hull.rolls / (2 * Math.PI), half = Math.max(1e-6, k * Math.abs(s) * hull.beam / 2), slope = k * s * Math.sin(half) / half * Math.exp(-k * T / 2);
      out.push({ rate, phase, heave: a * heave, pitch: a * pitch, roll: -a * slope / Math.hypot(1 - r * r, 2 * hull.damping * r), lag: Math.atan2(2 * hull.damping * r, 1 - r * r) * Math.sign(rate) });
    }
  }
  return out;
}
/** Where all of it together has the hull at a moment. Pitch is positive bow up, roll positive to the right. */
export function sway(list: Answer[], t: number, out: Sway): Sway {
  out.heave = out.pitch = out.roll = out.dHeave = out.dPitch = out.dRoll = 0;
  for (const a of list) {
    const p = a.rate * t + a.phase, s = Math.sin(p), c = Math.cos(p), sr = Math.sin(p - a.lag), cr = Math.cos(p - a.lag);
    out.heave += a.heave * c; out.dHeave -= a.heave * a.rate * s; out.pitch += a.pitch * s; out.dPitch += a.pitch * a.rate * c; out.roll += a.roll * sr; out.dRoll += a.roll * a.rate * cr;
  }
  return out;
}
