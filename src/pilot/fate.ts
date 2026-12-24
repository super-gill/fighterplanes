/** Whether an aircraft is finished, and what finished it. */
import type { Machine } from '../sim/machine';

const lost = (m: Machine, id: string) => { const i = m.index[id]; return i !== undefined && !!m.gone[i]; };
const out = (m: Machine, id: string) => { const i = m.index[id]; return i !== undefined && !!m.dead[i]; };
/** Nobody can save it: how it ended, in words that follow "it", or nothing. */
export function doomed(m: Machine): string {
  if (!m.foils.length) return m.brainless ? 'lost its driver' : '';
  if (out(m, 'pilot') || out(m, "pilot's head")) return (m.supply('blood')?.left ?? 5) < 2.6 && !out(m, "pilot's head") ? 'pilot bled to death' : 'pilot killed';
  if (lost(m, 'rear body')) return 'lost its tail';
  for (const s of ['R', 'L']) if (lost(m, `wing ${s}5`)) return 'lost a wing';
  return m.pos[1] < -3 ? 'went into the sea' : '';
}
/** Still in the air, but time to get out: what a sensible pilot would jump for. */
export function hopeless(m: Machine): string {
  const d = doomed(m); if (d || !m.foils.length) return d;
  const fire = Math.max(...m.fires); if (fire > 0.5) return 'on fire';
  if (['elevator cables', 'elevator rods'].some((id) => out(m, id)) || m.foils.filter((f) => f.hinges.some((h) => h.hinge.on === 'elevator' && !h.off)).length < 3) return 'lost its elevators';
  if (out(m, 'engine') || lost(m, 'airscrew')) return 'engine dead';
  return '';
}
