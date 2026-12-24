/**
 * Whether a machine is finished. What it cannot do without is in its plan (`needs`); how to tell that it has lost it is the same for all of them.
 * This gives the name of what was lost. What to say about it is for others to choose.
 */
import type { Machine } from './machine';
import type { Need } from './parts';

/** the ones that need no plan; any other name is that of a `Need`. `wrecked` is by hitting the ground, `smashed` by running into another machine */
export type Lost = 'wrecked' | 'smashed' | 'crew' | 'bled' | 'sunk' | 'fire' | (string & {});

function missing(m: Machine, n: Need) {
  if (n.parts.some((id) => { const i = m.index[id]; return i !== undefined && !!(n.off ? m.gone : m.dead)[i]; })) return true;
  return !!n.hinges && m.foils.filter((f) => f.hinges.some((h) => h.hinge.on === n.hinges!.on && !h.off)).length < n.hinges.least;
}
/** the part of the crew that died, if anybody has: `bled` when a wound had already all but emptied them and nothing else was hit that kills */
function killed(m: Machine): Lost | '' {
  const lost = m.lumps.filter((p) => p.brain && m.dead[m.index[p.id]]); if (!lost.length) return '';
  return lost.length === 1 && m.supplies.some((k) => k.part.vital?.part === lost[0].id && k.left / k.part.full < k.part.vital.below * 1.04) ? 'bled' : 'crew';
}
/** Past saving, and what did it, or nothing. */
export function finished(m: Machine): Lost | '' {
  return m.rammed ? 'smashed' : m.wrecked ? 'wrecked' : killed(m) || (m.plan.needs?.find((n) => n.final && missing(m, n))?.id ?? (m.pos[1] < -3 ? 'sunk' : ''));
}
/** Past saving, or still going but not for long. */
export function failing(m: Machine): Lost | '' {
  return finished(m) || (m.fires.some((f) => f > 0.5) ? 'fire' : m.plan.needs?.find((n) => !n.final && missing(m, n))?.id ?? '');
}
