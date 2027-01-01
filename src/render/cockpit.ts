/**
 * The inside of a cockpit, for whoever sits in it. What is in it, where and how big, is data of one aircraft (an Interior, see cockpits/spitfire.ts); this draws it,
 * moves its levers and turns the hands of its dials, all from what the machine is really doing. It is drawn last and over everything else, because what is
 * close enough to touch needs a finer scale of depth than a world 90 km across.
 */
import * as THREE from 'three';
import type { Machine } from '../sim/machine';
import { table, type V3 } from '../sim/math';
import type { Shape } from './kit';
import { spitfire } from './cockpits/spitfire';

export type Read = (m: Machine) => number;
/** Degrees clockwise from the top against what is read. `lag`: seconds the instrument itself is behind. */
export interface Hand { read: Read; at: readonly (readonly [number, number])[]; lag?: number; /** length, width and tail, in radii of the dial */ long: number; wide?: number; tail?: number; ink?: number; /** where it turns, in radii from the middle of the dial */ pivot?: [number, number] }
/** A dial on the panel: z to the right and y up from the sim's origin, r its radius, m. `face` paints it on a square from -1 to 1. */
export interface Dial { z: number; y: number; r: number; /** half height over half width, for the ones that are not round */ tall?: number; face: (f: Face) => void; hands?: Hand[]; rim?: number; /** moves like the bar of an artificial horizon */ bar?: { bank: Read; pitch: Read; /** radii for a radian */ rise: number }; /** a strip of figures going round behind a window: degrees to the middle of it, the width seen, and the window's half size in radii */ card?: { read: Read; seen: number; half: [number, number]; /** middle of it */ y: number } }
/** A light: a word that is lit or not, or with no word a plain lamp. */
export interface Lamp { z: number; y: number; half: [number, number]; text?: string; ink: number; on: (m: Machine) => boolean }
/** Something that moves, drawn round its own pivot. `turn` is radians for what is read; `on` is another moving thing that carries it, by its place in the list. */
export interface Mover { at: V3; axis: V3; turn: Read; shape: Shape; on?: number; lag?: number }
export interface Interior {
  /** where the pilot's eyes are, sitting still */
  eye: V3;
  /** x of the instrument panel */
  panel: number; shell: Shape; glass: Shape; dials: Dial[]; lamps: Lamp[]; movers: Mover[];
  /** A reflector sight: corners of its glass, how far above the thrust line it looks, and its figure in radians: half the ring, half the gap between the bars, how far out they go. */
  sight: { glass: [V3, V3, V3, V3]; up: number; ring: number; gap: number; bar: number; on: (m: Machine) => boolean };
}
const ROOMS: Record<string, () => Interior> = { 'Spitfire LF Mk IX': spitfire };
const made = new Map<string, Interior>();
/** The inside of a machine, if it has been drawn. */
export const interior = (m: Machine): Interior | null => { const n = m.plan.name; if (!ROOMS[n]) return null; let r = made.get(n); if (!r) made.set(n, r = ROOMS[n]()); return r; };

