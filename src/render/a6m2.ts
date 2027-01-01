/**
 * The Mitsubishi A6M2 Model 21 as drawn: 1941 to 1942, off a carrier. Small Sakae 12 cowling, long glass house, wing tips that fold, rounded, short 20 mm guns inside the wing,
 * retracting tail wheel, aerial mast, no drop tank.
 * Not to be mixed in: the square tips of the Model 32, the exhaust stacks and single long wing of the Model 52, the long barrels of the later 20 mm.
 *
 * Metres, from the sim's origin: thrust line, level with the wing's quarter chord in the middle. x forward, y up, z right.
 * Where the numbers come from:
 *   outline         three views by Kaboldy on Wikimedia Commons, see checks/shapes/a6m2.ts. Only measurements were taken from it
 *   sizes           published: 12.0 m across, 9.06 m long, wing 22.44 m2, airscrew 2.90 m, track 3.50 m, tyres 600 x 175 mm
 *   wing section    NACA 2315 to 3309 and two degrees at the root, both quoted; dihedral off the front view
 *   small details   the same drawing. Sizes of these are by eye, and so is what the hood's frames hold
 *   paint           the plain grey with a touch of green of the first carrier Zeros, black cowling, red discs without a border on the light paint
 */
import { cross, sub, unit, type V3 } from '../sim/math';
import type { Blueprint, Foil, Rotor } from '../sim/parts';
import { PLAN } from '../vehicles/a6m2';
import { lump } from './bf109';
import { along, camber, disc, drape, fold, ink, naca, propeller, roundel, Shape, type Kit, type Leg, type P2, type Piece, type Tri } from './kit';

const RAD = Math.PI / 180;
const grey = ink(0xa7aa97), cloth = ink(0xb3b5a6), black = ink(0x1c1d1f), cowl = ink(0x24272c), inside = ink(0x3c4a42), steel = ink(0x8b9094), white = ink(0xe6e4da), leather = ink(0x4a3524), core = ink(0x34373a), red = ink(0xa52a22), metal = ink(0xb5b8ba), seam = ink(0x85897a), pipe = ink(0x4d3d33), soot = ink(0x8d8f80);

// ---- body: [x, height of the widest point, half width, top, bottom, squareness (1 is an ellipse, less is boxier)]
type Frame = [number, number, number, number, number, number];
export const FRAMES: Frame[] = [
  [1.8, -0.02, 0.485, 0.47, -0.51, 1], [1.69, -0.025, 0.558, 0.561, -0.606, 1], [1.581, -0.03, 0.586, 0.588, -0.648, 1], [1.363, -0.03, 0.591, 0.606, -0.661, 1], [1.145, -0.03, 0.584, 0.616, -0.66, 1], [0.9, -0.03, 0.572, 0.622, -0.655, 1], [0.88, -0.03, 0.53, 0.6, -0.62, 1],
  [0.6, -0.03, 0.52, 0.624, -0.61, 1], [0.382, -0.02, 0.512, 0.648, -0.61, 0.98], [0.164, -0.02, 0.507, 0.682, -0.61, 0.95], [0.02, -0.02, 0.505, 0.62, -0.611, 0.92], [-0.273, -0.02, 0.502, 0.6, -0.616, 0.9], [-0.927, -0.01, 0.5, 0.6, -0.611, 0.9], [-1.69, 0, 0.496, 0.6, -0.593, 0.92], [-2.127, 0, 0.494, 0.605, -0.579, 0.95],
  [-2.454, 0, 0.489, 0.613, -0.565, 1], [-3.0, 0, 0.458, 0.57, -0.539, 1], [-3.435, 0, 0.426, 0.537, -0.51, 1], [-3.872, 0, 0.389, 0.508, -0.478, 1], [-4.308, 0.01, 0.343, 0.471, -0.437, 1], [-4.853, 0.02, 0.29, 0.44, -0.4, 1], [-5.507, 0.02, 0.225, 0.36, -0.293, 1], [-5.773, 0.02, 0.19, 0.32, -0.255, 1], [-6.053, 0.01, 0.136, 0.285, -0.205, 1], [-6.38, 0, 0.083, 0.22, -0.156, 1], [-6.598, -0.02, 0.048, 0.08, -0.12, 1], [-6.715, -0.065, 0.022, -0.035, -0.095, 1],
];
const SIDES = 18, power = (v: number, e: number) => Math.sign(v) * Math.abs(v) ** e;
const frameAt = (x: number): Frame => { let i = 0; while (i < FRAMES.length - 2 && x < FRAMES[i + 1][0]) i++; const a = FRAMES[i], b = FRAMES[i + 1], f = Math.min(1, Math.max(0, (x - a[0]) / (b[0] - a[0]))); return a.map((v, k) => v + (b[k] - v) * f) as Frame; };
const onFrame = (f: Frame, a: number): V3 => { const c = Math.cos(a), v = power(c, f[5]); return [f[0], f[1] + v * (c > 0 ? f[3] - f[1] : f[1] - f[4]), f[2] * power(Math.sin(a), f[5])]; };
/** half width of the body at a height */
const beam = (x: number, y: number) => { const f = frameAt(x), v = Math.min(1, Math.abs((y - f[1]) / (y > f[1] ? f[3] - f[1] : f[1] - f[4]))); return f[2] * Math.sqrt(Math.max(0, 1 - v ** (2 / f[5]))) ** f[5]; };

