/**
 * What a machine looks like. Each aircraft has a drawing of its own (a Kit, see spitfire.ts, bf109.ts and p47.ts), one shared copy for every
 * aircraft of the type. Once something has broken off or bent, the aircraft gets a mesh of its own: torn where the sim says it parted (torn.ts), bent as far as
 * the sim has bent it, and what came off is the piece that is seen falling away.
 */
import * as THREE from 'three';
import type { Cut, Machine } from '../sim/machine';
import type { Foil } from '../sim/parts';
import { add, cross, dot, mul, spin, sub, unit, type Quat, type V3 } from '../sim/math';
import type { Blueprint } from '../sim/parts';
import { Shape, type Kit, type Hinged, type Slide } from './kit';
import { spitfire } from './spitfire';
import { bf109 } from './bf109';
import { fw190 } from './fw190';
import { p47 } from './p47';
import { a6m2 } from './a6m2';
import { Holes } from './holes';
import { Heap, rend, Rip, type Loose } from './torn';

const KITS: Record<string, (plan: Blueprint) => Kit> = { 'Spitfire LF Mk IX': spitfire, 'Bf 109 G-6': bf109, 'Fw 190 A-5': fw190, 'P-47D-10': p47, 'A6M2 Zero': a6m2 };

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
  still: THREE.BufferGeometry; /** of that, what only shows from outside */ outside: THREE.BufferGeometry; whole: THREE.BufferGeometry; paint: THREE.BufferGeometry; spinner: THREE.BufferGeometry; blades: THREE.BufferGeometry; legs: THREE.BufferGeometry[]; glass: THREE.BufferGeometry; disc: THREE.BufferGeometry;
}
const ready = new Map<string, Ready>();
function prepare(plan: Blueprint): Ready {
  let r = ready.get(plan.name); if (r) return r;
  const kit = KITS[plan.name](plan), still = new Shape(), outside = new Shape(), whole = new Shape(), marks = new Shape();
  for (const p of kit.pieces) { whole.add(p.skin, p.hinge?.at); if (!p.hinge && !p.slide) (p.outside ? outside : still).add(p.skin); if (p.paint) marks.add(p.paint); }
  whole.add(kit.airscrew.spinner, kit.airscrew.at);
  r = { kit, pieces: kit.pieces.map((p) => ({ id: p.id, hinge: p.hinge, slide: p.slide, skin: p.skin.geometry(), paint: p.paint?.geometry() })), still: still.geometry(), outside: outside.geometry(), whole: whole.geometry(), paint: marks.geometry(), spinner: kit.airscrew.spinner.geometry(), blades: kit.airscrew.blades.geometry(), legs: kit.legs.map((l) => l.skin.geometry()), glass: kit.glass.geometry(), disc: new THREE.CircleGeometry(kit.airscrew.radius, 28) };
  // tear one up beforehand: the browser runs this three times as fast once it has done it a few times, and the first real one comes in the middle of a fight
  const all = new Heap(); for (const p of kit.pieces) { const i = plan.parts.findIndex((q) => q.id === p.id && q.kind === 'foil'); if (i >= 0 && !p.hinge && all.size < 16) all.add(rend(p.skin, new Rip({ i, at: plan.parts[i].at, way: unit((plan.parts[i] as Foil).half), seed: i }, plan.parts[i]), 1, true)); } all.geometry(true).g.dispose();
  ready.set(plan.name, r); return r;
}
/** Beyond this many metres the moving parts are too small to see and an aircraft is drawn as one piece. */
const FAR = 700;
/** radians a foil is crooked where the sim has it fully bent: an estimate */
const CROOK = 0.5;
const NOTHING = new THREE.Object3D();
export class Model {
  readonly root = new THREE.Group();
  /** whoever looks sits in it: leave out its hood, glass and pilot */
  inside = false;
  private pieces: { index: number; object: THREE.Object3D; /** torn off on its own */ hinge?: { off: boolean }; /** place in the kit, for the pieces that have one */ n: number; gone: boolean }[] = []; private bend = 0; private groups = new Map<number, THREE.Group>(); private own: THREE.BufferGeometry[] = []; private holes?: Holes; readonly moving: Moving[] = []; private disc?: THREE.Object3D; private blades?: THREE.Object3D; readonly slides: { o: THREE.Object3D; foil: number; s: Slide }[] = []; private wheels: { o: THREE.Object3D; i: number; y: number }[] = [];
  private body = new THREE.Group(); private turn = 0;
  private sets?: { whole: THREE.Object3D; still: THREE.Mesh; outside: THREE.Mesh; marks: THREE.Mesh; hinged: THREE.Object3D; near: THREE.Object3D }; private folds: { o: THREE.Object3D; axis: THREE.Vector3; angle: number }[] = []; private broken = false;

