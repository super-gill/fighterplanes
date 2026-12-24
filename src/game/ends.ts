/** How an aircraft ended, in words that follow "it". What ended it comes from the sim. */
import type { Lost } from '../sim/fate';

const ENDS: Record<string, string> = {
  wrecked: 'flew into the ground', smashed: 'smashed to pieces', crew: 'pilot killed', bled: 'pilot bled to death', sunk: 'went into the sea', fire: 'on fire',
  tail: 'lost its tail', wing: 'lost a wing', elevators: 'lost its elevators', engine: 'engine dead',
};
export const ended = (by: Lost | '') => (by ? ENDS[by] ?? `lost its ${by}` : '');
