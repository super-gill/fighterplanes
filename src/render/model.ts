/**
 * What a machine looks like. Aircraft with a drawing of their own (a Kit, see spitfire.ts) are shown from that, one shared copy for every
 * aircraft of the type. The others make do with a plain body and flying surfaces drawn straight from the blueprint, strip by strip.
 * Either way a strip that breaks off in the sim is the strip that disappears here.
 */
import * as THREE from 'three';
import type { Machine } from '../sim/machine';
import type { Foil } from '../sim/parts';
import { add, mul, spin, type Quat, type V3 } from '../sim/math';
import type { Blueprint } from '../sim/parts';
import { Shape, type Kit, type Hinged } from './kit';
import { spitfire } from './spitfire';

const KITS: Record<string, (plan: Blueprint) => Kit> = { 'Spitfire LF Mk IX': spitfire };

type Ring = [x: number, y: number, halfWidth: number, up: number, down: number];
interface Look {
  rings: Ring[]; upper: [number, number]; lower: number; spinner: number; canopy: [number, number, number, number]; band?: [number, number, number];
  thick: number; mark: 'ring' | 'cross'; wheel: { r: number; inward: boolean }; nose?: number;
}
const LOOKS: Record<string, Look> = {
  'Bf 109 G-6': {
    rings: [[2.5, 0, 0.3, 0.3, 0.3], [2.0, 0, 0.36, 0.38, 0.44], [1.1, 0.02, 0.4, 0.45, 0.6], [0.2, 0.03, 0.41, 0.46, 0.68], [-0.6, 0.04, 0.4, 0.46, 0.62], [-1.5, 0.05, 0.36, 0.5, 0.52], [-2.6, 0.1, 0.28, 0.38, 0.4], [-4.0, 0.17, 0.17, 0.26, 0.28], [-5.0, 0.24, 0.09, 0.17, 0.2], [-5.6, 0.3, 0.03, 0.1, 0.12]],
    upper: [0x6d7680, 0x878f96], lower: 0xa9b6c0, spinner: 0x3b4238, canopy: [-0.7, 0.4, 1.05, 0.34], band: [-3.3, 0.5, 0xd8b23a], thick: 0.13, mark: 'cross', wheel: { r: 0.33, inward: false }, nose: 0xd8b23a,
  },
};
const lin = (hex: number) => new THREE.Color(hex);
const skin = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide });
const glass = new THREE.MeshPhongMaterial({ color: 0x9fc4d4, transparent: true, opacity: 0.45, flatShading: true, shininess: 90, side: THREE.DoubleSide });
const black = new THREE.MeshLambertMaterial({ color: 0x1b1c1e, flatShading: true });
const paint = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
const metal = new THREE.MeshLambertMaterial({ color: 0x8b9094, flatShading: true });
const discStuff = new THREE.MeshBasicMaterial({ color: 0x20241f, transparent: true, opacity: 0.13, side: THREE.DoubleSide, depthWrite: false });
const flat = (c: number) => new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
const inks = { blue: flat(0x25365f), white: flat(0xe6e4da), red: flat(0x9c2c28), yellow: flat(0xd9b03c), black: flat(0x1d1f22) };

const meshOf = (s: Shape, m: THREE.Material = skin) => { const o = new THREE.Mesh(s.geometry(), m); o.castShadow = true; return o; };
const patch = (x: number, z: number) => Math.sin(x * 1.25 + 1.7 * Math.sin(z * 0.8)) + Math.sin(z * 1.1 - x * 0.6 + 2) > 0.15 ? 0 : 1;

/** Attitude a moment after the last tick. Without this a picture that falls between ticks shows a turn in uneven steps. */
export const turned = (m: Machine, ahead: number): Quat => { const q: Quat = [m.q[0], m.q[1], m.q[2], m.q[3]]; spin(q, m.omega as V3, ahead); return q; };

