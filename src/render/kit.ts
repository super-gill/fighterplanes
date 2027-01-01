/** Tools for drawing an aircraft from the numbers of its drawings: skins, bodies from frames, wings from an outline, paint draped over them. */
import * as THREE from 'three';
import type { V3 } from '../sim/math';
import type { Rotor } from '../sim/parts';

export type Tri = [V3, V3, V3];
export type P2 = [number, number];
export const ink = (hex: number) => new THREE.Color(hex);

/** A heap of coloured triangles. */
export class Shape {
  pos: number[] = []; col: number[] = [];
  tri(a: V3, b: V3, c: V3, k: THREE.Color) { this.pos.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) this.col.push(k.r, k.g, k.b); }
  quad(a: V3, b: V3, c: V3, d: V3, k: THREE.Color) { this.tri(a, b, c, k); this.tri(a, c, d, k); }
  /** a quad painted in two colours, cut in straight lines where `field` crosses zero */
  patchy(q: [V3, V3, V3, V3], field: (p: V3) => number, over: THREE.Color, under: THREE.Color) {
    const mix = (a: V3, b: V3, f: number): V3 => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f], mid = mix(mix(q[0], q[1], 0.5), mix(q[2], q[3], 0.5), 0.5), fs = q.map(field), fm = field(mid);
    if (fs.every((f) => f > 0 === fm > 0)) return this.quad(...q, fm > 0 ? over : under);
    for (let i = 0; i < 4; i++) {
      const v = [q[i], q[(i + 1) % 4], mid], f = [fs[i], fs[(i + 1) % 4], fm], lone = [0, 1, 2].find((j) => f[j] > 0 !== f[(j + 1) % 3] > 0 && f[j] > 0 !== f[(j + 2) % 3] > 0);
      if (lone === undefined) { this.tri(v[0], v[1], v[2], fm > 0 ? over : under); continue; }
      const [a, b, c] = [0, 1, 2].map((j) => v[(lone + j) % 3]), [fa, fb, fc] = [0, 1, 2].map((j) => f[(lone + j) % 3]), ab = mix(a, b, fa / (fa - fb)), ac = mix(a, c, fa / (fa - fc)), [one, two] = fa > 0 ? [over, under] : [under, over];
      this.tri(a, ab, ac, one); this.tri(ab, b, c, two); this.tri(ab, c, ac, two);
    }
  }
  /** closed outline as a fan round its first point */
  fan(p: V3[], k: THREE.Color) { for (let i = 1; i + 1 < p.length; i++) this.tri(p[0], p[i], p[i + 1], k); }
  /** skin between outlines with the same number of points, closed all the way round, with an optional lid on each end */
  tube(rings: V3[][], k: THREE.Color | ((ring: number, side: number) => THREE.Color), first?: THREE.Color, last?: THREE.Color) {
    for (let i = 0; i + 1 < rings.length; i++) for (let j = 0, n = rings[i].length; j < n; j++) this.quad(rings[i][j], rings[i + 1][j], rings[i + 1][(j + 1) % n], rings[i][(j + 1) % n], typeof k === 'function' ? k(i, j) : k);
    if (first) this.fan(rings[0], first); if (last) this.fan(rings[rings.length - 1], last);
  }
  add(o: Shape, at: V3 = [0, 0, 0]) { for (let i = 0; i < o.pos.length; i++) this.pos.push(o.pos[i] + at[i % 3]); for (const c of o.col) this.col.push(c); }
  get size() { return this.pos.length / 9; }
  geometry() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3)); g.computeVertexNormals(); return g; }
}

/** A part of the drawing that turns on a hinge with one of the machine's actuators. */
export interface Hinged { act: string; at: V3; axis: V3; up: number; down: number; /** side the surface lifts towards when its angle is positive */ lift: V3; /** turned further by a second actuator, which goes from 0 to 1 */ also?: { act: string; angle: number } }
/** One piece of the drawing. `id` is the part of the machine it goes with: when that breaks off, so does this. Hinged pieces are drawn round their hinge. */
export interface Piece { id?: string; skin: Shape; paint?: Shape; hinge?: Hinged; slide?: Slide; /** not drawn for whoever sits inside: the cockpit has its own (cockpit.ts) */ outside?: boolean }
/** A part the air itself pulls out, such as an automatic slat: it moves `by` as the angle of attack at a flying surface goes from one value to the other. */
export interface Slide { foil: string; from: number; to: number; by: V3 }
export interface Leg { id: string; at: V3; skin: Shape; /** turn that lays the leg in its well, as axis and angle */ axis: V3; angle: number }
export interface Kit {
  pieces: Piece[]; glass: Shape; legs: Leg[];
  airscrew: { id: string; at: V3; spinner: Shape; blades: Shape; radius: number };
}