function body(): Piece {
  const s = new Shape(), sides: [Tri[], Tri[]] = [[], []], tops: Tri[] = [], ring = FRAMES.map((f) => Array.from({ length: SIDES }, (_, k) => onFrame(f, k / SIDES * Math.PI * 2)));
  for (let i = 0; i + 1 < ring.length; i++) for (let k = 0; k < SIDES; k++) {
    const x = (FRAMES[i][0] + FRAMES[i + 1][0]) / 2, a = (k + 0.5) / SIDES * Math.PI * 2, c = Math.cos(a), z = Math.sin(a);
    const q: [V3, V3, V3, V3] = [ring[i][k], ring[i + 1][k], ring[i + 1][(k + 1) % SIDES], ring[i][(k + 1) % SIDES]]; (z > 0 ? sides[0] : sides[1]).push([q[0], q[1], q[2]], [q[0], q[2], q[3]]); if (c > 0) tops.push([q[0], q[1], q[2]], [q[0], q[2], q[3]]);
    if (x < 0.1 && x > -2.2 && c > 0.8) s.quad(...q, inside); // the cockpit, seen through the glass
    else if (x > 0.88) s.quad(...q, cowl);
    else if (x > 0.1) s.patchy(q, (p) => p[1] - along([[0.9, 0.3], [0.4, 0.36], [0, 0.44]], p[0]), cowl, grey); // black runs on over the guns, against glare
    else s.quad(...q, grey);
  }
  s.fan(ring[ring.length - 1], grey);
  // lip of the cowling, and the two rows of cylinders behind it
  const hoop = (x: number, r: number, y = -0.02): V3[] => Array.from({ length: SIDES }, (_, k): V3 => [x, y + r * Math.cos(k / SIDES * Math.PI * 2), r * Math.sin(k / SIDES * Math.PI * 2)]);
  s.tube([ring[0], hoop(1.825, 0.445), hoop(1.8, 0.41), hoop(1.6, 0.42)], cowl); s.fan(hoop(1.36, 0.43), black); s.tube([hoop(1.6, 0.42), hoop(1.36, 0.43)], black);
  s.tube([hoop(1.78, 0.1), hoop(1.72, 0.17), hoop(1.5, 0.18)], steel, steel);
  for (let n = 0; n < 14; n++) { const a = ((n % 7) + (n < 7 ? 0 : 0.5)) / 7 * Math.PI * 2, x = n < 7 ? 1.64 : 1.48, at = (r: number, t: number, d: number): V3 => [x + d, -0.02 + r * Math.cos(a) - t * Math.sin(a), r * Math.sin(a) + t * Math.cos(a)], box = (r: number, t: number): V3[] => [at(r, -t, 0.05), at(r, t, 0.05), at(r, t, -0.05), at(r, -t, -0.05)]; s.tube([box(0.17, 0.05), box(0.3, 0.07), box(0.4, 0.07)], n % 2 ? core : steel, undefined, core); }
  for (const d of [1, -1]) {
    // one exhaust pipe each side, low behind the cowling
    const y = -0.45, z = beam(0.8, y), r = (x: number, out: number, h: number): V3[] => Array.from({ length: 6 }, (_, j): V3 => [x, y + h * Math.cos(j / 3 * Math.PI), d * (z + out) + h * Math.sin(j / 3 * Math.PI)]); s.tube([r(0.96, 0.0, 0.055), r(0.74, 0.05, 0.055), r(0.6, 0.075, 0.05)], pipe, undefined, black);
    // 7.7 mm guns, in troughs on top of the cowling
    const gun = (x: number, q: number): V3[] => Array.from({ length: 6 }, (_, j): V3 => [x, 0.545 + q * Math.sin(j / 3 * Math.PI), d * 0.245 + q * Math.cos(j / 3 * Math.PI)]); s.tube([gun(0.35, 0.024), gun(0.86, 0.02)], black, undefined, black);
  }
  // oil cooler in its scoop under the cowling
  const mouth = (x: number, w: number, top: number, low: number): V3[] => ([[w, top], [w, low + 0.06], [w * 0.6, low], [-w * 0.6, low], [-w, low + 0.06], [-w, top]] as P2[]).map(([z, y]): V3 => [x, y, z]);
  s.tube([mouth(1.09, 0.17, -0.58, -0.755), mouth(0.8, 0.18, -0.55, -0.76), mouth(0.55, 0.16, -0.55, -0.72), mouth(0.4, 0.12, -0.55, -0.62)], (i) => (i ? grey : cowl), black, black);
  // seat and gun sight
  s.tube([[[-1.02, 0.28, 0.2], [-1.1, 0.66, 0.17], [-1.1, 0.66, -0.17], [-1.02, 0.28, -0.2]], [[-1.05, 0.28, 0.2], [-1.13, 0.66, 0.17], [-1.13, 0.66, -0.17], [-1.05, 0.28, -0.2]]], metal, metal, metal);
  s.tube([[[-0.3, 0.6, 0.05], [-0.3, 0.82, 0.045], [-0.3, 0.82, -0.045], [-0.3, 0.6, -0.05]], [[-0.4, 0.6, 0.05], [-0.4, 0.78, 0.045], [-0.4, 0.78, -0.045], [-0.4, 0.6, -0.05]]], black, black, black);
  // paint: discs, gills, seam where the tail comes off, stain behind the exhaust, gun troughs
  const paint = new Shape(), marks: { p: P2[]; k: typeof red }[] = [{ p: [[0.58, -0.37], [0.58, -0.53], [-0.3, -0.5], [-0.9, -0.38], [-0.3, -0.33]], k: soot }, { p: [[-2.36, -0.6], [-2.36, 0.6], [-2.375, 0.6], [-2.375, -0.6]], k: seam }, ...roundel([-3.15, 0.03], [[0.33, red]])];
  for (let i = 0; i < 5; i++) marks.push({ p: [[1.05, 0.38 - i * 0.14], [1.05, 0.39 - i * 0.14], [0.9, 0.39 - i * 0.14], [0.9, 0.38 - i * 0.14]], k: seam }); marks.push({ p: [[1.06, -0.3], [1.06, 0.5], [1.045, 0.5], [1.045, -0.3]], k: seam });
  for (const [i, d] of [[0, 1], [1, -1]]) drape(paint, marks, sides[i], [0, 1], [0, 0, d * 0.012]);
  drape(paint, [0.245, -0.245].map((z) => ({ p: [[0.86, z - 0.04], [0.86, z + 0.04], [1.5, z + 0.035], [1.66, z], [1.5, z - 0.035]] as P2[], k: black })), tops, [0, 2], [0, 0.008, 0]);
  return { skin: s, paint };
}