interface Moving { mesh: THREE.Object3D; axis: THREE.Vector3; act: number; up: number; down: number; /** side it lifts towards at a positive angle */ lift: V3 }
/** A kit made ready for the graphics card, shared by every aircraft of its type. */
interface Ready {
  kit: Kit; pieces: { id?: string; hinge?: Hinged; skin: THREE.BufferGeometry; paint?: THREE.BufferGeometry }[];
  /** everything that keeps still in one mesh, for an aircraft with nothing missing, and the same with the hinged parts shut for one far away */
  still: THREE.BufferGeometry; whole: THREE.BufferGeometry; paint: THREE.BufferGeometry; spinner: THREE.BufferGeometry; blades: THREE.BufferGeometry; legs: THREE.BufferGeometry[]; glass: THREE.BufferGeometry; disc: THREE.BufferGeometry;
}
const ready = new Map<string, Ready>();
function prepare(plan: Blueprint): Ready {
  let r = ready.get(plan.name); if (r) return r;
  const kit = KITS[plan.name](plan), still = new Shape(), whole = new Shape(), marks = new Shape();
  for (const p of kit.pieces) { whole.add(p.skin, p.hinge?.at); if (!p.hinge) still.add(p.skin); if (p.paint) marks.add(p.paint); }
  whole.add(kit.airscrew.spinner, kit.airscrew.at);
  r = { kit, pieces: kit.pieces.map((p) => ({ id: p.id, hinge: p.hinge, skin: p.skin.geometry(), paint: p.paint?.geometry() })), still: still.geometry(), whole: whole.geometry(), paint: marks.geometry(), spinner: kit.airscrew.spinner.geometry(), blades: kit.airscrew.blades.geometry(), legs: kit.legs.map((l) => l.skin.geometry()), glass: kit.glass.geometry(), disc: new THREE.CircleGeometry(kit.airscrew.radius, 28) };
  ready.set(plan.name, r); return r;
}
/** Beyond this many metres the moving parts are too small to see and an aircraft is drawn as one piece. */
const FAR = 700;
export class Model {
  readonly root = new THREE.Group();
  private pieces: { index: number; object: THREE.Object3D }[] = []; readonly moving: Moving[] = []; private disc?: THREE.Object3D; private blades?: THREE.Object3D; private legs: THREE.Object3D[] = []; private wheels: { o: THREE.Object3D; i: number; y: number }[] = [];
  private body = new THREE.Group(); private turn = 0;
  private sets?: { whole: THREE.Object3D; still: THREE.Object3D; hinged: THREE.Object3D; parts: THREE.Object3D; near: THREE.Object3D }; private folds: { o: THREE.Object3D; axis: THREE.Vector3; angle: number }[] = []; private broken = false;

  constructor(readonly m: Machine) { this.root.add(this.body); const look = LOOKS[m.plan.name]; if (KITS[m.plan.name]) this.drawn(prepare(m.plan)); else if (look) this.flyer(look); else this.truck(); }

  private piece(id: string, o: THREE.Object3D) { this.body.add(o); const i = this.m.index[id]; if (i !== undefined) this.pieces.push({ index: i, object: o }); }

  private drawn(r: Ready) {
    const put = (to: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, shade = true) => { const o = new THREE.Mesh(g, m); o.castShadow = shade; to.add(o); return o; }, set = () => { const g = new THREE.Group(); this.body.add(g); return g; };
    const s = this.sets = { whole: set(), still: set(), hinged: set(), parts: set(), near: set() };
    put(s.whole, r.whole, skin); put(s.whole, r.paint, paint, false); put(s.still, r.still, skin); put(s.still, r.paint, paint, false); put(s.near, r.glass, glass, false);
    const follow = (id: string | undefined, object: THREE.Object3D) => { const index = id === undefined ? undefined : this.m.index[id]; if (index !== undefined) this.pieces.push({ index, object }); };
    for (const p of r.pieces) {
      const o = put(p.hinge ? s.hinged : s.parts, p.skin, skin); if (p.paint) put(o, p.paint, paint, false); follow(p.id, o);
      if (p.hinge) { const h = p.hinge; o.position.set(...h.at); this.moving.push({ mesh: o, axis: new THREE.Vector3(...h.axis), act: this.m.actIndex[h.act], up: h.up, down: h.down, lift: h.lift }); }
    }
    r.kit.legs.forEach((l, i) => { const o = put(this.body, r.legs[i], skin); o.position.set(...l.at); follow(l.id, o); this.folds.push({ o, axis: new THREE.Vector3(...l.axis), angle: l.angle }); });
    const a = r.kit.airscrew, hub = new THREE.Group(); hub.position.set(...a.at); this.body.add(hub); follow(a.id, hub); put(hub, r.spinner, skin); this.blades = put(hub, r.blades, skin); this.disc = put(hub, r.disc, discStuff, false); this.disc.rotation.y = Math.PI / 2;
  }

