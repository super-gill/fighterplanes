/** Draws a carrier of the Essex class as she was in 1943, in simple shapes: what is solid is where the sim has it. Details of the island, the guns and the markings are drawn from memory of photographs, not measured. */
import * as THREE from 'three';
import { Shape, ink } from './kit';
import { DECK } from '../vehicles/essex';
import { spin, type Quat, type V3 } from '../sim/math';
import type { Platform } from '../sim/platform';

const SIDE = ink(0x4f5f70), DARK = ink(0x3a4756), TOP = ink(0x39495a), LINE = ink(0xaeb8ba), METAL = ink(0x77838c), HOLE = ink(0x20272e);
const stuff = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide }), paint = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
const rope = new THREE.MeshLambertMaterial({ color: 0x15181b }), foam = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }), stick = new THREE.BoxGeometry(1, 1, 1);

function box(s: Shape, at: V3, size: V3, side = SIDE, top = side) {
  const [x, y, z] = at, [a, b, c] = [size[0] / 2, size[1] / 2, size[2] / 2], p = (i: number, j: number, k: number): V3 => [x + a * i, y + b * j, z + c * k];
  s.quad(p(-1, 1, -1), p(-1, 1, 1), p(1, 1, 1), p(1, 1, -1), top); s.quad(p(-1, -1, -1), p(1, -1, -1), p(1, -1, 1), p(-1, -1, 1), DARK);
  s.quad(p(-1, -1, -1), p(-1, 1, -1), p(1, 1, -1), p(1, -1, -1), side); s.quad(p(-1, -1, 1), p(1, -1, 1), p(1, 1, 1), p(-1, 1, 1), side);
  s.quad(p(-1, -1, -1), p(-1, -1, 1), p(-1, 1, 1), p(-1, 1, -1), side); s.quad(p(1, -1, -1), p(1, 1, -1), p(1, 1, 1), p(1, -1, 1), side);
}
/** rings across the hull: where, half width at the waterline and at the hangar deck */
const RINGS: [number, number, number][] = [[-126, 5, 11], [-118, 10, 13], [-95, 13.2, 14], [-50, 14.1, 14.1], [40, 14.1, 14.1], [75, 11, 13], [100, 6, 9.5], [116, 2.2, 5.5], [125, 0.3, 1.2]];
let made: { ship: THREE.BufferGeometry; marks: THREE.BufferGeometry; wake: THREE.BufferGeometry } | undefined;
function make() {
  const s = new Shape(), m = new Shape(), t = DECK.top, w = DECK.wide / 2, a = DECK.stern, b = -DECK.stern;
  s.tube(RINGS.map(([x, low, up]): V3[] => [[x, -6, -low * 0.8], [x, 1, -low], [x, 8, -up], [x, 8, up], [x, 1, low], [x, -6, low * 0.8]]), (_, j) => (j === 2 ? DARK : SIDE), SIDE, SIDE);
  // hangar: open sides, set in under the deck
  box(s, [-8, 11.1, 0], [212, 6.3, 25], SIDE); for (let x = -98; x < 90; x += 22) for (const z of [-12.6, 12.6]) box(s, [x, 11, z], [13, 4, 0.2], HOLE);
  // the deck, rounded down at both ends as far as the eye goes
  box(s, [0, t - 0.5, 0], [DECK.long, 1, DECK.wide], DARK, TOP); for (const [x, z] of [[-112, 9], [-112, -9], [113, 7], [113, -7], [104, 0]] as const) box(s, [x, 11, z], [0.7, 9, 0.7], METAL);
  box(s, [0, t - 0.75, 17.3], [52, 1.5, 5.4], DARK, TOP); box(s, [8, t - 0.4, -18], [18, 0.8, 9], DARK, TOP); // the sponson of the island, and the lift at the port edge
  // gun galleries along both sides, a step below the deck
  for (const x of [-105, -82, -60, 45, 68, 92]) for (const z of [-1, 1]) { box(s, [x, t - 2.4, z * (w + 1.4)], [17, 0.5, 3.2], DARK); for (const d of [-6, -2, 2, 6]) { box(s, [x + d, t - 1.6, z * (w + 1.6)], [0.5, 1.3, 0.5], METAL); box(s, [x + d, t - 0.9, z * (w + 2.6)], [0.18, 0.18, 2], METAL); } }
  // island, funnel, bridge, masts, and the twin guns before and behind it
  box(s, [2, t + 2.75, 16], [40, 5.5, 7]); box(s, [3, t + 7, 16], [30, 3.4, 6.4]); box(s, [4, t + 9.8, 16], [24, 2.4, 6]); box(s, [10, t + 12, 16], [14, 2.6, 6]); box(s, [10, t + 14.4, 16], [9, 2.2, 4.6]); box(s, [15.2, t + 12.4, 16], [3, 1, 6.2], HOLE);
  box(s, [-6, t + 13, 16.5], [13, 9, 4.8], SIDE, HOLE); box(s, [2.5, t + 21, 16], [0.7, 14, 0.7], DARK); box(s, [2.5, t + 24, 16], [0.4, 0.4, 7], DARK); box(s, [2.5, t + 27.5, 16], [3.2, 1.8, 0.3], DARK); box(s, [11, t + 17, 16], [1.2, 3, 4], METAL);
  for (const x of [-34, -25, 30, 39]) { box(s, [x, t + 1.6, 16.6], [5, 3.2, 4.4], METAL); for (const z of [15.8, 17.3]) box(s, [x + (x < 0 ? -4 : 4), t + 2.4, z], [4.5, 0.28, 0.28], DARK); } box(s, [-30, t - 0.75, 16.6], [18, 1.5, 4.6], DARK, TOP); box(s, [34, t - 0.75, 16.6], [18, 1.5, 4.6], DARK, TOP);
  const flat = (x0: number, x1: number, z0: number, z1: number, k = LINE) => m.quad([x0, t, z0], [x0, t, z1], [x1, t, z1], [x1, t, z0], k);
  // markings: broken lines down the middle and along both sides, a solid one across each end, the lifts, and her number
  for (let x = a + 8; x < b - 12; x += 9) { flat(x, x + 5, -0.15, 0.15); flat(x, x + 5, -11.3, -11); flat(x, x + 5, 11, 11.3); } flat(a + 1.5, a + 2.1, -w, w); flat(b - 2.1, b - 1.5, -w, w);
  for (const x of [-62, 72]) { flat(x - 7.3, x + 7.3, -6.8, -6.65, DARK); flat(x - 7.3, x + 7.3, 6.65, 6.8, DARK); flat(x - 7.4, x - 7.25, -6.8, 6.8, DARK); flat(x + 7.25, x + 7.4, -6.8, 6.8, DARK); }
  for (let x = a + 6; x < b - 2; x += 6.1) flat(x, x + 0.12, -w, w, DARK);
  const nine = (x: number, d: 1 | -1) => { const q = (u0: number, u1: number, v0: number, v1: number) => flat(Math.min(x + d * u0, x + d * u1), Math.max(x + d * u0, x + d * u1), Math.min(d * v0, d * v1), Math.max(d * v0, d * v1)); q(0, 1.1, -3, 3); q(0, 10, 1.9, 3); q(5, 6.1, -3, 3); q(8.9, 10, -3, 3); q(5, 10, -3, -1.9); }; nine(a + 5, 1); nine(b - 5, -1);
  // water she has stirred up: what she pushes aside, and a long trail. Brighter near her
  const g = new THREE.BufferGeometry(), p: number[] = [], c: number[] = [], strip = (l: [number, number, number, number][]) => { for (let i = 0; i + 1 < l.length; i++) { const [x0, a0, b0, k0] = l[i], [x1, a1, b1, k1] = l[i + 1], v = (x: number, z: number, k: number) => { p.push(x, 0, z); c.push(0.86, 0.92, 0.94, k); }; v(x0, a0, k0); v(x0, b0, k0); v(x1, b1, k1); v(x0, a0, k0); v(x1, b1, k1); v(x1, a1, k1); } };
  strip([[-120, -9, 9, 1], [-260, -15, 15, 0.6], [-600, -22, 22, 0.28], [-1600, -34, 34, 0]]); for (const z of [1, -1]) strip([[124, 0, z * 1.5, 1], [95, z * 7, z * 13, 0.9], [30, z * 14, z * 22, 0.5], [-120, z * 12, z * 30, 0.25], [-420, z * 55, z * 75, 0]]);
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 4));
  return made = { ship: s.geometry(), marks: m.geometry(), wake: g };
}

