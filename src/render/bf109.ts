/**
 * The Messerschmitt Bf 109 G-6 as drawn: spring 1943, like W.Nr. 16 476 that Messerschmitt tested that April and May, without its desert
 * sand filter. DB 605 A, short fin with the standard rudder, framed hood, 20 mm MG 151 through the airscrew, two MG 131 over the engine
 * under round covers, three blade VDM airscrew, fixed tail wheel, nothing hung under it.
 * Not to be mixed in: the tall wooden tail and the clear "Erla" hood of 1944, the 30 mm gun, gun pods, the smooth cowling and
 * retracting tail wheel of the G-10 and K-4, the square tips and strutted tail of the E.
 *
 * Metres, from the sim's origin: thrust line, level with the wing's quarter chord at the root. x forward, y up, z right.
 * Where the numbers come from:
 *   outline         a three view drawing on Wikimedia Commons (checks/shapes/bf109g6.ts), brought to 9.02 m long and 9.924 m across.
 *                   It gives a wing of 16.0 m2 (published 16.05), an airscrew of 3.0 m and 13 degrees nose up on the ground, all as known
 *   wing section    NACA 2R1 14.2 at the root, 11.35 at the tip; 6.5 degrees dihedral
 *   track           2.06 m, quoted for the G; the drawing's 1.8 m is too narrow
 *   slats           where they are and how deep: the drawing. How far and at what angle of attack they come out: an estimate
 *   small details   the drawing, and photographs of the G-6s in Finland (MT-507) and Washington. Sizes of these are by eye.
 */
import { cross, sub, unit, type V3 } from '../sim/math';
import type { Blueprint, Foil, Rotor } from '../sim/parts';
import { along, camber, disc, drape, fold, ink, naca, propeller, Shape, type Kit, type Leg, type P2, type Piece, type Tri } from './kit';

const RAD = Math.PI / 180;
const dark = ink(0x4c554f), mid = ink(0x6d7078), pale = ink(0xa3b1ba), yellow = ink(0xd9b03c), black = ink(0x1c1d1f), inside = ink(0x2c2f2e), well = ink(0x3a3f3c), steel = ink(0x8b9094), burnt = ink(0x4d3d33), white = ink(0xe6e4da), leather = ink(0x4a3524), core = ink(0x34373a), soft = ink(0x858e96), hub = ink(0x2f3a33);
/** Two greys in straight edged splinters. */
export const zig = (u: number) => Math.abs(((u % 1) + 1) % 1 - 0.5) - 0.25, splinter = (x: number, z: number) => zig(z * 0.27 + x * 0.2 + 0.62) + 0.6 * zig(z * 0.19 - x * 0.33 + 0.1);
const flat = (p: V3) => splinter(p[0], p[2]);
/** Black cross with white edges, or the white edges alone. */
export function balken(at: P2, arm: number, half: number, edge: number, filled: boolean) {
  const out: { p: P2[]; k: typeof black }[] = [], box = (a: number, b: number, c: number, d: number, k: typeof black) => { for (let i = 0; i < 4; i++) { const [s, t] = [[1, 0], [0, 1], [-1, 0], [0, -1]][i], q = (u: number, v: number): P2 => [at[0] + u * s - v * t, at[1] + u * t + v * s]; out.push({ p: [q(a, c), q(b, c), q(b, d), q(a, d)], k }); } };
  if (filled) box(0, arm, -half, half, black); box(half, arm, half, half + edge, white); box(half + edge, arm, -half - edge, -half, white); return out;
}

