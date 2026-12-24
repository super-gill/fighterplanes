/**
 * The Focke-Wulf Fw 190 A-5 as drawn: early 1943, BMW 801 D-2 in the long nose of the A-5, plain sliding hood, two MG 17 over the engine, MG 151/20 in the wing
 * roots and MG FF/M outboard, no rack under the body.
 * Not to be mixed in: the bulged gun cover and MG 131 of the A-7 on, the four long barrels of the A-6, the blown hood of 1944, the in line engine of the D.
 *
 * Metres, from the sim's origin: thrust line, level with the wing's quarter chord in the middle. x forward, y up, z right.
 * Where the numbers come from:
 *   outline         Focke-Wulf's handbook for the A-5 and A-6, D.(Luft)T.2190 (wwiiaircraftperformance.org): the parts drawing on page 16 for the body, tail and
 *                   tips, the silhouette on page 15 for the wing's taper and the spinner, the dimensioned drawing on page 14 for wheels, crosses and gills
 *   sizes           the handbook: 10.506 m across, 9.00 m long, tailplane 3.65 m, track 3.50 m, wing 2.30 m deep at the body, airscrew 3.30 m
 *   wing section    NACA 23015.3 to 23009, 2 degrees of twist, both quoted; 5 degrees of dihedral
 *   small details   the same drawings, and photographs of W.Nr. 5476 and 1227. Sizes of these are by eye. The colours are the usual greys of 1943.
 */
import { cross, sub, unit, type V3 } from '../sim/math';
import type { Blueprint, Foil, Rotor } from '../sim/parts';
import { balken, lump, zig } from './bf109';
import { along, camber, disc, drape, fold, ink, naca, propeller, Shape, type Kit, type Leg, type P2, type Piece, type Tri } from './kit';

const RAD = Math.PI / 180;
const dark = ink(0x4c554f), mid = ink(0x6d7078), pale = ink(0xa3b1ba), yellow = ink(0xd9b03c), black = ink(0x1c1d1f), inside = ink(0x2c2f2e), steel = ink(0x8b9094), white = ink(0xe6e4da), leather = ink(0x4a3524), core = ink(0x34373a), soft = ink(0x858e96), hub = ink(0x2f3a33), soot = ink(0x3d3b39);
/** Two greys in straight edged splinters, laid out unlike the 109's */
const splinter = (x: number, z: number) => zig(z * 0.23 - x * 0.24 + 0.2) + 0.6 * zig(z * 0.21 + x * 0.29 + 0.45), flat = (p: V3) => splinter(p[0], p[2]);

// ---- body: [x, height of the widest point, half width, top, bottom, squareness (1 is an ellipse, less is boxier)]
type Frame = [number, number, number, number, number, number];
export const FRAMES: Frame[] = [
  [1.66, -0.02, 0.59, 0.55, -0.62, 1], [1.548, -0.03, 0.63, 0.59, -0.672, 1], [1.341, -0.035, 0.655, 0.632, -0.7, 1], [0.93, -0.035, 0.665, 0.65, -0.71, 1], [0.55, -0.03, 0.66, 0.69, -0.695, 1], [0.1, -0.01, 0.64, 0.72, -0.675, 0.97],
  [-0.12, 0, 0.62, 0.74, -0.67, 0.96], [-0.579, 0, 0.572, 0.74, -0.655, 0.95], [-0.85, 0, 0.543, 0.6, -0.645, 0.88], [-1.1, 0, 0.516, 0.478, -0.635, 0.82], [-1.55, 0, 0.482, 0.495, -0.615, 0.82], [-1.966, 0.0, 0.448, 0.515, -0.585, 0.85], [-2.4, 0.01, 0.413, 0.525, -0.565, 0.9],
  [-2.793, 0.02, 0.38, 0.535, -0.535, 0.95], [-3.413, 0.04, 0.327, 0.555, -0.49, 1], [-4.033, 0.07, 0.268, 0.485, -0.44, 1], [-4.654, 0.09, 0.21, 0.425, -0.375, 1], [-5.067, 0.1, 0.176, 0.4, -0.34, 1], [-5.48, 0.1, 0.135, 0.38, -0.3, 1], [-5.8, 0.09, 0.09, 0.36, -0.235, 1], [-6.02, 0.08, 0.05, 0.34, -0.22, 1],
];
const SIDES = 18, power = (v: number, e: number) => Math.sign(v) * Math.abs(v) ** e;
const frameAt = (x: number): Frame => { let i = 0; while (i < FRAMES.length - 2 && x < FRAMES[i + 1][0]) i++; const a = FRAMES[i], b = FRAMES[i + 1], f = Math.min(1, Math.max(0, (x - a[0]) / (b[0] - a[0]))); return a.map((v, k) => v + (b[k] - v) * f) as Frame; };
const onFrame = (f: Frame, a: number): V3 => { const c = Math.cos(a), v = power(c, f[5]); return [f[0], f[1] + v * (c > 0 ? f[3] - f[1] : f[1] - f[4]), f[2] * power(Math.sin(a), f[5])]; };
/** half width of the body at a height */
const beam = (x: number, y: number) => { const f = frameAt(x), v = Math.min(1, Math.abs((y - f[1]) / (y > f[1] ? f[3] - f[1] : f[1] - f[4]))); return f[2] * Math.sqrt(Math.max(0, 1 - v ** (2 / f[5]))) ** f[5]; };
/** the ridge behind the hood: [x, top, half width at its foot] */
const RIDGE: [number, number, number][] = [[-2.13, 0.56, 0.21], [-2.32, 0.735, 0.185], [-2.6, 0.695, 0.15], [-2.95, 0.633, 0.1], [-3.3, 0.575, 0.05], [-3.55, 0.53, 0.02]];