export class Ship {
  readonly root = new THREE.Group(); readonly wake: THREE.Mesh; private ropes: [THREE.Mesh, THREE.Mesh][] = [];
  constructor(readonly p: Platform) {
    const g = made ?? make(), hull = new THREE.Mesh(g.ship, stuff), marks = new THREE.Mesh(g.marks, paint); hull.castShadow = hull.receiveShadow = marks.receiveShadow = true; this.root.add(hull, marks);
    foam.side = THREE.DoubleSide; this.wake = new THREE.Mesh(g.wake, foam); this.wake.rotation.y = -p.voyage.heading;
    for (const _ of p.cables) { void _; const two: [THREE.Mesh, THREE.Mesh] = [new THREE.Mesh(stick, rope), new THREE.Mesh(stick, rope)]; this.root.add(...two); this.ropes.push(two); }
  }
  private lay(o: THREE.Mesh, a: V3, b: V3) { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length(); o.visible = l > 0.01; if (!o.visible) return; o.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.multiplyScalar(1 / l)); o.scale.set(0.06, 0.04, l); }
  update(eye: V3, ahead: number) {
    const { p } = this, q: Quat = [...p.q]; spin(q, p.omega, ahead); this.root.position.set(p.pos[0] + p.vel[0] * ahead - eye[0], p.pos[1] + p.vel[1] * ahead - eye[1], p.pos[2] + p.vel[2] * ahead - eye[2]); this.root.quaternion.set(...q);
    this.wake.position.set(this.root.position.x, 0.25 - eye[1], this.root.position.z); const near = this.root.position.length() < 1500;
    p.cables.forEach((c, i) => {
      const [u, v] = this.ropes[i], { a, b } = c.plan; if (!near || c.broken) { u.visible = v.visible = false; return; } if (c.at) { this.lay(u, a, c.at); this.lay(v, c.at, b); return; }
      if (c.out > 0.1) { const half = Math.hypot(...[0, 1, 2].map((k) => b[k] - a[k])) / 2, x = a[0] + Math.sqrt((half + c.out / 2) ** 2 - half ** 2), mid: V3 = [x, a[1] - 0.05, (a[2] + b[2]) / 2]; this.lay(u, a, mid); this.lay(v, mid, b); return; } // on its way back, drawn as if something light held its middle
      this.lay(u, a, b); v.visible = false;
    });
  }
}