// ---- body: [x, height of the widest point, half width, top, bottom, squareness (1 is an ellipse, less is boxier)]
type Frame = [number, number, number, number, number, number];
export const FRAMES: Frame[] = [
  [2.0, 0, 0.345, 0.363, -0.358, 1], [1.84, 0, 0.356, 0.4, -0.392, 0.97], [1.565, 0, 0.368, 0.453, -0.425, 0.92], [1.145, 0, 0.378, 0.512, -0.462, 0.9], [0.72, 0, 0.384, 0.553, -0.485, 0.9], [0.165, 0, 0.39, 0.598, -0.506, 0.9], [-0.37, -0.01, 0.392, 0.63, -0.52, 0.9],
  [-0.7, -0.02, 0.392, 0.44, -0.545, 0.72], [-1.08, -0.02, 0.39, 0.44, -0.563, 0.72], [-1.43, -0.02, 0.38, 0.44, -0.535, 0.75], [-1.81, 0, 0.36, 0.853, -0.47, 1], [-2.07, 0.02, 0.35, 0.836, -0.444, 1], [-2.49, 0.05, 0.329, 0.814, -0.398, 1], [-2.91, 0.09, 0.303, 0.79, -0.344, 1],
  [-3.33, 0.13, 0.276, 0.768, -0.281, 1], [-3.89, 0.18, 0.234, 0.733, -0.192, 1], [-4.31, 0.23, 0.199, 0.702, -0.114, 1], [-4.73, 0.28, 0.161, 0.667, -0.033, 1], [-5.15, 0.32, 0.12, 0.64, 0.057, 1], [-5.6, 0.38, 0.066, 0.62, 0.146, 1], [-5.84, 0.41, 0.032, 0.6, 0.198, 1],
];
const SIDES = 16, power = (v: number, e: number) => Math.sign(v) * Math.abs(v) ** e;
const frameAt = (x: number): Frame => { let i = 0; while (i < FRAMES.length - 2 && x < FRAMES[i + 1][0]) i++; const a = FRAMES[i], b = FRAMES[i + 1], f = Math.min(1, Math.max(0, (x - a[0]) / (b[0] - a[0]))); return a.map((v, k) => v + (b[k] - v) * f) as Frame; };
const onFrame = (f: Frame, a: number): V3 => { const c = Math.cos(a), v = power(c, f[5]); return [f[0], f[1] + v * (c > 0 ? f[3] - f[1] : f[1] - f[4]), f[2] * power(Math.sin(a), f[5])]; };
/** half width of the body at a height, and its height at a distance from the middle */
const beam = (x: number, y: number) => { const f = frameAt(x), v = Math.min(1, Math.abs((y - f[1]) / (y > f[1] ? f[3] - f[1] : f[1] - f[4]))); return f[2] * Math.sqrt(Math.max(0, 1 - v ** (2 / f[5]))) ** f[5]; };
/** a rounded lump half sunk in a skin */
export const lump = (s: Shape, at: V3, r: V3, k: typeof black) => s.tube([-0.98, -0.75, -0.3, 0.3, 0.75, 0.98].map((f) => Array.from({ length: 8 }, (_, i): V3 => { const q = Math.sqrt(1 - f * f), a = (i + 0.5) / 4 * Math.PI; return [at[0] - f * r[0], at[1] + q * r[1] * Math.cos(a), at[2] + q * r[2] * Math.sin(a)]; })), k, k, k);