function body(): Piece {
  const s = new Shape(), sides: [Tri[], Tri[]] = [[], []], tops: Tri[] = [], ring = FRAMES.map((f) => Array.from({ length: SIDES }, (_, k) => onFrame(f, k / SIDES * Math.PI * 2)));
  const line = (p: V3) => p[1] - along([[1.7, 0.2], [0.5, 0.33], [-1, 0.32], [-3, 0.3], [-4.6, 0.24], [-6, 0.2]], p[0]), chin = (p: V3) => along([[1.7, -0.16], [0.56, -0.4], [0.5, -2]], p[0]) - p[1];
  for (let i = 0; i + 1 < ring.length; i++) for (let k = 0; k < SIDES; k++) {
    const x = (FRAMES[i][0] + FRAMES[i + 1][0]) / 2, a = (k + 0.5) / SIDES * Math.PI * 2, c = Math.cos(a), z = Math.sin(a);
    const q: [V3, V3, V3, V3] = [ring[i][k], ring[i + 1][k], ring[i + 1][(k + 1) % SIDES], ring[i][(k + 1) % SIDES]]; (z > 0 ? sides[0] : sides[1]).push([q[0], q[1], q[2]], [q[0], q[2], q[3]]); if (c > 0) tops.push([q[0], q[1], q[2]], [q[0], q[2], q[3]]);
    if (x < -0.85 && x > -2.1 && c > 0.8) s.quad(...q, inside); // the cockpit, seen through the glass
    else if (q.every((p) => line(p) >= 0)) s.patchy(q, flat, dark, mid);
    else if (q.some((p) => line(p) > 0)) s.patchy(q, line, splinter(x, z * 0.4) > 0 ? dark : mid, pale);
    else s.patchy(q, chin, yellow, pale); // yellow under the nose, to be told from the enemy
  }
  s.fan(ring[ring.length - 1], inside);
  // lip of the cowling, the fan inside it, and the steel ring the oil cooler sits behind
  const hoop = (x: number, r: number, y = -0.02): V3[] => Array.from({ length: SIDES }, (_, k): V3 => [x, y + r * Math.cos(k / SIDES * Math.PI * 2), r * Math.sin(k / SIDES * Math.PI * 2)]);
  s.tube([ring[0], hoop(1.72, 0.525), hoop(1.735, 0.47), hoop(1.71, 0.42), hoop(1.56, 0.41)], (i, k) => (i > 2 ? core : Math.cos((k + 0.5) / SIDES * Math.PI * 2) > 0.3 ? mid : yellow)); s.fan(hoop(1.57, 0.41), black);
  for (let n = 0; n < 12; n++) { const a = n / 12 * Math.PI * 2, at = (r: number, t: number, x: number): V3 => [x, -0.02 + r * Math.cos(a + t), r * Math.sin(a + t)]; s.quad(at(0.2, -0.12, 1.66), at(0.4, -0.12, 1.66), at(0.4, 0.14, 1.6), at(0.2, 0.18, 1.6), steel); }
  for (const d of [1, -1]) {
    // long blister over the duct that feeds the blower
    const N = 9, blister = (x: number, out: number, tall: number): V3[] => Array.from({ length: N }, (_, j): V3 => { const h = -0.2 + tall * Math.cos(j / (N - 1) * Math.PI), e = out * Math.sin(j / (N - 1) * Math.PI); return [x, h, d * (beam(x, h) - 0.004 + e)]; }), rows = [blister(1.5, 0.005, 0.04), blister(1.4, 0.06, 0.1), blister(1.2, 0.085, 0.13), blister(0.9, 0.075, 0.12), blister(0.7, 0.035, 0.08), blister(0.56, 0.0, 0.03)];
    for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j + 1 < N; j++) s.quad(rows[i][j], rows[i + 1][j], rows[i + 1][j + 1], rows[i][j + 1], pale);
    // exhaust pipes, in a cluster low on the side just behind the cowling
    for (let i = 0; i < 4; i++) { const y = -0.14 - i * 0.075, z = beam(0.42, y), r = (x: number, out: number, h: number): V3[] => [[x, y + h, d * (z - 0.05)], [x, y + h, d * (z + out)], [x, y - h, d * (z + out)], [x, y - h, d * (z - 0.05)]]; s.tube([r(0.56, 0.0, 0.028), r(0.4, 0.035, 0.03), r(0.27, 0.05, 0.026)], ink(0x4d3d33), undefined, black); }
    // MG 17: the barrels show at the front of their troughs
    const gun = (x: number, r: number): V3[] => Array.from({ length: 6 }, (_, j): V3 => [x, frameAt(x)[3] - 0.005 + r * Math.sin(j / 3 * Math.PI), d * 0.1 + r * Math.cos(j / 3 * Math.PI)]); s.tube([gun(0.5, 0.022), gun(0.92, 0.018)], black, undefined, black);
  }
  // cover over the breeches of the MG 17
  lump(s, [0.02, 0.69, 0], [0.42, 0.065, 0.26], mid);
  // ridge behind the hood
  const ridge = RIDGE.map(([x, y, w]): V3[] => { const foot = frameAt(x)[3] - 0.03; return [[x, foot, w], [x, foot + (y - foot) * 0.7, w * 0.8], [x, y, w * 0.25], [x, y, -w * 0.25], [x, foot + (y - foot) * 0.7, -w * 0.8], [x, foot, -w]]; });
  for (let i = 0; i + 1 < ridge.length; i++) for (let j = 0; j < 5; j++) s.patchy([ridge[i][j], ridge[i + 1][j], ridge[i + 1][j + 1], ridge[i][j + 1]], flat, dark, mid);
  // seat with its armour, gun sight
  s.tube([[[-1.68, 0.4, 0.2], [-1.72, 0.66, 0.17], [-1.72, 0.66, -0.17], [-1.68, 0.4, -0.2]], [[-1.74, 0.4, 0.2], [-1.76, 0.66, 0.17], [-1.76, 0.66, -0.17], [-1.74, 0.4, -0.2]]], core, core, core);
  s.tube([[[-1.72, 0.64, 0.1], [-1.75, 0.82, 0.08], [-1.75, 0.82, -0.08], [-1.72, 0.64, -0.1]], [[-1.75, 0.64, 0.1], [-1.78, 0.82, 0.08], [-1.78, 0.82, -0.08], [-1.75, 0.64, -0.1]]], core, core, core);
  s.tube([[[-0.98, 0.5, 0.05], [-0.98, 0.76, 0.045], [-0.98, 0.76, -0.045], [-0.98, 0.5, -0.05]], [[-1.06, 0.5, 0.05], [-1.06, 0.72, 0.045], [-1.06, 0.72, -0.045], [-1.06, 0.5, -0.05]]], black, black, black);
  // paint: crosses, gills behind the engine with the soot below them, gun troughs, blotches down the sides
  const paint = new Shape(), marks = balken([-3.5, 0.05], 0.4, 0.1, 0.055, true), stain: typeof marks = [{ p: [[0.3, -0.1], [0.3, -0.36], [-0.7, -0.3], [-1.3, -0.16], [-0.7, -0.02]], k: soot }], blots: typeof marks = [];
  for (let i = 0; i < 3; i++) stain.push({ p: [[0.1 - i * 0.13, 0.05], [0.1 - i * 0.13, 0.35], [0.0 - i * 0.13, 0.35], [0.0 - i * 0.13, 0.05]], k: black });
  for (const [x, y, r] of [[-1.7, 0.2, 0.12], [-2.2, 0.05, 0.12], [-2.5, 0.24, 0.13], [-2.8, -0.08, 0.1], [-4.1, 0.2, 0.13], [-4.35, -0.02, 0.11], [-4.75, 0.14, 0.1], [-5.15, 0.05, 0.09], [-5.5, 0.18, 0.08], [1.15, 0.12, 0.1], [-0.7, 0.18, 0.11], [-1.2, 0.05, 0.12]]) blots.push({ p: Array.from({ length: 7 }, (_, i): P2 => { const q = r * (1 + 0.28 * Math.sin(i * 2.4 + x * 9)); return [x + q * 1.6 * Math.cos(i / 3.5 * Math.PI), y + q * Math.sin(i / 3.5 * Math.PI)]; }), k: soft });
  for (const [i, d] of [[0, 1], [1, -1]]) { drape(paint, blots, sides[i], [0, 1], [0, 0, d * 0.006]); drape(paint, [...stain, ...marks], sides[i], [0, 1], [0, 0, d * 0.012]); }
  drape(paint, [0.1, -0.1].map((z) => ({ p: [[0.5, z - 0.035], [0.5, z + 0.035], [1.2, z + 0.03], [1.34, z], [1.2, z - 0.03]] as P2[], k: black })), tops, [0, 2], [0, 0.006, 0]);
  return { skin: s, paint };
}

