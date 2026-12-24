/** The way each aircraft came, as a line in the sky. */
import * as THREE from 'three';
import type { Flight } from '../sim/recorder';
import type { V3 } from '../sim/math';

export class Paths {
  readonly group = new THREE.Group(); private all: { line: THREE.Line; from: V3; every: number; first: number; n: number }[] = [];
  set(f: Flight | null, colour: (i: number) => string) {
    for (const p of this.all) { this.group.remove(p.line); p.line.geometry.dispose(); (p.line.material as THREE.Material).dispose(); } this.all = []; if (!f) return;
    f.crafts.forEach((c, i) => {
      const k = c.track; if (!k.rows) return; const step = Math.max(1, Math.round(f.rate / 10 / k.every)), n = Math.ceil(k.rows / step), from: V3 = [k.get(0, 0), k.get(0, 1), k.get(0, 2)], v = new Float32Array(n * 3); // near its own start, so that short numbers will do
      for (let r = 0; r < n; r++) for (let j = 0; j < 3; j++) v[r * 3 + j] = k.get(r * step, j) - from[j];
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(v, 3)); const line = new THREE.Line(g, new THREE.LineBasicMaterial({ color: colour(i), transparent: true, opacity: 0.85, fog: false })); line.frustumCulled = false; this.group.add(line); this.all.push({ line, from, every: step * k.every / f.rate, first: k.from / f.rate, n });
    });
  }
  /** `back`: seconds of it to show */
  update(eye: V3, t: number, back: number) { for (const p of this.all) { const b = Math.max(0, Math.min(p.n, Math.floor((t - p.first) / p.every) + 1)), a = Math.max(0, b - Math.ceil(back / p.every)); p.line.geometry.setDrawRange(a, b - a); p.line.position.set(p.from[0] - eye[0], p.from[1] - eye[1], p.from[2] - eye[2]); } }
}
