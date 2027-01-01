/**
 * USS Essex as she was in 1943, a short hull ship of her class. Lengths in m from the middle of the ship at the waterline.
 *
 * Published: 820 ft long and 93 ft wide at the waterline, 28 ft 5 in deep at 36,220 tons (war damage report 56, on her sister Franklin, gives beam, depth and weight),
 * deck 53 ft above the water (Caltech's page on the class), deck about 860 ft by 96, 33 knots, 16 wires aft with Mark 4 gear (the same page; three to six more at the
 * bow, for landing over it, are left out). Gear of that mark was rated at 10,000 lb at 60 knots (Historic American Engineering Record, USS Hornet).
 * Estimated: where exactly the wires lie and how high (they ran "nearly to the aft edge of the island", held "several inches" up), how far the gear pays out,
 * the size of the island, and the period of roll: 14 s is what Jensen's formula gives for her beam with a metacentric height of 2 m, itself a guess.
 * The air behind her is that of MIL-F-8785C's carrier, a later and larger one, as quoted in arXiv 2411.05449 and 1901.07951; how far it reaches to the sides and up is an estimate.
 */
import type { Cable, Raft, Solid } from '../sim/platform';

export const DECK = { top: 53 * 0.3048, long: 262, wide: 96 * 0.3048, stern: -131 };
/** half the distance between the sheaves, where the wire furthest aft lies, and from one to the next: estimates */
const HALF = 12, FIRST = -113, EVERY = 5.5, WIRES = 16;
/** kg and m/s the gear is rated at, and the m it is taken to stop that in: an estimate, about 1.8 g of steady pull and 2.7 in the first jerk. Mark 5 gear, later, ran out 100 ft */
const RATED = 10000 * 0.4536, AT = 60 * 0.5144, STOPS = 30;
const paid = 2 * (Math.hypot(STOPS, HALF) - HALF);

const solids: Solid[] = [
  { id: 'deck', at: [0, DECK.top - 1, 0], size: [DECK.long, 2, DECK.wide] },
  { id: 'hull', at: [-20, 3.1, 0], size: [210, 22, 28.3] }, { id: 'bow', at: [97, 3.1, 0], size: [24, 22, 18] }, { id: 'stem', at: [116, 3.1, 0], size: [14, 22, 7] },
  { id: 'sponson', at: [0, DECK.top - 2, 17], size: [52, 3.5, 6] },
  { id: 'island', at: [2, DECK.top + 5.5, 16], size: [40, 11, 7] }, { id: 'bridge', at: [10, DECK.top + 13, 16], size: [14, 5, 6] }, { id: 'funnel', at: [-6, DECK.top + 14, 16.5], size: [13, 7, 5] },
];
export const essex: Raft = {
  name: 'USS Essex', solids,
  hull: { long: 820 * 0.3048, beam: 93 * 0.3048, deep: 8.66, full: 0.586, rolls: 14, damping: 0.07 },
  cables: Array.from({ length: WIRES }, (_, i): Cable => ({ id: `wire ${i + 1}`, a: [FIRST + EVERY * i, DECK.top, -HALF], b: [FIRST + EVERY * i, DECK.top, HALF], high: 0.1 })),
  // one inch wire breaks at about 40 tons; stretch for some 150 m of it, what has to get moving, and how soon the oil and the sheaves calm the jerk of that are estimates, and they decide how far the pull goes above the steady one
  brake: { pull: RATED * AT * AT / 2 / paid, mass: RATED, runs: 75, bears: 360000, back: 1500, stiff: 1.1e5, moves: 400, damping: 0.3 },
  // going down by a tenth of the wind over the deck at the ship, and slightly up half a mile behind her
  wake: { at: [0, DECK.top, 0], from: -DECK.stern, lift: [[0, -0.1], [770, 0], [914, 0.019], [1150, 0]], beat: { along: [2.22, 0.00295], up: [4.98, 0.0059], drift: 0.85 }, wide: 30, high: 30 },
};