// ---- hood: a flat fronted windscreen and a hood that slides back along the ridge
function hood(): { glass: Shape; frame: Shape } {
  const glass = new Shape(), frame = new Shape(), left = (p: V3): V3 => [p[0], p[1], -p[2]];
  const bar = (a: V3, b: V3, w = 0.016) => { const x = unit(sub(b, a)), y = unit(cross(x, Math.abs(x[1]) > 0.7 ? [1, 0, 0] : [0, 1, 0])), z = cross(x, y), r = (p: V3): V3[] => [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([u, v]) => p.map((c, i) => c + w * (u * y[i] + v * z[i])) as V3); frame.tube([r(a), r(b)], mid); };
  const nose: V3 = [-0.58, 0.745, 0.16], brow: V3 = [-1.02, 0.915, 0.15], foot: V3 = [-1.09, 0.49, 0.315];
  // each row across: sill, shoulder, edge of the top
  const rows: [V3, V3, V3][] = [[foot, [-1.06, 0.74, 0.26], brow], [[-1.42, 0.505, 0.31], [-1.42, 0.76, 0.265], [-1.4, 0.925, 0.13]], [[-1.76, 0.515, 0.27], [-1.74, 0.74, 0.235], [-1.72, 0.868, 0.11]], [[-2.13, 0.54, 0.21], [-2.24, 0.67, 0.17], [-2.32, 0.738, 0.06]]];
  glass.quad(nose, brow, left(brow), left(nose), white);
  for (const m of [(p: V3) => p, left]) {
    glass.tri(m(nose), m(foot), m(rows[0][1]), white); glass.tri(m(nose), m(rows[0][1]), m(brow), white);
    for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j < 2; j++) glass.quad(m(rows[i][j]), m(rows[i + 1][j]), m(rows[i + 1][j + 1]), m(rows[i][j + 1]), white);
    for (const [a, b, w] of [[nose, brow, 0.022], [nose, foot], [foot, rows[0][1], 0.024], [rows[0][1], brow, 0.024], [rows[2][0], rows[2][1]], [rows[2][1], rows[2][2]], [rows[3][0], rows[3][1], 0.012], [rows[3][1], rows[3][2], 0.012], [rows[0][0], rows[1][0]], [rows[1][0], rows[2][0]], [rows[2][0], rows[3][0]]] as [V3, V3, number?][]) bar(m(a), m(b), w);
  }
  for (let i = 0; i + 1 < rows.length; i++) glass.quad(rows[i][2], rows[i + 1][2], left(rows[i + 1][2]), left(rows[i][2]), white);
  for (const p of [nose, brow, rows[2][2]]) bar(p, left(p), 0.02); return { glass, frame };
}

