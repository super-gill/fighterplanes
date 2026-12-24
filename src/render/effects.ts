/** Tracers, smoke, flashes, bits that come off, and clouds. Plain solid shapes, no textures. */
import * as THREE from 'three';
import type { World } from '../sim/world';
import type { V3 } from '../sim/math';
import type { Machine, SimEvent } from '../sim/machine';
import { chance } from '../game/land';

interface Puff { p: V3; v: V3; age: number; life: number; from: number; to: number; r: number; g: number; b: number; glow: boolean }
interface Chip { p: V3; v: V3; spin: V3; age: number; s: V3; c: number }
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), X = new THREE.Vector3(1, 0, 0), D = new THREE.Vector3(), C = new THREE.Color(), E = new THREE.Euler();
/** what leaks look like, and the loss a second that makes a full trail */
const LEAKS: Record<string, { c: [number, number, number]; much: number; life: number; size: number }> = { coolant: { c: [0.93, 0.94, 0.95], much: 0.5, life: 1.8, size: 1.4 }, fuel: { c: [0.86, 0.88, 0.9], much: 0.4, life: 1.1, size: 0.7 }, oil: { c: [0.3, 0.24, 0.17], much: 0.15, life: 1.5, size: 0.9 } };
const MOST = 1400, CLOUDS = 900;

/** a torn off bit of sheet: ragged outline, bent across the middle */
function scrap() {
  const p = [[-0.5, 0.2, -0.1], [-0.22, 0, -0.42], [0.1, -0.15, -0.3], [0.5, 0.35, -0.45], [0.36, 0.2, 0.05], [0.48, 0.5, 0.36], [0, -0.1, 0.5], [-0.14, 0, 0.22], [-0.42, 0.5, 0.4]], g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p.flatMap((v, i) => [[0.02, -0.2, 0.02], v, p[(i + 1) % p.length]]).flat(), 3)); g.computeVertexNormals(); return g;
}

