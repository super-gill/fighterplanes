/** The situations on the menu: who is there, and where, how high and how fast each side starts. */
import type { V3 } from '../sim/math';

/** Where one side starts. `x`: m along the line both start on. `high`: m above the sea. `fast`: m/s true. `way`: heading, 0 is up the line and PI back down it */
export interface Start { x: number; high: number; fast: number; way: number }
export interface Scene {
  id: string; name: string; note: string; friends: number; foes: number; mine: Start; theirs: Start;
  /** starts standing on the runway, with the enemy over their own field */
  ground?: boolean;
  /** m at which the other side first sees anybody; they fly straight on until then. Left out: from the start */
  sees?: number;
  /** a carrier under way: starts standing on its deck, or behind it on the way in. There is weather to choose */
  ship?: 'deck' | 'astern';
  /** nobody to fight: starting height and speed are the player's to choose, and climb, turn and roll are measured */
  range?: boolean;
}
/** head on at one height, `gap` m apart */
const meet = (high: number, fast = 125, gap = 4200) => ({ mine: { x: 0, high, fast, way: 0 }, theirs: { x: gap, high, fast, way: Math.PI } });
/** One side above and behind the other. 1,500 m of height is worth about 170 m/s on its own, so whoever dives arrives well over 550 km/h indicated: fast enough to feel the ailerons stiffen */
const above: Start = { x: 0, high: 5000, fast: 150, way: 0 }, below: Start = { x: 3000, high: 3500, fast: 125, way: 0 };
export const SCENES: readonly Scene[] = [
  { id: 'duel', name: 'Duel', note: 'One against one, head on at 2,500 m', friends: 0, foes: 1, ...meet(2500) },
  // 165 m/s is about what all four hold level up there without using full power; 125 would be close to the stall in any turn
  { id: 'high', name: 'High altitude duel', note: 'One against one, head on at 8,000 m in thin air', friends: 0, foes: 1, ...meet(8000, 165, 6000) },
  { id: 'bounce', name: 'Bounce', note: 'You are 1,500 m above and behind an enemy who has not seen you', friends: 0, foes: 1, mine: above, theirs: below, sees: 1000 },
  { id: 'bounced', name: 'Bounced', note: 'The other way round: the enemy dives on you from behind', friends: 0, foes: 1, mine: below, theirs: { ...above, x: 1500 } },
  { id: 'four', name: 'Four against four', note: 'Three wingmen, four enemies', friends: 3, foes: 4, ...meet(3000) },
  { id: 'big', name: 'Sixteen against sixteen', note: '32 aircraft, every one on the full flight model', friends: 15, foes: 16, ...meet(3500) },
  { id: 'range', name: 'Test range', note: 'Nobody else about. Measures climb, turn and roll, to compare aircraft', friends: 0, foes: 0, ...meet(2000), range: true },
  { id: 'deck', name: 'Carrier take off', note: 'From the deck of a ship under way, with a hook fitted for trying it', friends: 0, foes: 0, ...meet(0, 0), ship: 'deck' },
  { id: 'trap', name: 'Carrier landing', note: 'On the way in, with wheels, flaps and hook down', friends: 0, foes: 0, ...meet(0, 0), ship: 'astern' },
  { id: 'free', name: 'Free flight', note: 'Nobody else about', friends: 0, foes: 0, ...meet(1500) },
  { id: 'runway', name: 'Take off', note: 'From the runway, with an enemy field 16 km away', friends: 0, foes: 2, ...meet(1800, 125, 14000), ground: true },
];
/** Where number `i` of a side goes, 0 being the leader: to the left and right in turn, each pair further back. */
export function place(s: Start, i: number, z = 0): V3 {
  const n = Math.ceil(i / 2) * (i % 2 ? 1 : -1); return [s.x - Math.cos(s.way) * Math.abs(n) * 35, s.high + (i % 3) * 25, z + n * 75];
}
