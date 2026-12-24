/**
 * What is left where something broke. A drawn skin is cut along a ragged line where the sim says it parted, and both sides get what a torn shell shows:
 * curled edges with the paint off, the lining, the next frame in, broken stringers, and the stumps of the spar. Works from the drawing and the plan alone, for any machine.
 */
import * as THREE from 'three';
import type { Cut } from '../sim/machine';
import type { Foil, Part } from '../sim/parts';
import { add, cross, dice, dot, mul, sub, unit, type V3 } from '../sim/math';
import { ink, Shape } from './kit';

const lining = ink(0x4a5040), frame = ink(0x2d312a), bare = ink(0xa7adb0), metal = ink(0x7d8486);
/** how fine the torn edge is cut, m, and how far the metal is curled and stripped of paint behind it */
const FINE = 0.13, CURL = 0.16, INNER = 0.7;
const wave = (x: number) => Math.abs(((x % 1) + 1) % 1 * 2 - 1) * 2 - 1; // a zigzag from -1 to 1

/** The line of one break, the same for everything it runs through. */
export class Rip {
  readonly e1: V3; readonly e2: V3; private k: number[];
  constructor(readonly cut: Cut, readonly part: Part) {
    const w = cut.way, r = dice(cut.seed + 1); this.e1 = part.kind === 'foil' ? part.fwd : unit(cross(w, Math.abs(w[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])); this.e2 = unit(cross(w, this.e1));
    this.k = Array.from({ length: 12 }, r); this.random = r;
  }
  random: () => number;
  /** how far past the plane of the break a point is, and past the ragged line in it */
  past(p: V3) { return dot(sub(p, this.cut.at), this.cut.way); }
  ragged(p: V3) {
    const o = sub(p, this.cut.at), u = dot(o, this.e1), v = dot(o, this.e2), k = this.k;
    return dot(o, this.cut.way) + 0.13 * wave(u * (0.9 + k[0]) + v * 2.3 + k[1]) + 0.08 * wave(u * (2.6 + 2 * k[2]) - v * (3 + 2 * k[3]) + k[4]) + 0.045 * wave(u * (6 + 4 * k[5]) + v * (7 + 3 * k[6]) + k[7]);
  }
  /** how much the metal is turned out (or in) at a point of the edge, m */
  turned(p: V3) { const o = sub(p, this.cut.at), u = dot(o, this.e1), v = dot(o, this.e2), k = this.k; return 0.035 + 0.06 * wave(u * (1.7 + k[8]) + v * 3.1 + k[9]) + 0.03 * wave(u * 5 - v * 4 + k[10]); }
}

/** Cut a skin. `side` 1 is what stays, -1 what goes. `whole` skins also get their insides; paint does not. `at` is where the skin's own origin lies. */
export function rend(skin: Shape, rip: Rip, side: 1 | -1, whole: boolean, at: V3 = [0, 0, 0]) {
  rip.random = dice(rip.cut.seed + (side > 0 ? 7 : 13)); const out = new Shape(), { e1, e2 } = rip, P = skin.pos, k = new THREE.Color(), edge: [V3, V3][] = [], deep = -side * (0.1 + 0.15 * rip.random());
  const s = (p: V3) => rip.ragged(p) * side, box = [Infinity, -Infinity, Infinity, -Infinity], flat = (p: V3) => { const o = sub(p, rip.cut.at); return [dot(o, e1), dot(o, e2)]; };
  const tris: { p: [V3, V3, V3]; c: number }[] = [];
  for (let i = 0; i < P.length; i += 9) {
    const p = [0, 3, 6].map((j): V3 => [P[i + j] + at[0], P[i + j + 1] + at[1], P[i + j + 2] + at[2]]) as [V3, V3, V3]; tris.push({ p, c: i });
    // the outline of the section, for knowing which way is out
    const d = p.map((q) => rip.past(q)); if (Math.min(...d) < 0.25 && Math.max(...d) > -0.25) for (const q of p) { const [u, v] = flat(q); box[0] = Math.min(box[0], u); box[1] = Math.max(box[1], u); box[2] = Math.min(box[2], v); box[3] = Math.max(box[3], v); }
    if (whole) { const x: V3[] = []; for (let j = 0; j < 3; j++) { const a = d[j] - deep, b = d[(j + 1) % 3] - deep; if (a > 0 !== b > 0) x.push(add(p[j], mul(sub(p[(j + 1) % 3], p[j]), a / (a - b)))); } if (x.length === 2) edge.push([x[0], x[1]]); }
  }
  if (box[0] === Infinity) for (const { p } of tris) for (const q of p) { const [u, v] = flat(q); box[0] = Math.min(box[0], u); box[1] = Math.max(box[1], u); box[2] = Math.min(box[2], v); box[3] = Math.max(box[3], v); }
  const mid = [(box[0] + box[1]) / 2, (box[2] + box[3]) / 2], half = [Math.max(0.05, (box[1] - box[0]) / 2), Math.max(0.03, (box[3] - box[2]) / 2)];
  const outward = (p: V3): V3 => { const [u, v] = flat(p); return unit(add(mul(e1, (u - mid[0]) / half[0] ** 2 + 1e-6), mul(e2, (v - mid[1]) / half[1] ** 2 + 1e-6))); };
  const curl = (p: V3, d: number): V3 => (d < -CURL ? p : add(p, mul(outward(p), rip.turned(p) * (1 + d / CURL) ** 2)));
  const lay = (a: V3, b: V3, c: V3, d: number[]) => {
    const q = [curl(a, d[0]), curl(b, d[1]), curl(c, d[2])], worn = whole && Math.min(...d) > -0.1; out.tri(q[0], q[1], q[2], worn ? k.clone().lerp(bare, 0.75) : k);
    if (whole && Math.max(...d) > -INNER) { const r = q.map((p) => add(p, mul(outward(p), -0.012))); out.tri(r[0], r[1], r[2], lining); }
  };
  const split = (a: V3, b: V3, c: V3, left: number, d = [s(a), s(b), s(c)]): void => {
    if (Math.min(...d) > 0.5) return; const L = [dot(sub(a, b), sub(a, b)), dot(sub(b, c), sub(b, c)), dot(sub(c, a), sub(c, a))], long = Math.max(...L);
    const reach = Math.sqrt(long); if (Math.max(...d) < -0.2 - Math.min(0.3, reach)) return lay(a, b, c, d);
    if (reach > FINE && left) { const j = L.indexOf(long), v = [a, b, c], x = v[j], y = v[(j + 1) % 3], z = v[(j + 2) % 3], m = mul(add(x, y), 0.5), dm = s(m), dz = d[(j + 2) % 3]; split(x, m, z, left - 1, [d[j], dm, dz]); return split(m, y, z, left - 1, [dm, d[(j + 1) % 3], dz]); }
    if (Math.min(...d) >= 0) return; if (Math.max(...d) <= 0) return lay(a, b, c, d);
    const v = [a, b, c], poly: V3[] = [], e: number[] = []; for (let j = 0; j < 3; j++) { const n = (j + 1) % 3; if (d[j] <= 0) { poly.push(v[j]); e.push(d[j]); } if (d[j] > 0 !== d[n] > 0) { poly.push(add(v[j], mul(sub(v[n], v[j]), d[j] / (d[j] - d[n])))); e.push(0); } }
    for (let j = 1; j + 1 < poly.length; j++) lay(poly[0], poly[j], poly[j + 1], [e[0], e[j], e[j + 1]]);
  };
  for (const { p, c } of tris) { const w = rip.cut.way, d0 = side * -dot(rip.cut.at, w), d = p.map((q) => side * (q[0] * w[0] + q[1] * w[1] + q[2] * w[2]) + d0); if (Math.min(...d) > 0.3) continue; k.setRGB(skin.col[c], skin.col[c + 1], skin.col[c + 2]); if (Math.max(...d) < -INNER - 0.3) { out.tri(p[0], p[1], p[2], k); continue; } split(p[0], p[1], p[2], 14); }
  if (whole && edge.length > 5) {
    const c = mul(edge.reduce((a, [p, q]) => add(a, add(p, q)), [0, 0, 0] as V3), 0.5 / edge.length), shrink = (p: V3) => add(c, mul(sub(p, c), 0.95));
    for (const [a, b] of edge) out.tri(c, shrink(a), shrink(b), frame);
    // stringers: thin strips that ran along the skin, snapped off at all lengths
    const way = mul(rip.cut.way, side), rods = Math.min(9, 3 + Math.floor(edge.length / 4)); for (let n = 0; n < rods; n++) { const p = shrink(shrink(edge[Math.floor((n + rip.random()) / rods * edge.length) % edge.length][0])); rod(out, p, way, 0.18 + 0.3 * rip.random(), 0.012, 0.012, e1, e2, rip.random); }
    if (rip.part.kind === 'foil' && side > 0) spar(out, rip.part, rip, way, deep);
  }
  if (at[0] || at[1] || at[2]) for (let i = 0; i < out.pos.length; i++) out.pos[i] -= at[i % 3];
  return out;
}
/** a bar with a snapped, bent end */
function rod(to: Shape, from: V3, way: V3, long: number, a: number, b: number, x: V3, y: V3, random: () => number) {
  const bend = (f: number) => add(mul(x, (random() - 0.5) * f), mul(y, (random() - 0.5) * f)), mid = add(from, add(mul(way, long * 0.65), bend(0.02))), end = add(mid, add(mul(way, long * 0.35), bend(0.12)));
  const ring = (p: V3, k: number) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => add(p, add(mul(x, i * a * k), mul(y, j * b * k)))); to.tube([ring(from, 1), ring(mid, 1), ring(end, 0.45)], metal, undefined, bare);
}
/** the two booms of a foil's spar and what is left of the web between them */
function spar(to: Shape, f: Foil, rip: Rip, way: V3, deep: number) {
  const b = f.build, h = f.chord * b.thick * 0.36, o = add(add(rip.cut.at, mul(f.fwd, (0.25 - b.web) * f.chord)), mul(way, deep)), r = rip.random, long = [0.25 + 0.3 * r(), 0.25 + 0.3 * r()];
  [1, -1].forEach((s, i) => rod(to, add(o, mul(f.up, s * h)), way, long[i], b.wide / 2, b.deep / 2, f.fwd, f.up, r));
  const top = add(o, mul(f.up, h)), low = add(o, mul(f.up, -h)), p = [0, 0.3, 0.55, 0.8, 1].map((k, i) => add(add(low, mul(sub(top, low), k)), mul(way, i % 2 ? 0.1 + 0.1 * r() : 0.2 + 0.12 * r()))); to.fan([low, ...p, top], metal);
}