function body(): Piece {
  const s = new Shape(), sides: [Tri[], Tri[]] = [[], []], tops: Tri[] = [], ring = FRAMES.map((f) => Array.from({ length: SIDES }, (_, k) => onFrame(f, k / SIDES * Math.PI * 2)));
  const line = (p: V3) => p[1] - along([[2.0, 0.17], [0.6, 0.3], [-0.6, 0.3], [-1.9, 0.52], [-4, 0.56], [-5.8, 0.54]], p[0]), chin = (p: V3) => along([[2.0, -0.1], [0.5, -0.34], [0, -0.7]], p[0]) - p[1];
  for (let i = 0; i + 1 < ring.length; i++) for (let k = 0; k < SIDES; k++) {
    const x = (FRAMES[i][0] + FRAMES[i + 1][0]) / 2, c = Math.cos((k + 0.5) / SIDES * Math.PI * 2), z = Math.sin((k + 0.5) / SIDES * Math.PI * 2);
    const q: [V3, V3, V3, V3] = [ring[i][k], ring[i + 1][k], ring[i + 1][(k + 1) % SIDES], ring[i][(k + 1) % SIDES]]; (z > 0 ? sides[0] : sides[1]).push([q[0], q[1], q[2]], [q[0], q[2], q[3]]); if (c > 0) tops.push([q[0], q[1], q[2]], [q[0], q[2], q[3]]);
    if (x < -0.5 && x > -1.7 && c > (x < -0.7 && x > -1.43 ? 0.8 : 0.9)) s.quad(...q, inside); // the cockpit, seen through the glass
    else if (q.every((p) => line(p) >= 0)) s.patchy(q, flat, dark, mid);
    else if (q.some((p) => line(p) > 0)) s.patchy(q, line, splinter(x, z * 0.4) > 0 ? dark : mid, pale);
    else s.patchy(q, chin, yellow, pale); // yellow under the nose, to be told from the enemy
  }
  s.fan(ring[ring.length - 1], inside);
  for (const d of [1, -1]) {
    // exhausts: six a side under a thin deflector, each blowing back and out
    for (let i = 0; i < 6; i++) {
      const x = 1.71 - i * 0.183, y = -0.187, z = beam(x, y), r = (x: number, out: number, h: number): V3[] => [[x, y + h, d * (z - 0.03)], [x, y + h, d * (z + out)], [x, y - h, d * (z + out)], [x, y - h, d * (z - 0.03)]];
      s.tube([r(x, 0.01, 0.03), r(x - 0.08, 0.055, 0.036), r(x - 0.165, 0.07, 0.032)], burnt, undefined, black);
    }
    const lip = (x: number, out: number): V3 => [x, -0.135, d * (beam(x, -0.135) + out)]; s.quad(lip(1.76, -0.02), lip(1.7, 0.075), lip(0.56, 0.085), lip(0.52, -0.02), mid);
    // round covers over the breeches of the MG 131, and the barrels in their troughs
    lump(s, [0.18, 0.43, d * 0.24], [0.28, 0.235, 0.18], mid);
    const gun = (x: number, r: number): V3[] => Array.from({ length: 6 }, (_, j): V3 => [x, along([[1.565, 0.453], [1.145, 0.512], [0.72, 0.553]], x) - 0.012 + r * Math.sin(j / 3 * Math.PI), d * 0.13 + r * Math.cos(j / 3 * Math.PI)]); s.tube([gun(0.72, 0.03), gun(1.02, 0.024)], black, undefined, black);
  }
  // supercharger intake on the left side
  const mouth = (x: number, z: number, r: number): V3[] => Array.from({ length: 10 }, (_, i): V3 => [x, 0.08 + r * Math.sin(i / 5 * Math.PI), z + r * Math.cos(i / 5 * Math.PI)]);
  s.tube([mouth(0.71, -0.485, 0.078), mouth(0.62, -0.48, 0.09), mouth(0.4, -0.45, 0.085), mouth(0.16, -0.36, 0.04)], pale); s.fan(mouth(0.68, -0.485, 0.074), black);
  // oil cooler under the nose
  const bath = (x: number, y: number, w: number): V3[] => [[x, -0.4, w], [x, y + 0.05, w], [x, y, w * 0.8], [x, y, -w * 0.8], [x, y + 0.05, -w], [x, -0.4, -w]];
  s.tube([bath(1.22, -0.575, 0.25), bath(1.05, -0.592, 0.262), bath(0.78, -0.595, 0.262), bath(0.5, -0.51, 0.24)], yellow); s.fan(bath(1.18, -0.56, 0.235), core); s.fan(bath(0.53, -0.51, 0.23), black);
  // mast, gun sight, seat with its head armour
  const post = (x: number, y: number, a: number, w: number): V3[] => [[x + a, y, 0], [x, y, w], [x - a, y, 0], [x, y, -w]];
  s.tube([post(-1.74, 0.83, 0.04, 0.018), post(-1.72, 1.315, 0.015, 0.008)], inside);
  s.tube([[[-0.62, 0.42, 0.05], [-0.62, 0.68, 0.045], [-0.62, 0.68, -0.045], [-0.62, 0.42, -0.05]], [[-0.72, 0.42, 0.05], [-0.72, 0.64, 0.045], [-0.72, 0.64, -0.045], [-0.72, 0.42, -0.05]]], black, black, black);
  s.tube([[[-1.3, 0.4, 0.19], [-1.36, 0.7, 0.13], [-1.36, 0.7, -0.13], [-1.3, 0.4, -0.19]], [[-1.35, 0.4, 0.19], [-1.4, 0.7, 0.13], [-1.4, 0.7, -0.13], [-1.35, 0.4, -0.19]]], core, core, core);
  // tail wheel, fixed out on this mark
  s.tube([post(-5.38, 0.13, 0.05, 0.04), post(-5.5, -0.08, 0.035, 0.04)], steel); disc(s, [-5.54, -0.085, 0], 0.165, 0.09, black, steel);
  // paint: crosses, gun troughs, and soft grey blotches down the sides
  const paint = new Shape(), marks = balken([-3.0, 0.2], 0.33, 0.085, 0.05, true), blots: typeof marks = [];
  for (const [x, y, r] of [[-1.95, 0.34, 0.12], [-2.2, 0.1, 0.1], [-2.42, 0.45, 0.13], [-3.6, 0.43, 0.13], [-3.72, 0.12, 0.1], [-4.05, 0.32, 0.1], [-4.4, 0.42, 0.09], [-4.75, 0.28, 0.08], [-5.1, 0.42, 0.08], [1.45, 0.05, 0.1], [0.95, 0.14, 0.11], [-0.55, 0.12, 0.12], [-1.2, 0.2, 0.13]]) blots.push({ p: Array.from({ length: 7 }, (_, i): P2 => { const q = r * (1 + 0.28 * Math.sin(i * 2.4 + x * 9)); return [x + q * 1.6 * Math.cos(i / 3.5 * Math.PI), y + q * Math.sin(i / 3.5 * Math.PI)]; }), k: soft });
  for (const [i, d] of [[0, 1], [1, -1]]) { drape(paint, blots, sides[i], [0, 1], [0, 0, d * 0.006]); drape(paint, marks, sides[i], [0, 1], [0, 0, d * 0.012]); }
  drape(paint, [0.13, -0.13].map((z) => ({ p: [[0.72, z - 0.035], [0.72, z + 0.035], [1.2, z + 0.03], [1.42, z], [1.2, z - 0.03]] as P2[], k: black })), tops, [0, 2], [0, 0.006, 0]);
  return { skin: s, paint };
}

