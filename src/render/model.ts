/**
 * What a machine looks like. Each aircraft has a drawing of its own (a Kit, see spitfire.ts and bf109.ts), one shared copy for every
 * aircraft of the type. A strip that breaks off in the sim is the strip that disappears here.
 */
import * as THREE from 'three';
import type { Machine } from '../sim/machine';
import type { Foil } from '../sim/parts';
import { add, mul, spin, type Quat, type V3 } from '../sim/math';
import type { Blueprint } from '../sim/parts';
import { Shape, type Kit, type Hinged, type Slide } from './kit';
import { spitfire } from './spitfire';
import { bf109 } from './bf109';
import { Holes } from './holes';

const KITS: Record<string, (plan: Blueprint) => Kit> = { 'Spitfire LF Mk IX': spitfire, 'Bf 109 G-6': bf109 };

const skin = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide });
const glass = new THREE.MeshPhongMaterial({ color: 0x9fc4d4, transparent: true, opacity: 0.45, flatShading: true, shininess: 90, side: THREE.DoubleSide });
const black = new THREE.MeshLambertMaterial({ color: 0x1b1c1e, flatShading: true });
const paint = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
const discStuff = new THREE.MeshBasicMaterial({ color: 0x20241f, transparent: true, opacity: 0.13, side: THREE.DoubleSide, depthWrite: false });

/** Attitude a moment after the last tick. Without this a picture that falls between ticks shows a turn in uneven steps. */
export const turned = (m: Machine, ahead: number): Quat => { const q: Quat = [m.q[0], m.q[1], m.q[2], m.q[3]]; spin(q, m.omega as V3, ahead); return q; };

interface Moving { mesh: THREE.Object3D; axis: THREE.Vector3; act: number; up: number; down: number; /** side it lifts towards at a positive angle */ lift: V3; also?: { act: number; angle: number } }
/** A kit made ready for the graphics card, shared by every aircraft of its type. */
interface Ready {
  kit: Kit; pieces: { id?: string; hinge?: Hinged; slide?: Slide; skin: THREE.BufferGeometry; paint?: THREE.BufferGeometry }[];
  /** everything that keeps still in one mesh, for an aircraft with nothing missing, and the same with the hinged parts shut for one far away */
  still: THREE.BufferGeometry; whole: THREE.BufferGeometry; paint: THREE.BufferGeometry; spinner: THREE.BufferGeometry; blades: THREE.BufferGeometry; legs: THREE.BufferGeometry[]; glass: THREE.BufferGeometry; disc: THREE.BufferGeometry;
}
const ready = new Map<string, Ready>();
function prepare(plan: Blueprint): Ready {
  let r = ready.get(plan.name); if (r) return r;
  const kit = KITS[plan.name](plan), still = new Shape(), whole = new Shape(), marks = new Shape();
  for (const p of kit.pieces) { whole.add(p.skin, p.hinge?.at); if (!p.hinge && !p.slide) still.add(p.skin); if (p.paint) marks.add(p.paint); }
  whole.add(kit.airscrew.spinner, kit.airscrew.at);
  r = { kit, pieces: kit.pieces.map((p) => ({ id: p.id, hinge: p.hinge, slide: p.slide, skin: p.skin.geometry(), paint: p.paint?.geometry() })), still: still.geometry(), whole: whole.geometry(), paint: marks.geometry(), spinner: kit.airscrew.spinner.geometry(), blades: kit.airscrew.blades.geometry(), legs: kit.legs.map((l) => l.skin.geometry()), glass: kit.glass.geometry(), disc: new THREE.CircleGeometry(kit.airscrew.radius, 28) };
  ready.set(plan.name, r); return r;
}
/** Beyond this many metres the moving parts are too small to see and an aircraft is drawn as one piece. */
const FAR = 700;
export class Model {
  readonly root = new THREE.Group();
  private pieces: { index: number; object: THREE.Object3D; /** torn off on its own */ hinge?: { off: boolean } }[] = []; private holes?: Holes; readonly moving: Moving[] = []; private disc?: THREE.Object3D; private blades?: THREE.Object3D; readonly slides: { o: THREE.Object3D; foil: number; s: Slide }[] = []; private wheels: { o: THREE.Object3D; i: number; y: number }[] = [];
  private body = new THREE.Group(); private turn = 0;
  private sets?: { whole: THREE.Object3D; still: THREE.Object3D; hinged: THREE.Object3D; parts: THREE.Object3D; near: THREE.Object3D }; private folds: { o: THREE.Object3D; axis: THREE.Vector3; angle: number }[] = []; private broken = false;

  constructor(readonly m: Machine) { this.root.add(this.body); if (KITS[m.plan.name]) this.drawn(prepare(m.plan)); else this.truck(); }

  private piece(id: string, o: THREE.Object3D) { this.body.add(o); const i = this.m.index[id]; if (i !== undefined) this.pieces.push({ index: i, object: o }); }