/** Many skins laid together, fast enough to be done between two pictures: each is turned to plain numbers once. */
export class Heap {
  private static flat = new WeakMap<Shape, [Float32Array, Float32Array]>();
  private parts: { s: Shape; at?: V3; how?: THREE.Matrix4 }[] = [];
  add(s: Shape, at?: V3, how?: THREE.Matrix4) { if (s.pos.length) this.parts.push({ s, at, how }); }
  get size() { return this.parts.length; }
  /** `flat` skins are shaded by their faces and need no normals. Laid about `centre`, or about the middle of it all if that is to be found */
  geometry(flat: boolean, centre?: V3 | 'find') {
    const g = new THREE.BufferGeometry(), n = this.parts.reduce((a, p) => a + p.s.pos.length, 0), pos = new Float32Array(n), col = new Float32Array(n), v = new THREE.Vector3(), lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; let o = 0;
    for (const { s, at, how } of this.parts) {
      let f = Heap.flat.get(s); if (!f) Heap.flat.set(s, f = [new Float32Array(s.pos), new Float32Array(s.col)]); pos.set(f[0], o); col.set(f[1], o); const end = o + s.pos.length;
      if (at) for (let i = o; i < end; i += 3) { pos[i] += at[0]; pos[i + 1] += at[1]; pos[i + 2] += at[2]; }
      if (how) for (let i = o; i < end; i += 3) v.fromArray(pos, i).applyMatrix4(how).toArray(pos, i);
      o = end;
    }
    let c: V3 = [0, 0, 0], across = 0; if (centre === 'find') { for (let i = 0; i < n; i += 3) for (let k = 0; k < 3; k++) { const q = pos[i + k]; if (q < lo[k]) lo[k] = q; if (q > hi[k]) hi[k] = q; } c = lo.map((q, k) => (q + hi[k]) / 2) as V3; across = Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]); } else if (centre) c = centre;
    if (centre) for (let i = 0; i < n; i += 3) { pos[i] -= c[0]; pos[i + 1] -= c[1]; pos[i + 2] -= c[2]; }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); if (!flat) g.computeVertexNormals(); return { g, c, across };
  }
}