// ---- hood: windscreen, a sliding part and a long tail of glass, all in small panes. [x, height of the top, half width there, height and half width of the shoulder, half width of the sill]
const HOOD: [number, number, number, number, number, number][] = [[-0.37, 1.006, 0.13, 0.84, 0.27, 0.32], [-0.6, 1.02, 0.13, 0.845, 0.28, 0.33], [-0.89, 1.021, 0.13, 0.845, 0.28, 0.33], [-1.145, 0.992, 0.12, 0.825, 0.275, 0.33], [-1.47, 0.928, 0.11, 0.78, 0.255, 0.31], [-1.8, 0.845, 0.1, 0.72, 0.225, 0.28], [-2.127, 0.745, 0.08, 0.66, 0.17, 0.22], [-2.38, 0.625, 0.04, 0.61, 0.08, 0.1]];
function hood(): { glass: Shape; frame: Shape } {
  const glass = new Shape(), frame = new Shape(), left = (p: V3): V3 => [p[0], p[1], -p[2]];
  const bar = (a: V3, b: V3, w = 0.012) => { const x = unit(sub(b, a)), y = unit(cross(x, Math.abs(x[1]) > 0.7 ? [1, 0, 0] : [0, 1, 0])), z = cross(x, y), r = (p: V3): V3[] => [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([u, v]) => p.map((c, i) => c + w * (u * y[i] + v * z[i])) as V3); frame.tube([r(a), r(b)], grey); };
  const rows = HOOD.map(([x, y, a, h, b, c]): [V3, V3, V3] => [[x, 0.53 + 0.05 * Math.max(0, -x - 1.8), c], [x, h, b], [x, y, a]]), nose: V3 = [0.14, 0.69, 0.1], low: V3 = [0.02, 0.57, 0.27];
  glass.quad(nose, rows[0][2], left(rows[0][2]), left(nose), white); bar(nose, left(nose)); bar(rows[0][2], left(rows[0][2]), 0.018);
  for (const m of [(p: V3) => p, left]) {
    glass.quad(m(nose), m(low), m(rows[0][1]), m(rows[0][2]), white); glass.tri(m(low), m(rows[0][0]), m(rows[0][1]), white); bar(m(nose), m(rows[0][2])); bar(m(low), m(rows[0][1])); bar(m(nose), m(low)); bar(m(low), m(rows[0][0]));
    for (let i = 0; i < rows.length; i++) { const w = i === 0 || i === 3 ? 0.018 : 0.011; bar(m(rows[i][0]), m(rows[i][1]), w); bar(m(rows[i][1]), m(rows[i][2]), w); if (i + 1 < rows.length) for (let j = 0; j < 3; j++) { if (j < 2) glass.quad(m(rows[i][j]), m(rows[i + 1][j]), m(rows[i + 1][j + 1]), m(rows[i][j + 1]), white); bar(m(rows[i][j]), m(rows[i + 1][j]), 0.011); } }
  }
  for (let i = 0; i + 1 < rows.length; i++) { glass.quad(rows[i][2], rows[i + 1][2], left(rows[i + 1][2]), left(rows[i][2]), white); bar(rows[i + 1][2], left(rows[i + 1][2]), i === 2 ? 0.018 : 0.011); }
  return { glass, frame };
}

