/**
 * Holes in the skin, put where the path of each round meets the drawn surface: small dark ones for bullets, and for shells a ragged gap with the frames showing
 * inside it and tongues of metal bent out all round.
 * Bullet holes are drawn about six times life size, as wide as the paint they chip off, or nobody would see them. A shell's is as big as the skin the sim takes away.
 */
import * as THREE from 'three';
import type { Machine } from '../sim/machine';
import { add, cross, dot, mul, sub, unit, type V3 } from '../sim/math';
import type { Kit } from './kit';

const MOST = 90, EDGE = 11, VERTS = EDGE * 9 + 12; // each hole: a dark middle, and a scraped rim and a tongue of metal a side; two frames across it
const stuff = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 });

/** where a line meets a piece: every crossing, with the normal there */
function meets(pos: number[], a: V3, d: V3, out: { t: number; n: V3; piece: number }[], piece: number) {
  for (let i = 0; i < pos.length; i += 9) {
    const ax = pos[i], ay = pos[i + 1], az = pos[i + 2], e1: V3 = [pos[i + 3] - ax, pos[i + 4] - ay, pos[i + 5] - az], e2: V3 = [pos[i + 6] - ax, pos[i + 7] - ay, pos[i + 8] - az];
    const p = cross(d, e2), k = dot(e1, p); if (Math.abs(k) < 1e-9) continue;
    const s: V3 = [a[0] - ax, a[1] - ay, a[2] - az], u = dot(s, p) / k; if (u < 0 || u > 1) continue; const q = cross(s, e1), v = dot(d, q) / k; if (v < 0 || u + v > 1) continue;
    const t = dot(e2, q) / k; if (t > 0) out.push({ t, n: unit(cross(e1, e2)), piece });
  }
}
export class Holes {
  private geometry = new THREE.BufferGeometry(); private pos = new Float32Array(MOST * VERTS * 3); private col = new Float32Array(MOST * VERTS * 3); private owner: number[] = []; private next = 0; private mesh: THREE.Mesh; private hidden = new Set<number>(); /** where they would be if nothing had bent, and what each was cut in */ private base = new Float32Array(MOST * VERTS * 3); private how: (i: number) => THREE.Matrix4 | undefined = () => undefined;
  private pieces: { index: number; pos: number[] }[];
  constructor(parent: THREE.Object3D, kit: Kit, m: Machine) {
    this.pieces = kit.pieces.filter((p) => !p.hinge && !p.slide).map((p) => ({ index: p.id === undefined ? -1 : m.index[p.id] ?? -1, pos: p.skin.pos }));
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); this.geometry.setAttribute('color', new THREE.BufferAttribute(this.col, 3)); this.geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(MOST * VERTS * 3), 3));
    this.mesh = new THREE.Mesh(this.geometry, stuff); this.mesh.frustumCulled = false; parent.add(this.mesh); this.m = m;
  }
  private m: Machine;
  add(at: V3, way: V3, bore: number, blast: number) {
    const a = sub(at, mul(way, 2.5)), found: { t: number; n: V3; piece: number }[] = []; this.pieces.forEach((p, i) => { if (p.index < 0 || !this.m.gone[p.index]) meets(p.pos, a, way, found, i); });
    found.sort((x, y) => x.t - y.t); const one = found[0]; if (!one) return; const r = blast ? Math.sqrt(0.0045 * blast / Math.PI) : bore * 0.003; this.mark(add(a, mul(way, one.t)), one, way, r, blast > 0);
    // solid shot comes out on the far side as well, a little larger
    const far = !blast && found.find((x) => x.t > one.t + 0.05 && x.t < one.t + 1.2); if (far) this.mark(add(a, mul(way, far.t)), far, way, r * 1.4, false);
  }
  private mark(p: V3, on: { n: V3; piece: number }, way: V3, r: number, torn: boolean) {
    const k = this.next++ % MOST, n = dot(on.n, way) > 0 && !torn ? on.n : dot(on.n, way) > 0 ? mul(on.n, -1) : on.n, x = unit(cross(n, Math.abs(n[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), y = cross(n, x), P = this.base, C = this.col, N = this.geometry.attributes.normal.array as Float32Array; let o = k * VERTS * 3; P.fill(0, o, o + VERTS * 3);
    // a sheet tears along its rows of rivets and between them, so the gap is long one way and has corners
    const turn = Math.random() * 6, lie = Math.random() * 3, long = torn ? 1 + 0.6 * Math.random() : 1, rough = Array.from({ length: EDGE }, () => (torn ? (Math.random() < 0.35 ? 1.15 + 0.5 * Math.random() : 0.5 + 0.45 * Math.random()) : 0.9 + 0.2 * Math.random()));
    const spot = (u: number, v: number, lift: number): V3 => { const c = Math.cos(lie), s = Math.sin(lie), a = (u * c + v * s) * long, b = (v * c - u * s) / long; return add(p, add(add(mul(x, a * c - b * s), mul(y, a * s + b * c)), mul(n, lift))); }, ring = (i: number, f: number, lift: number): V3 => { const j = i % EDGE, q = turn + j / EDGE * Math.PI * 2, s = r * rough[j] * f; return spot(Math.cos(q) * s, Math.sin(q) * s, lift); };
    const tri = (a: V3, b: V3, c: V3, shade: number) => { for (const v of [a, b, c]) { P.set(v, o); C.set([shade, shade, shade * 0.95], o); N.set(n, o); o += 3; } };
    for (let i = 0; i < EDGE; i++) {
      tri(add(p, mul(n, 0.012)), ring(i, 1, 0.012), ring(i + 1, 1, 0.012), 0.02);
      const f = torn ? 1.12 + 0.2 * Math.random() : 1.3; tri(ring(i, 1, 0.014), ring(i, f, 0.011), ring(i + 1, f, 0.011), torn ? 0.42 : 0.7);
      if (!torn) tri(ring(i, 1, 0.016), ring(i + 1, f, 0.011), ring(i + 1, 1, 0.016), 0.62);
      else { const a = ring(i, 1, 0.013), b = ring(i + 1, 1, 0.013), m = mul(add(a, b), 0.5), out = 0.5 * Math.random(), tip = add(add(m, mul(sub(m, p), out)), mul(n, Math.min(0.12, r * (0.15 + 0.75 * Math.random())))); tri(a, b, tip, 0.22 + 0.3 * Math.random()); }
    }
    if (torn) for (const v of [-0.3 + 0.2 * Math.random(), 0.25 + 0.2 * Math.random()]) { const w = 0.05 * r + 0.004, a = spot(-0.6 * r, v * r - w, 0.0135), b = spot(0.6 * r, v * r - w, 0.0135), c = spot(0.6 * r, v * r + w, 0.0135), d = spot(-0.6 * r, v * r + w, 0.0135); tri(a, b, c, 0.1); tri(a, c, d, 0.1); }
    this.owner[k] = this.pieces[on.piece].index; this.hidden.delete(k); this.lay(k); this.geometry.setDrawRange(0, Math.min(this.next, MOST) * VERTS); for (const a of ['position', 'color', 'normal']) this.geometry.attributes[a].needsUpdate = true;
  }
  /** put a hole where the skin it is in has gone */
  private lay(k: number) {
    const a = k * VERTS * 3, b = a + VERTS * 3, how = this.how(this.owner[k]), v = new THREE.Vector3(); if (!how) { this.pos.set(this.base.subarray(a, b), a); return; }
    for (let i = a; i < b; i += 3) { v.fromArray(this.base, i).applyMatrix4(how).toArray(this.pos, i); }
  }
  /** something has bent or parted since */
  bend(how: (i: number) => THREE.Matrix4 | undefined) { this.how = how; this.owner.forEach((_, k) => { if (!this.hidden.has(k)) this.lay(k); }); this.geometry.attributes.position.needsUpdate = true; }
  /** Holes go with the skin they are in. */
  update(m: Machine, near: boolean) {
    this.mesh.visible = near;
    this.owner.forEach((i, k) => { if (this.hidden.has(k) || !(i < 0 ? m.cuts.some((c) => m.plan.parts[c.i].kind === 'lump' && dot(sub(this.base.subarray(k * VERTS * 3, k * VERTS * 3 + 3) as unknown as V3, c.at), c.way) > -0.1) : m.gone[i])) return; this.hidden.add(k); this.pos.fill(0, k * VERTS * 3, (k + 1) * VERTS * 3); this.geometry.attributes.position.needsUpdate = true; });
  }
}