const css = (ink: number) => '#' + ink.toString(16).padStart(6, '0'), RAD = Math.PI / 180;
/** Paints one dial. Angles are degrees clockwise from the top, lengths are radii. */
export class Face {
  constructor(private g: CanvasRenderingContext2D, private r: number) {}
  disc(ink: number, r = 1) { const g = this.g; g.fillStyle = css(ink); g.beginPath(); g.arc(0, 0, r * this.r, 0, 7); g.fill(); return this; }
  box(x: number, y: number, w: number, h: number, ink: number) { const g = this.g, r = this.r; g.fillStyle = css(ink); g.fillRect((x - w) * r, (-y - h) * r, 2 * w * r, 2 * h * r); return this; }
  tick(a: number, from: number, to: number, wide = 0.03, ink = 0xe8e6d6) { const g = this.g, s = Math.sin(a * RAD) * this.r, c = -Math.cos(a * RAD) * this.r; g.strokeStyle = css(ink); g.lineWidth = wide * this.r; g.beginPath(); g.moveTo(s * from, c * from); g.lineTo(s * to, c * to); g.stroke(); return this; }
  arc(a: number, b: number, at: number, wide: number, ink: number) { const g = this.g; g.strokeStyle = css(ink); g.lineWidth = wide * this.r; g.beginPath(); g.arc(0, 0, at * this.r, (a - 90) * RAD, (b - 90) * RAD); g.stroke(); return this; }
  line(x0: number, y0: number, x1: number, y1: number, wide = 0.03, ink = 0xe8e6d6) { const g = this.g, r = this.r; g.strokeStyle = css(ink); g.lineWidth = wide * r; g.beginPath(); g.moveTo(x0 * r, -y0 * r); g.lineTo(x1 * r, -y1 * r); g.stroke(); return this; }
  text(t: string, x: number, y: number, size = 0.2, ink = 0xe8e6d6) { const g = this.g; g.fillStyle = css(ink); g.font = `600 ${size * this.r}px "Segoe UI", system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, x * this.r, -y * this.r); return this; }
  word(t: string, a: number, at: number, size = 0.22, ink = 0xe8e6d6) { return this.text(t, Math.sin(a * RAD) * at, Math.cos(a * RAD) * at, size, ink); }
}

const CELL = 256, ACROSS = 4, SUN = new THREE.Vector3(-230, 470, -300).normalize();
const stuff = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide });
const pane = new THREE.MeshPhongMaterial({ color: 0xbfd6cf, transparent: true, opacity: 0.07, side: THREE.DoubleSide, depthWrite: false, flatShading: true });
/** The sight's figure is at infinity: each point of the glass shows what lies in that direction, so it stays on the target when the head moves and is cut off at the edge of the glass. */
const figure = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { eye: { value: new THREE.Vector3() }, up: { value: 0 }, ring: { value: 0 }, gap: { value: 0 }, bar: { value: 0 }, lit: { value: 1 } },
  vertexShader: 'varying vec3 p; void main() { p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform vec3 eye; uniform float up, ring, gap, bar, lit; varying vec3 p;
    void main() {
      vec3 d = p - eye; vec2 a = vec2(atan(d.z, d.x), atan(d.y, length(d.xz)) - up); float w = length(fwidth(a)) * 0.75, r = length(a), t = 0.0007;
      float on = 1.0 - smoothstep(t, t + w, abs(r - ring)); on = max(on, 1.0 - smoothstep(0.0016, 0.0016 + w, r));
      float x = abs(a.x); on = max(on, (1.0 - smoothstep(t, t + w, abs(a.y))) * smoothstep(gap - w, gap, x) * (1.0 - smoothstep(bar, bar + w, x)));
      gl_FragColor = vec4(vec3(1.0, 0.55, 0.16) * on * lit + vec3(0.012, 0.02, 0.018), 1.0);
    }`,
});