// ---- wing
export const HALF = 6, ROOT_Y = -0.41, DIHEDRAL = 5.4 * RAD;
const LE = PLAN.map(([z, a]): P2 => [z, a]), TE = PLAN.map(([z, a, b]): P2 => [z, a - (a - b) * 0.976]); // brought to the published area
export const wingEdges = (z: number): P2 => [along(LE, z), along(TE, z)];
const chord = (z: number) => { const [a, b] = wingEdges(z); return a - b; };
/** a point on the wing's skin: k of the chord back, on the upper (1), lower (-1) or camber (0) line, or part of the way out to it */
const onWing = (z: number, k: number, face: number): V3 => {
  const c = chord(z), [le] = wingEdges(z), out = z / HALF;
  return [le - k * c, ROOT_Y + z * Math.tan(DIHEDRAL) + (0.25 - k) * c * Math.sin((2 - 2.5 * out) * RAD) + c * (camber(k, 0.02 + 0.01 * out, 0.3) + face * naca(k, 0.15 - 0.06 * out)), z];
};
const FLAP_IN = 0.69, AILERON_IN = 2.26, AILERON_OUT = 5.49, TIP = 5.365, STRIPS = 8, FACES = [0, 0.025, 0.1, 0.25, 0.45, 0.62], /** ribs and spars stop short of the skin, or they would flicker through it */ INSIDE = 0.85;
/** where the hinge of whatever is on the trailing edge lies, as a part of the chord. Ailerons 16.5 to 8 inches deep (Tactical and Technical Trends no. 8), flaps off the drawing */
const hingeAt = (z: number) => 1 - (z < AILERON_IN ? along([[FLAP_IN, 0.54], [AILERON_IN, 0.45]], z) : along([[AILERON_IN, 0.42], [AILERON_OUT, 0.2], [HALF, 0.01]], z)) / chord(z);
function wing(plan: Blueprint, side: 1 | -1): Piece[] {
  const out: Piece[] = [], tag = side > 0 ? 'R' : 'L', w = (p: V3): V3 => [p[0], p[1], p[2] * side], d = HALF / STRIPS, foils = plan.parts.filter((p): p is Foil => p.kind === 'foil' && p.group === 'wing');
  const travel = (act: string) => foils.find((p) => p.at[2] * side > 0 && p.hinges?.some((h) => h.on === act))!.hinges!.find((h) => h.on === act)!;
  const line = (z: number, k: typeof seam) => [{ p: [[0.5, side * (z - 0.008)], [0.5, side * (z + 0.008)], [-1.2, side * (z + 0.008)], [-1.2, side * (z - 0.008)]] as P2[], k }], upperPaint = [...roundel([-0.3, side * 4.2], [[0.55, red]]), ...line(TIP, seam)], lowerPaint = [...roundel([-0.3, side * 4.2], [[0.55, red]]), ...line(TIP, seam), { p: roundel([BAY[0], side * BAY[1]], [[0.31, inside]])[0].p, k: inside }, { p: [[0.33, side * 0.8], [0.15, side * 0.8], [0.22, side * 1.72], [0.36, side * 1.72]] as P2[], k: inside }]; // wheel wells
  for (let n = 0; n < STRIPS; n++) {
    const a = n * d, b = a + d, s = new Shape(), paint = new Shape(), upper: Tri[] = [], lower: Tri[] = [], cuts = n === 7 ? [0, 0.3, 0.448, 0.668, 0.7787, 0.8893, 0.9533, 1] : [0, 1];
    const zs = [...cuts.map((c) => a + c * d), ...[FLAP_IN, AILERON_IN, AILERON_OUT].filter((z) => z > a + 0.005 && z < b - 0.005)].sort((p, q) => p - q), moving: { act: string; skin: Shape; at: V3; end: V3 }[] = [];
    for (let i = 0; i + 1 < zs.length; i++) {
      const p = zs[i], q = zs[i + 1], mean = (p + q) / 2, act = mean < FLAP_IN ? '' : mean < AILERON_IN ? 'flaps' : mean < AILERON_OUT ? 'ailerons' : '', at = (z: number, k: number, f: number) => w(onWing(z, k, f)), hp = hingeAt(p + 1e-6), hq = hingeAt(q - 1e-6);
      for (const face of [1, -1] as const) for (let j = 0; j + 1 < FACES.length + 1; j++) {
        const [k0, k1] = [FACES[j], FACES[j + 1]], c: [V3, V3, V3, V3] = [at(p, k0, face), at(q, k0, face), at(q, k1 ?? hq, face), at(p, k1 ?? hp, face)];
        s.quad(...c, grey);
        if (j > 1) (face > 0 ? upper : lower).push([c[0], c[1], c[2]], [c[0], c[2], c[3]]);
      }
      const up: [V3, V3, V3, V3] = [at(p, hp, 1), at(q, hq, 1), at(q, 1, 0), at(p, 1, 0)], low: [V3, V3, V3, V3] = [at(p, hp, -1), at(q, hq, -1), up[2], up[3]];
      if (act !== 'ailerons') { s.quad(...up, grey); if (!act) { s.quad(...low, grey); continue; } }
      let m = moving.find((v) => v.act === act); if (!m) moving.push(m = { act, skin: new Shape(), at: act === 'flaps' ? at(p, hp, -1) : at(p, hp, 0), end: [0, 0, 0] }); m.end = act === 'flaps' ? at(q, hq, -1) : at(q, hq, 0);
      const o = m.at, move = (v: V3): V3 => [v[0] - o[0], v[1] - o[1], v[2] - o[2]], shut = (e: V3[]) => m!.skin.fan(e.map(move), inside);
      m.skin.quad(...(low.map(move) as typeof low), act === 'ailerons' ? cloth : grey);
      if (act === 'flaps') { s.quad(...(up.map((v, i): V3 => [v[0], v[1] - (i < 2 ? 0.02 : 0), v[2]]) as typeof up), inside); continue; } // a split flap: the upper skin stays
      m.skin.quad(...(up.map(move) as typeof up), cloth); shut([up[0], up[3], low[0]]); shut([up[1], up[2], low[1]]);
      s.quad(at(p, hp, INSIDE), at(q, hq, INSIDE), at(q, hq, -INSIDE), at(p, hp, -INSIDE), inside);
    }
    // ends, seen when the next strip has gone or a surface moves
    const rib = (z: number) => s.fan([...[...FACES, hingeAt(z)].map((k) => w(onWing(z, k, INSIDE))), ...[...FACES.slice(1), hingeAt(z)].reverse().map((k) => w(onWing(z, k, -INSIDE)))], inside);
    if (n) rib(a); if (n < 7) rib(b);
    // the short 20 mm ends at the front edge, over a bulge for its drum
    if (n === 2) { const z = 1.95, y = onWing(z, 0.03, 0)[1], g = (x: number, q: number): V3[] => Array.from({ length: 7 }, (_, j) => w([x, y + q * Math.cos(j / 3.5 * Math.PI), z + q * Math.sin(j / 3.5 * Math.PI)])), t = new Shape(); t.tube([g(0.42, 0.034), g(0.56, 0.03)], core, undefined, black); out.push({ id: `20 mm ${tag}`, skin: t }); lump(s, w([-0.35, onWing(z, 0.34, -1)[1], z]), [0.3, 0.04, 0.17], grey); }
    if (n === 6 && side < 0) { const y = onWing(4.83, 0.02, 0)[1], g = (x: number, r: number): V3[] => [w([x, y + r, 4.83]), w([x, y, 4.83 + r]), w([x, y - r, 4.83]), w([x, y, 4.83 - r])]; s.tube([g(0.28, 0.016), g(0.91, 0.01)], steel, undefined, black); } // pitot tube
    drape(paint, upperPaint, upper, [0, 2], [0, 0.01, 0]); drape(paint, lowerPaint, lower, [0, 2], [0, -0.01, 0]);
    const id = `wing ${tag}${n + 1}`; out.push({ id, skin: s, paint: paint.size ? paint : undefined });
    for (const m of moving) { const h = travel(m.act); out.push({ id, skin: m.skin, hinge: { act: m.act, at: m.at, axis: unit(m.end.map((v, i) => (v - m.at[i]) * side) as V3), up: h.up, down: h.down, lift: [0, 1, 0] } }); }
  }
  // fillet: carries the wing's skin up into the body and, behind the wing, back along it to a point
  const fill = new Shape(), edge: [V3, V3][] = [], T = FLAP_IN;
  for (const k of [0, 0.06, 0.2, 0.4, 0.6, 0.8, 1]) { const p = onWing(T, k, 1), hy = p[1] + along([[0, 0.01], [0.06, 0.03], [0.3, 0.06], [0.6, 0.12], [0.8, 0.17], [1, 0.21]], k); edge.push([w(p), w([p[0], hy, beam(p[0], hy) - 0.004])]); }
  for (const [x, z, y, up] of [[-2.1, 0.57, -0.44, 0.17], [-2.35, 0.46, -0.42, 0.1], [-2.6, 0.3, -0.45, 0]]) edge.push([w([x, y, z]), w([x, y + up, beam(x, y + up) - 0.004])]);
  for (let i = 0; i + 1 < edge.length; i++) { const [a, b] = edge[i], [c, e] = edge[i + 1], m = (p: V3, q: V3): V3 => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 - 0.025, (p[2] + q[2]) / 2], h = m(a, b), j = m(c, e); fill.quad(a, c, j, h, grey); fill.quad(h, j, e, b, grey); if (i >= 6) fill.quad(a, c, [c[0], frameAt(c[0])[4] + 0.01, side * 0.08], [a[0], frameAt(a[0])[4] + 0.01, side * 0.08], grey); }
  out.push({ id: `wing ${tag}1`, skin: fill });
  return out;
}