  private drawn(r: Ready) {
    const put = (to: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, shade = true) => { const o = new THREE.Mesh(g, m); o.castShadow = shade; to.add(o); return o; }, set = () => { const g = new THREE.Group(); this.body.add(g); return g; };
    const s = this.sets = { whole: set(), still: set(), hinged: set(), parts: set(), near: set() };
    put(s.whole, r.whole, skin); put(s.whole, r.paint, paint, false); put(s.still, r.still, skin); put(s.still, r.paint, paint, false); put(s.near, r.glass, glass, false);
    const follow = (id: string | undefined, object: THREE.Object3D, hinge?: { off: boolean }) => { const index = id === undefined ? undefined : this.m.index[id]; if (index !== undefined) this.pieces.push({ index, object, hinge }); };
    for (const p of r.pieces) {
      const o = put(p.hinge || p.slide ? s.hinged : s.parts, p.skin, skin); if (p.paint) put(o, p.paint, paint, false); follow(p.id, o, p.hinge && this.m.foils.find((f) => f.part.id === p.id)?.hinges.find((h) => h.hinge.on === p.hinge!.act));
      if (p.hinge) { const h = p.hinge; o.position.set(...h.at); this.moving.push({ mesh: o, axis: new THREE.Vector3(...h.axis), act: this.m.actIndex[h.act], up: h.up, down: h.down, lift: h.lift, also: h.also && h.also.act in this.m.actIndex ? { act: this.m.actIndex[h.also.act], angle: h.also.angle } : undefined }); }
      if (p.slide) { const s = p.slide; this.slides.push({ o, foil: this.m.foils.findIndex((f) => f.part.id === s.foil), s }); }
    }
    r.kit.legs.forEach((l, i) => { const o = put(this.body, r.legs[i], skin); o.position.set(...l.at); follow(l.id, o); this.folds.push({ o, axis: new THREE.Vector3(...l.axis), angle: l.angle }); });
    const a = r.kit.airscrew, hub = new THREE.Group(); hub.position.set(...a.at); this.body.add(hub); follow(a.id, hub); put(hub, r.spinner, skin); this.blades = put(hub, r.blades, skin); this.disc = put(hub, r.disc, discStuff, false); this.disc.rotation.y = Math.PI / 2;
  }

  private truck() {
    const box = (x: number, y: number, z: number, a: number, b: number, d: number, c: number, id?: string) => { const o = new THREE.Mesh(new THREE.BoxGeometry(a, b, d), new THREE.MeshLambertMaterial({ color: c, flatShading: true })); o.position.set(x, y, z); o.castShadow = true; id ? this.piece(id, o) : this.body.add(o); };
    box(0, 0, 0, 3.6, 0.35, 1.4, 0x5b6140); box(1.2, 0.4, 0, 1.2, 0.5, 1.2, 0x666c48, 'engine'); box(0.1, 0.6, 0, 0.9, 0.9, 1.4, 0x5b6140); box(0.45, 0.95, 0, 0.1, 0.5, 1.2, 0x9fc4d4); box(-1.1, 0.65, 0, 1.5, 0.95, 1.45, 0x7a7a58); box(-0.1, 1.15, -0.35, 0.3, 0.3, 0.3, 0x1b1c1e, 'driver');
    for (const c of this.m.contacts) if (c.part.drive) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.37, 0.22, 12), black), g = new THREE.Group(); w.rotation.x = Math.PI / 2; g.add(w); g.position.set(c.part.at[0], c.part.at[1] + 0.37, c.part.at[2]); this.piece(c.part.id, g); this.wheels.push({ o: g, i: this.m.contacts.indexOf(c), y: 0 }); }
  }

  /** A round has struck: find where its path meets the skin as drawn, and mark it. */
  hole(at: V3, way: V3, bore: number, blast: number) { const p = this.root.position; if (!KITS[this.m.plan.name] || Math.hypot(p.x, p.y, p.z) > 1200) return; this.holes ??= new Holes(this.body, prepare(this.m.plan).kit, this.m); this.holes.add(at, way, bore, blast); }

  update(eye: V3, dt: number, ahead: number, m = this.m) {
    const p = m.pos, v = m.vel; this.root.position.set(p[0] + v[0] * ahead - eye[0], p[1] + v[1] * ahead - eye[1], p[2] + v[2] * ahead - eye[2]);
    const q = turned(m, ahead); this.root.quaternion.set(q[0], q[1], q[2], q[3]); this.body.position.set(-m.cg[0], -m.cg[1], -m.cg[2]);
    const d = Math.hypot(this.root.position.x, this.root.position.y, this.root.position.z); this.root.visible = d < 14000 && m.awake; if (!this.root.visible) return;
    const lost = (q: Model['pieces'][number]) => !!m.gone[q.index] || !!q.hinge?.off; for (const q of this.pieces) q.object.visible = !lost(q); this.holes?.update(m, d < FAR);
    if (this.sets) { // one mesh far away, few while whole, one for every part once something has come off
      const s = this.sets, far = d > FAR; this.broken ||= this.pieces.some(lost);
      s.whole.visible = far && !this.broken; s.still.visible = !far && !this.broken; s.parts.visible = this.broken; s.hinged.visible = !far || this.broken; s.near.visible = !far;
    }
    const g = m.actuator('gear'); for (const f of this.folds) f.o.quaternion.setFromAxisAngle(f.axis, (1 - g) * f.angle);
    if (d > 1500) return;
    for (const h of this.moving) { const a = m.act[h.act], g = (a > 0 ? a * h.up : -a * h.down) + (h.also ? m.act[h.also.act] * h.also.angle : 0); h.mesh.quaternion.setFromAxisAngle(h.axis, g); }
    for (const { o, foil, s } of this.slides) { const k = Math.min(1, Math.max(0, (m.foils[foil].alpha - s.from) / (s.to - s.from))); o.position.set(s.by[0] * k, s.by[1] * k, s.by[2] * k); }
    const w = m.shafts[0]?.omega ?? 0; this.turn += w * dt * (w > 30 ? 0.13 : 1);
    if (this.blades) { this.blades.rotation.x = this.turn; this.blades.visible = w < 60; this.disc!.visible = w > 25; }
    for (const q of this.wheels) { q.o.rotation.y = -m.contacts[q.i].angle; }
  }
}