  private arms: { o: THREE.Mesh; i: number }[] = [];
  constructor(readonly m: Machine, private loose?: Loose) { this.root.add(this.body); if (KITS[m.plan.name]) this.drawn(prepare(m.plan)); else this.truck(); m.hooks.forEach((h, i) => { const o = new THREE.Mesh(new THREE.BoxGeometry(h.part.length, 0.07, 0.07).translate(-h.part.length / 2, 0, 0), black); o.castShadow = true; o.position.set(...h.part.at); this.body.add(o); this.arms.push({ o, i }); }); }

  private piece(id: string, o: THREE.Object3D) { this.body.add(o); const i = this.m.index[id]; if (i !== undefined) this.pieces.push({ index: i, object: o, n: -1, gone: false }); }

  private drawn(r: Ready) {
    const put = (to: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, shade = true) => { const o = new THREE.Mesh(g, m); o.castShadow = shade; to.add(o); return o; }, set = () => { const g = new THREE.Group(); this.body.add(g); return g; };
    const hinged = set(), near = set(), wholes = set(), still = put(this.body, r.still, skin), outside = put(this.body, r.outside, skin), marks = put(this.body, r.paint, paint, false); this.sets = { whole: wholes, still, outside, marks, hinged, near };
    put(wholes, r.whole, skin); put(wholes, r.paint, paint, false); put(near, r.glass, glass, false);
    const follow = (id: string | undefined, object: THREE.Object3D, n = -1, hinge?: { off: boolean }) => { const index = id === undefined ? undefined : this.m.index[id]; if (index !== undefined) this.pieces.push({ index, object, hinge, n, gone: false }); };
    r.pieces.forEach((p, n) => {
      const moves = !!(p.hinge || p.slide), o = moves ? put(hinged, p.skin, skin) : NOTHING; if (moves && p.paint) put(o, p.paint, paint, false); follow(p.id, o, n, p.hinge && this.m.foils.find((f) => f.part.id === p.id)?.hinges.find((h) => h.hinge.on === p.hinge!.act));
      if (p.hinge) { const h = p.hinge; o.position.set(...h.at); this.moving.push({ mesh: o, axis: new THREE.Vector3(...h.axis), act: this.m.actIndex[h.act], up: h.up, down: h.down, lift: h.lift, also: h.also && h.also.act in this.m.actIndex ? { act: this.m.actIndex[h.also.act], angle: h.also.angle } : undefined }); }
      if (p.slide) { const s = p.slide; this.slides.push({ o, foil: this.m.foils.findIndex((f) => f.part.id === s.foil), s }); }
    });
    r.kit.legs.forEach((l, i) => { const o = put(this.body, r.legs[i], skin); o.position.set(...l.at); follow(l.id, o, -2 - i); this.folds.push({ o, axis: new THREE.Vector3(...l.axis), angle: l.angle }); });
    const a = r.kit.airscrew, hub = new THREE.Group(); hub.position.set(...a.at); this.body.add(hub); follow(a.id, hub); put(hub, r.spinner, skin); this.blades = put(hub, r.blades, skin); this.disc = put(hub, r.disc, discStuff, false); this.disc.rotation.y = Math.PI / 2;
  }