// ---- wing
export const HALF = 5.253, ROOT_Y = -0.44, DIHEDRAL = 5 * RAD;
/** distance out against x of the leading and trailing edges */
export const WING_LE: P2[] = [[0, 0.62], [4.87, 0.263], [5.02, 0.235], [5.1, 0.187], [5.17, 0.1], [5.2, 0.015], [HALF, -0.26]], WING_TE: P2[] = [[0, -1.86], [4.87, -0.892], [5.02, -0.815], [5.1, -0.72], [5.17, -0.56], [5.2, -0.43], [HALF, -0.3]];
export const wingEdges = (z: number): P2 => [along(WING_LE, z), along(WING_TE, z)];
const chord = (z: number) => { const [a, b] = wingEdges(z); return a - b; };
/** a point on the wing's skin: k of the chord back, on the upper (1), lower (-1) or camber (0) line, or part of the way out to it */
const onWing = (z: number, k: number, face: number): V3 => {
  const c = chord(z), [le] = wingEdges(z), thick = 0.153 - 0.063 * z / HALF;
  return [le - k * c, ROOT_Y + z * Math.tan(DIHEDRAL) + (0.25 - k) * c * Math.sin(2 * RAD * Math.max(0, 1 - z / HALF / 0.8)) + c * (camber(k, 0.018, 0.15) + face * naca(k, thick)), z];
};
const FLAP_IN = 0.65, AILERON_IN = 2.92, AILERON_OUT = 5.1, STRIPS = 8, FACES = [0, 0.025, 0.1, 0.25, 0.45, 0.62], /** ribs and spars stop short of the skin, or they would flicker through it */ INSIDE = 0.85;
/** where the hinge of whatever is on the trailing edge lies, as a part of the chord. The flaps are 0.375 m deep: their area over their length */
const hingeAt = (z: number) => (z < AILERON_IN ? 1 - 0.375 / chord(z) : 0.78);

