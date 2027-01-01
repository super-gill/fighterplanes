/**
 * A hook for trying a deck with an aircraft that never had one. It is a STAND-IN, not part of any of these aircraft, and only fitted in the carrier situations.
 *
 * Modelled on the Seafire's, which was a Spitfire with a hook: 6 ft long, damped by oil, under the rear body, and good for 10,500 lb from March 1943
 * (armouredcarriers.com). That holds the Spitfire to about 1.4 g. For the others the same arm is made to bear 2.5 times the weight, an estimate for a stronger one.
 * The force that presses it down, its damping and its bounce are estimates.
 */
import type { Blueprint, Hook, Lump } from '../sim/parts';

export const SEAFIRE = 10500 * 4.448;
/** A plan that has a hook of its own is left as it is. `bears`: pull it is made to work at, N; left out, 2.5 times the weight */
export function hooked(plan: Blueprint, bears?: number): Blueprint {
  const rear = plan.parts.find((p): p is Lump => p.kind === 'lump' && p.id === 'rear body'); if (!rear || plan.parts.some((p) => p.kind === 'hook')) return plan;
  const z = rear.zone!, weight = plan.parts.reduce((n, p) => n + (p.mass ?? 0) + (p.kind === 'lump' && p.store ? plan.stores.filter((s) => s.id === p.store).reduce((k, s) => k + s.amount * s.unitMass, 0) : 0), 0);
  const hook: Hook = { kind: 'hook', id: 'arrester hook', at: [z.at[0] + z.size[0] / 2 - 0.5, z.at[1] - z.size[1] / 2, 0], mass: 12, length: 1.83, swing: [0.02, 1.0], on: 'arrester', press: 220, damp: 45, bounce: 0.25, limit: bears ?? 2.5 * 9.81 * weight, parent: 'rear body' };
  // after the other parts, so that they keep their places
  return { ...plan, parts: [...plan.parts, hook], actuators: [...plan.actuators, { id: 'arrester', input: 'arrester', rate: 1.5 }] };
}