/** Straight lines through a table of [where, value]. */
export function along(t: readonly (readonly [number, number])[], x: number) {
  const s = t[0][0] < t[t.length - 1][0] ? 1 : -1; if ((x - t[0][0]) * s <= 0) return t[0][1];
  for (let i = 1; i < t.length; i++) if ((x - t[i][0]) * s <= 0) return t[i - 1][1] + (t[i][1] - t[i - 1][1]) * (x - t[i - 1][0]) / (t[i][0] - t[i - 1][0]);
  return t[t.length - 1][1];
}

/** Half thickness of a NACA four digit section, in chords, at a fraction k of the chord. */
export const naca = (k: number, thick: number) => 5 * thick * (0.2969 * Math.sqrt(k) - 0.126 * k - 0.3516 * k * k + 0.2843 * k ** 3 - 0.1036 * k ** 4);
/** Height of its camber line. */
export const camber = (k: number, m: number, p: number) => (k < p ? m / p ** 2 * (2 * p * k - k * k) : m / (1 - p) ** 2 * (1 - 2 * p + 2 * p * k - k * k));

/** Lay flat paint over a skin: each patch (a convex outline in two of the axes) is cut to the triangles under it and lifted clear by `off`. */
export function drape(on: Shape, patches: { p: P2[]; k: THREE.Color }[], under: Tri[], axes: [number, number], off: V3) {
  const third = 3 - axes[0] - axes[1];
  for (const t of under) {
    const q = t.map((v) => [v[axes[0]], v[axes[1]]] as P2), area = (q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) - (q[2][0] - q[0][0]) * (q[1][1] - q[0][1]); if (Math.abs(area) < 1e-7) continue;
    for (const { p, k } of patches) {
      let cut = p;
      for (let e = 0; e < 3 && cut.length; e++) {
        const a = q[e], b = q[(e + 1) % 3], s = Math.sign(area), side = (v: P2) => s * ((b[0] - a[0]) * (v[1] - a[1]) - (b[1] - a[1]) * (v[0] - a[0])), next: P2[] = [];
        for (let i = 0; i < cut.length; i++) { const u = cut[i], v = cut[(i + 1) % cut.length], du = side(u), dv = side(v); if (du >= 0) next.push(u); if (du * dv < 0) { const f = du / (du - dv); next.push([u[0] + (v[0] - u[0]) * f, u[1] + (v[1] - u[1]) * f]); } }
        cut = next;
      }
      if (cut.length < 3) continue;
      on.fan(cut.map((v) => {
        const w1 = ((v[0] - q[0][0]) * (q[2][1] - q[0][1]) - (q[2][0] - q[0][0]) * (v[1] - q[0][1])) / area, w2 = ((q[1][0] - q[0][0]) * (v[1] - q[0][1]) - (v[0] - q[0][0]) * (q[1][1] - q[0][1])) / area, o: V3 = [0, 0, 0];
        o[axes[0]] = v[0]; o[axes[1]] = v[1]; o[third] = t[0][third] + w1 * (t[1][third] - t[0][third]) + w2 * (t[2][third] - t[0][third]);
        return [o[0] + off[0], o[1] + off[1], o[2] + off[2]] as V3;
      }), k);
    }
  }
}
/** Rings of paint round a point, from the outside in: [radius, colour]. */
export function roundel(at: P2, rings: [number, THREE.Color][], n = 20) {
  const out: { p: P2[]; k: THREE.Color }[] = [], on = (r: number, i: number): P2 => [at[0] + r * Math.cos(i / n * Math.PI * 2), at[1] + r * Math.sin(i / n * Math.PI * 2)];
  rings.forEach(([r, k], j) => { const inner = rings[j + 1]?.[0]; if (inner === undefined) out.push({ p: Array.from({ length: n }, (_, i) => on(r, i)), k }); else for (let i = 0; i < n; i++) out.push({ p: [on(r, i), on(r, i + 1), on(inner, i + 1), on(inner, i)], k }); });
  return out;
}