// ---- tail
export const TAIL_HALF = 2.345, TAIL_Y = 0.13, ELEVATOR = -5.44, RUDDER = -5.773;
/** half span against x for the leading and trailing edges */
export const TAIL_LE: P2[] = [[0, -4.24], [0.542, -4.435], [0.79, -4.522], [1.117, -4.635], [1.451, -4.748], [1.782, -4.862], [1.947, -4.921], [2.113, -5.026], [2.278, -5.15], [TAIL_HALF, -5.3]], TAIL_TE: P2[] = [[0.1, -5.6], [0.3, -5.79], [0.542, -5.78], [0.79, -5.753], [1.117, -5.712], [1.451, -5.675], [1.782, -5.637], [1.947, -5.62], [2.113, -5.525], [2.278, -5.449], [TAIL_HALF, -5.441]];
/** height against x for the fin's front; the rudder's back and front measured from its hinge, with the horn that reaches over the fin */
export const FIN_LE: P2[] = [[0.38, -4.3], [0.46, -4.5], [0.579, -4.703], [1.491, -5.409], [1.612, -5.507], [1.626, -5.616], [1.658, -5.726]], RUDDER_TE: P2[] = [[0.296, 0.717], [0.689, 0.607], [1.085, 0.498], [1.3, 0.445], [1.443, 0.389], [1.571, 0.28], [1.636, 0.171], [1.663, 0.062]], RUDDER_LE: P2[] = [[1.383, 0], [1.385, 0.132], [1.663, 0.132]];