function wing(plan: Blueprint, side: 1 | -1): Piece[] {
  const out: Piece[] = [], tag = side > 0 ? 'R' : 'L', w = (p: V3): V3 => [p[0], p[1], p[2] * side], d = HALF / STRIPS, foils = plan.parts.filter((p): p is Foil => p.kind === 'foil' && p.group === 'wing');
  const travel = (act: string) => foils.find((p) => p.at[2] * side > 0 && p.hinges?.some((h) => h.on === act))!.hinges!.find((h) => h.on === act)!;
  const upperPaint = balken([-0.35, side * 3.3], 0.44, 0.11, 0.055, false), lowerPaint = balken([-0.35, side * 3.3], 0.44, 0.11, 0.055, true);
  for (let n = 0; n < STRIPS; n++) {
    const a = n * d, b = a + d, s = new Shape(), paint = new Shape(), upper: Tri[] = [], lower: Tri[] = [], cuts = n === 7 ? [0, 0.3, 0.6, 0.72, 0.8, 0.87, 0.92, 1] : [0, 1];
    const zs = [...cuts.map((c) => a + c * d), ...[FLAP_IN, AILERON_IN, AILERON_OUT].filter((z) => z > a + 0.005 && z < b - 0.005)].sort((p, q) => p - q), moving: { act: string; skin: Shape; at: V3; end: V3 }[] = [];
    for (let i = 0; i + 1 < zs.length; i++) {
      const p = zs[i], q = zs[i + 1], mean = (p + q) / 2, act = mean < FLAP_IN ? '' : mean < AILERON_IN ? 'flaps' : mean < AILERON_OUT ? 'ailerons' : '', at = (z: number, k: number, f: number) => w(onWing(z, k, f)), hp = hingeAt(p + 1e-6), hq = hingeAt(q - 1e-6);
      for (const face of [1, -1] as const) for (let j = 0; j + 1 < FACES.length + 1; j++) {
        const [k0, k1] = [FACES[j], FACES[j + 1]], c: [V3, V3, V3, V3] = [at(p, k0, face), at(q, k0, face), at(q, k1 ?? hq, face), at(p, k1 ?? hp, face)];
        if (face > 0) s.patchy(c, flat, dark, mid); else s.quad(...c, pale);
        if (j > 1) (face > 0 ? upper : lower).push([c[0], c[1], c[2]], [c[0], c[2], c[3]]);
      }
      const up: [V3, V3, V3, V3] = [at(p, hp, 1), at(q, hq, 1), at(q, 1, 0), at(p, 1, 0)], low: [V3, V3, V3, V3] = [at(p, hp, -1), at(q, hq, -1), up[2], up[3]];
      if (act !== 'ailerons') { s.patchy(up, flat, dark, mid); if (!act) { s.quad(...low, pale); continue; } }
      let m = moving.find((v) => v.act === act); if (!m) moving.push(m = { act, skin: new Shape(), at: act === 'flaps' ? at(p, hp, -1) : at(p, hp, 0), end: [0, 0, 0] }); m.end = act === 'flaps' ? at(q, hq, -1) : at(q, hq, 0);
      const o = m.at, move = (v: V3): V3 => [v[0] - o[0], v[1] - o[1], v[2] - o[2]], shut = (e: V3[]) => m!.skin.fan(e.map(move), inside);
      m.skin.quad(...(low.map(move) as typeof low), pale);
      if (act === 'flaps') { s.quad(...(up.map((v, i): V3 => [v[0], v[1] - (i < 2 ? 0.02 : 0), v[2]]) as typeof up), inside); continue; } // a split flap: the upper skin stays
      m.skin.patchy(up.map(move) as typeof up, (v) => splinter(v[0] + o[0], v[2] + o[2]), dark, mid); shut([up[0], up[3], low[0]]); shut([up[1], up[2], low[1]]);
      s.quad(at(p, hp, INSIDE), at(q, hq, INSIDE), at(q, hq, -INSIDE), at(p, hp, -INSIDE), inside);
    }
    // ends, seen when the next strip has gone or a surface moves
    const rib = (z: number) => s.fan([...[...FACES, hingeAt(z)].map((k) => w(onWing(z, k, INSIDE))), ...[...FACES.slice(1), hingeAt(z)].reverse().map((k) => w(onWing(z, k, -INSIDE)))], inside);
    if (n) rib(a); if (n < 7) rib(b);
    // cannon: a long barrel at the root, a short one outboard with a bulge under its drum
    const barrel = (z: number, from: number, to: number, r: number) => { const y = onWing(z, 0.03, 0)[1], g = (x: number, q: number): V3[] => Array.from({ length: 7 }, (_, j) => w([x, y + q * Math.cos(j / 3.5 * Math.PI), z + q * Math.sin(j / 3.5 * Math.PI)])); const t = new Shape(); t.tube([g(from, r * 1.35), g((from + to) / 2, r * 1.2), g((from + to) / 2, r), g(to, r)], core, undefined, black); out.push({ id: `${z < 1 ? 'MG 151/20' : 'MG FF'} ${tag}`, skin: t }); };
    if (n === 1) barrel(0.82, 0.5, 1.0, 0.024);
    if (n === 3) { barrel(2.45, 0.38, 0.72, 0.026); lump(s, w([-0.15, onWing(2.45, 0.3, -1)[1], 2.45]), [0.3, 0.05, 0.17], pale); }
    if (n === 7 && side > 0) { const y = onWing(4.8, 0.02, 0)[1], g = (x: number, r: number): V3[] => [[x, y + r, 4.8], [x, y, 4.8 + r], [x, y - r, 4.8], [x, y, 4.8 - r]]; s.tube([g(0.2, 0.014), g(0.68, 0.01)], steel, undefined, black); } // pitot tube
    drape(paint, upperPaint, upper, [0, 2], [0, 0.01, 0]); drape(paint, lowerPaint, lower, [0, 2], [0, -0.01, 0]);
    const id = `wing ${tag}${n + 1}`; out.push({ id, skin: s, paint: paint.size ? paint : undefined });
    for (const m of moving) { const h = travel(m.act); out.push({ id, skin: m.skin, hinge: { act: m.act, at: m.at, axis: unit(m.end.map((v, i) => (v - m.at[i]) * side) as V3), up: h.up, down: h.down, lift: [0, 1, 0] } }); }
  }
  // fillet: carries the wing's skin up into the body and, behind the wing, back along it
  const fill = new Shape(), edge: [V3, V3][] = [], T = FLAP_IN;
  for (const k of [0, 0.06, 0.2, 0.4, 0.6, 0.8, 1]) { const p = onWing(T, k, 1), hy = p[1] + along([[0, 0.01], [0.06, 0.04], [0.2, 0.07], [0.5, 0.12], [0.8, 0.17], [1, 0.2]], k); edge.push([w(p), w([p[0], hy, beam(p[0], hy) - 0.004])]); }
  for (const [x, z, y, up] of [[-1.85, 0.56, -0.5, 0.17], [-2.05, 0.4, -0.5, 0.1], [-2.25, 0.24, -0.47, 0]]) edge.push([w([x, y, z]), w([x, y + up, beam(x, y + up) - 0.004])]);
  for (let i = 0; i + 1 < edge.length; i++) { const [a, b] = edge[i], [c, e] = edge[i + 1], m = (p: V3, q: V3): V3 => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 - 0.025, (p[2] + q[2]) / 2], h = m(a, b), j = m(c, e); fill.patchy([a, c, j, h], flat, dark, mid); fill.quad(h, j, e, b, pale); if (i >= 6) fill.quad(a, c, [c[0], frameAt(c[0])[4] + 0.01, side * 0.08], [a[0], frameAt(a[0])[4] + 0.01, side * 0.08], pale); }
  // and in front, where the root runs forward to clear the wheel
  { const p = (z: number, f: number) => w(onWing(z, 0.025, f)), tip = w([0.76, -0.42, 0.6]), out1 = w(onWing(0.95, 0, 0)); fill.patchy([tip, out1, p(0.95, 1), p(0.6, 1)], flat, dark, mid); fill.quad(tip, out1, p(0.95, -1), p(0.6, -1), pale); }
  out.push({ id: `wing ${tag}1`, skin: fill });
  return out;
}

