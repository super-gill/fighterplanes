/** Scene, light and camera. The eye is always at the origin and the world is moved past it, so distance from home costs no precision. */
import * as THREE from 'three';
import { Terrain } from './terrain';
import { Effects } from './effects';
import { Model } from './model';
import { Loose } from './torn';
import { Cockpit, interior, type Interior } from './cockpit';
import { Ship } from './ship';
import type { Platform } from '../sim/platform';
import type { World } from '../sim/world';
import type { Machine, SimEvent } from '../sim/machine';
import { type V3, cross, unit } from '../sim/math';

/** the layer for what is drawn again close to the eye */
const OWN = 1;
export class View {
  readonly gl: THREE.WebGLRenderer; readonly scene = new THREE.Scene(); readonly camera = new THREE.PerspectiveCamera(70, 1, 1, 90000);
  readonly terrain = new Terrain(); readonly effects = new Effects(); readonly loose = new Loose(); private models = new Map<Machine, Model>(); private ships = new Map<Platform, Ship>(); private sun = new THREE.DirectionalLight(0xfff1d8, 2.7); private dome: THREE.Mesh; private sky = new THREE.HemisphereLight(0xd8ebf7, 0x98a3a6, 1.7);
  constructor(canvas: HTMLCanvasElement) {
    this.gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); const card = this.gl.getContext(), x = card.getExtension('WEBGL_debug_renderer_info'); this.gpu = String(x ? card.getParameter(x.UNMASKED_RENDERER_WEBGL) : 'graphics card unknown').slice(0, 80); this.gl.shadowMap.enabled = true; this.gl.shadowMap.type = THREE.PCFShadowMap;
    const haze = new THREE.Color(0xbfd3de); this.scene.fog = new THREE.Fog(haze, 5000, 62000); this.scene.background = haze;
    this.scene.add(this.sky, this.sun, this.sun.target, this.terrain.group, this.effects.group, this.loose.group);
    const s = this.sun; s.castShadow = true; s.shadow.mapSize.set(2048, 2048); s.shadow.bias = -0.0006; s.shadow.normalBias = 0.04; Object.assign(s.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 10, far: 1400 });
    const g = new THREE.SphereGeometry(70000, 24, 16), c: number[] = [], p = g.attributes.position, top = new THREE.Color(0x4f8fc4); for (let i = 0; i < p.count; i++) { const k = Math.pow(Math.max(0, Math.min(1, p.getY(i) / 70000 * 1.6)), 0.6), q = haze.clone().lerp(top, k); c.push(q.r, q.g, q.b); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); this.dome = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false })); this.dome.renderOrder = -1; this.scene.add(this.dome);
  }
  /** name of the graphics card, for the readout */
  readonly gpu: string;
  size(w: number, h: number, ratio: number) { this.gl.setPixelRatio(ratio); this.gl.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }
  /** something happened: flashes and smoke, and holes in whoever was hit if anybody could see them */
  see(e: SimEvent) { this.effects.see(e); if (e.type === 'hit') this.models.get(e.who)?.hole(e.at, e.way, e.bore, e.blast); }
  clear() { for (const m of this.models.values()) this.scene.remove(m.root); this.models.clear(); for (const s of this.ships.values()) this.scene.remove(s.root, s.wake); this.ships.clear(); this.effects.clear(); this.loose.clear(); }

  /** `inside`: the machine the eye sits in, if it does */
  draw(w: World, eye: V3, look: V3, up: V3, fov: number, centre: V3, dt: number, ahead: number, budget: number, inside: Machine | null = null) {
    const c = this.camera, right = unit(cross(look, up)), u = cross(right, look), m = new THREE.Matrix4();
    m.makeBasis(new THREE.Vector3(...right), new THREE.Vector3(...u), new THREE.Vector3(-look[0], -look[1], -look[2])); c.quaternion.setFromRotationMatrix(m); if (Math.abs(c.fov - fov) > 0.01) { c.fov = fov; c.updateProjectionMatrix(); }
    this.terrain.update(eye, budget);
    for (const k of w.machines) { let o = this.models.get(k); if (!o) { this.models.set(k, o = new Model(k, this.loose)); this.scene.add(o.root); } o.inside = k === inside; o.update(eye, dt, ahead); }
    for (const p of w.platforms) { let s = this.ships.get(p); if (!s) { this.ships.set(p, s = new Ship(p)); this.scene.add(s.root, s.wake); } s.update(eye, ahead); }
    this.loose.update(eye, dt, (p) => w.under(p)); this.effects.update(w, eye, dt, ahead, fov / 70);
    const t = this.sun.target.position.set(centre[0] - eye[0], centre[1] - eye[1], centre[2] - eye[2]); this.sun.position.set(t.x - 230, t.y + 470, t.z - 300); this.sun.target.updateMatrixWorld();
    this.gl.render(this.scene, c); const room = inside && interior(inside), own = inside && this.models.get(inside); if (room && own?.root.visible) this.within(inside, room, own, dt); else this.cabin?.reset();
  }
  private cabin?: Cockpit;
  /**
   * From the seat. The world starts a metre from the eye, or depth would be too coarse for its 90 km, and much of the machine is nearer than that. So the machine is
   * drawn a second time on its own, over the world, with a scale of depth that suits it, and then the cockpit over both.
   */
  private within(m: Machine, room: Interior, own: Model, dt: number) {
    const c = this.camera, gl = this.gl, s = this.scene, { near, far } = c, sky = s.background, reach = (a: number, b: number) => { c.near = a; c.far = b; c.updateProjectionMatrix(); gl.clearDepth(); };
    if (this.cabin?.room !== room) this.cabin = new Cockpit(room); this.cabin.update(m, own.root.position, own.root.quaternion, dt);
    gl.autoClear = gl.shadowMap.autoUpdate = false; s.background = null; own.root.traverse((o) => o.layers.enable(OWN)); for (const o of [this.sun, this.sky]) o.layers.enable(OWN); c.layers.set(OWN); reach(0.15, 200); gl.render(s, c);
    own.root.traverse((o) => o.layers.disable(OWN)); c.layers.set(0); s.background = sky; gl.shadowMap.autoUpdate = true; reach(0.03, 12); gl.render(this.cabin.scene, c); gl.autoClear = true; c.near = near; c.far = far; c.updateProjectionMatrix();
  }
  /** Only the holes, for hits that are over: nothing flashes. The aircraft must have been drawn once. */
  mark(e: SimEvent) { if (e.type === 'hit') this.models.get(e.who)?.hole(e.at, e.way, e.bore, e.blast); }
  /** Where a world point lands on a w by h screen, or null when behind. */
  project(p: V3, eye: V3, w: number, h: number): [number, number] | null { const v = new THREE.Vector3(p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]).applyMatrix4(this.camera.matrixWorldInverse); if (v.z > -0.5) return null; v.applyMatrix4(this.camera.projectionMatrix); return [(v.x + 1) / 2 * w, (1 - v.y) / 2 * h]; }
}
