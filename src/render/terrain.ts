/** Ground in square tiles: small and detailed near the eye, big and coarse far away. Everything is placed relative to the camera. */
import * as THREE from 'three';
import { land, paint, wooded, chance, FIELDS, onField, type RGB } from '../game/land';
import type { V3 } from '../sim/math';

const N = 32, NEAR = 1000, ROOT = 32000, REACH = 1.55;
interface Tile { mesh: THREE.Mesh | null; x: number; z: number; size: number; used: number; asked: boolean }

export class Terrain {
  readonly group = new THREE.Group();
  private tiles = new Map<string, Tile>(); private wanted: Tile[] = []; private frame = 0;
  private stuff = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  /** builds left to do, for the loading screen */
  get waiting() { return this.wanted.length; }

  update(eye: V3, budgetMs: number) {
    this.frame++; this.wanted.length = 0;
    for (const m of this.group.children) m.visible = false;
    const cx = Math.floor(eye[0] / ROOT), cz = Math.floor(eye[2] / ROOT);
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) this.visit((cx + i) * ROOT, (cz + j) * ROOT, ROOT, eye);
    this.wanted.sort((a, b) => b.size - a.size || this.gap(a.x, a.z, a.size, eye) - this.gap(b.x, b.z, b.size, eye));
    const t = performance.now();
    for (const w of this.wanted) { this.make(w); if (performance.now() - t > budgetMs) break; }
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