// ---- tail
export const TAIL_HALF = 1.825, TAIL_Y = 0.25, ELEVATOR = -5.56, HORN = -5.42, HORN_IN = 1.46, RUDDER = -6.066;
/** half span against x for the leading and trailing edges */
export const TAIL_LE: P2[] = [[0, -4.946], [1.47, -5.188], [1.615, -5.214], [1.687, -5.232], [1.76, -5.275], [TAIL_HALF, -5.42]], TAIL_TE: P2[] = [[0.06, -5.8], [0.12, -5.925], [1.4, -5.94], [1.615, -5.922], [1.687, -5.896], [1.76, -5.845], [TAIL_HALF, -5.65]];
/** height against x for the fin's front; the rudder's back and front measured from its hinge, with the horn that reaches over the fin */
export const FIN_LE: P2[] = [[0.38, -4.86], [0.465, -4.998], [0.55, -5.11], [0.637, -5.18], [0.81, -5.3], [1.154, -5.55], [1.326, -5.69], [1.42, -5.81], [1.47, -5.97]], RUDDER_TE: P2[] = [[-0.22, 0.115], [-0.14, 0.32], [-0.05, 0.49], [0.03, 0.55], [0.12, 0.56], [0.29, 0.555], [0.55, 0.49], [0.81, 0.45], [0.98, 0.43], [1.07, 0.395], [1.15, 0.355], [1.24, 0.295], [1.33, 0.215], [1.41, 0.1], [1.47, -0.05]], RUDDER_LE: P2[] = [[1.11, 0], [1.112, 0.096], [1.47, 0.096]];

