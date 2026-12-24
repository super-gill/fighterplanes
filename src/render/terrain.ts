/** Ground in square tiles: small and detailed near the eye, big and coarse far away. Everything is placed relative to the camera. */
import * as THREE from 'three';
import { build, type Built } from './tile';
import type { V3 } from '../sim/math';

const NEAR = 1000, ROOT = 32000, REACH = 1.55;
interface Tile { mesh: THREE.Mesh | null; x: number; z: number; size: number; used: number; asked: boolean }

/** the worker's code, put here by the build */
declare const __TILE_WORKER__: string;

export class Terrain {
  readonly group = new THREE.Group();
  private tiles = new Map<string, Tile>(); private wanted: Tile[] = []; private frame = 0;
  private stuff = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  private worker: Worker | null = null; private done: [string, Built][] = []; private busy = 0;
  constructor() {
    try {
      const w = new Worker(URL.createObjectURL(new Blob([__TILE_WORKER__], { type: 'text/javascript' })));
      w.onmessage = (e: MessageEvent<[string, Built]>) => { this.busy--; this.done.push(e.data); };
      w.onerror = () => { this.worker = null; for (const t of this.tiles.values()) t.asked = false; }; this.worker = w;
    } catch { /* no workers here: build in the gaps between frames instead */ }
  }
  /** builds left to do, for the loading screen */
  get waiting() { return this.wanted.length; }

  update(eye: V3, budgetMs: number) {
    this.frame++; this.wanted.length = 0;
    for (const m of this.group.children) m.visible = false;
    const cx = Math.floor(eye[0] / ROOT), cz = Math.floor(eye[2] / ROOT);
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) this.visit((cx + i) * ROOT, (cz + j) * ROOT, ROOT, eye);
    this.wanted.sort((a, b) => b.size - a.size || this.gap(a.x, a.z, a.size, eye) - this.gap(b.x, b.z, b.size, eye));
    // a finished square or two a frame, so that handing them to the graphics card never adds up
    for (let i = 0; i < 2 && this.done.length; i++) { const [k, b] = this.done.shift()!, t = this.tiles.get(k); if (t && !t.mesh) this.install(t, b); }
    if (this.worker && budgetMs < 50) { for (const w of this.wanted) { if (this.busy >= 3) break; if (w.asked) continue; w.asked = true; this.busy++; this.worker.postMessage([`${w.x},${w.z},${w.size}`, w.x, w.z, w.size]); } } else {
      const t = performance.now(); for (const w of this.wanted) { if (!w.mesh) this.install(w, build(w.x, w.z, w.size)); if (performance.now() - t > budgetMs) break; }
    }
    if (this.frame % 120 === 0) for (const [k, v] of this.tiles) if (this.frame - v.used > 900) { if (v.mesh) { v.mesh.geometry.dispose(); this.group.remove(v.mesh); } this.tiles.delete(k); }
  }
  private gap(x: number, z: number, s: number, e: V3) {
    const dx = Math.max(x - e[0], 0, e[0] - x - s), dz = Math.max(z - e[2], 0, e[2] - z - s); return Math.hypot(dx, dz, Math.max(0, e[1] - 300) * 0.7);
  }
  private get(x: number, z: number, size: number) {
    const k = `${x},${z},${size}`; let t = this.tiles.get(k);
    if (!t) this.tiles.set(k, t = { mesh: null, x, z, size, used: 0, asked: false });
    t.used = this.frame; if (!t.mesh) this.wanted.push(t); return t;
  }
  private visit(x: number, z: number, size: number, eye: V3): boolean {
    const d = this.gap(x, z, size, eye); if (d > 75000) return true;
    const own = this.get(x, z, size);
    if (size > NEAR && d < size * REACH * 0.62) {
      const h = size / 2, kids = [[x, z], [x + h, z], [x, z + h], [x + h, z + h]] as const;
      const ready = kids.map(([a, b]) => !!this.get(a, b, h).mesh).every(Boolean);
      if (ready) { for (const [a, b] of kids) this.visit(a, b, h, eye); return true; }
    }
    if (own.mesh) { own.mesh.visible = true; own.mesh.position.set(x - eye[0], -eye[1], z - eye[2]); }
    return !!own.mesh;
  }

  private install(t: Tile, b: Built) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(b.pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(b.col, 3)); g.setAttribute('normal', new THREE.BufferAttribute(b.nor, 3));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(t.size / 2, 0, t.size / 2), b.far);
    t.mesh = new THREE.Mesh(g, this.stuff); t.mesh.receiveShadow = t.size <= 2000; t.mesh.visible = false; this.group.add(t.mesh); t.asked = false;
  }
}