export class Effects {
  readonly group = new THREE.Group();
  private puffs: Puff[] = []; private chips: Chip[] = []; private trail = new Map<Machine, number>();
  private solid = this.many(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ flatShading: true }), MOST);
  private glow = this.many(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ fog: false }), 500);
  private streaks = this.many(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ fog: false }), 600);
  private bits = this.many(scrap(), new THREE.MeshLambertMaterial({ flatShading: true, side: THREE.DoubleSide }), 200);
  private clouds = this.many(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x6d7a88, flatShading: true }), CLOUDS);

  private many(g: THREE.BufferGeometry, m: THREE.Material, n: number) { const o = new THREE.InstancedMesh(g, m, n); o.frustumCulled = false; o.count = 0; o.setColorAt(0, C.set(1, 1, 1)); this.group.add(o); return o; }
  clear() { this.puffs.length = 0; this.chips.length = 0; this.trail.clear(); }
  puff(p: V3, v: V3, life: number, from: number, to: number, c: [number, number, number], glow = false) { if (this.puffs.length < MOST) this.puffs.push({ p: [...p], v: [...v], age: 0, life, from, to, r: c[0], g: c[1], b: c[2], glow }); }

  see(e: SimEvent) {
    const j = (k: number) => (Math.random() - 0.5) * k;
    if (e.type === 'hit') {
      const v: V3 = [e.who.vel[0] * 0.8, e.who.vel[1] * 0.8, e.who.vel[2] * 0.8];
      this.puff(e.pos, v, 0.09, e.blast ? 0.5 : 0.2, e.blast ? 1.1 : 0.35, [1, 0.85, 0.5], true); if (e.blast) this.puff(e.pos, v, 0.7, 0.3, 1.1, [0.45, 0.44, 0.42]);
      this.chips.push({ p: [...e.pos], v: [v[0] + j(20), v[1] + j(20), v[2] + j(20)], spin: [j(20), j(20), j(20)], age: 0, s: [0.12 + 0.25 * Math.random(), 0.1, 0.1 + 0.2 * Math.random()], c: 0x8b9094 });
    } else if (e.type === 'break' || e.type === 'shed') {
      const p = e.part, off = e.type === 'shed' || e.off; // the piece itself falls away as it was drawn (torn.ts); these are the splinters
      if (off) for (let i = p.kind === 'foil' ? 4 : 2; i > 0; i--) this.chips.push({ p: [e.pos[0] + j(0.8), e.pos[1] + j(0.4), e.pos[2] + j(0.8)], v: [e.vel[0] * 0.9 + j(14), e.vel[1] * 0.9 + j(14), e.vel[2] * 0.9 + j(14)], spin: [j(16), j(16), j(16)], age: 0, s: [0.1 + 0.45 * Math.random(), 0.12, 0.1 + 0.3 * Math.random()], c: Math.random() < 0.5 ? 0x66706a : 0x9aa0a3 });
      if (off || p.kind === 'motor') for (let i = 0; i < 2; i++) this.puff(e.pos, [e.vel[0] * 0.6 + j(8), e.vel[1] * 0.6 + j(8), e.vel[2] * 0.6 + j(8)], 0.9, 0.5, 1.8, [0.3, 0.29, 0.28]);
      // a tank that has burst while it burned, or anything that hits the ground with fuel in it
      const slow = e.who.touching ? 0.1 : 0.7; if (p.kind === 'lump' && p.holds && e.type === 'break' && (e.who.touching || e.who.burning)) for (let i = 0; i < 10; i++) { this.puff(e.pos, [e.vel[0] * slow + j(14), e.vel[1] * slow + 4 + j(14), e.vel[2] * slow + j(14)], 0.5 + Math.random() * 0.6, 1, 3.4, [1, 0.55 + j(0.3), 0.16], true); this.puff(e.pos, [e.vel[0] * slow * 0.6 + j(9), 5 + j(6), e.vel[2] * slow * 0.6 + j(9)], 3 + Math.random() * 3, 1.4, 6, [0.16, 0.155, 0.15]); }
    } else if (e.type === 'ground') this.puff(e.pos, [j(2), 5, j(2)], 0.8, 0.4, e.blast ? 2.2 : 1.1, [0.55, 0.49, 0.38]);
    else if (Math.random() < 0.15) this.puff(e.pos, [e.who.vel[0] * 0.4, 2.5, e.who.vel[2] * 0.4], 1.1, 0.5, 2.4, [0.52, 0.46, 0.36]);
  }
  /** Smoke from what is damaged and vapour off the tips in hard turns. */
  private follow(m: Machine, dt: number, d: number) {
    let t = (this.trail.get(m) ?? 0) - dt; if (t > 0 || d > 6000) { this.trail.set(m, t); return; }
    t = d > 1800 ? 0.07 : 0.03; this.trail.set(m, t); const t0 = t, fine = d < 500 ? 3 : 1; // near by, a leak is a line and not a string of beads
    const e = m.motors[0]; if (!e) return;
    const v: V3 = [m.vel[0] * 0.15, m.vel[1] * 0.15 + 0.6, m.vel[2] * 0.15], engine = m.health(e.part.id), parts = m.plan.parts, spot = (i: number) => (parts[i].zone ?? parts[i]).at;
    if (m.speed > 12 || m.burning) {
      if (engine < 0.45 && (engine > 0 || m.shafts[0].omega > 5)) this.puff(m.place([0.6, 0.3, 0]), v, 2.6, 0.5, 2.6, [0.12, 0.12, 0.12]); else if (engine < 0.75 && engine > 0) this.puff(m.place([0.6, 0.3, 0]), v, 1.5, 0.35, 1.5, [0.42, 0.42, 0.42]);
      if (e.temp > e.part.heat.limit && engine > 0) this.puff(m.place([1.2, 0.2, 0]), v, 1.6, 0.25, 1.5, [0.8, 0.8, 0.8]);
      // each liquid trails from the hole it comes out of: coolant thick and white, fuel a thin pale mist, oil brown
      for (const k of m.supplies) {
        const look = LEAKS[k.part.id]; if (!look || k.out <= k.part.full * 1e-5) continue; const much = Math.min(1, 0.35 + k.out / look.much);
        for (const t of k.through) if (t.i >= 0 && !t.shut && m.holes[t.i] > 0 && !m.gone[t.i]) { const at = m.place(spot(t.i)); for (let q = 0; q < fine; q++) this.puff([at[0] - m.vel[0] * t0 * q / fine, at[1] - m.vel[1] * t0 * q / fine, at[2] - m.vel[2] * t0 * q / fine], v, look.life * much, 0.1, look.size * much * 0.75, look.c); }
      }
      if (m.burning) for (let i = 0; i < parts.length; i++) { const f = m.fires[i]; if (!f) continue; const at = m.place(spot(i)); for (let q = 0; q < fine; q++) { const h = Math.random(), k = 0.78 + 0.1 * Math.random(), j = () => (Math.random() - 0.5) * 5; this.puff(at, [m.vel[0] * k + j(), m.vel[1] * k + j(), m.vel[2] * k + j()], 0.1 + 0.16 * h, 0.16 + 0.3 * f, 0.2 + 0.55 * f, [1, 0.42 + 0.45 * h, 0.1 + 0.25 * h], true); } for (let q = 0; q < fine; q++) this.puff([at[0] - m.vel[0] * t0 * q / fine, at[1] - m.vel[1] * t0 * q / fine, at[2] - m.vel[2] * t0 * q / fine], v, 2.4, 0.3, 0.8 + 2 * f, [0.1, 0.1, 0.1]); }
    }
    if (d < 1800 && m.load[1] > 4.6 && m.speed > 70) for (const f of m.foils) if (/[RL]8$/.test(f.part.id) && !m.gone[m.index[f.part.id]]) this.puff(m.place(f.part.at), [0, 0, 0], 0.55, 0.05, 0.13, [0.95, 0.96, 0.97]);
  }

  update(w: World, eye: V3, dt: number, ahead: number, wide: number) {
    for (const m of w.machines) if (m.awake) this.follow(m, dt, Math.hypot(m.pos[0] - eye[0], m.pos[1] - eye[1], m.pos[2] - eye[2]));
    let a = 0, b = 0, k = 0; Q.identity();
    for (const p of this.puffs) {
      p.age += dt; if (p.age >= p.life) continue; this.puffs[k++] = p;
      const slow = Math.exp(-1.3 * dt); p.v[0] *= slow; p.v[1] *= slow; p.v[2] *= slow; for (let i = 0; i < 3; i++) p.p[i] += p.v[i] * dt;
      const t = p.age / p.life, near = Math.hypot(p.p[0] - eye[0], p.p[1] - eye[1], p.p[2] - eye[2]), r = Math.min(near * 0.09, (p.from + (p.to - p.from) * Math.sqrt(t)) * (t > 0.6 ? Math.sqrt((1 - t) / 0.4) : 1)) /* none so close that it blocks the view */, o = p.glow ? this.glow : this.solid, n = p.glow ? b : a;
      if (n >= o.instanceMatrix.count) continue;
      Q.setFromEuler(E.set(p.from * 9 + t, p.to * 5, t)); M.compose(P.set(p.p[0] - eye[0], p.p[1] - eye[1], p.p[2] - eye[2]), Q, S.set(r, r, r)); o.setMatrixAt(n, M); o.setColorAt(n, C.setRGB(p.r, p.g, p.b, THREE.SRGBColorSpace)); p.glow ? b++ : a++;
    }
    this.puffs.length = k; this.done(this.solid, a); this.done(this.glow, b);
    let n = 0;
    for (const r of w.rounds) {
      if (!r.kind.tracer || n >= 600 || r.age < 0.02) continue; const x = r.pos[0] + r.vel[0] * ahead - eye[0], y = r.pos[1] + r.vel[1] * ahead - eye[1], z = r.pos[2] + r.vel[2] * ahead - eye[2], d = Math.hypot(x, y, z), sp = Math.hypot(...r.vel);
      const big = r.kind.size, w = Math.max(0.025 * big, d * 0.0011 * wide * (0.7 + 0.3 * big)); D.set(r.vel[0] / sp, r.vel[1] / sp, r.vel[2] / sp); Q.setFromUnitVectors(X, D);
      M.compose(P.set(x, y, z), Q, S.set(5 + 4 * big, w, w)); this.streaks.setMatrixAt(n, M); this.streaks.setColorAt(n, r.from.launchers.length > 4 ? C.set(big > 1 ? 0xffd9a0 : 0xffb0a0) : C.set(big > 1 ? 0xfff0a8 : 0xc8ffb0)); n++;
    }
    this.done(this.streaks, n); n = 0; k = 0;
    for (const c of this.chips) {
      c.age += dt; if (c.age > 9 || (c.p[1] < 1000 && c.p[1] < w.ground.height(c.p[0], c.p[2]))) continue; this.chips[k++] = c;
      const s = Math.exp(-0.7 * dt); c.v[0] *= s; c.v[1] = c.v[1] * s - 9.8 * dt; c.v[2] *= s; for (let i = 0; i < 3; i++) c.p[i] += c.v[i] * dt; if (n >= 200) continue;
      Q.setFromEuler(E.set(c.spin[0] * c.age, c.spin[1] * c.age, c.spin[2] * c.age)); M.compose(P.set(c.p[0] - eye[0], c.p[1] - eye[1], c.p[2] - eye[2]), Q, S.set(...c.s)); this.bits.setMatrixAt(n, M); this.bits.setColorAt(n, C.set(c.c)); n++;
    }
    this.chips.length = k; this.done(this.bits, n); this.sky(eye);
  }
  private done(o: THREE.InstancedMesh, n: number) { o.count = n; o.instanceMatrix.needsUpdate = true; if (o.instanceColor) o.instanceColor.needsUpdate = true; }

  private skyAt = ''; private lumps: [number, number, number, number, number][] = [];
  private sky(eye: V3) {
    const G = 3600, cx = Math.floor(eye[0] / G), cz = Math.floor(eye[2] / G), key = `${cx},${cz}`;
    if (key !== this.skyAt) {
      this.skyAt = key; this.lumps.length = 0;
      for (let r = 0; r <= 6; r++) for (let i = cx - r; i <= cx + r; i++) for (let j = cz - r; j <= cz + r; j++) {
        if (Math.max(Math.abs(i - cx), Math.abs(j - cz)) !== r || chance(i, j, 31) > 0.5) continue; const x = (i + chance(i, j, 32)) * G, z = (j + chance(i, j, 33)) * G, y = 1750 + 700 * chance(i, j, 34), n = 4 + Math.floor(5 * chance(i, j, 35)), big = 130 + 190 * chance(i, j, 36);
        for (let q = 0; q < n && this.lumps.length < CLOUDS; q++) { const s = big * (0.5 + 0.6 * chance(i * 9 + q, j, 37)); this.lumps.push([x + (chance(i * 9 + q, j, 38) - 0.5) * big * 4, y + s * 0.25 * chance(i * 9 + q, j, 40), z + (chance(i * 9 + q, j, 39) - 0.5) * big * 3, s, s * 0.56]); }
      }
      this.clouds.count = this.lumps.length;
    }
    Q.identity(); this.lumps.forEach((c, i) => { M.compose(P.set(c[0] - eye[0], c[1] - eye[1], c[2] - eye[2]), Q, S.set(c[3], c[4], c[3])); this.clouds.setMatrixAt(i, M); }); this.clouds.instanceMatrix.needsUpdate = true;
  }
}