// ---- hood: flat panes in a heavy frame, hinged on the right
function hood(): { glass: Shape; frame: Shape } {
  const glass = new Shape(), frame = new Shape(), left = (p: V3): V3 => [p[0], p[1], -p[2]];
  const nose: V3 = [-0.37, 0.63, 0.15], brow: V3 = [-0.57, 0.85, 0.165], sill: V3 = [-0.7, 0.44, 0.29], top: V3 = [-0.7, 0.85, 0.175], sill2: V3 = [-1.43, 0.44, 0.29], top2: V3 = [-1.43, 0.855, 0.175], end: V3 = [-1.81, 0.85, 0.03], half = (a: V3, b: V3): V3 => a.map((v, i) => (v + b[i]) / 2) as V3;
  const bar = (a: V3, b: V3, w = 0.017) => { const x = unit(sub(b, a)), y = unit(cross(x, Math.abs(x[1]) > 0.7 ? [1, 0, 0] : [0, 1, 0])), z = cross(x, y), r = (p: V3): V3[] => [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([u, v]) => p.map((c, i) => c + w * (u * y[i] + v * z[i])) as V3); frame.tube([r(a), r(b)], mid); };
  glass.quad(nose, brow, left(brow), left(nose), white); glass.quad(brow, top2, left(top2), left(brow), white); glass.quad(top2, end, left(end), left(top2), white);
  for (const m of [(p: V3) => p, left]) {
    glass.quad(m(nose), m(sill), m(top), m(brow), white); glass.quad(m(sill), m(sill2), m(top2), m(top), white); glass.tri(m(sill2), m(end), m(top2), white);
    for (const [a, b, w] of [[nose, brow, 0.022], [nose, sill], [brow, top2], [sill, top, 0.022], [sill, sill2], [half(sill, sill2), half(top, top2)], [sill2, top2, 0.022], [sill2, end], [top2, end, 0.012]] as [V3, V3, number?][]) bar(m(a), m(b), w);
  }
  for (const p of [nose, brow, top, half(top, top2), top2]) bar(p, left(p)); return { glass, frame };
}

// ---- wing
export const HALF = 4.962, ROOT_Y = -0.42, DIHEDRAL = 6.5 * RAD;
/** distance out against x of the leading and trailing edges */
export const WING_LE: P2[] = [[0, 0.571], [4.2, 0.306], [4.45, 0.29], [4.63, 0.25], [4.8, 0.158], [4.9, 0.03], [HALF, -0.19]], WING_TE: P2[] = [[0, -1.714], [4.2, -0.898], [4.45, -0.86], [4.63, -0.775], [4.8, -0.604], [4.9, -0.44], [HALF, -0.23]];
export const wingEdges = (z: number): P2 => [along(WING_LE, z), along(WING_TE, z)];
const chord = (z: number) => { const [a, b] = wingEdges(z); return a - b; };
/** a point on the wing's skin: k of the chord back, on the upper (1), lower (-1) or camber (0) line, or part of the way out to it */
const onWing = (z: number, k: number, face: number): V3 => {
  const c = chord(z), [le] = wingEdges(z), thick = 0.142 - 0.0285 * z / HALF;
  return [le - k * c, ROOT_Y + z * Math.tan(DIHEDRAL) + (0.25 - k) * c * Math.sin(1.7 * RAD) + c * (camber(k, 0.02, 0.3) + face * naca(k, thick)), z];
};
/** how far each of the two flaps behind a radiator opens, an estimate */
const VENT = 18 * RAD;
const DUCT_IN = 0.5, DUCT_OUT = 1.2, FLAP_OUT = 2.81, AILERON_OUT = 4.39, SLAT_IN = 2.41, SLAT_OUT = 4.39, STRIPS = 8, FACES = [0, 0.025, 0.125, 0.28, 0.48, 0.65], /** ribs and spars stop short of the skin, or they would flicker through it */ INSIDE = 0.85;
/** where the hinge of whatever is on the trailing edge lies, as a part of the chord */
const hingeAt = (z: number) => (z < DUCT_OUT ? 0.71 : z < FLAP_OUT ? 0.765 : 0.79);