function tailplane(plan: Blueprint, side: 1 | -1): Piece[] {
  const out: Piece[] = [], tag = side > 0 ? 'R' : 'L', d = TAIL_HALF / 3, h = plan.parts.find((p): p is Foil => p.kind === 'foil' && p.group === 'tailplane')!.hinges![0];
  const lens = (z: number, f: number) => 0.055 * (1 - 0.45 * z / TAIL_HALF) * along([[0, 0], [0.06, 0.5], [0.3, 1], [1, 0.72]], f), fs = [0, 0.06, 0.3, 1];
  for (let n = 0; n < 3; n++) {
    const s = new Shape(), e = new Shape(), at: V3 = [ELEVATOR, TAIL_Y, 0], zs = [n * d, ...(n === 2 ? [1.782, 1.947, 2.113, 2.278] : n ? [] : [0.1, 0.3, 0.542]), (n + 1) * d].filter((z) => z > 0.09);
    for (let i = 0; i + 1 < zs.length; i++) for (const face of [1, -1]) {
      const [p, q] = [zs[i], zs[i + 1]], x1 = ELEVATOR, front = (z: number) => Math.max(x1, along(TAIL_LE, z)), pt = (z: number, f: number): V3 => [front(z) + (x1 - front(z)) * f, TAIL_Y + face * lens(z, f), side * z];
      for (let j = 0; j < 3; j++) s.quad(pt(p, fs[j]), pt(q, fs[j]), pt(q, fs[j + 1]), pt(p, fs[j + 1]), grey);
      const g = (z: number): V3[] => { const a = pt(z, 1); return [[x1 - ELEVATOR, a[1] - at[1], a[2]], [Math.min(0, along(TAIL_TE, z) - ELEVATOR), 0, a[2]]]; }, [a, b] = g(p), [c, f] = g(q); e.quad(a, c, f, b, cloth); s.quad(pt(p, 1), pt(q, 1), [x1, TAIL_Y, side * q], [x1, TAIL_Y, side * p], inside);
    }
    const id = `tailplane ${tag}${n + 1}`; out.push({ id, skin: s }, { id, skin: e, hinge: { act: 'elevator', at, axis: [0, 0, 1], up: h.up, down: h.down, lift: [0, 1, 0] } });
  }
  return out;
}