/** A box round a point: sizes along x, y and z. */
export function crate(s: Shape, [x, y, z]: V3, [a, b, c]: V3, k: THREE.Color, end = k) {
  const r = (e: number): V3[] => [[x + e * a / 2, y - b / 2, z - c / 2], [x + e * a / 2, y + b / 2, z - c / 2], [x + e * a / 2, y + b / 2, z + c / 2], [x + e * a / 2, y - b / 2, z + c / 2]]; s.tube([r(1), r(-1)], k, end, end);
}
/** A round bar through points, each with its own thickness, closed at both ends. */
export function rod(s: Shape, path: V3[], r: number | number[], k: THREE.Color, n = 8, end = k) {
  const v = path.map((p) => new THREE.Vector3(...p)), way = v.map((_, i) => v[Math.min(i + 1, v.length - 1)].clone().sub(v[Math.max(i - 1, 0)]).normalize()), side = new THREE.Vector3(...(Math.abs(way[0].y) > 0.9 ? [1, 0, 0] : [0, 1, 0]) as V3);
  const rings = v.map((p, i) => { const a = side.addScaledVector(way[i], -side.dot(way[i])).normalize().clone(), b = way[i].clone().cross(a), q = typeof r === 'number' ? r : r[i]; return Array.from({ length: n }, (_, j): V3 => { const t = j / n * Math.PI * 2; return p.clone().addScaledVector(a, q * Math.cos(t)).addScaledVector(b, q * Math.sin(t)).toArray() as V3; }); });
  s.tube(rings, k, end, end);
}

/** A wheel lying across z. */
export function disc(s: Shape, at: V3, r: number, w: number, tyre: THREE.Color, hub: THREE.Color) {
  const ring = (z: number, q: number): V3[] => Array.from({ length: 14 }, (_, i) => [at[0] + q * Math.cos(i / 7 * Math.PI), at[1] + q * Math.sin(i / 7 * Math.PI), at[2] + z]);
  s.tube([ring(-w * 0.52, r * 0.52), ring(-w / 2, r * 0.86), ring(-w * 0.25, r), ring(w * 0.25, r), ring(w / 2, r * 0.86), ring(w * 0.52, r * 0.52)], tyre, hub, hub);
}
/** The turn that takes one pair of directions at right angles to another. */
export function fold(from: [V3, V3], to: [V3, V3]): { axis: V3; angle: number } {
  const frame = ([a, b]: [V3, V3]) => { const x = new THREE.Vector3(...a), y = new THREE.Vector3(...b); return new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y)); };
  const q = new THREE.Quaternion().setFromRotationMatrix(frame(to).multiply(frame(from).transpose()));
  if (q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w); const n = Math.sqrt(1 - q.w * q.w);
  return { axis: [q.x / n, q.y / n, q.z / n], angle: 2 * Math.acos(q.w) };
}
/** Blades with the chord and twist the sim flies them with, set at a cruising pitch. */
export function propeller(to: Shape, r: Rotor, pitch: number, colour: THREE.Color, tip: THREE.Color) {
  const rows: [number, number, number][] = [[0.14, 0.11, 24 * Math.PI / 180], ...r.blade.map(([f, c, t]): [number, number, number] => [f, c, t]), [1, 0.05, r.blade[r.blade.length - 1][2]]];
  for (let n = 0; n < r.blades; n++) {
    const turn = n / r.blades * Math.PI * 2, c = Math.cos(turn), s = Math.sin(turn), sect = ([f, ch, t]: [number, number, number]): V3[] => { const p = pitch + t, y = f * r.radius, thick = 0.02 * (1.3 - f); return ([[0.45, 0], [0, thick], [-0.55, 0], [0, -thick]] as P2[]).map(([u, v]): V3 => { const x = u * ch * Math.sin(p) + v * Math.cos(p), z = u * ch * Math.cos(p) - v * Math.sin(p); return [x, y * c - z * s, y * s + z * c]; }); };
    to.tube(rows.map(sect), (i) => (i >= rows.length - 2 ? tip : colour));
  }
}
