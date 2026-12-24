/** What the player can hear of the state of the aircraft and of the pilot. Worked out here from what the sim says, made into sound in sound.ts. */
import type { Machine } from '../sim/machine';
import { breakLoad, safeLoad, type Book } from '../vehicles/book';

export interface Cues { /** 0 within what the airframe was built for, just above 0 past it, 1 where it breaks */ creak: number; /** 0 to 1: how loud the breath is now */ breath: number; inward: boolean }
export const QUIET: Cues = { creak: 0, breath: 0, inward: false };
/** share of the breaking load a sound airframe is built to carry: the usual safety factor of 1.5 */
const BUILT = 1 / 1.5;
export function cues(m: Machine, book: Book | undefined): Cues {
  if (m.brainless || !m.awake) return QUIET; const g = m.load[1], flow = m.body?.breath ?? 0; let creak = 0;
  if (book && !m.touching) {
    // the load on the whole aircraft against its design load, or the worst strained part against what is left of it: a holed wing complains sooner
    const safe = safeLoad(book, g, m.mass), most = breakLoad(book, g, m.mass); creak = Math.min(1, Math.max(0, (Math.abs(g) - safe) / (most - safe), (m.strain - BUILT) / (1 - BUILT)));
  }
  // quiet breathing is lost in the noise of the engine: only more than 0.9 litres a second is heard
  return { creak, breath: Math.min(1, Math.max(0, (Math.abs(flow) - 0.9) / 5)) ** 0.7, inward: flow > 0 };
}
