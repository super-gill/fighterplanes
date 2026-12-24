/** Helpers that turn drawings (span, chord, twist) into the foil strips the sim wants. */
import { cross, mul, type V3 } from '../sim/math';
import type { Build, Foil, Hinge, Section } from '../sim/parts';

export const DEG = Math.PI / 180, HP = 745.7;

interface Strip { id: string; group: string; at: V3; span: number; chord: number; incidence?: number; up: V3; section: Section; hinges?: Hinge[]; mass: number; hp: number; parent?: string; strength?: number; twist?: number; area?: number; build: Build }
export function strip(s: Strip): Foil {
  const i = s.incidence ?? 0, c = Math.cos(i), n = Math.sin(i);
  const fwd: V3 = [c, n * s.up[1], n * s.up[2]], up: V3 = [-n, c * s.up[1], c * s.up[2]];
  return {
    kind: 'foil', id: s.id, group: s.group, at: s.at, area: s.area ?? s.span * s.chord, chord: s.chord, half: mul(cross(fwd, up), s.span / 2), fwd, up,
    section: s.section, hinges: s.hinges, mass: s.mass, size: [s.chord, 0.1, s.span], hp: s.hp, parent: s.parent, strength: s.strength, twist: s.twist, build: s.build,
  };
}
export interface WingPlan {
  name: string; root: V3; half: number; strips: number; area: number;
  chord(t: number): number; twist(t: number): number; dihedral: number; sweep?(t: number): number;
  section(t: number): Section; hinges(t: number, side: 1 | -1): Hinge[];
  mass: number; hp: number; parent?: string; strength?: number;
  /** twisting moment that breaks it, against how far out, 0 to 1 */
  wring?: number;
  /** how it is put together at the root; booms get smaller towards the tip with the chord */
  build: Build;
  /** level out to here before the dihedral starts, m from the middle */
  flat?: number;
}
/** A pair of wings, cut into strips from root to tip. Each strip hangs on the one inboard of it. */
export function wing(w: WingPlan): Foil[] {
  const out: Foil[] = [], d = w.half / w.strips; let total = 0;
  for (let k = 0; k < w.strips; k++) total += 2 * d * w.chord((k + 0.5) / w.strips);
  const fit = w.area / total;
  for (const side of [1, -1] as const) for (let k = 0; k < w.strips; k++) {
    const t = (k + 0.5) / w.strips, y = t * w.half, chord = w.chord(t) * fit, tag = side > 0 ? 'R' : 'L';
    out.push(strip({
      id: `${w.name} ${tag}${k + 1}`, group: w.name, at: [w.root[0] + (w.sweep?.(t) ?? 0), w.root[1] + Math.max(0, y - (w.flat ?? 0)) * Math.sin(w.dihedral), w.root[2] + side * (Math.min(y, w.flat ?? 0) + Math.max(0, y - (w.flat ?? 0)) * Math.cos(w.dihedral))],
      span: d, chord, incidence: w.twist(t), up: y < (w.flat ?? 0) ? [0, 1, 0] : [0, Math.cos(w.dihedral), -side * Math.sin(w.dihedral)], section: w.section(t), hinges: w.hinges(t, side),
      mass: w.mass * chord * d / w.area, hp: w.hp * (0.55 + 0.45 * chord / w.chord(0)), parent: k ? `${w.name} ${tag}${k}` : w.parent,
      strength: w.strength ? w.strength * Math.pow(1 - (k / w.strips), 1.9) + 2500 : undefined, twist: w.wring ? w.wring * (1 - 0.85 * k / w.strips) : undefined,
      build: { ...w.build, wide: w.build.wide * (0.4 + 0.6 * chord / w.chord(0)), deep: w.build.deep * (0.4 + 0.6 * chord / w.chord(0)) },
    }));
  }
  return out;
}