function wing(plan: Blueprint, side: 1 | -1): Piece[] {
  const out: Piece[] = [], tag = side > 0 ? 'R' : 'L', w = (p: V3): V3 => [p[0], p[1], p[2] * side], d = HALF / STRIPS, foils = plan.parts.filter((p): p is Foil => p.kind === 'foil' && p.group === 'wing');
  const travel = (act: string) => foils.find((p) => p.at[2] * side > 0 && p.hinges?.some((h) => h.on === act))!.hinges!.find((h) => h.on === act)!;
  const upperPaint = balken([-0.2, side * 3.3], 0.42, 0.1, 0.05, false), lowerPaint = balken([-0.2, side * 3.3], 0.42, 0.1, 0.05, true);
  const BAY = bayOf(plan.parts.find((p) => p.kind === 'contact' && p.out === 'gear')!.at);
  // the wheel well and the slot for the leg, dark in the underside
  lowerPaint.push({ p: Array.from({ length: 16 }, (_, i): P2 => [BAY[0] + 0.36 * Math.cos(i / 8 * Math.PI), side * (BAY[1] + 0.36 * Math.sin(i / 8 * Math.PI))]), k: well }, { p: [[0.27, side * 0.5], [0.05, side * 0.5], [0, side * (BAY[1] - 0.25)], [0.2, side * (BAY[1] - 0.25)]], k: well });
  for (let n = 0; n < STRIPS; n++) {
    const a = n * d, b = a + d, s = new Shape(), paint = new Shape(), slat = new Shape(), upper: Tri[] = [], lower: Tri[] = [];
    const cuts = n === 7 ? [0, 0.3, 0.46, 0.6, 0.74, 0.84, 0.92, 1] : [0, 1], zs = [...cuts.map((c) => a + c * d), ...[DUCT_IN, DUCT_OUT, SLAT_IN, FLAP_OUT, AILERON_OUT].filter((z) => z > a + 0.005 && z < b - 0.005)].sort((p, q) => p - q);
    const moving: { act: string; skin: Shape; at: V3; end: V3; k: number; /** behind the radiator: the upper (1) or lower (-1) of two flaps that part to let the air out */ lip: number }[] = [];
    for (let i = 0; i + 1 < zs.length; i++) {
      const p = zs[i], q = zs[i + 1], mean = (p + q) / 2, act = mean < DUCT_IN ? '' : mean < FLAP_OUT ? 'flaps' : mean < AILERON_OUT ? 'ailerons' : '', h = hingeAt(mean), slatted = mean > SLAT_IN && mean < SLAT_OUT, ks = [...FACES, h];
      for (const face of [1, -1] as const) for (let j = 0; j + 1 < ks.length; j++) {
        const at = (f: number): [V3, V3, V3, V3] => [w(onWing(p, ks[j], f)), w(onWing(q, ks[j], f)), w(onWing(q, ks[j + 1], f)), w(onWing(p, ks[j + 1], f))], c = at(face), moves = slatted && j < (face > 0 ? 2 : 1), to = moves ? slat : s;
        if (moves) s.quad(...at(face * 0.8), steel); // what the slat uncovers
        if (face > 0) to.patchy(c, flat, dark, mid); else to.quad(...c, pale);
        if (j > 1) (face > 0 ? upper : lower).push([c[0], c[1], c[2]], [c[0], c[2], c[3]]);
      }
      const up: [V3, V3, V3, V3] = [w(onWing(p, h, 1)), w(onWing(q, h, 1)), w(onWing(q, 1, 0)), w(onWing(p, 1, 0))], low: [V3, V3, V3, V3] = [w(onWing(p, h, -1)), w(onWing(q, h, -1)), up[2], up[3]];
      if (!act) { s.patchy(up, flat, dark, mid); s.quad(...low, pale); continue; }
      for (const lip of mean < DUCT_OUT ? [1, -1] : [0]) {
        let m = moving.find((v) => v.act === act && v.k === h && v.lip === lip); if (!m) moving.push(m = { act, skin: new Shape(), at: w(onWing(p, h, lip)), end: [0, 0, 0], k: h, lip }); m.end = w(onWing(q, h, lip));
        const o = m.at, move = (v: V3): V3 => [v[0] - o[0], v[1] - o[1], v[2] - o[2]], shut = (e: V3[]) => m!.skin.fan(e.map(move), inside);
        if (lip >= 0) m.skin.patchy(up.map(move) as typeof up, (v) => splinter(v[0] + o[0], v[2] + o[2]), dark, mid); if (lip <= 0) m.skin.quad(...(low.map(move) as typeof low), pale);
        if (!lip) { shut([up[0], up[3], low[0]]); shut([up[1], up[2], low[1]]); }
      }
      s.quad(w(onWing(p, h, INSIDE)), w(onWing(q, h, INSIDE)), w(onWing(q, h, -INSIDE)), w(onWing(p, h, -INSIDE)), inside);
    }
    // ends, seen when the next strip has gone or a surface moves
    const rib = (z: number) => s.fan([...[...FACES, hingeAt(z)].map((k) => w(onWing(z, k, INSIDE))), ...[...FACES.slice(1), hingeAt(z)].reverse().map((k) => w(onWing(z, k, -INSIDE)))], inside);
    if (n) rib(a); if (n < 7) rib(b);
    if (n === 2) lump(s, w([0.14, onWing(1.25, 0.23, 1)[1] - 0.01, 1.25]), [0.17, 0.04, 0.075], mid); // room for the wide tyre of the G-6
    drape(paint, upperPaint, upper, [0, 2], [0, 0.01, 0]); drape(paint, lowerPaint, lower, [0, 2], [0, -0.01, 0]);
    const id = `wing ${tag}${n + 1}`; out.push({ id, skin: s, paint: paint.size ? paint : undefined });
    if (slat.size) out.push({ id, skin: slat, slide: { foil: `wing ${tag}6`, from: 9 * RAD, to: 13 * RAD, by: [0.085, -0.045, 0] } });
    for (const m of moving) { const h = travel(m.act); out.push({ id, skin: m.skin, hinge: { act: m.act, at: m.at, axis: unit(m.end.map((v, i) => (v - m.at[i]) * side) as V3), up: h.up, down: h.down, lift: [0, 1, 0], also: m.lip ? { act: 'vents', angle: m.lip * -VENT } : undefined } }); }
  }
  // fillet: carries the wing's skin up into the body and, behind the wing, back along it
  const fill = new Shape(), edge: [V3, V3][] = [], T = DUCT_IN;
  for (const k of [0, 0.06, 0.2, 0.4, 0.6, 0.8, 1]) { const p = onWing(T, k, 1), hy = p[1] + along([[0, 0], [0.06, 0.03], [0.2, 0.06], [0.5, 0.1], [0.8, 0.16], [1, 0.19]], k); edge.push([w(p), w([p[0], hy, beam(p[0], hy) - 0.004])]); }
  for (const [x, z, y, up] of [[-1.72, 0.44, -0.43, 0.17], [-1.86, 0.33, -0.44, 0.1], [-2.0, 0.2, -0.42, 0]]) edge.push([w([x, y, z]), w([x, y + up, beam(x, y + up) - 0.004])]);
  for (let i = 0; i + 1 < edge.length; i++) { const [a, b] = edge[i], [c, e] = edge[i + 1], m = (p: V3, q: V3): V3 => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 - 0.025, (p[2] + q[2]) / 2], h = m(a, b), j = m(c, e); fill.patchy([a, c, j, h], flat, dark, mid); fill.quad(h, j, e, b, pale); if (i >= 6) fill.quad(a, c, [c[0], frameAt(c[0])[4] + 0.01, side * 0.08], [a[0], frameAt(a[0])[4] + 0.01, side * 0.08], pale); }
  out.push({ id: `wing ${tag}1`, skin: fill });
  // radiator: a shallow bath under the wing that empties through the flap behind it
  const box = new Shape(), Z = [0.54, 1.18], sect = (x: number, deep: number, inset = 0.02): V3[] => Z.flatMap((z, i): V3[] => { const y = onWing(z, (wingEdges(z)[0] - x) / chord(z), -1)[1], at: V3 = [x, y + 0.02, side * z], foot: V3 = [x, y - deep, side * (z + (i ? -inset : inset))]; return i ? [foot, at] : [at, foot]; });
  box.tube([sect(-0.5, 0.075), sect(-0.62, 0.085), sect(-0.85, 0.08), sect(-1.0, 0.045)], pale); box.fan(sect(-0.55, 0.07, 0.03), core); box.fan(sect(-0.99, 0.04), black);
  const strut = (sect(-0.51, 0.07)[1][2] + sect(-0.51, 0.07)[2][2]) / 2, [hi, lo] = [sect(-0.51, 0.07)[0][1], sect(-0.51, 0.07)[1][1]]; box.quad([-0.505, hi, strut - 0.01], [-0.505, hi, strut + 0.01], [-0.505, lo, strut + 0.01], [-0.505, lo, strut - 0.01], steel);
  out.push({ id: `radiator ${tag}`, skin: box });
  return out;
}