function tailplane(plan: Blueprint, side: 1 | -1): Piece[] {
  const out: Piece[] = [], tag = side > 0 ? 'R' : 'L', d = TAIL_HALF / 3, h = plan.parts.find((p): p is Foil => p.kind === 'foil' && p.group === 'tailplane')!.hinges![0];
  const lens = (z: number, f: number) => 0.055 * (1 - 0.45 * z / TAIL_HALF) * along([[0, 0], [0.06, 0.5], [0.3, 1], [1, 0.72]], f), fs = [0, 0.06, 0.3, 1], split = (z: number) => (z > HORN_IN ? HORN : ELEVATOR);
  for (let n = 0; n < 3; n++) {
    const s = new Shape(), e = new Shape(), at: V3 = [ELEVATOR, TAIL_Y, 0], zs = [n * d, ...(n === 2 ? [HORN_IN, 1.615, 1.687, 1.76] : n ? [] : [0.06, 0.12]), (n + 1) * d].filter((z) => z > 0.05);
    for (let i = 0; i + 1 < zs.length; i++) for (const face of [1, -1]) {
      const [p, q] = [zs[i], zs[i + 1]], x1 = split((p + q) / 2), front = (z: number) => Math.max(x1, along(TAIL_LE, z)), pt = (z: number, f: number): V3 => [front(z) + (x1 - front(z)) * f, TAIL_Y + face * lens(z, f), side * z], skin = (h: Shape, c: [V3, V3, V3, V3], dx = 0) => (face > 0 ? h.patchy(c, (v) => splinter(v[0] + dx, v[2] * 1.7 + 1), dark, mid) : h.quad(...c, pale));
      for (let j = 0; j < 3; j++) skin(s, [pt(p, fs[j]), pt(q, fs[j]), pt(q, fs[j + 1]), pt(p, fs[j + 1])]);
      const g = (z: number): V3[] => { const a = pt(z, 1); return [[x1 - ELEVATOR, a[1] - at[1], a[2]], [Math.min(0, along(TAIL_TE, z) - ELEVATOR), 0, a[2]]]; }, [a, b] = g(p), [c, f] = g(q); skin(e, [a, c, f, b], ELEVATOR); s.quad(pt(p, 1), pt(q, 1), [x1, TAIL_Y, side * q], [x1, TAIL_Y, side * p], inside);
    }
    const id = `tailplane ${tag}${n + 1}`; out.push({ id, skin: s }, { id, skin: e, hinge: { act: 'elevator', at, axis: [0, 0, 1], up: h.up, down: h.down, lift: [0, 1, 0] } });
  }
  return out;
}

function fin(plan: Blueprint): Piece[] {
  const out: Piece[] = [], strips = plan.parts.filter((p): p is Foil => p.kind === 'foil' && p.group === 'fin'), h = strips[0].hinges![0], LOW = -0.22, FOOT = 0.38, TOP = 1.47;
  const lens = (y: number, f: number) => 0.07 * (1 - 0.5 * Math.max(0, y - 0.4) / 1.07) * along([[0, 0], [0.08, 0.45], [0.35, 1], [1, 0.75]], f), back = (y: number) => RUDDER + along(RUDDER_LE, y);
  strips.forEach((f, n) => {
    const low = n ? (f.at[1] + strips[n - 1].at[1]) / 2 : LOW, high = n < strips.length - 1 ? (f.at[1] + strips[n + 1].at[1]) / 2 : TOP, s = new Shape(), r = new Shape();
    const ys = (all: number[], lo: number, hi: number) => [lo, ...all.filter((y) => y > lo + 0.001 && y < hi - 0.001), hi].sort((a, b) => a - b), fy = ys([...FIN_LE.map((v) => v[0]), 1.11, 1.112], Math.max(low, FOOT), high), ry = ys([...RUDDER_TE.map((v) => v[0]), 1.11, 1.112], low, high), tint = (x: number, y: number) => splinter(x * 1.4, y * 2.2);
    for (const d of [1, -1]) {
      for (let i = 0; i + 1 < fy.length; i++) { const p = (y: number, k: number): V3 => { const l = along(FIN_LE, y); return [l + (Math.min(l, back(y)) - l) * k, y, d * lens(y, k)]; }, ks = [0, 0.08, 0.35, 1]; for (let j = 0; j < 3; j++) s.patchy([p(fy[i], ks[j]), p(fy[i + 1], ks[j]), p(fy[i + 1], ks[j + 1]), p(fy[i], ks[j + 1])], (v) => tint(v[0], v[1]), dark, mid); }
      for (let i = 0; i + 1 < ry.length; i++) { const p = (y: number, k: number): V3 => { const a = along(RUDDER_LE, y), b = -along(RUDDER_TE, y); return [a + (b - a) * k, y, k === 1 ? 0 : d * lens(y, 1) * (y > 1.4 ? 0.4 : 1)]; }; r.quad(p(ry[i], 0), p(ry[i + 1], 0), p(ry[i + 1], 1), p(ry[i], 1), yellow); }
    }
    for (let i = 0; i + 1 < fy.length; i++) { const e = (y: number, d: number): V3 => [Math.min(along(FIN_LE, y), back(y)), y, d * lens(y, 1) * 0.9]; s.quad(e(fy[i], 1), e(fy[i + 1], 1), e(fy[i + 1], -1), e(fy[i], -1), inside); }
    out.push({ id: f.id, skin: s }, { id: f.id, skin: r, hinge: { act: 'rudder', at: [RUDDER, 0, 0], axis: [0, -1, 0], up: h.up, down: h.down, lift: [0, 0, 1] } });
  });
  return out;
}

