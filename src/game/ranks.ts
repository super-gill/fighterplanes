/**
 * Who flies what: a few who know their trade, and mostly boys a few weeks out of training. Jason, 1 January 2027: "most aircraft would be flown rookie with one or two
 * that are more skilled, wing leaders and such". How far apart they are is our own guess, set by how the AI flies at each skill; no source gives a number.
 * It is data, so that a side or a year can have a mix of its own.
 */
import { clamp } from '../sim/math';

/** One group of aircraft, in the order they fly in: how much better or worse than `average` each place is, and how much that differs from man to man */
export interface Mix { places: readonly number[]; spread: number }
/** Four aircraft in two pairs, as the Germans flew first and the RAF took up during the war: the leader, his wingman, the leader of the second pair, and that wingman */
export const FOUR: Mix = { places: [0.4, -0.25, 0.1, -0.25], spread: 0.05 };
/** which mix each side flies with: both the same so far */
export const MIXES: readonly Mix[] = [FOUR, FOUR];

/** The skill of number `i` of a side. `average` is what the slider says, and what somebody who flies alone has. */
export function skilled(average: number, i: number, of: number, mix: Mix, random: () => number): number {
  if (of < 2) return average;
  return clamp(average + mix.places[i % mix.places.length] + (random() * 2 - 1) * mix.spread, 0.05, 0.95);
}