function fin(plan: Blueprint): Piece[] {
  const out: Piece[] = [], strips = plan.parts.filter((p): p is Foil => p.kind === 'foil' && p.group === 'fin'), h = strips[0].hinges![0], LOW = 0.296, FOOT = 0.38, TOP = 1.662;
  const lens = (y: number, f: number) => 0.07 * (1 - 0.5 * Math.max(0, y - 0.4) / 1.27) * along([[0, 0], [0.08, 0.45], [0.35, 1], [1, 0.75]], f), back = (y: number) => RUDDER + along(RUDDER_LE, y);
  strips.forEach((f, n) => {
    const low = n ? (f.at[1] + strips[n - 1].at[1]) / 2 : LOW, high = n < strips.length - 1 ? (f.at[1] + strips[n + 1].at[1]) / 2 : TOP, s = new Shape(), r = new Shape();
    const ys = (all: number[], lo: number, hi: number) => [lo, ...all.filter((y) => y > lo + 0.001 && y < hi - 0.001), hi].sort((a, b) => a - b), fy = ys([...FIN_LE.map((v) => v[0]), 1.383, 1.385], Math.max(low, FOOT), high), ry = ys([...RUDDER_TE.map((v) => v[0]), 1.383, 1.385], low, high);
    for (const d of [1, -1]) {
      for (let i = 0; i + 1 < fy.length; i++) { const p = (y: number, k: number): V3 => { const l = along(FIN_LE, y); return [l + (Math.min(l, back(y)) - l) * k, y, d * lens(y, k)]; }, ks = [0, 0.08, 0.35, 1]; for (let j = 0; j < 3; j++) s.quad(p(fy[i], ks[j]), p(fy[i + 1], ks[j]), p(fy[i + 1], ks[j + 1]), p(fy[i], ks[j + 1]), grey); }
      for (let i = 0; i + 1 < ry.length; i++) { const p = (y: number, k: number): V3 => { const a = along(RUDDER_LE, y), b = -along(RUDDER_TE, y); return [a + (b - a) * k, y, k === 1 ? 0 : d * lens(y, 1) * (y > 1.6 ? 0.4 : 1)]; }; r.quad(p(ry[i], 0), p(ry[i + 1], 0), p(ry[i + 1], 1), p(ry[i], 1), cloth); }
    }
    for (let i = 0; i + 1 < fy.length; i++) { const e = (y: number, d: number): V3 => [Math.min(along(FIN_LE, y), back(y)), y, d * lens(y, 1) * 0.9]; s.quad(e(fy[i], 1), e(fy[i + 1], 1), e(fy[i + 1], -1), e(fy[i], -1), inside); }
    out.push({ id: f.id, skin: s }, { id: f.id, skin: r, hinge: { act: 'rudder', at: [RUDDER, 0, 0], axis: [0, -1, 0], up: h.up, down: h.down, lift: [0, 0, 1] } });
  });
  return out;
}