  private flyer(l: Look) {
    const up = l.upper.map(lin), low = lin(l.lower), s = new Shape(), S = 10, cannonNose = l.nose ? lin(l.nose) : null;
    const at = (r: Ring, k: number): V3 => { const a = k / S * Math.PI * 2, c = Math.cos(a), y = c > 0 ? c * r[3] : c * r[4]; return [r[0], r[1] + y, Math.sin(a) * r[2]]; };
    for (let i = 0; i + 1 < l.rings.length; i++) for (let k = 0; k < S; k++) {
      const a = l.rings[i], b = l.rings[i + 1], mid = Math.cos((k + 0.5) / S * Math.PI * 2);
      const c = l.band && Math.abs((a[0] + b[0]) / 2 - l.band[0]) < l.band[1] ? lin(l.band[2]) : mid > -0.35 ? up[patch(a[0] * 1.6, k)] : cannonNose && a[0] > 1 ? cannonNose : low;
      s.quad(at(a, k), at(b, k), at(b, k + 1), at(a, k + 1), c);
    }
    this.body.add(meshOf(s));
    // canopy
    const [cx, cy, cl, ch] = l.canopy, c = new Shape(), w = 0.3, none = lin(0xffffff), F: V3[] = [[cx + cl, cy, 0], [cx + cl * 0.45, cy + ch * 0.95, 0], [cx - cl * 0.4, cy + ch, 0], [cx - cl * 1.15, cy + 0.08, 0]];
    for (const z of [1, -1]) {
      const e: V3[] = [[cx + cl * 0.85, cy - 0.04, z * w * 0.8], [cx + cl * 0.35, cy - 0.04, z * w], [cx - cl * 0.4, cy - 0.04, z * w], [cx - cl, cy - 0.02, z * w * 0.6]], t: V3[] = F.map((p, i) => [p[0], p[1], z * [0.02, 0.16, 0.17, 0.02][i]]);
      for (let i = 0; i < 3; i++) c.quad(e[i], e[i + 1], t[i + 1], t[i], none);
      if (z > 0) for (let i = 0; i < 3; i++) c.quad(t[i], t[i + 1], [t[i + 1][0], t[i + 1][1], -t[i + 1][2]], [t[i][0], t[i][1], -t[i][2]], none);
    }
    this.body.add(meshOf(c, glass)); const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.13, 0), black); head.position.set(cx - 0.05, cy + 0.14, 0); this.piece('pilot', head);
    this.surfaces(l, up, low);
    // airscrew
    const rotor = this.m.rotors[0], hub = new THREE.Group(); hub.position.set(rotor.part.at[0], 0, 0);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.75, 10), new THREE.MeshLambertMaterial({ color: l.spinner, flatShading: true })); cone.rotation.z = -Math.PI / 2; cone.position.x = 0.22; hub.add(cone);
    this.blades = new THREE.Group();
    for (let i = 0; i < rotor.part.blades; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.07, rotor.part.radius, 0.24), black), g = new THREE.Group(); b.position.y = rotor.part.radius / 2; b.rotation.y = 0.7; g.add(b); g.rotation.x = i / rotor.part.blades * Math.PI * 2; this.blades.add(g); }
    this.disc = new THREE.Mesh(new THREE.CircleGeometry(rotor.part.radius, 28), discStuff); this.disc.rotation.y = Math.PI / 2; hub.add(this.blades, this.disc); this.piece('airscrew', hub);
    // exhausts, radiators, gun barrels
    const box = (x: number, y: number, z: number, a: number, b: number, d: number, m: THREE.Material, id?: string) => { const o = new THREE.Mesh(new THREE.BoxGeometry(a, b, d), m); o.position.set(x, y, z); o.castShadow = true; id ? this.piece(id, o) : this.body.add(o); return o; };
    for (const z of [1, -1]) { box(1.3, 0.12, z * 0.41, 0.95, 0.1, 0.08, black); box(-0.45, -0.66, z * 1.35, 0.95, 0.2, 0.55, new THREE.MeshLambertMaterial({ color: l.lower, flatShading: true }), 'radiators'); }
    for (const g of this.m.launchers) if (Math.abs(g.part.at[2]) > 0.5 && g.part.round.size > 1) { box(1.1, g.part.at[1], g.part.at[2], 1.1, 0.07, 0.07, black); }
    // wheels
    for (const k of this.m.contacts) if (k.part.roll !== undefined) {
      const tail = !k.part.out, r = tail ? 0.14 : l.wheel.r, g = new THREE.Group(), [x, y, z] = k.part.at;
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.16, 12), black); wheel.rotation.x = Math.PI / 2;
      if (tail) { wheel.position.set(x, y + r + 0.05, z); const st = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.62, 0.07), metal); st.position.set(x + 0.08, y + r + 0.33, z); st.rotation.z = -0.25; this.body.add(wheel, st); continue; }
      const top = -0.62, leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, top - y - r, 0.12), metal); g.position.set(0.12, top, z); leg.position.set((x - 0.12) / 2, (y + r - top) / 2, 0); leg.rotation.z = Math.atan2(x - 0.12, -(y + r - top)); wheel.position.set(x - 0.12, y + r - top, 0.06 * Math.sign(z)); g.add(leg, wheel); g.userData.side = Math.sign(z); this.legs.push(g); this.piece(k.part.id, g);
    }
  }

  /** One piece per strip, with the trailing quarter hinged where the blueprint says so. */
  private surfaces(l: Look, up: THREE.Color[], low: THREE.Color) {
    const fs = this.m.foils.map((f) => f.part);
    const next = (f: Foil, dir: 1 | -1) => { const e = add(f.at, mul(f.half, dir)); return fs.find((g) => g !== f && g.group === f.group && Math.hypot(...([0, 1, 2].map((i) => g.at[i] - mul(g.half, dir)[i] - e[i]) as V3)) < 0.12); };
    for (const f of fs) {
      const fin = Math.abs(f.up[2]) > 0.7, wing = f.group === 'wing', th = f.chord * (wing ? l.thick : 0.09) / 2;
      const edge = (dir: 1 | -1) => {
        const n = next(f, dir), e = add(f.at, mul(f.half, dir)), inner = f.group === 'wing' && !n && Math.abs(e[2]) < 0.2;
        const c = n ? (f.chord + n.chord) / 2 : inner ? f.chord * 1.01 : f.chord * (fin && e[1] < 0.6 ? 1.05 : wing ? 0.42 : 0.62), t = th * (n || inner ? 1 : 0.4), p = (k: number, h: number): V3 => add(add(e, mul(f.fwd, k * c)), mul(f.up, h * t));
        return { le: p(0.25, 0), t1: p(0.08, 1), t2: p(-0.42, 0.55), b1: p(0.08, -0.75), b2: p(-0.42, -0.45), te: p(-0.75, 0), hinge: p(-0.42, 0) };
      };
      const a = edge(-1), b = edge(1), s = new Shape(), k1 = fin ? up[patch(f.at[1] * 3, 1)] : up[patch(f.at[0] + 0.5, f.at[2])], k2 = fin ? k1 : low;
      s.quad(a.le, b.le, b.t1, a.t1, k1); s.quad(a.t1, b.t1, b.t2, a.t2, k1); s.quad(b.le, a.le, a.b1, b.b1, k2); s.quad(b.b1, a.b1, a.b2, b.b2, k2);
      s.quad(a.le, a.t1, a.t2, a.b2, k2); s.tri(a.le, a.b2, a.b1, k2); s.quad(b.le, b.t2, b.t1, b.t1, k2); s.quad(b.le, b.b1, b.b2, b.t2, k2);
      const flap = new Shape(), split = f.hinges?.some((h) => h.on === 'flaps' && l.mark === 'ring');
      const piv = mul(add(a.hinge, b.hinge), 0.5), off = (p: V3): V3 => [p[0] - piv[0], p[1] - piv[1], p[2] - piv[2]];
      const top = (h: Shape, o: (p: V3) => V3) => h.quad(o(a.t2), o(b.t2), o(b.te), o(a.te), k1), under = (h: Shape, o: (p: V3) => V3) => h.quad(o(b.b2), o(a.b2), o(a.te), o(b.te), k2);
      const g = new THREE.Group(), same = (p: V3) => p; if (f.hinges?.length) { if (split) top(s, same); else top(flap, off); under(flap, off); const m = meshOf(flap); m.position.set(...piv); g.add(m); const h = f.hinges[0], ax = new THREE.Vector3(b.hinge[0] - a.hinge[0], b.hinge[1] - a.hinge[1], b.hinge[2] - a.hinge[2]).normalize(); this.moving.push({ mesh: m, axis: ax, act: this.m.actIndex[h.on], up: h.up, down: h.down, lift: f.up }); } else { top(s, same); under(s, same); }
      g.add(meshOf(s)); this.piece(f.id, g);
      // markings go on the piece they are painted on
      if (wing && /[RL]6/.test(f.id)) for (const d of [1, -1]) this.mark(g, l.mark, add(f.at, mul(f.up, d * th * 1.02)), f.up, d, 0.5);
      if (f.group === 'fin' && /2/.test(f.id)) for (const d of [1, -1]) { const q = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.36), l.mark === 'ring' ? inks.red : inks.black); q.position.set(f.at[0] + 0.1, f.at[1] - 0.02, d * (th + 0.012)); g.add(q); if (l.mark === 'ring') { const w = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.36), inks.blue); w.position.set(f.at[0] - 0.05, f.at[1] - 0.02, d * (th + 0.02)); g.add(w); } }
    }
    for (const d of [1, -1]) { const r = l.rings[7], x = r[0] + 0.7; this.mark(this.body, l.mark, [x, r[1] + 0.03, d * (r[2] + 0.075)], [0, 0, 1], d, 0.33); }
  }
  private mark(to: THREE.Object3D, kind: 'ring' | 'cross', at: V3, up: V3, d: number, r: number) {
    const g = new THREE.Group(); g.position.set(...at); g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...mul(up, d)));
    const put = (geo: THREE.BufferGeometry, m: THREE.Material, z: number, rot = 0) => { const o = new THREE.Mesh(geo, m); o.position.z = z; o.rotation.z = rot; g.add(o); };
    if (kind === 'ring') [inks.yellow, inks.blue, inks.white, inks.red].forEach((m, i) => put(new THREE.CircleGeometry(r * [1, 0.88, 0.52, 0.36][i], 16), m, 0.01 + i * 0.008));
    else for (const rot of [0, Math.PI / 2]) { put(new THREE.PlaneGeometry(r * 2, r * 0.75), inks.white, 0.01, rot); put(new THREE.PlaneGeometry(r * 2, r * 0.42), inks.black, 0.02 + rot * 0.001, rot); }
    to.add(g);
  }

  private truck() {
    const box = (x: number, y: number, z: number, a: number, b: number, d: number, c: number, id?: string) => { const o = new THREE.Mesh(new THREE.BoxGeometry(a, b, d), new THREE.MeshLambertMaterial({ color: c, flatShading: true })); o.position.set(x, y, z); o.castShadow = true; id ? this.piece(id, o) : this.body.add(o); };
    box(0, 0, 0, 3.6, 0.35, 1.4, 0x5b6140); box(1.2, 0.4, 0, 1.2, 0.5, 1.2, 0x666c48, 'engine'); box(0.1, 0.6, 0, 0.9, 0.9, 1.4, 0x5b6140); box(0.45, 0.95, 0, 0.1, 0.5, 1.2, 0x9fc4d4); box(-1.1, 0.65, 0, 1.5, 0.95, 1.45, 0x7a7a58); box(-0.1, 1.15, -0.35, 0.3, 0.3, 0.3, 0x1b1c1e, 'driver');
    for (const c of this.m.contacts) if (c.part.drive) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.37, 0.22, 12), black), g = new THREE.Group(); w.rotation.x = Math.PI / 2; g.add(w); g.position.set(c.part.at[0], c.part.at[1] + 0.37, c.part.at[2]); this.piece(c.part.id, g); this.wheels.push({ o: g, i: this.m.contacts.indexOf(c), y: 0 }); }
  }

  update(eye: V3, dt: number, ahead: number, m = this.m) {
    const p = m.pos, v = m.vel; this.root.position.set(p[0] + v[0] * ahead - eye[0], p[1] + v[1] * ahead - eye[1], p[2] + v[2] * ahead - eye[2]);
    const q = turned(m, ahead); this.root.quaternion.set(q[0], q[1], q[2], q[3]); this.body.position.set(-m.cg[0], -m.cg[1], -m.cg[2]);
    const d = Math.hypot(this.root.position.x, this.root.position.y, this.root.position.z); this.root.visible = d < 14000 && m.awake; if (!this.root.visible) return;
    for (const q of this.pieces) q.object.visible = !m.gone[q.index];
    if (this.sets) { // one mesh far away, few while whole, one for every part once something has come off
      const s = this.sets, far = d > FAR; this.broken ||= this.pieces.some((q) => m.gone[q.index]);
      s.whole.visible = far && !this.broken; s.still.visible = !far && !this.broken; s.parts.visible = this.broken; s.hinged.visible = !far || this.broken; s.near.visible = !far;
    }
    const g = m.actuator('gear'); for (const f of this.folds) f.o.quaternion.setFromAxisAngle(f.axis, (1 - g) * f.angle);
    if (d > 1500) return;
    for (const h of this.moving) { const a = m.act[h.act], g = a > 0 ? a * h.up : -a * h.down; h.mesh.quaternion.setFromAxisAngle(h.axis, g); }
    const w = m.shafts[0]?.omega ?? 0; this.turn += w * dt * (w > 30 ? 0.13 : 1);
    if (this.blades) { this.blades.rotation.x = this.turn; this.blades.visible = w < 60; this.disc!.visible = w > 25; }
    for (const o of this.legs) { o.visible = o.visible && g > 0.02; o.rotation.x = -(1 - g) * 1.5 * o.userData.side; }
    for (const q of this.wheels) { q.o.rotation.y = -m.contacts[q.i].angle; }
  }
}