  private make(t: Tile) {
    const { x, z, size } = t, d = size / N, H = new Float32Array((N + 3) * (N + 3)), at = (i: number, j: number) => H[(i + 1) * (N + 3) + j + 1];
    for (let i = -1; i <= N + 1; i++) for (let j = -1; j <= N + 1; j++) H[(i + 1) * (N + 3) + j + 1] = land.height(x + i * d, z + j * d);
    const pos: number[] = [], col: number[] = [], c: RGB = [0, 0, 0];
    const tri = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, ex: number, ey: number, ez: number, r: number, g: number, b: number) => { pos.push(ax, ay, az, bx, by, bz, ex, ey, ez); col.push(r, g, b, r, g, b, r, g, b); };
    const face = (i: number, j: number, a: [number, number], b: [number, number], e: [number, number]) => {
      const ha = at(i + a[0], j + a[1]), hb = at(i + b[0], j + b[1]), he = at(i + e[0], j + e[1]);
      const mx = (i + (a[0] + b[0] + e[0]) / 3) * d, mz = (j + (a[1] + b[1] + e[1]) / 3) * d, h = (ha + hb + he) / 3, steep = (Math.max(ha, hb, he) - Math.min(ha, hb, he)) / d;
      paint(x + mx, z + mz, h, steep, d, c); const s = 1 + (chance((x + mx) / d * 3, (z + mz) / d * 3) - 0.5) * (h > 0.05 ? 0.07 : 0.02);
      tri((i + a[0]) * d, ha, (j + a[1]) * d, (i + b[0]) * d, hb, (j + b[1]) * d, (i + e[0]) * d, he, (j + e[1]) * d, c[0] * s, c[1] * s, c[2] * s);
    };
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      if ((i + j) & 1) { face(i, j, [0, 0], [0, 1], [1, 0]); face(i, j, [1, 0], [0, 1], [1, 1]); } else { face(i, j, [0, 0], [0, 1], [1, 1]); face(i, j, [0, 0], [1, 1], [1, 0]); }
    }
    // skirts hide the cracks between big and small tiles
    const drop = d * 0.8 + 4, wall = (i0: number, j0: number, i1: number, j1: number) => {
      const a = at(i0, j0), b = at(i1, j1); paint(x + i0 * d, z + j0 * d, a, 0, d, c);
      tri(i0 * d, a, j0 * d, i1 * d, b, j1 * d, i0 * d, a - drop, j0 * d, c[0], c[1], c[2]); tri(i1 * d, b, j1 * d, i1 * d, b - drop, j1 * d, i0 * d, a - drop, j0 * d, c[0], c[1], c[2]);
      tri(i0 * d, a, j0 * d, i0 * d, a - drop, j0 * d, i1 * d, b, j1 * d, c[0], c[1], c[2]); tri(i1 * d, b, j1 * d, i0 * d, a - drop, j0 * d, i1 * d, b - drop, j1 * d, c[0], c[1], c[2]);
    };
    for (let k = 0; k < N; k++) { wall(0, k, 0, k + 1); wall(N, k, N, k + 1); wall(k, 0, k + 1, 0); wall(k, N, k + 1, N); }
    if (size <= 2000) this.dress(x, z, size, tri);
    if (size <= 4000) this.airfields(x, z, size, tri);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col.map((v) => Math.pow(v, 2.2)), 3));
    g.computeVertexNormals(); g.computeBoundingSphere();
    t.mesh = new THREE.Mesh(g, this.stuff); t.mesh.receiveShadow = size <= 2000; t.mesh.visible = false; this.group.add(t.mesh);
  }

  /** Woods, hedgerow trees and villages. */
  private dress(x: number, z: number, size: number, tri: (...a: any[]) => void) {
    const step = size <= 1000 ? 34 : 62;
    for (let i = Math.ceil(x / step) * step; i < x + size; i += step) for (let j = Math.ceil(z / step) * step; j < z + size; j += step) {
      const r = chance(i, j, 1), px = i + (chance(i, j, 2) - 0.5) * step, pz = j + (chance(i, j, 3) - 0.5) * step;
      if (px < x || pz < z || px >= x + size || pz >= z + size) continue;
      const wood = wooded(px, pz); if (!wood && r > 0.035) continue;
      const h = land.height(px, pz); if (h < 3.5 || h > 330 || FIELDS.some((f) => { const [a, b] = onField(f, px, pz); return Math.abs(a) < 1000 && Math.abs(b) < 330; })) continue;
      const tall = 8 + 9 * chance(i, j, 4), w = tall * 0.34 * (step / 34), s = 0.85 + 0.3 * chance(i, j, 5), k = 5, cx = px - x, cz = pz - z;
      for (let q = 0; q < k; q++) {
        const a = q / k * 6.283 + r * 6, b = (q + 1) / k * 6.283 + r * 6;
        tri(cx + Math.cos(b) * w, h + 1.2, cz + Math.sin(b) * w, cx + Math.cos(a) * w, h + 1.2, cz + Math.sin(a) * w, cx, h + tall, cz, 0.17 * s, 0.31 * s, 0.16 * s);
      }
    }
    // villages: a handful of houses round a point on a coarse grid
    const G = 2600;
    for (let gx = Math.floor((x - 400) / G); gx <= Math.floor((x + size + 400) / G); gx++) for (let gz = Math.floor((z - 400) / G); gz <= Math.floor((z + size + 400) / G); gz++) {
      if (chance(gx, gz, 11) > 0.6) continue; const vx = (gx + 0.2 + 0.6 * chance(gx, gz, 12)) * G, vz = (gz + 0.2 + 0.6 * chance(gx, gz, 13)) * G, n = 9 + Math.floor(20 * chance(gx, gz, 14));
      for (let q = 0; q < n; q++) {
        const px = vx + (chance(gx * 64 + q, gz, 15) - 0.5) * 420, pz = vz + (chance(gx * 64 + q, gz, 16) - 0.5) * 420; if (px < x || pz < z || px >= x + size || pz >= z + size) continue;
        const h = land.height(px, pz); if (h < 4 || FIELDS.some((f) => { const [a, b] = onField(f, px, pz); return Math.abs(a) < 1000 && Math.abs(b) < 330; })) continue;
        const wall = chance(q, gx, 17) > 0.5 ? [0.82, 0.78, 0.7] : [0.66, 0.47, 0.38], big = q === 0;
        house(tri, px - x, h - 1, pz - z, chance(q, gz, 18) * 3, big ? 11 : 5 + 3 * chance(q, gz, 19), big ? 5 : 4, big ? 9 : 5, wall as RGB, [0.5, 0.27, 0.21]);
        if (big) house(tri, px - x + 9, h - 1, pz - z, 0, 2.6, 2.6, 17, wall as RGB, [0.36, 0.36, 0.4]);
      }
    }
  }
  private airfields(x: number, z: number, size: number, tri: (...a: any[]) => void) {
    for (const f of FIELDS) {
      if (f.x < x || f.z < z || f.x >= x + size || f.z >= z + size) continue;
      const c = Math.cos(f.heading), s = Math.sin(f.heading), ox = f.x - x, oz = f.z - z;
      const slab = (a: number, b: number, l: number, w: number, y: number, k: RGB) => {
        const p = (u: number, v: number) => [ox + u * c - v * s, f.h + y, oz + u * s + v * c], A = p(a - l / 2, b - w / 2), B = p(a - l / 2, b + w / 2), C = p(a + l / 2, b + w / 2), D = p(a + l / 2, b - w / 2);
        tri(...A, ...B, ...C, ...k); tri(...A, ...C, ...D, ...k);
      };
      slab(0, 0, f.length, f.width, 0.06, [0.46, 0.46, 0.45]); slab(0, 95, f.length * 0.8, 16, 0.05, [0.5, 0.49, 0.46]);
      for (const e of [-0.4, 0, 0.4]) slab(f.length * e, 55, 15, 64, 0.05, [0.5, 0.49, 0.46]);
      for (let q = -11; q <= 11; q++) slab(q * 58, 0, 22, 1.2, 0.12, [0.9, 0.9, 0.86]);
      for (const e of [-1, 1]) for (let q = -3; q <= 3; q++) slab(e * (f.length / 2 - 22), q * 5.5, 26, 2.2, 0.12, [0.9, 0.9, 0.86]);
      for (let q = 0; q < 4; q++) { const a = -330 + q * 130, b = 160; house(tri, ox + a * c - b * s, f.h - 0.5, oz + a * s + b * c, -f.heading, 19, 15, 8, [0.42, 0.46, 0.38], [0.36, 0.4, 0.33]); }
      house(tri, ox + 260 * c - 150 * s, f.h - 0.5, oz + 260 * s + 150 * c, -f.heading, 7, 7, 10, [0.85, 0.83, 0.76], [0.4, 0.4, 0.42]);
    }
  }
}
function house(tri: (...a: any[]) => void, x: number, y: number, z: number, turn: number, w: number, d: number, h: number, wall: RGB, roof: RGB) {
  const c = Math.cos(turn), s = Math.sin(turn), p = (a: number, b: number, e: number) => [x + a * w * c + e * d * s, y + b, z - a * w * s + e * d * c], H = h * 0.62;
  const quad = (A: number[], B: number[], C: number[], D: number[], k: RGB) => { tri(...A, ...B, ...C, ...k); tri(...A, ...C, ...D, ...k); };
  quad(p(-1, 0, 1), p(1, 0, 1), p(1, H, 1), p(-1, H, 1), wall); quad(p(1, 0, -1), p(-1, 0, -1), p(-1, H, -1), p(1, H, -1), wall);
  quad(p(1, 0, 1), p(1, 0, -1), p(1, H, -1), p(1, H, 1), wall); quad(p(-1, 0, -1), p(-1, 0, 1), p(-1, H, 1), p(-1, H, -1), wall);
  tri(...p(1, H, 1), ...p(1, H, -1), ...p(1, h, 0), ...wall); tri(...p(-1, H, -1), ...p(-1, H, 1), ...p(-1, h, 0), ...wall);
  quad(p(-1.05, H - 0.2, 1.1), p(1.05, H - 0.2, 1.1), p(1.05, h, 0), p(-1.05, h, 0), roof); quad(p(1.05, H - 0.2, -1.1), p(-1.05, H - 0.2, -1.1), p(-1.05, h, 0), p(1.05, h, 0), roof);
}