// ---- tail
export const TAIL_HALF = 1.5, TAIL_Y = 0.795, ELEVATOR = -5.7, RUDDER = -5.853;
/** half span against x for the leading and trailing edges */
export const TAIL_LE: P2[] = [[0, -5.08], [1.36, -5.237], [1.43, -5.28], [1.475, -5.35], [1.5, -5.5]], TAIL_TE: P2[] = [[0.05, -5.8], [0.29, -6.05], [1.33, -5.945], [1.42, -5.87], [1.48, -5.75], [1.5, -5.56]];
/** height against x for the fin's front; the rudder's back and front measured from its hinge, with the balance that reaches over the fin */
export const FIN_LE: P2[] = [[0.6, -4.8], [0.66, -4.883], [0.87, -5.06], [1.22, -5.3], [1.47, -5.47]], RUDDER_TE: P2[] = [[0.2, 0.02], [0.348, 0.583], [0.43, 0.647], [0.753, 0.607], [1.03, 0.522], [1.243, 0.397], [1.415, 0.233], [1.508, 0.067], [1.531, -0.07]], RUDDER_LE: P2[] = [[1.21, 0], [1.47, 0.35], [1.5, 0.26], [1.531, 0.07]];

function tailplane(plan: Blueprint, side: 1 | -1): Piece[] {
  const out: Piece[] = [], tag = side > 0 ? 'R' : 'L', d = TAIL_HALF / 3, h = plan.parts.find((p): p is Foil => p.kind === 'foil' && p.group === 'tailplane')!.hinges![0];
  const lens = (z: number, f: number) => 0.05 * (1 - 0.5 * z / TAIL_HALF) * along([[0, 0], [0.06, 0.5], [0.3, 1], [1, 0.72]], f), fs = [0, 0.06, 0.3, 1];
  for (let n = 0; n < 3; n++) {
    const s = new Shape(), e = new Shape(), at: V3 = [ELEVATOR, TAIL_Y, 0], zs = n === 2 ? [0, 0.4, 0.68, 0.84, 0.94, 1] : n ? [0, 1] : [0.05 / d, 0.29 / d, 1];
    for (let i = 0; i + 1 < zs.length; i++) for (const face of [1, -1]) {
      const [p, q] = [zs[i], zs[i + 1]].map((v) => (n + v) * d), front = (z: number) => Math.max(ELEVATOR, along(TAIL_LE, z)), pt = (z: number, f: number): V3 => [front(z) + (ELEVATOR - front(z)) * f, TAIL_Y + face * lens(z, f), side * z], skin = (h: Shape, c: [V3, V3, V3, V3], dx = 0) => (face > 0 ? h.patchy(c, (v) => splinter(v[0] + dx, v[2] * 1.7 + 1), dark, mid) : h.quad(...c, pale));
      for (let j = 0; j < 3; j++) skin(s, [pt(p, fs[j]), pt(q, fs[j]), pt(q, fs[j + 1]), pt(p, fs[j + 1])]);
      const g = (z: number): V3[] => { const a = pt(z, 1); return [[0, a[1] - at[1], a[2]], [Math.min(0, along(TAIL_TE, z) - ELEVATOR), 0, a[2]]]; }, [a, b] = g(p), [c, f] = g(q); skin(e, [a, c, f, b], ELEVATOR); s.quad(pt(p, 1), pt(q, 1), [ELEVATOR, TAIL_Y, side * q], [ELEVATOR, TAIL_Y, side * p], inside);
    }
    const id = `tailplane ${tag}${n + 1}`; out.push({ id, skin: s }, { id, skin: e, hinge: { act: 'elevator', at, axis: [0, 0, 1], up: h.up, down: h.down, lift: [0, 1, 0] } });
  }
  return out;
}