// ---- wheels: tall legs far out in the wing that fold inwards, laying the wheels ahead of the spar at the root
const PIVOT: P2 = [0.33, 2.05], TYRE = 0.35, WIDE = 0.175, /** how far the leg's hinge is above the lower skin */ DEEP = 0.125, BAY: P2 = [0.2, 0.62];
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
  const p = (f: number, x: number): V3 => m([knee[0] * f + x, knee[1] * f + outer[1] * (DEEP - 0.012), knee[2] * f + outer[2] * (DEEP - 0.012)]); s.fan([p(0.02, 0.09), p(0.02, -0.09), p(0.6, -0.1), p(0.78, -0.24), p(1.0, -0.33), p(1.1, -0.3), p(1.1, 0.3), p(1.0, 0.34), p(0.8, 0.27), p(0.6, 0.1)], pale);
  return { id: side > 0 ? 'wheel R' : 'wheel L', at: m(top), skin: s, ...fold([m(way), m(outer)], [m(square(sub([BAY[0], under(...BAY)[1] + DEEP, BAY[1]], top), normal)), m(normal)]) };
}
/** The tail wheel swings up into the body until half of it is hidden. */
function tailWheel(foot: V3): Leg {
  const s = new Shape(), at: V3 = [-5.3, -0.28, 0], r = 0.175, axle = sub([foot[0], foot[1] + r, 0], at), post = (f: number, a: number): V3[] => [[1, 0], [0, 1], [-1, 0], [0, -1]].map(([u, v]): V3 => [axle[0] * f + u * a, axle[1] * f, v * a * 1.6]);
  s.tube([post(0, 0.045), post(1, 0.03)], steel); disc(s, axle, r, 0.12, black, steel); return { id: 'tail wheel', at, skin: s, axis: [0, 0, 1], angle: -32 * RAD };
}

function pilot(): Piece {
  const s = new Shape(), ring = (x: number, y: number, a: number, b: number): V3[] => Array.from({ length: 7 }, (_, i): V3 => [x + a * Math.cos(i / 3.5 * Math.PI), y, b * Math.sin(i / 3.5 * Math.PI)]);
  s.tube([ring(-1.44, 0.4, 0.12, 0.22), ring(-1.46, 0.53, 0.1, 0.18), ring(-1.46, 0.57, 0.05, 0.06)], ink(0x5a6066)); s.tube([ring(-1.44, 0.57, 0.06, 0.06), ring(-1.43, 0.64, 0.11, 0.09), ring(-1.44, 0.73, 0.11, 0.09), ring(-1.45, 0.8, 0.06, 0.05)], leather, undefined, leather);
  return { id: 'pilot', skin: s };
}

function airscrew(plan: Blueprint): Kit['airscrew'] {
  const r = plan.parts.find((p): p is Rotor => p.kind === 'rotor')!, at: V3 = [1.94, 0, 0], spinner = new Shape(), blades = new Shape();
  const ring = ([x, q]: P2): V3[] => Array.from({ length: 14 }, (_, i): V3 => [x - at[0], q * Math.cos(i / 7 * Math.PI), q * Math.sin(i / 7 * Math.PI)]), rows: P2[] = [[1.69, 0.258], [1.88, 0.252], [2.0, 0.238], [2.07, 0.225], [2.19, 0.186], [2.25, 0.16], [2.31, 0.12], [2.355, 0.065], [2.375, 0.012]];
  spinner.tube(rows.map(ring), hub, inside, hub);
  propeller(blades, r, 34 * RAD, hub, hub);
  return { id: r.id, at, spinner, blades, radius: r.radius };
}

export function fw190(plan: Blueprint): Kit {
  const h = hood(), foot = (id: string) => plan.parts.find((p) => p.id === id)!.at, mast = new Shape(), post = (x: number, y: number, a: number): V3[] => [[x + a, y, 0], [x, y, a * 0.6], [x - a, y, 0], [x, y, -a * 0.6]]; mast.tube([post(-5.94, 1.42, 0.05), post(-5.97, 1.63, 0.012)], mid);
  return {
    pieces: [body(), { skin: h.frame }, pilot(), ...wing(plan, 1), ...wing(plan, -1), ...tailplane(plan, 1), ...tailplane(plan, -1), ...fin(plan), { id: 'fin 3', skin: mast }],
    glass: h.glass, legs: [leg(1, foot('wheel R')), leg(-1, foot('wheel L')), tailWheel(foot('tail wheel'))], airscrew: airscrew(plan),
  };
}
