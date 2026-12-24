/**
 * Holes in the skin, put where the path of each round meets the drawn surface: small dark ones for bullets, ragged ones with bent bright edges for shells.
 * Bullet holes are drawn about six times life size, as wide as the paint they chip off,, or nobody would see them. A shell's is as big as the skin the sim takes away.
 */
import * as THREE from 'three';
import type { Machine } from '../sim/machine';
import { add, cross, dot, mul, sub, unit, type V3 } from '../sim/math';
import type { Kit } from './kit';

const MOST = 90, EDGE = 7, VERTS = EDGE * 9; // each hole: a dark middle and a rim of two triangles a side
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
  private geometry = new THREE.BufferGeometry(); private pos = new Float32Array(MOST * VERTS * 3); private col = new Float32Array(MOST * VERTS * 3); private owner: number[] = []; private next = 0; private mesh: THREE.Mesh; private hidden = new Set<number>();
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
    const k = this.next++ % MOST, n = dot(on.n, way) > 0 && !torn ? on.n : dot(on.n, way) > 0 ? mul(on.n, -1) : on.n, x = unit(cross(n, Math.abs(n[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), y = cross(n, x), P = this.pos, C = this.col, N = this.geometry.attributes.normal.array as Float32Array; let o = k * VERTS * 3;
    const turn = Math.random() * 6, rough = Array.from({ length: EDGE }, () => (torn ? 0.65 + 0.7 * Math.random() : 0.9 + 0.2 * Math.random())), ring = (i: number, f: number, lift: number): V3 => { const j = i % EDGE, q = turn + j / EDGE * Math.PI * 2, s = r * rough[j] * f; return add(p, add(add(mul(x, Math.cos(q) * s), mul(y, Math.sin(q) * s)), mul(n, lift))); };
    const tri = (a: V3, b: V3, c: V3, shade: number) => { for (const v of [a, b, c]) { P.set(v, o); C.set([shade, shade, shade], o); N.set(n, o); o += 3; } }, up = torn ? 0.02 : 0.006;
    for (let i = 0; i < EDGE; i++) { tri(add(p, mul(n, 0.012)), ring(i, 1, 0.012), ring(i + 1, 1, 0.012), 0.02); tri(ring(i, 1, up + 0.01), ring(i, 1.3, 0.011), ring(i + 1, 1.3, 0.011), torn ? 0.42 : 0.7); tri(ring(i, 1, up + 0.01), ring(i + 1, 1.3, 0.011), ring(i + 1, 1, up + 0.01), torn ? 0.36 : 0.62); }
    this.owner[k] = this.pieces[on.piece].index; this.hidden.delete(k); this.geometry.setDrawRange(0, Math.min(this.next, MOST) * VERTS); for (const a of ['position', 'color', 'normal']) this.geometry.attributes[a].needsUpdate = true;
  }
  /** Holes go with the skin they are in. */
  update(m: Machine, near: boolean) {
    this.mesh.visible = near;
    this.owner.forEach((i, k) => { if (i < 0 || !m.gone[i] || this.hidden.has(k)) return; this.hidden.add(k); this.pos.fill(0, k * VERTS * 3, (k + 1) * VERTS * 3); this.geometry.attributes.position.needsUpdate = true; });
  }
}