// ---- wheels: legs that fold inwards, laying the wheels ahead of the front spar
const PIVOT: P2 = [0.3, 1.745], TYRE = 0.3, WIDE = 0.175, /** how far the leg's hinge is above the lower skin */ DEEP = 0.11, BAY: P2 = [0.24, 0.55];
function leg(side: 1 | -1, foot: V3): Leg {
  const under = (x: number, z: number): V3 => onWing(z, (wingEdges(z)[0] - x) / chord(z), -1), s = new Shape(), m = (p: V3): V3 => [p[0], p[1], p[2] * side];
  const top = under(...PIVOT); top[1] += DEEP; const knee = sub([foot[0], foot[1] + TYRE, Math.abs(foot[2])], top), way = unit(knee);
  // the wing's skin round the well, as a plane with its normal pointing out of the wing
  const [a, b, c] = [under(BAY[0] + 0.15, BAY[1] + 0.05), under(BAY[0] - 0.25, BAY[1] + 0.05), under(...PIVOT)], normal = unit(cross(sub(c, a), sub(b, a)));
  const square = (v: V3, n: V3): V3 => { const f = v[0] * n[0] + v[1] * n[1] + v[2] * n[2]; return unit([v[0] - n[0] * f, v[1] - n[1] * f, v[2] - n[2] * f]); }, outer = square([0, 0, 1], way);
  const post = (f: number, r: number): V3[] => Array.from({ length: 6 }, (_, j) => m([knee[0] * f + r * Math.cos(j / 3 * Math.PI), knee[1] * f, knee[2] * f + r * Math.sin(j / 3 * Math.PI)]));
  s.tube([post(0, 0.06), post(0.6, 0.06), post(0.62, 0.04), post(1, 0.036)], steel);
  const wheel = new Shape(); disc(wheel, [0, 0, 0], TYRE, WIDE, black, steel); s.add(wheel, m([knee[0], knee[1], knee[2]]));
  // cover on the outer side: level with the wing when the leg is up. Its shape is off the drawing: narrow above, as wide as the wheel below, cut off across its lower third
  const p = (f: number, x: number): V3 => m([knee[0] * f + x, knee[1] * f + outer[1] * (DEEP - 0.012), knee[2] * f + outer[2] * (DEEP - 0.012)]); s.fan([p(0.02, 0.09), p(0.02, -0.09), p(0.6, -0.1), p(0.78, -0.24), p(1.0, -0.3), p(1.1, -0.28), p(1.1, 0.28), p(1.0, 0.3), p(0.8, 0.27), p(0.6, 0.1)], grey);
  return { id: side > 0 ? 'wheel R' : 'wheel L', at: m(top), skin: s, ...fold([m(way), m(outer)], [m(square(sub([BAY[0], under(...BAY)[1] + DEEP, BAY[1]], top), normal)), m(normal)]) };
}
/** The tail wheel swings up into the body behind the hook. */
function tailWheel(foot: V3): Leg {
  const s = new Shape(), at: V3 = [-5.86, -0.16, 0], r = 0.1, axle = sub([foot[0], foot[1] + r, 0], at), post = (f: number, a: number): V3[] => [[1, 0], [0, 1], [-1, 0], [0, -1]].map(([u, v]): V3 => [axle[0] * f + u * a, axle[1] * f, v * a * 1.6]);
  s.tube([post(0, 0.045), post(1, 0.03)], steel); disc(s, axle, r, 0.08, black, steel); return { id: 'tail wheel', at, skin: s, axis: [0, 0, 1], angle: -50 * RAD };
}

function pilot(): Piece {
  const s = new Shape(), ring = (x: number, y: number, a: number, b: number): V3[] => Array.from({ length: 7 }, (_, i): V3 => [x + a * Math.cos(i / 3.5 * Math.PI), y, b * Math.sin(i / 3.5 * Math.PI)]);
  s.tube([ring(-0.82, 0.42, 0.12, 0.22), ring(-0.84, 0.6, 0.1, 0.18), ring(-0.84, 0.65, 0.05, 0.06)], ink(0x5a6066)); s.tube([ring(-0.82, 0.65, 0.06, 0.06), ring(-0.81, 0.73, 0.11, 0.09), ring(-0.82, 0.83, 0.11, 0.09), ring(-0.83, 0.91, 0.06, 0.05)], leather, undefined, leather);
  return { id: 'pilot', skin: s };
}

function airscrew(plan: Blueprint): Kit['airscrew'] {
  const r = plan.parts.find((p): p is Rotor => p.kind === 'rotor')!, at: V3 = [1.94, 0, 0], spinner = new Shape(), blades = new Shape();
  const ring = ([x, q]: P2): V3[] => Array.from({ length: 14 }, (_, i): V3 => [x - at[0], q * Math.cos(i / 7 * Math.PI), q * Math.sin(i / 7 * Math.PI)]), rows: P2[] = [[1.845, 0.24], [1.95, 0.24], [2.02, 0.232], [2.127, 0.207], [2.236, 0.161], [2.29, 0.115], [2.325, 0.055], [2.335, 0.01]];
  spinner.tube(rows.map(ring), metal, inside, metal);
  propeller(blades, r, 32 * RAD, metal, red);
  return { id: r.id, at, spinner, blades, radius: r.radius };
}

export function a6m2(plan: Blueprint): Kit {
  const h = hood(), foot = (id: string) => plan.parts.find((p) => p.id === id)!.at, mast = new Shape(), post = (x: number, y: number, a: number): V3[] => [[x + a, y, 0], [x, y, a * 0.4], [x - a, y, 0], [x, y, -a * 0.4]]; mast.tube([post(-1.84, 0.82, 0.05), post(-1.93, 1.54, 0.02)], grey);
  return {
    pieces: [body(), { skin: h.frame }, { skin: mast }, pilot(), ...wing(plan, 1), ...wing(plan, -1), ...tailplane(plan, 1), ...tailplane(plan, -1), ...fin(plan)],
    glass: h.glass, legs: [leg(1, foot('wheel R')), leg(-1, foot('wheel L')), tailWheel(foot('tail wheel'))], airscrew: airscrew(plan),
  };
}