  private truck() {
    const box = (x: number, y: number, z: number, a: number, b: number, d: number, c: number, id?: string) => { const o = new THREE.Mesh(new THREE.BoxGeometry(a, b, d), new THREE.MeshLambertMaterial({ color: c, flatShading: true })); o.position.set(x, y, z); o.castShadow = true; id ? this.piece(id, o) : this.body.add(o); };
    box(0, 0, 0, 3.6, 0.35, 1.4, 0x5b6140); box(1.2, 0.4, 0, 1.2, 0.5, 1.2, 0x666c48, 'engine'); box(0.1, 0.6, 0, 0.9, 0.9, 1.4, 0x5b6140); box(0.45, 0.95, 0, 0.1, 0.5, 1.2, 0x9fc4d4); box(-1.1, 0.65, 0, 1.5, 0.95, 1.45, 0x7a7a58); box(-0.1, 1.15, -0.35, 0.3, 0.3, 0.3, 0x1b1c1e, 'driver');
    for (const c of this.m.contacts) if (c.part.drive) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.37, 0.22, 12), black), g = new THREE.Group(); w.rotation.x = Math.PI / 2; g.add(w); g.position.set(c.part.at[0], c.part.at[1] + 0.37, c.part.at[2]); this.piece(c.part.id, g); this.wheels.push({ o: g, i: this.m.contacts.indexOf(c), y: 0 }); }
  }

  /** Draw it as it is now: everything that keeps still in one mesh again, cut and bent, and let go of what has just come off. */
  private rebuild(seen: boolean) {
    const m = this.m, r = prepare(m.plan), parts = m.plan.parts, rips = new Map<number, Rip>(), rest = new Heap(), outside = new Heap(), marks = new Heap(), falls = new Map<string, { skin: Heap; paint: Heap }>(), first = this.own; this.own = []; this.broken = true;
    for (const c of m.cuts) rips.set(c.i, new Rip(c, parts[c.i])); const body = m.cuts.filter((c) => parts[c.i].kind === 'lump').map((c) => rips.get(c.i)!);
    /** the break that took a part with it */
    const by = (i: number): Cut | undefined => { for (let k: number | undefined = i; k !== undefined; k = m.index[parts[k].parent ?? '']) { const c = m.cuts.find((x) => x.i === k); if (c) return c; } };
    const fall = (key: string) => { let f = falls.get(key); if (!f) falls.set(key, f = { skin: new Heap(), paint: new Heap() }); return f; }, use = (o: THREE.Object3D, h: Heap, flat = true) => { const q = h.geometry(flat).g; this.own.push(q); (o as THREE.Mesh).geometry = q; };
    const state = new Map(this.pieces.map((q) => [q.n, q])); this.bends.clear();
    r.kit.pieces.forEach((p, n) => {
      const q = state.get(n), at = p.hinge?.at, how = q && this.bent(q.index), moves = !!(p.hinge || p.slide); let stay: Shape | null = p.skin, paint = p.paint ?? null;
      if (!q) for (const rip of body) { // the shell itself has parted
        if (!this.parted.has(rip.cut.i) && seen) { const f = fall(`${rip.cut.i}`); f.skin.add(rend(p.skin, rip, -1, true)); if (p.paint) f.paint.add(rend(p.paint, rip, -1, false)); }
        [stay, paint] = this.stump(n, p, rip, true);
      } else {
        const now = !!m.gone[q.index] || !!q.hinge?.off, rip = q.hinge?.off ? undefined : rips.get(q.index); if (now) { stay = paint = null; }
        if (rip) { [stay, paint] = this.stump(n, p, rip, !moves, at); }
        if (now && !q.gone && seen) { const f = fall(q.hinge?.off ? `${q.index} ${p.hinge!.act}` : `${by(q.index)?.i ?? 'x' + q.index}`); if (rip) { f.skin.add(rend(p.skin, rip, -1, !moves, at), at); if (p.paint) f.paint.add(rend(p.paint, rip, -1, false, at), at); } else { f.skin.add(p.skin, at); if (p.paint) f.paint.add(p.paint, at); } }
        if (moves) { q.object.visible = !!stay && stay.size > 0; if (rip && stay) { const h = new Heap(); h.add(stay); use(q.object, h); } if (rip && q.object.children[0]) q.object.children[0].visible = false; if (how) this.hold(q.index, how).add(q.object); }
        q.gone = now;
      }
      if (moves || !stay) return; (p.outside ? outside : rest).add(stay, undefined, how); if (paint) marks.add(paint, undefined, how);
    });
    for (const rip of body) this.parted.add(rip.cut.i);
    for (const q of this.pieces) if (q.n < 0) { const now = !!m.gone[q.index]; q.object.visible = !now; if (now && !q.gone && seen && q.n < -1) { const l = r.kit.legs[-2 - q.n]; fall('x' + q.index).skin.add(l.skin, l.at); } q.gone = now; }
    use(this.sets!.still, rest); use(this.sets!.outside, outside); use(this.sets!.marks, marks, false); for (const g of first) g.dispose();
    this.holes?.bend((i) => this.bent(i));
    if (this.loose) for (const f of falls.values()) {
      if (!f.skin.size) continue; const { g, c, across } = f.skin.geometry(true, 'find'), o = new THREE.Group(), a = new THREE.Mesh(g, skin); a.castShadow = true; o.add(a); if (f.paint.size) o.add(new THREE.Mesh(f.paint.geometry(false, c).g, paint));
      this.loose.drop(o, m.place(c), m.motion(c), this.root.quaternion.clone(), across);
    }
  }
  /** what is left of a torn piece: it never changes again, so it is worked out once */
  private stumps = new Map<string, [Shape, Shape | null]>();
  private stump(n: number, p: { skin: Shape; paint?: Shape }, rip: Rip, whole: boolean, at?: V3) { const key = `${n} ${rip.cut.i}`; let s = this.stumps.get(key); if (!s) this.stumps.set(key, s = [rend(p.skin, rip, 1, whole, at), p.paint ? rend(p.paint, rip, 1, false, at) : null]); return s; }
  /** parts of the shell that have been let go already */
  private parted = new Set<number>(); private bends = new Map<number, THREE.Matrix4 | undefined>();
  /** where a part has gone because the foils that carry it are bent */
  private bent(i: number): THREE.Matrix4 | undefined {
    if (i < 0) return undefined; if (this.bends.has(i)) return this.bends.get(i); const m = this.m, p = m.plan.parts[i], up = p.parent === undefined ? undefined : m.index[p.parent]; let to = up === undefined ? undefined : this.bent(up); const f = p.kind === 'foil' ? m.foils.find((k) => k.part === p) : undefined;
    if (f && f.set > 0.01) { const q = f.part, r = up === undefined ? q.at : m.plan.parts[up].at, s = dot(q.half, sub(q.at, r)) < 0 ? -1 : 1, out = mul(q.half, s), foot = sub(q.at, out), axis = unit(cross(out, q.up)), t = new THREE.Matrix4().makeTranslation(...foot).multiply(new THREE.Matrix4().makeRotationAxis(new THREE.Vector3(...axis), f.bent * f.set * CROOK)).multiply(new THREE.Matrix4().makeTranslation(...mul(foot, -1))); to = to ? to.clone().multiply(t) : t; }
    this.bends.set(i, to); return to;
  }
  private hold(i: number, how: THREE.Matrix4) { let g = this.groups.get(i); if (!g) { g = new THREE.Group(); g.matrixAutoUpdate = false; this.groups.set(i, g); this.sets!.hinged.add(g); } g.matrix.copy(how); g.matrixWorldNeedsUpdate = true; return g; }

  /** A round has struck: find where its path meets the skin as drawn, and mark it. */
  hole(at: V3, way: V3, bore: number, blast: number) { const p = this.root.position; if (!KITS[this.m.plan.name] || Math.hypot(p.x, p.y, p.z) > 1200) return; if (!this.holes) { this.holes = new Holes(this.body, prepare(this.m.plan).kit, this.m); this.holes.bend((i) => this.bent(i)); } this.holes.add(at, way, bore, blast); }

  update(eye: V3, dt: number, ahead: number, m = this.m) {
    const p = m.pos, v = m.vel; this.root.position.set(p[0] + v[0] * ahead - eye[0], p[1] + v[1] * ahead - eye[1], p[2] + v[2] * ahead - eye[2]);
    const q = turned(m, ahead); this.root.quaternion.set(q[0], q[1], q[2], q[3]); this.body.position.set(-m.cg[0], -m.cg[1], -m.cg[2]);
    const d = Math.hypot(this.root.position.x, this.root.position.y, this.root.position.z); this.root.visible = d < 14000 && m.awake; if (!this.root.visible) return;
    let bend = 0, fresh = false; for (const f of m.foils) if (f.set) bend += Math.round(f.set * 15) * f.bent;
    for (const q of this.pieces) { const gone = !!m.gone[q.index] || !!q.hinge?.off; if (gone !== q.gone) fresh = true; }
    if (this.sets && (fresh || bend !== this.bend)) { this.bend = bend; this.rebuild(d < 3000); }
    for (const q of this.pieces) if (!this.sets && q.object.visible === !!m.gone[q.index]) q.object.visible = !m.gone[q.index];
    this.holes?.update(m, d < FAR);
    if (this.sets) { const s = this.sets, far = d > FAR; s.whole.visible = far && !this.broken; s.still.visible = s.marks.visible = !far || this.broken; s.outside.visible = s.still.visible && !this.inside; s.hinged.visible = !far; s.near.visible = !far && !this.inside; } // one mesh far away, few near by
    const g = m.actuator('gear'); for (const f of this.folds) f.o.quaternion.setFromAxisAngle(f.axis, (1 - g) * f.angle);
    if (d > 1500) return;
    for (const a of this.arms) { const h = m.hooks[a.i]; a.o.visible = !m.gone[m.index[h.part.id]]; a.o.rotation.z = h.angle; }
    for (const h of this.moving) { const a = m.act[h.act], g = (a > 0 ? a * h.up : -a * h.down) + (h.also ? m.act[h.also.act] * h.also.angle : 0); h.mesh.quaternion.setFromAxisAngle(h.axis, g); }
    for (const { o, foil, s } of this.slides) { const k = Math.min(1, Math.max(0, (m.foils[foil].alpha - s.from) / (s.to - s.from))); o.position.set(s.by[0] * k, s.by[1] * k, s.by[2] * k); }
    const w = m.shafts[0]?.omega ?? 0; this.turn += w * dt * (w > 30 ? 0.13 : 1);
    if (this.blades) { this.blades.rotation.x = this.turn; this.blades.visible = w < 60; this.disc!.visible = w > 25; }
    for (const q of this.wheels) { q.o.rotation.y = -m.contacts[q.i].angle; }
  }
}