function fin(plan: Blueprint): Piece[] {
  const out: Piece[] = [], strips = plan.parts.filter((p): p is Foil => p.kind === 'foil' && p.group === 'fin'), h = strips[0].hinges![0], TOP = 1.47, HIGH = 1.531;
  const lens = (y: number, f: number) => 0.055 * (1 - 0.5 * Math.max(0, y - 0.6) / 0.95) * along([[0, 0], [0.08, 0.45], [0.35, 1], [1, 0.8]], f), back = (y: number) => RUDDER + along(RUDDER_LE, y);
  strips.forEach((f, n) => {
    const low = n ? (f.at[1] + strips[n - 1].at[1]) / 2 : 0.2, high = n < strips.length - 1 ? (f.at[1] + strips[n + 1].at[1]) / 2 : HIGH, s = new Shape(), r = new Shape();
    const ys = (all: number[], lo: number, hi: number) => [lo, ...all.filter((y) => y > lo + 0.01 && y < hi - 0.01), hi].sort((a, b) => a - b), fy = ys([...FIN_LE.map((v) => v[0]), 1.21], Math.max(low, 0.6), Math.min(high, TOP)), ry = ys([...RUDDER_TE.map((v) => v[0]), ...RUDDER_LE.map((v) => v[0])], low, high), tint = (x: number, y: number) => splinter(x * 1.4, y * 2.2);
    for (const d of [1, -1]) {
      if (high > 0.6) for (let i = 0; i + 1 < fy.length; i++) { const p = (y: number, k: number): V3 => { const l = along(FIN_LE, y); return [l + (Math.min(l, back(y)) - l) * k, y, d * lens(y, k)]; }, ks = [0, 0.08, 0.35, 1]; for (let j = 0; j < 3; j++) s.patchy([p(fy[i], ks[j]), p(fy[i + 1], ks[j]), p(fy[i + 1], ks[j + 1]), p(fy[i], ks[j + 1])], (v) => tint(v[0], v[1]), dark, mid); }
      for (let i = 0; i + 1 < ry.length; i++) { const p = (y: number, k: number): V3 => { const a = along(RUDDER_LE, y), b = -along(RUDDER_TE, y); return [a + (b - a) * k, y, k === 1 ? 0 : d * lens(y, 1) * (y > 1.5 ? 0.3 : 1)]; }; r.quad(p(ry[i], 0), p(ry[i + 1], 0), p(ry[i + 1], 1), p(ry[i], 1), yellow); }
    }
    if (high > 0.6) for (let i = 0; i + 1 < fy.length; i++) { const e = (y: number, d: number): V3 => [Math.min(along(FIN_LE, y), back(y)), y, d * lens(y, 1) * 0.9]; s.quad(e(fy[i], 1), e(fy[i + 1], 1), e(fy[i + 1], -1), e(fy[i], -1), inside); }
    if (s.size) out.push({ id: f.id, skin: s }); out.push({ id: f.id, skin: r, hinge: { act: 'rudder', at: [RUDDER, 0, 0], axis: [0, -1, 0], up: h.up, down: h.down, lift: [0, 0, 1] } });
  });
  return out;
}

