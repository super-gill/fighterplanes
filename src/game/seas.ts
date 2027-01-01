/** Weather to try a deck in, and where the ship is. Wind and swell of each are typical of their place on the Beaufort scale; the swell is what moves a ship this size. */
import { raised, type Sea } from '../sim/waves';
import { Platform, type Raft } from '../sim/platform';
import type { World } from '../sim/world';
import { Machine } from '../sim/machine';
import { attitude, type V3 } from '../sim/math';
import type { Blueprint } from '../sim/parts';

export interface Weather { id: string; name: string; /** m/s, 10 m up */ wind: number; swell: [high: number, period: number] }
export const SEAS: readonly Weather[] = [
  { id: 'calm', name: 'Calm', wind: 4, swell: [0.6, 9] },
  { id: 'fresh', name: 'Fresh', wind: 8.5, swell: [2.2, 11] },
  { id: 'rough', name: 'Rough', wind: 13, swell: [4.8, 13] },
];
/** Open water, 66 km of it along her way. She steams into the wind, as fast as it takes to have this much of it over the deck, m/s: 32 knots */
const FROM: [number, number] = [-36000, -56000], OVER = 16.5;
export function sail(w: World, raft: Raft, s: Weather, seed: number): Platform {
  // the swell comes from 35 degrees off the bow, so that she rolls a little too
  const sea: Sea = { trains: [raised(s.wind, Math.PI), { high: s.swell[0], period: s.swell[1], to: Math.PI + 0.6, spread: 0.2 }], seed };
  w.breeze = [-s.wind, 0, 0]; const p = new Platform({ raft, from: FROM, heading: 0, speed: OVER - s.wind, sea, wind: w.breeze }); w.platforms.push(p); return p;
}
/** Standing ready on deck, `back` m from the stern. */
export function spot(ship: Platform, plan: Blueprint, back: number) {
  // on its main wheels and the one behind them, whichever way that tips it
  const legs = plan.parts.filter((p) => p.kind === 'contact' && p.roll !== undefined), main = legs.reduce((a, b) => (b.at[1] < a.at[1] ? b : a)), rear = legs.reduce((a, b) => (b.at[0] < a.at[0] ? b : a)), up = Math.atan2(rear.at[1] - main.at[1], main.at[0] - rear.at[0]);
  const m = new Machine(plan, [0, 0, 0], attitude(0, up)), low = m.place(main.at)[1], top = Math.max(...ship.voyage.raft.solids.filter((s) => s.at[2] === 0).map((s) => s.at[1] + s.size[1] / 2)), at: V3 = [-ship.voyage.raft.solids[0].size[0] / 2 + back, top - low + 0.02, 0];
  return { pos: ship.place(at), q: attitude(ship.voyage.heading, up + ship.sway.pitch, ship.sway.roll), vel: ship.motion(at) };
}
/** `back` m behind the stern and `high` m above the deck, in line with it. */
export function astern(ship: Platform, back: number, high: number, side = 0) {
  const s = ship.voyage.raft.solids[0], h = ship.voyage.heading, d = s.size[0] / 2 + back; return { pos: [ship.pos[0] - Math.cos(h) * d - Math.sin(h) * side, s.at[1] + s.size[1] / 2 + high, ship.pos[2] - Math.sin(h) * d + Math.cos(h) * side] as V3, heading: h };
}