/** Pieces that have come away: they fall, slow down and tumble until they reach the ground. */
export class Loose {
  readonly group = new THREE.Group(); private all: { o: THREE.Object3D; p: V3; v: V3; axis: THREE.Vector3; rate: number; turn: THREE.Quaternion; age: number; fall: number }[] = [];
  /** speed at which air holds a sheet of torn metal up, m/s: estimates, a light surface falls slower than half a wing */
  drop(o: THREE.Object3D, p: V3, v: V3, turn: THREE.Quaternion, size: number) {
    if (this.all.length >= 60) this.end(this.all.shift()!); const j = () => Math.random() - 0.5, axis = new THREE.Vector3(j(), j(), j() + 0.3).normalize();
    this.group.add(o); this.all.push({ o, p: [...p], v: [v[0] + 6 * j(), v[1] + 6 * j(), v[2] + 6 * j()], axis, rate: (3 + 8 * Math.random()) / Math.sqrt(Math.max(0.5, size)), turn, age: 0, fall: 18 + 12 * Math.sqrt(size) });
  }
  private end(k: Loose['all'][number]) { this.group.remove(k.o); k.o.traverse((x) => { if (x instanceof THREE.Mesh) x.geometry.dispose(); }); }
  clear() { for (const k of this.all) this.end(k); this.all.length = 0; }
  update(eye: V3, dt: number, ground: (x: number, z: number) => number) {
    const q = new THREE.Quaternion(); let n = 0;
    for (const k of this.all) {
      k.age += dt; if (k.age > 25 || (k.p[1] < 1000 && k.p[1] < ground(k.p[0], k.p[2]))) { this.end(k); continue; } this.all[n++] = k;
      const sp = Math.hypot(...k.v), slow = 1 / (1 + 9.8 * sp / (k.fall * k.fall) * dt); k.v = [k.v[0] * slow, k.v[1] * slow - 9.8 * dt, k.v[2] * slow]; k.p = add(k.p, mul(k.v, dt));
      k.o.position.set(k.p[0] - eye[0], k.p[1] - eye[1], k.p[2] - eye[2]); k.o.quaternion.copy(k.turn).premultiply(q.setFromAxisAngle(k.axis, k.rate * k.age));
    }
    this.all.length = n;
  }
}