// ---- wheels: each leg splays out from the body's side and folds outwards, laying its wheel flat in the wing
const PIVOT: V3 = [0.157, -0.36, 0.63], TYRE = 0.33, PROUD = 0.02, LEAN = 15 * RAD;
/** the wheel's middle when the leg is down, and where it comes to lie in the wing */
const axleOf = (foot: V3): V3 => [foot[0], foot[1] + TYRE, Math.abs(foot[2]) - TYRE * Math.sin(LEAN)], bayOf = (foot: V3): P2 => [0.1, PIVOT[2] + Math.hypot(...sub(axleOf(foot), PIVOT)) - 0.02];
function leg(side: 1 | -1, foot: V3): Leg {
  const under = (x: number, z: number): V3 => onWing(z, (wingEdges(z)[0] - x) / chord(z), -1), BAY = bayOf(foot), s = new Shape(), r = TYRE, wide = 0.16, m = (p: V3): V3 => [p[0], p[1], p[2] * side];
  // the wing's skin round the well, as a plane with its normal pointing out of the wing
  const [a, b, c] = [under(BAY[0] + 0.2, BAY[1]), under(BAY[0] - 0.3, BAY[1]), under(BAY[0], BAY[1] + 0.25)], mean = a.map((v, i) => (v + b[i]) / 2) as V3, normal = unit(cross(sub(c, a), sub(b, a))), skin = (p: V3) => (p[0] - mean[0]) * normal[0] + (p[1] - mean[1]) * normal[1] + (p[2] - mean[2]) * normal[2];
  // the wheel leans in at the top; `inner` is the way its inner side faces
  const inner: V3 = [0, -Math.sin(LEAN), -Math.cos(LEAN)], face = wide * 0.52, top: V3 = [...PIVOT], axle = axleOf(foot);
  // the leg meets the wheel on its inner side; both have to end up inside the wing
  let knee: V3 = sub(axle, top); for (let i = 0; i < 12; i++) { top[1] += (skin(top) + knee[1] * inner[1] + knee[2] * inner[2] + face - PROUD) / -normal[1]; knee = sub(axle, top); }
  const post = (f: number, a: number): V3[] => [[1, 0], [0, 1], [-1, 0], [0, -1]].map(([u, v]) => m([knee[0] * f + u * a, knee[1] * f, knee[2] * f + v * a]));
  s.tube([post(0, 0.055), post(0.55, 0.055), post(0.58, 0.038), post(1, 0.034)], steel);
  const wheel = new Shape(); disc(wheel, [0, 0, 0], r, wide, black, steel); for (let i = 0; i < wheel.pos.length; i += 3) { const [x, y, z] = wheel.pos.slice(i, i + 3); wheel.pos.splice(i, 3, ...m([x, y * Math.cos(LEAN) + z * Math.sin(LEAN), -y * Math.sin(LEAN) + z * Math.cos(LEAN)])); } s.add(wheel, m(knee));
  // cover: on the inner side when the leg is down, level with the wing when it is up
  const apart = -knee[1] * inner[1] - knee[2] * inner[2], p = (f: number, x: number, off = face + 0.018 - apart * (1 - f)): V3 => m([knee[0] * f + x, knee[1] * f + inner[1] * off, knee[2] * f + inner[2] * off]); s.fan([p(0.03, 0.09), p(0.03, -0.09), p(0.6, -0.11), p(0.8, -0.17), p(1.05, -0.19), p(1.1, 0), p(1.05, 0.17), p(0.8, 0.16), p(0.6, 0.11)], pale);
  // folding turns the wheel's inner side to the wing's normal and the leg towards the well
  const square = (v: V3, n: V3): V3 => { const f = v[0] * n[0] + v[1] * n[1] + v[2] * n[2]; return unit([v[0] - n[0] * f, v[1] - n[1] * f, v[2] - n[2] * f]); };
  return { id: side > 0 ? 'wheel R' : 'wheel L', at: m(top), skin: s, ...fold([m(square(knee, inner)), m(inner)], [m(square(sub(mean, top), normal)), m(normal)]) };
}

function pilot(): Piece {
  const s = new Shape(), ring = (x: number, y: number, a: number, b: number): V3[] => Array.from({ length: 7 }, (_, i): V3 => [x + a * Math.cos(i / 3.5 * Math.PI), y, b * Math.sin(i / 3.5 * Math.PI)]);
  s.tube([ring(-1.14, 0.36, 0.12, 0.22), ring(-1.16, 0.5, 0.1, 0.18), ring(-1.16, 0.54, 0.05, 0.06)], ink(0x5a6066)); s.tube([ring(-1.14, 0.54, 0.06, 0.06), ring(-1.13, 0.6, 0.11, 0.09), ring(-1.14, 0.69, 0.11, 0.09), ring(-1.15, 0.76, 0.06, 0.05)], leather, undefined, leather);
  return { id: 'pilot', skin: s };
}

function airscrew(plan: Blueprint): Kit['airscrew'] {
  const r = plan.parts.find((p): p is Rotor => p.kind === 'rotor')!, at: V3 = [2.14, 0, 0], spinner = new Shape(), blades = new Shape();
  const ring = ([x, q]: P2): V3[] => Array.from({ length: 14 }, (_, i): V3 => [x - at[0], q * Math.cos(i / 7 * Math.PI), q * Math.sin(i / 7 * Math.PI)]), rows: P2[] = [[2.01, 0.345], [2.14, 0.325], [2.26, 0.288], [2.38, 0.222], [2.47, 0.14], [2.515, 0.06], [2.515, 0.036], [2.53, 0.034]];
  spinner.tube(rows.map(ring), (i) => (i > 5 ? steel : hub), inside, black);
  propeller(blades, r, 34 * RAD, hub, hub);
  return { id: r.id, at, spinner, blades, radius: r.radius };
}

export function bf109(plan: Blueprint): Kit {
  const h = hood(), wheels = plan.parts.flatMap((p) => (p.kind === 'contact' && p.out === 'gear' ? [p] : []));
  return {
    pieces: [body(), { skin: h.frame }, pilot(), ...wing(plan, 1), ...wing(plan, -1), ...tailplane(plan, 1), ...tailplane(plan, -1), ...fin(plan)],
    glass: h.glass, legs: wheels.map((w) => leg(w.at[2] > 0 ? 1 : -1, w.at)), airscrew: airscrew(plan),
  };
}