export class Cockpit {
  readonly scene = new THREE.Scene(); private root = new THREE.Group(); private body = new THREE.Group(); private sun = new THREE.DirectionalLight(0xfff1d8, 2.7);
  private hands: { o: THREE.Object3D; h: Hand; now: number }[] = []; private bars: { o: THREE.Object3D; r: number; bar: NonNullable<Dial['bar']>; }[] = []; private cards: { t: THREE.Texture; read: Read }[] = [];
  private lamps: { o: THREE.Object3D; on: (m: Machine) => boolean }[] = []; private movers: { o: THREE.Object3D; m: Mover; axis: THREE.Vector3; now: number }[] = []; private fresh = true; private sheet: HTMLCanvasElement; private cells = 0; private paper: THREE.CanvasTexture; private of: Machine | null = null;
  constructor(readonly room: Interior) {
    this.sheet = document.createElement('canvas'); this.sheet.width = this.sheet.height = CELL * ACROSS; this.paper = this.ink(this.sheet);
    const s = this.sun; s.castShadow = true; s.shadow.mapSize.set(1024, 1024); s.shadow.bias = -0.0008; s.shadow.normalBias = 0.004; Object.assign(s.shadow.camera, { left: -1.15, right: 1.15, top: 1.15, bottom: -1.15, near: 1, far: 5 });
    this.scene.add(new THREE.HemisphereLight(0xd8ebf7, 0x98a3a6, 2.1), s, s.target, this.root); this.root.add(this.body);
    this.put(this.body, room.shell.geometry()); const g = new THREE.Mesh(room.glass.geometry(), pane); g.renderOrder = 2; this.body.add(g);
    // the panel has axes of its own: x to the right, y up, z towards the pilot
    const panel = new THREE.Group(); panel.rotation.y = -Math.PI / 2; panel.position.x = room.panel; this.body.add(panel);
    for (const d of room.dials) this.dial(panel, d); for (const l of room.lamps) this.lamp(panel, l);
    for (const m of room.movers) { const o = this.put(m.on === undefined ? this.body : this.movers[m.on].o, m.shape.geometry()); o.position.set(...m.at); this.movers.push({ o, m, axis: new THREE.Vector3(...m.axis), now: 0 }); }
    const [a, b, c, d] = room.sight.glass, q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3)); const f = new THREE.Mesh(q, figure); f.renderOrder = 3; f.frustumCulled = false; this.body.add(f);
  }
  private put(to: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material = stuff) { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; to.add(o); return o; }
  private ink(c: HTMLCanvasElement) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
  /** luminous paint: never quite dark, so that it can be read in the shade */
  private printed(t: THREE.Texture) { return new THREE.MeshLambertMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.45 }); }
  /** the next square of the sheet, and the part of it a mesh should show */
  private cell(paint: (f: Face) => void, g: THREE.BufferGeometry, tall = 1) {
    const n = this.cells++, x = n % ACROSS, y = Math.floor(n / ACROSS), c = this.sheet.getContext('2d')!; c.save(); c.beginPath(); c.rect(x * CELL, y * CELL, CELL, CELL); c.clip(); c.translate((x + 0.5) * CELL, (y + 0.5) * CELL); paint(new Face(c, CELL / 2 - 2)); c.restore(); this.paper.needsUpdate = true;
    const u = g.attributes.uv, k = (CELL / 2 - 2) / CELL * 2; for (let i = 0; i < u.count; i++) u.setXY(i, (x + 0.5 + (u.getX(i) - 0.5) * k) / ACROSS, 1 - (y + 0.5 - (u.getY(i) - 0.5) * k * tall) / ACROSS);
  }
  private sheetStuff?: THREE.Material;
  private dial(panel: THREE.Object3D, d: Dial) {
    const at = new THREE.Group(); at.position.set(d.z, d.y, 0.004); panel.add(at); const tall = d.tall ?? 1, g: THREE.BufferGeometry = d.tall ? new THREE.PlaneGeometry(2 * d.r, 2 * d.r * tall) : new THREE.CircleGeometry(d.r, 28); this.cell(d.face, g, tall);
    const face = new THREE.Mesh(g, this.sheetStuff ??= this.printed(this.paper)); face.receiveShadow = true; at.add(face);
    const metal = new THREE.MeshLambertMaterial({ color: d.rim ?? 0x0b0c0d, side: THREE.DoubleSide, flatShading: true });
    if (!d.tall) { const rim = this.put(at, new THREE.LatheGeometry([[1, 0], [1, 0.009], [1.09, 0.011], [1.15, 0]].map(([x, y]) => new THREE.Vector2(x * d.r, y)), 28), metal); rim.rotation.x = Math.PI / 2; }
    (d.hands ?? []).forEach((h, i) => {
      const o = new THREE.Group(), w = (h.wide ?? 0.07) * d.r, l = h.long * d.r, t = (h.tail ?? 0.15) * d.r, s = new THREE.Shape(); s.moveTo(-w / 2, -t); s.lineTo(w / 2, -t); s.lineTo(w / 2, l * 0.8); s.lineTo(0, l); s.lineTo(-w / 2, l * 0.8);
      o.add(new THREE.Mesh(new THREE.ShapeGeometry(s), new THREE.MeshLambertMaterial({ color: h.ink ?? 0xf2efe0, emissive: h.ink ?? 0xf2efe0, emissiveIntensity: 0.45 }))); o.position.set((h.pivot?.[0] ?? 0) * d.r, (h.pivot?.[1] ?? 0) * d.r, 0.002 + 0.0012 * i); at.add(o); this.hands.push({ o, h, now: 0 });
    });
    if (d.bar) { const o = new THREE.Group(), b = new THREE.Mesh(new THREE.PlaneGeometry(1.5 * d.r, 0.045 * d.r), new THREE.MeshBasicMaterial({ color: 0xf2efe0 })); o.add(b); o.position.z = 0.003; at.add(o); this.bars.push({ o, r: d.r, bar: d.bar }); }
    if (d.card) {
      const c = document.createElement('canvas'), k = d.card, W = c.width = 2048, H = c.height = 128, q = c.getContext('2d')!; q.fillStyle = '#121314'; q.fillRect(0, 0, W, H); q.fillStyle = '#e8e6d6'; q.font = '600 62px "Segoe UI", system-ui, sans-serif'; q.textAlign = 'center';
      /* the card is the far side of a drum, so its figures run backwards, as on a compass */ for (let a = 0; a < 360; a += 5) { const x = (360 - a) / 360 * W % W; q.fillRect(x - 2, 0, 4, a % 10 ? 22 : 38); if (a % 30 === 0) for (const e of [-W, 0, W]) q.fillText(String(a / 10), x + e, 104); }
      const t = this.ink(c); t.wrapS = THREE.RepeatWrapping; t.repeat.x = k.seen / 360; const o = new THREE.Mesh(new THREE.PlaneGeometry(2 * k.half[0] * d.r, 2 * k.half[1] * d.r), this.printed(t)); o.position.set(0, k.y * d.r, 0.001); at.add(o); this.cards.push({ t, read: (m) => 1 - (k.read(m) + k.seen / 2) / 360 });
    }
  }
  private lamp(panel: THREE.Object3D, l: Lamp) {
    const look = (lit: boolean) => { const g = new THREE.PlaneGeometry(2 * l.half[0], 2 * l.half[1]), c = document.createElement('canvas'), q = c.getContext('2d')!; c.width = 128; c.height = Math.round(128 * l.half[1] / l.half[0]); q.fillStyle = l.text ? '#0b0c0d' : css(lit ? l.ink : 0x3a1512); q.fillRect(0, 0, 128, c.height); if (l.text) { q.globalAlpha = lit ? 1 : 0.28; q.fillStyle = css(l.ink); q.font = `700 ${c.height * 0.72}px "Segoe UI", system-ui, sans-serif`; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText(l.text, 64, c.height * 0.54); } const o = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: this.ink(c) })); o.position.set(l.z, l.y, lit ? 0.0065 : 0.006); panel.add(o); return o; };
    look(false); this.lamps.push({ o: look(true), on: l.on });
  }

  /** `at` and `q`: where the machine is as seen from the eye, as its outside is drawn. */
  update(m: Machine, at: THREE.Vector3, q: THREE.Quaternion, dt: number) {
    if (this.of !== m) { this.of = m; this.fresh = true; }
    this.root.position.copy(at); this.root.quaternion.copy(q); this.body.position.set(-m.cg[0], -m.cg[1], -m.cg[2]); const near = (now: number, to: number, lag: number) => (this.fresh || !Number.isFinite(now) ? to : now + (to - now) * (1 - Math.exp(-dt / lag)));
    for (const k of this.hands) { k.now = near(k.now, table(k.h.at, k.h.read(m)), k.h.lag ?? 0.12); k.o.rotation.z = -k.now * RAD; }
    for (const { o, r, bar } of this.bars) { const b = bar.bank(m), up = -Math.max(-0.55, Math.min(0.55, bar.pitch(m) * bar.rise)) * r; o.rotation.z = b; o.position.x = -Math.sin(b) * up; o.position.y = Math.cos(b) * up; }
    for (const k of this.cards) k.t.offset.x = k.read(m); for (const k of this.lamps) k.o.visible = k.on(m);
    for (const k of this.movers) { k.now = near(k.now, k.m.turn(m), k.m.lag ?? 0.03); k.o.quaternion.setFromAxisAngle(k.axis, k.now); }
    const s = this.room.sight, u = figure.uniforms; u.up.value = s.up; u.ring.value = s.ring; u.gap.value = s.gap; u.bar.value = s.bar; u.lit.value = s.on(m) ? 1 : 0; this.fresh = false;
    this.root.updateMatrixWorld(true); u.eye.value.set(0, 0, 0).applyMatrix4(this.body.matrixWorld.clone().invert());
    this.sun.target.position.set(...this.room.eye).add(new THREE.Vector3(0.4, -0.35, 0)).applyMatrix4(this.body.matrixWorld); this.sun.position.copy(this.sun.target.position).addScaledVector(SUN, 3); this.sun.target.updateMatrixWorld();
  }
  /** nothing of what it showed last counts any more */
  reset() { this.fresh = true; }
}
