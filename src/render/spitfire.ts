/**
 * The Spitfire LF Mk IX as drawn: standard (full span) wing with two cannon and four machine guns, Merlin 66, four blade Rotol airscrew,
 * a radiator under each wing, rounded rudder. That is a 1943 aircraft, like the ones in the trials the flight model is checked against.
 * Not to be mixed in: clipped tips, the pointed rudder of late 1944, the cut down rear body and bubble hood of the Mk XVI, the lone
 * radiator of the Mk V, the five blades of the Mk XIV, folding wings and hooks of the Seafires.
 *
 * Metres, from the sim's origin: thrust line, level with the wing's quarter chord at the root. x forward, y up, z right.
 * Where the numbers come from:
 *   wing outline    the ellipse of the design (100 in root chord, twin half ellipses about an axis at 35.5% of it), as set out in the
 *                   Journal of Aeronautical History's papers on the planform; 36 ft 10 in span
 *   body, tail      measured off a wartime Mk IX recognition drawing (checks/shapes/spitfire9.ts), 1 dot to 4 cm, scaled to 9.47 m
 *   fin's front     half way between that drawing and photographs, which put it up to 16 cm apart
 *   rudder          rounded outline and hinge from side photographs of MH434, a 1943 LF Mk IX; areas agree with NACA's fin and rudder
 *   small details   the same photographs. Sizes of these are by eye.
 */
import { Matrix4, Quaternion, Vector3 } from 'three';
import { cross, sub, unit, type V3 } from '../sim/math';
import type { Blueprint, Foil, Rotor } from '../sim/parts';
import { along, camber, drape, ink, naca, roundel, Shape, type Kit, type Leg, type P2, type Piece, type Tri } from './kit';

const RAD = Math.PI / 180;
const green = ink(0x4b5740), grey = ink(0x747e84), belly = ink(0xa3b1c0), sky = ink(0xb9c4ae), yellow = ink(0xd9b03c), black = ink(0x1c1d1f), dark = ink(0x2a2c2a), well = ink(0x33372f), steel = ink(0x8b9094), burnt = ink(0x4d3d33), blue = ink(0x25365f), red = ink(0x9c2c28), white = ink(0xe6e4da), leather = ink(0x4a3524), core = ink(0x3d4038);
/** Ocean grey with dark green waves over the top. */
const wave = (x: number, z: number) => Math.sin(x * 1.5 + 0.9 * Math.sin(z * 0.75) + 0.6) + 0.75 * Math.sin(z * 1.15 - x * 0.7 + 2) - 0.1;
const camo = (x: number, z: number) => (wave(x, z) > 0 ? green : grey), flatWave = (p: V3) => wave(p[0], p[2]), bodyWave = (p: V3) => wave(p[0], p[2] * 1.7 + p[1] * 0.7);

// ---- body: [x, height of the widest point, half width, top, bottom, squareness (1 is an ellipse, less is boxier)]
type Frame = [number, number, number, number, number, number];
export const FRAMES: Frame[] = [
  [2.075, 0, 0.285, 0.285, -0.285, 1], [2.0, -0.01, 0.312, 0.302, -0.4, 1], [1.88, -0.02, 0.337, 0.322, -0.51, 0.97], [1.72, -0.04, 0.355, 0.34, -0.6, 0.94], [1.41, -0.06, 0.37, 0.362, -0.71, 0.9],
  [1.0, -0.08, 0.383, 0.378, -0.78, 0.88], [0.55, -0.1, 0.392, 0.385, -0.808, 0.88], [0.1, -0.11, 0.4, 0.384, -0.825, 0.88], [-0.4, -0.12, 0.405, 0.38, -0.832, 0.88], [-0.64, -0.12, 0.405, 0.378, -0.832, 0.88], [-1.02, -0.12, 0.405, 0.373, -0.832, 0.88],
  [-1.75, -0.12, 0.398, 0.372, -0.832, 0.9], [-2.06, -0.12, 0.385, 0.38, -0.832, 0.92], [-2.33, -0.11, 0.37, 0.552, -0.83, 1], [-2.65, -0.1, 0.352, 0.542, -0.812, 1], [-3.1, -0.09, 0.334, 0.493, -0.763, 1], [-3.6, -0.08, 0.312, 0.446, -0.7, 1],
  [-4.15, -0.07, 0.28, 0.405, -0.636, 1], [-4.85, -0.05, 0.226, 0.365, -0.547, 1], [-5.31, -0.04, 0.19, 0.336, -0.478, 1], [-5.7, -0.04, 0.134, 0.318, -0.445, 1], [-6.0, -0.05, 0.08, 0.305, -0.428, 1], [-6.19, -0.06, 0.045, 0.295, -0.42, 1],
];
const SIDES = 16, power = (v: number, e: number) => Math.sign(v) * Math.abs(v) ** e;
const frameAt = (x: number): Frame => { let i = 0; while (i < FRAMES.length - 2 && x < FRAMES[i + 1][0]) i++; const a = FRAMES[i], b = FRAMES[i + 1], f = Math.min(1, Math.max(0, (x - a[0]) / (b[0] - a[0]))); return a.map((v, k) => v + (b[k] - v) * f) as Frame; };
const onFrame = (f: Frame, a: number): V3 => { const c = Math.cos(a), v = power(c, f[5]); return [f[0], f[1] + v * (c > 0 ? f[3] - f[1] : f[1] - f[4]), f[2] * power(Math.sin(a), f[5])]; };
/** half width of the body at a height */
const beam = (x: number, y: number) => { const f = frameAt(x), v = Math.min(1, Math.abs((y - f[1]) / (y > f[1] ? f[3] - f[1] : f[1] - f[4]))); return f[2] * Math.sqrt(Math.max(0, 1 - v ** (2 / f[5]))) ** f[5]; };

function body(): Piece {
  const s = new Shape(), sides: [Tri[], Tri[]] = [[], []], ring = FRAMES.map((f) => Array.from({ length: SIDES }, (_, k) => onFrame(f, k / SIDES * Math.PI * 2)));
  for (let i = 0; i + 1 < ring.length; i++) for (let k = 0; k < SIDES; k++) {
    const a = FRAMES[i], mid = (a[0] + FRAMES[i + 1][0]) / 2, c = Math.cos((k + 0.5) / SIDES * Math.PI * 2), z = Math.sin((k + 0.5) / SIDES * Math.PI * 2);
    const q: [V3, V3, V3, V3] = [ring[i][k], ring[i + 1][k], ring[i + 1][(k + 1) % SIDES], ring[i][(k + 1) % SIDES]]; (z > 0 ? sides[0] : sides[1]).push([q[0], q[1], q[2]], [q[0], q[2], q[3]]);
    if (mid < -4.85 && mid > -5.31) s.quad(...q, sky);
    else if (mid < -1.02 && mid > -2.33 && c > 0.8) s.quad(...q, dark); // the cockpit, seen through the glass
    else { // the pale underside sweeps down from the spinner to the wing
      const line = (p: V3) => p[1] - along([[2.08, 0.02], [0.5, -0.66], [-2.4, -0.7], [-6.2, -0.33]], p[0]);
      if (q.every((p) => line(p) <= 0)) s.quad(...q, belly); else if (q.every((p) => line(p) >= 0)) s.patchy(q, bodyWave, green, grey); else s.patchy(q, line, camo(mid, z * 0.8 + c * 0.3), belly);
    }
  }
  s.fan(ring[ring.length - 1], dark);
  // exhausts: six a side, each blowing back and out
  for (const d of [1, -1]) for (let i = 0; i < 6; i++) {
    const x = 1.82 - i * 0.158, y = 0.115 - i * 0.006, z = beam(x, y), r = (x: number, out: number, h: number): V3[] => [[x, y + h, d * (z - 0.03)], [x, y + h, d * (z + out)], [x, y - h, d * (z + out)], [x, y - h, d * (z - 0.03)]];
    s.tube([r(x, 0.01, 0.035), r(x - 0.07, 0.07, 0.04), r(x - 0.14, 0.085, 0.036)], burnt, undefined, black);
  }
  // carburettor intake under the nose
  const mouth = (x: number, y: number, w: number): V3[] => [[x, -0.76, w], [x, y + 0.04, w], [x, y, w * 0.7], [x, y, -w * 0.7], [x, y + 0.04, -w], [x, -0.76, -w]];
  s.tube([mouth(0.5, -0.955, 0.15), mouth(0.2, -0.965, 0.165), mouth(-0.18, -0.96, 0.16), mouth(-0.55, -0.84, 0.12)], belly); s.fan(mouth(0.46, -0.94, 0.135), black);
  // mast, mirror, sight and headrest
  const post = (x: number, y: number, a: number, w: number): V3[] => [[x + a, y, 0], [x, y, w], [x - a, y, 0], [x, y, -w]];
  s.tube([post(-2.44, 0.52, 0.05, 0.02), post(-2.52, 1.17, 0.02, 0.01)], dark); s.tube([post(-1.02, 0.6, 0.015, 0.012), post(-1.04, 0.69, 0.015, 0.012)], dark);
  s.tube([[[-1.02, 0.69, 0.055], [-1.02, 0.76, 0.055], [-1.02, 0.76, -0.055], [-1.02, 0.69, -0.055]], [[-1.06, 0.7, 0.045], [-1.06, 0.75, 0.045], [-1.06, 0.75, -0.045], [-1.06, 0.7, -0.045]]], dark, dark, steel);
  s.tube([[[-0.82, 0.37, 0.05], [-0.82, 0.46, 0.04], [-0.82, 0.46, -0.04], [-0.82, 0.37, -0.05]], [[-0.95, 0.37, 0.05], [-0.95, 0.46, 0.04], [-0.95, 0.46, -0.04], [-0.95, 0.37, -0.05]]], black, black, black);
  s.tube([[[-1.72, 0.36, 0.2], [-1.72, 0.52, 0.12], [-1.72, 0.52, -0.12], [-1.72, 0.36, -0.2]], [[-1.78, 0.36, 0.2], [-1.78, 0.52, 0.12], [-1.78, 0.52, -0.12], [-1.78, 0.36, -0.2]]], core, core, core);
  // tail wheel, fixed on this mark
  const axle: V3 = [-6.05, -0.63, 0]; s.tube([post(-5.84, -0.42, 0.05, 0.035), post(-6.0, -0.62, 0.035, 0.035)], steel); disc(s, axle, 0.135, 0.07, black, steel);
  // paint
  const paint = new Shape(), ringed = roundel([-3.17, -0.08], [[0.457, yellow], [0.405, blue], [0.205, white], [0.155, red]]);
  drape(paint, ringed, sides[0], [0, 1], [0, 0, 0.012]); drape(paint, ringed, sides[1], [0, 1], [0, 0, -0.012]);
  return { skin: s, paint };
}
/** a wheel lying across z */
function disc(s: Shape, at: V3, r: number, w: number, tyre = black, hub = steel) {
  const ring = (z: number, q: number): V3[] => Array.from({ length: 14 }, (_, i) => [at[0] + q * Math.cos(i / 7 * Math.PI), at[1] + q * Math.sin(i / 7 * Math.PI), at[2] + z]);
  s.tube([ring(-w * 0.52, r * 0.52), ring(-w / 2, r * 0.86), ring(-w * 0.25, r), ring(w * 0.25, r), ring(w / 2, r * 0.86), ring(w * 0.52, r * 0.52)], tyre, hub, hub);
}

// ---- hood: outlines across the body, right half from the sill to the top
const HOOD: [number, P2[]][] = [[-1.02, [[0.31, 0.24], [0.285, 0.44], [0.16, 0.585], [0, 0.603]]], [-1.35, [[0.32, 0.24], [0.305, 0.47], [0.18, 0.635], [0, 0.657]]], [-1.75, [[0.32, 0.24], [0.3, 0.47], [0.175, 0.625], [0, 0.648]]], [-2.33, [[0.31, 0.26], [0.27, 0.4], [0.14, 0.525], [0, 0.556]]]];
function hood(): { glass: Shape; frame: Shape } {
  const glass = new Shape(), frame = new Shape(), arch = (x: number, h: P2[], k = 1): V3[] => [...h.map(([z, y]): V3 => [x, y * k, z * k]), ...h.slice(0, -1).reverse().map(([z, y]): V3 => [x, y * k, -z * k])], rows = HOOD.map(([x, h]) => arch(x, h));
  for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j + 1 < rows[i].length; j++) glass.quad(rows[i][j], rows[i + 1][j], rows[i + 1][j + 1], rows[i][j + 1], white);
  // windscreen: a flat armoured pane in front, one curved pane each side
  const [lowR, topR, foot, up]: V3[] = [[-0.62, 0.365, 0.1], [-1.02, 0.585, 0.16], [-1.02, 0.24, 0.31], [-1.02, 0.44, 0.285]], left = (p: V3): V3 => [p[0], p[1], -p[2]];
  glass.quad(lowR, topR, left(topR), left(lowR), white); for (const m of [(p: V3) => p, left]) { glass.tri(m(lowR), m(up), m(topR), white); glass.tri(m(lowR), m(foot), m(up), white); }
  const bar = (a: V3, b: V3, w: number) => { const g = 0.008, out = (p: V3, s: number): V3 => [p[0], p[1] + g + s * w * 0.4, p[2] * 1.02 + Math.sign(p[2]) * (g - s * w)]; frame.quad(out(a, 0), out(b, 0), out(b, 1), out(a, 1), grey); };
  for (const m of [(p: V3) => p, left]) { bar(m(lowR), m(topR), 0.035); bar(m(foot), m(lowR), 0.035); }
  for (const [x, h, w] of [[-1.0, HOOD[0][1], 0.045], [-1.75, HOOD[2][1], 0.05]] as [number, P2[], number][]) { const a = arch(x, h, 1.015), b = arch(x - w, h, 1.015); for (let j = 0; j + 1 < a.length; j++) frame.quad(a[j], b[j], b[j + 1], a[j + 1], grey); }
  return { glass, frame };
}

// ---- wing
export const HALF = 5.613, ROOT_CHORD = 2.54, AXIS = 0.635 - 0.355 * ROOT_CHORD, ROOT_Y = -0.7, FLAT = 0.787;
const chord = (z: number) => ROOT_CHORD * Math.sqrt(Math.max(0, 1 - (z / HALF) ** 2));
/** part of the chord that lies in front of the axis */
const front = (z: number) => 0.355 + 0.145 * (z / HALF) ** 2.7;
export const wingEdges = (z: number): P2 => { const c = chord(z), le = AXIS + front(z) * c; return [le, le - c]; };
const quarterY = (z: number) => ROOT_Y + Math.max(0, z - FLAT) * Math.tan(6 * RAD);
/** a point on the wing's skin: k of the chord back, on the upper (1), lower (-1) or camber (0) line, or part of the way out to it */
const onWing = (z: number, k: number, face: number): V3 => {
  const c = chord(z), [le] = wingEdges(z), t = z / HALF, twist = (2 - 2.5 * t) * RAD, thick = 0.13 - 0.045 * t; // 2213 at the root, 2209 near the tip
  return [le - k * c, quarterY(z) + (0.25 - k) * c * Math.sin(twist) + c * (camber(k, 0.02, 0.2) + face * naca(k, thick)), z];
};
const FLAP_OUT = 2.77, AILERON_OUT = 4.87, STRIPS = 8, FACES = [0, 0.025, 0.1, 0.25, 0.45, 0.65], /** ribs and spars stop short of the skin, or they would flicker through it */ INSIDE = 0.85;
/** where the hinge of whatever is on the trailing edge lies, as a part of the chord */
const hingeAt = (z: number) => (z < FLAP_OUT ? 1 - 0.36 / chord(z) : z <= AILERON_OUT ? 0.775 : 0.8);

function wing(plan: Blueprint, side: 1 | -1): Piece[] {
  const out: Piece[] = [], tag = side > 0 ? 'R' : 'L', w = (p: V3): V3 => [p[0], p[1], p[2] * side], d = HALF / STRIPS, foils = plan.parts.filter((p): p is Foil => p.kind === 'foil' && p.group === 'wing');
  const travel = (act: string) => { const f = foils.find((p) => p.at[2] * side > 0 && p.hinges?.some((h) => h.on === act)); return f!.hinges!.find((h) => h.on === act)!; };
  const upperPaint = roundel([-0.24, side * 3.95], [[0.68, blue], [0.27, red]]), lowerPaint = [...roundel([-0.24, side * 3.95], [[0.406, blue], [0.3, white], [0.15, red]])];
  // the wheel well and the slot for the leg, dark in the underside
  lowerPaint.push({ p: roundel([-0.43, side * 1.6], [[0.37, well]])[0].p, k: well }, { p: [[0.03, side * 0.8], [-0.13, side * 0.8], [-0.36, side * 1.3], [-0.2, side * 1.36]], k: well });
  for (let n = 0; n < STRIPS; n++) {
    const a = n * d, b = a + d, s = new Shape(), paint = new Shape(), upper: Tri[] = [], lower: Tri[] = [];
    const cuts = n === 7 ? [0, 0.3, 0.55, 0.75, 0.88, 0.96, 1] : n >= 5 ? [0, 0.5, 1] : [0, 1], zs = [...cuts.map((c) => a + c * d), ...[FLAP_OUT, AILERON_OUT].filter((z) => z > a + 0.03 && z < b - 0.03)].sort((p, q) => p - q);
    const flap = new Shape(), aileron = new Shape(), pivot = (z: number, k: number): V3 => w(onWing(z, k, 0));
    let flapAt: [V3, V3] | null = null, ailAt: [V3, V3] | null = null;
    for (let i = 0; i + 1 < zs.length; i++) {
      const p = zs[i], q = zs[i + 1], mid = (p + q) / 2, isFlap = mid > 0.55 && mid < FLAP_OUT, isAil = mid > FLAP_OUT && mid < AILERON_OUT, hp = hingeAt(mid < FLAP_OUT ? Math.min(p, FLAP_OUT - 1e-6) : Math.max(p, FLAP_OUT + 1e-6)), hq = hingeAt(mid < FLAP_OUT ? Math.min(q, FLAP_OUT - 1e-6) : q);
      const kp = [...FACES, hp], kq = [...FACES, hq];
      for (const face of [1, -1] as const) for (let j = 0; j + 1 < kp.length; j++) {
        const c: [V3, V3, V3, V3] = [w(onWing(p, kp[j], face)), w(onWing(q, kq[j], face)), w(onWing(q, kq[j + 1], face)), w(onWing(p, kp[j + 1], face))], edge = j === 0 && mid > 2.9;
        if (edge || face < 0) s.quad(...c, edge ? yellow : belly); else s.patchy(c, flatWave, green, grey);
        if (j) (face > 0 ? upper : lower).push([c[0], c[1], c[2]], [c[0], c[2], c[3]]);
      }
      // behind the hinge
      const up: [V3, V3, V3, V3] = [w(onWing(p, hp, 1)), w(onWing(q, hq, 1)), w(onWing(q, 1, 0)), w(onWing(p, 1, 0))], low: V3[] = [w(onWing(p, hp, -1)), w(onWing(q, hq, -1)), up[2], up[3]];
      const wall = () => s.quad(w(onWing(p, hp, INSIDE)), w(onWing(q, hq, INSIDE)), w(onWing(q, hq, -INSIDE)), w(onWing(p, hp, -INSIDE)), dark);
      if (isAil) { ailAt = [ailAt?.[0] ?? pivot(p, hp), pivot(q, hq)]; wall(); } else { s.patchy(up, flatWave, green, grey); if (isFlap) { flapAt = [flapAt?.[0] ?? low[0], low[1]]; wall(); } else s.quad(low[0], low[1], low[2], low[3], belly); }
      const into = (h: Shape, o: V3, both: boolean) => { const m = (v: V3): V3 => [v[0] - o[0], v[1] - o[1], v[2] - o[2]]; if (both) h.patchy([m(up[0]), m(up[1]), m(up[2]), m(up[3])], (v) => wave(v[0] + o[0], v[2] + o[2]), green, grey); h.quad(m(low[0]), m(low[1]), m(low[2]), m(low[3]), belly); };
      if (isAil) into(aileron, ailAt![0], true); if (isFlap) into(flap, flapAt![0], false);
    }
    // ends, seen when the next strip has gone or a surface moves
    const rib = (z: number) => s.fan([...FACES.map((k) => w(onWing(z, k, INSIDE))), w(onWing(z, hingeAt(z), INSIDE)), w(onWing(z, hingeAt(z), -INSIDE)), ...FACES.slice(1).reverse().map((k) => w(onWing(z, k, -INSIDE)))], dark);
    if (n) rib(a); if (n < 7) rib(b);
    drape(paint, upperPaint, upper, [0, 2], [0, 0.01, 0]); drape(paint, lowerPaint, lower, [0, 2], [0, -0.01, 0]);
    // guns: cannon in the inner bay with the empty tube beside it, red patches over the machine guns
    const tube = (z: number, x: number[], r: number[], k = belly) => { const y = onWing(z, 0, 0)[1] + 0.005, [le] = wingEdges(z); s.tube(x.map((v, i) => Array.from({ length: 8 }, (_, j): V3 => [le + v, y + r[i] * Math.sin(j / 4 * Math.PI), side * z + r[i] * Math.cos(j / 4 * Math.PI)])), k, undefined, black); };
    if (n === 3) tube(2.16, [-0.12, 0.1, 0.13], [0.07, 0.045, 0.04]);
    for (const z of [3.2, 3.75]) if (z > a && z < b) { const [le] = wingEdges(z), y = onWing(z, 0, 0)[1], q = (x: number, h: number): V3[] => [[le + x, y + h, side * z - 0.05], [le + x, y + h, side * z + 0.05], [le + x, y - h, side * z + 0.05], [le + x, y - h, side * z - 0.05]]; s.tube([q(-0.05, 0.055), q(0.012, 0.03)], red, undefined, red); }
    if (n === 2) { // low blister over the cannon's feed
      const r = (x: number, h: number, half: number): V3[] => [-1, -0.5, 0.5, 1].map((v): V3 => { const z = 1.95 + v * half, [le] = wingEdges(z), k = (le - x) / chord(z); return [x, onWing(z, k, 1)[1] + (Math.abs(v) < 1 ? h : -0.02), side * z]; });
      s.tube([r(-0.25, 0, 0.05), r(-0.42, 0.045, 0.11), r(-0.75, 0.045, 0.11), r(-1.0, 0, 0.05)], camo(-0.6, side * 1.95));
    }
    const id = `wing ${tag}${n + 1}`; out.push({ id, skin: s, paint: paint.size ? paint : undefined });
    const axis = (e: [V3, V3]): V3 => { const v = [0, 1, 2].map((i) => (e[1][i] - e[0][i]) * side), l = Math.hypot(...v); return v.map((c) => c / l) as V3; };
    if (flapAt) { const h = travel('flaps'); out.push({ id, skin: flap, hinge: { act: 'flaps', at: flapAt[0], axis: axis(flapAt), up: h.up, down: h.down, lift: [0, 1, 0] } }); }
    if (ailAt) { const h = travel('ailerons'); out.push({ id, skin: aileron, hinge: { act: 'ailerons', at: ailAt[0], axis: axis(ailAt), up: h.up, down: h.down, lift: [0, 1, 0] } }); }
  }
  // cannon barrel
  const gun = new Shape(), z = 1.95, [le] = wingEdges(z), y = onWing(z, 0, 0)[1] + 0.005, ring = (x: number, r: number): V3[] => Array.from({ length: 8 }, (_, j): V3 => [x, y + r * Math.sin(j / 4 * Math.PI), side * z + r * Math.cos(j / 4 * Math.PI)]);
  gun.tube([ring(le - 0.15, 0.085), ring(le + 0.05, 0.062), ring(le + 0.42, 0.045)], belly, undefined, dark); gun.tube([ring(le + 0.4, 0.03), ring(1.42, 0.024), ring(1.43, 0.034), ring(1.5, 0.034)], black, undefined, black);
  out.push({ id: `20 mm ${tag}`, skin: gun });
  // fillet: carries the wing's skin up into the body and, behind the wing, back along it
  const fill = new Shape(), edge: [V3, V3][] = [], T = 0.74;
  for (const k of [0, 0.06, 0.2, 0.4, 0.6, 0.8, 1]) { const p = onWing(T, k, 1), up = along([[0, 0], [0.06, 0.05], [0.2, 0.12], [0.5, 0.22], [0.8, 0.29], [1, 0.3]], k), hy = p[1] + up; edge.push([w(p), w([p[0], hy, beam(p[0], hy) - 0.004])]); }
  for (const [x, z, y, up] of [[-2.03, 0.62, -0.775, 0.28], [-2.2, 0.47, -0.785, 0.22], [-2.45, 0.35, -0.77, 0.13], [-2.75, 0.2, -0.775, 0]]) edge.push([w([x, y, z]), w([x, y + up, beam(x, y + up) - 0.004])]);
  for (let i = 0; i + 1 < edge.length; i++) { const [a, b] = edge[i], [c, e] = edge[i + 1], m = (p: V3, q: V3): V3 => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 - 0.045, (p[2] + q[2]) / 2], h = m(a, b), j = m(c, e), paintAs = (p: V3) => (Math.abs(p[2]) > 0.6 ? flatWave(p) : bodyWave(p)); fill.patchy([a, c, j, h], paintAs, green, grey); fill.patchy([h, j, e, b], paintAs, green, grey); if (i >= 6) fill.quad(a, c, [c[0], -0.825, side * 0.08], [a[0], -0.825, side * 0.08], belly); }
  out.push({ id: `wing ${tag}1`, skin: fill });
  // radiator: a box under the wing with a flap at the back that opens when the engine runs hot
  const box = new Shape(), lid = new Shape(), Z = [0.54, 1.15], sect = (x: number, low: number, inset = 0.04): V3[] => Z.flatMap((z, i): V3[] => { const at: V3 = [x, onWing(z, (wingEdges(z)[0] - x) / chord(z), -1)[1] + 0.03, side * z], foot: V3 = [x, low, side * (z + (i ? -inset : inset))]; return i ? [foot, at] : [at, foot]; });
  const fore = sect(-0.42, -1.075); box.tube([fore, sect(-0.62, -1.1), sect(-1.1, -1.1), sect(-1.36, -1.06)], belly); box.fan(sect(-0.5, -1.06, 0.06), core); box.fan(sect(-1.34, -1.055), black);
  for (const z of [0.7, 0.85, 1.0]) box.quad([-0.44, -1.06, side * z], [-0.49, -1.06, side * z], [-0.49, -0.86, side * z], [-0.44, -0.86, side * z], steel);
  lid.quad([0, 0, side * (Z[0] + 0.04)], [0, 0, side * (Z[1] - 0.04)], [-0.34, 0.1, side * (Z[1] - 0.04)], [-0.34, 0.1, side * (Z[0] + 0.04)], belly); for (const z of [Z[0] + 0.04, Z[1] - 0.04]) lid.tri([0, 0, side * z], [0, 0.12, side * z], [-0.34, 0.1, side * z], belly);
  out.push({ id: 'radiators', skin: box }, { id: 'radiators', skin: lid, hinge: { act: 'vents', at: [-1.36, -1.06, 0], axis: [0, 0, 1], up: 32 * RAD, down: 0, lift: [0, 1, 0] } });
  return out;
}

// ---- tail
export const TAIL_HALF = 1.6, TAIL_Y = 0.12, ELEVATOR = -6.1, RUDDER = -6.2;
/** half span against x, off the drawing, for the leading and trailing edges */
export const TAIL_LE: P2[] = [[0, -5.37], [0.4, -5.385], [0.7, -5.44], [1.07, -5.56], [1.29, -5.68], [1.47, -5.82], [1.56, -5.96], [1.6, -6.12]], TAIL_TE: P2[] = [[0.06, -6.22], [0.36, -6.57], [0.75, -6.565], [1.05, -6.51], [1.4, -6.4], [1.55, -6.27], [1.6, -6.12]];
/** height against x for the fin's front, and for the rudder's back measured from its hinge */
export const FIN_LE: P2[] = [[0.27, -5.3], [0.36, -5.36], [0.42, -5.42], [0.5, -5.5], [0.64, -5.6], [0.81, -5.7], [0.97, -5.82], [1.1, -5.96]], RUDDER_TE: P2[] = [[-0.42, 0.06], [-0.385, 0.24], [-0.31, 0.367], [-0.15, 0.46], [0.07, 0.52], [0.34, 0.555], [0.6, 0.535], [0.8, 0.475], [1.0, 0.35], [1.13, 0.2], [1.19, 0.09], [1.22, -0.02]];

function tailplane(plan: Blueprint, side: 1 | -1): Piece[] {
  const out: Piece[] = [], tag = side > 0 ? 'R' : 'L', d = TAIL_HALF / 3, h = plan.parts.find((p): p is Foil => p.kind === 'foil' && p.group === 'tailplane')!.hinges![0], half = 0.052;
  const lens = (z: number, f: number) => half * (1 - 0.45 * z / TAIL_HALF) * along([[0, 0], [0.06, 0.5], [0.3, 1], [1, 0.72]], f);
  for (let n = 0; n < 3; n++) {
    const s = new Shape(), e = new Shape(), at: V3 = [ELEVATOR, TAIL_Y, 0], zs = n === 2 ? [0, 0.35, 0.65, 0.86, 1] : n ? [0, 0.5, 1] : [0.06 / d, 0.36 / d, 1];
    for (let i = 0; i + 1 < zs.length; i++) for (const face of [1, -1]) {
      const [p, q] = [zs[i], zs[i + 1]].map((v) => (n + v) * d), fs = [0, 0.06, 0.3, 1], tint = (v: V3) => wave(v[0] * 1.2, v[2] * 1.6 + 1.5), pt = (z: number, f: number): V3 => { const l = Math.min(-5.3, along(TAIL_LE, z)), b = Math.min(l, ELEVATOR); return [l + (b - l) * f, TAIL_Y + face * lens(z, f), side * z]; }, skin = (h: Shape, c: [V3, V3, V3, V3], dx = 0) => (face > 0 ? h.patchy(c, (v) => tint([v[0] + dx, 0, v[2]]), green, grey) : h.quad(...c, belly));
      for (let j = 0; j < 3; j++) skin(s, [pt(p, fs[j]), pt(q, fs[j]), pt(q, fs[j + 1]), pt(p, fs[j + 1])]);
      const g = (z: number): V3[] => { const a = pt(z, 1), t = along(TAIL_TE, z); return [[a[0] - at[0], a[1] - at[1], a[2]], [Math.min(t, a[0]) - at[0], 0, a[2]]]; }, [a, b] = g(p), [c, f] = g(q); skin(e, [a, c, f, b], ELEVATOR); s.quad(pt(p, 1), pt(q, 1), [ELEVATOR, TAIL_Y, side * q], [ELEVATOR, TAIL_Y, side * p], dark);
    }
    const id = `tailplane ${tag}${n + 1}`; out.push({ id, skin: s }, { id, skin: e, hinge: { act: 'elevator', at, axis: [0, 0, 1], up: h.up, down: h.down, lift: [0, 1, 0] } });
  }
  return out;
}

function fin(plan: Blueprint): Piece[] {
  const out: Piece[] = [], strips = plan.parts.filter((p): p is Foil => p.kind === 'foil' && p.group === 'fin'), h = strips[0].hinges![0], horn = 1.09;
  const lens = (y: number, f: number) => 0.05 * (1 - 0.5 * Math.max(0, y) / 1.22) * along([[0, 0], [0.08, 0.45], [0.35, 1], [1, 0.8]], f);
  strips.forEach((f, n) => {
    const low = n ? f.at[1] - 0.21 : -0.42, high = n < strips.length - 1 ? f.at[1] + 0.21 : 1.22, s = new Shape(), r = new Shape(), paint = new Shape(), faces: [Tri[], Tri[]] = [[], []];
    const ys = (all: P2[], lo: number, hi: number) => [lo, ...all.map((v) => v[0]).filter((y) => y > lo + 0.02 && y < hi - 0.02), hi].filter((y, i, l) => !i || y > l[i - 1]);
    const fy = ys(FIN_LE, Math.max(low, 0.27), Math.min(high, horn));
    for (const d of [1, -1]) {
      for (let i = 0; i + 1 < fy.length; i++) { const p = (y: number, k: number): V3 => { const l = along(FIN_LE, y); return [l + (RUDDER - l) * k, y, d * lens(y, k)]; }, ks = [0, 0.08, 0.35, 1]; for (let j = 0; j < 3; j++) { const q: [V3, V3, V3, V3] = [p(fy[i], ks[j]), p(fy[i + 1], ks[j]), p(fy[i + 1], ks[j + 1]), p(fy[i], ks[j + 1])]; s.patchy(q, (v) => wave(v[0] * 1.3, v[1] * 2 + 1), green, grey); faces[d > 0 ? 0 : 1].push([q[0], q[1], q[2]], [q[0], q[2], q[3]]); } }
      const ry = ys(RUDDER_TE, low, high); if (low < horn && high > horn) ry.push(horn, horn + 0.001); ry.sort((a, b) => a - b);
      for (let i = 0; i + 1 < ry.length; i++) { const p = (y: number, back: boolean): V3 => (back ? [-along(RUDDER_TE, y), y, 0] : [y > horn ? along([[horn, 0.185], [1.17, 0.13], [1.22, 0.02]], y) : 0, y, d * lens(y, 1) * (y > 1.15 ? 0.3 : 1)]); r.patchy([p(ry[i], false), p(ry[i + 1], false), p(ry[i + 1], true), p(ry[i], true)], (v) => wave((v[0] + RUDDER) * 1.3, v[1] * 2 + 1), green, grey); }
    }
    s.quad([RUDDER, fy[0], 0.03], [RUDDER, fy[fy.length - 1], 0.03], [RUDDER, fy[fy.length - 1], -0.03], [RUDDER, fy[0], -0.03], dark);
    // fin flash, red to the front
    const flash = [[-5.52, -5.835, red], [-5.835, -5.905, white], [-5.905, -6.16, blue]].map(([a, b, k]) => ({ p: [[a, 0.36], [b, 0.36], [b, 0.92], [a, 0.92]] as P2[], k: k as typeof red }));
    drape(paint, flash, faces[0], [0, 1], [0, 0, 0.008]); drape(paint, flash, faces[1], [0, 1], [0, 0, -0.008]);
    out.push({ id: f.id, skin: s, paint: paint.size ? paint : undefined }, { id: f.id, skin: r, hinge: { act: 'rudder', at: [RUDDER, 0, 0], axis: [0, -1, 0], up: h.up, down: h.down, lift: [0, 0, 1] } });
  });
  return out;
}

// ---- wheels: each leg folds outwards and lays its wheel flat in the wing, its inner face level with the skin
const BAY: P2 = [-0.43, 1.6], PROUD = 0.02;
function leg(side: 1 | -1, foot: V3): Leg {
  const under = (x: number, z: number): V3 => onWing(z, (wingEdges(z)[0] - x) / chord(z), -1), s = new Shape(), r = 0.33, wide = 0.17, z0 = Math.abs(foot[2]) - 0.02;
  // the wing's skin round the well, as a plane with its normal pointing out of the wing
  const [a, b, c] = [under(BAY[0] + 0.3, BAY[1]), under(BAY[0] - 0.3, BAY[1]), under(BAY[0], BAY[1] + 0.25)], mid = a.map((v, i) => (v + b[i]) / 2) as V3, normal = unit(cross(sub(c, a), sub(b, a))), skin = (p: V3) => (p[0] - mid[0]) * normal[0] + (p[1] - mid[1]) * normal[1] + (p[2] - mid[2]) * normal[2];
  // the pivot sits as far inside that plane as the wheel is thick on its inner side, less what stands proud
  const face = wide * 0.52, top: V3 = [-0.05, -0.8, z0]; top[1] += (skin(top) + face - PROUD) / -normal[1];
  const hub: V3 = [foot[0] - top[0], foot[1] + r - top[1], 0], L = Math.hypot(...hub), m = (p: V3): V3 => [p[0], p[1], p[2] * side];
  const across = (f: number, a: number, b: number): V3[] => [[hub[0] * f + a, hub[1] * f, 0.03], [hub[0] * f, hub[1] * f, 0.03 + b], [hub[0] * f - a, hub[1] * f, 0.03], [hub[0] * f, hub[1] * f, 0.03 - b]];
  s.tube([across(0, 0.055, 0.055), across(0.55, 0.055, 0.055), across(1, 0.035, 0.035)].map((q) => q.map(m)), steel);
  disc(s, hub, r, wide);
  // fairing plate: on the inner side of the leg when it is down, level with the wing when it is up
  const p = (f: number, x: number): V3 => m([hub[0] * f + x, hub[1] * f, -face - 0.004]); s.fan([p(0.02, 0.08), p(0.02, -0.08), p(0.6, -0.12), p(0.8, -0.24), p(1.12, -0.23), p(1.16, 0), p(1.12, 0.2), p(0.8, 0.22), p(0.6, 0.12)], belly);
  // folding turns the wheel's inner side to the wing's normal and the leg towards the well
  const to = sub(mid, top), flat = to.map((v, i) => v - normal[i] * (to[0] * normal[0] + to[1] * normal[1] + to[2] * normal[2])) as V3, down = [hub.map((v) => v / L) as V3, [0, 0, -1] as V3], up = [unit(flat), normal];
  const [x0, y0, x1, y1] = [m(down[0]), m(down[1]), m(up[0]), m(up[1])].map((v) => new Vector3(...v)), q = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x1, y1, x1.clone().cross(y1)).multiply(new Matrix4().makeBasis(x0, y0, x0.clone().cross(y0)).transpose()));
  if (q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w); const n = Math.sqrt(1 - q.w * q.w);
  return { id: side > 0 ? 'wheel R' : 'wheel L', at: m(top), skin: s, axis: [q.x / n, q.y / n, q.z / n], angle: 2 * Math.acos(q.w) };
}

function pilot(): Piece {
  const s = new Shape(), ring = (x: number, y: number, a: number, b: number): V3[] => Array.from({ length: 7 }, (_, i): V3 => [x + a * Math.cos(i / 3.5 * Math.PI), y, b * Math.sin(i / 3.5 * Math.PI)]);
  s.tube([ring(-1.5, 0.26, 0.12, 0.22), ring(-1.52, 0.37, 0.1, 0.18), ring(-1.52, 0.4, 0.05, 0.06)], ink(0x5b6350)); s.tube([ring(-1.5, 0.4, 0.06, 0.06), ring(-1.5, 0.46, 0.11, 0.09), ring(-1.51, 0.54, 0.11, 0.09), ring(-1.52, 0.6, 0.06, 0.05)], leather, undefined, leather);
  return { id: 'pilot', skin: s };
}

function airscrew(plan: Blueprint): Kit['airscrew'] {
  const r = plan.parts.find((p): p is Rotor => p.kind === 'rotor')!, at: V3 = [2.28, 0, 0], spinner = new Shape(), blades = new Shape();
  const ring = ([x, q]: P2): V3[] => Array.from({ length: 14 }, (_, i): V3 => [x - at[0], q * Math.cos(i / 7 * Math.PI), q * Math.sin(i / 7 * Math.PI)]);
  spinner.tube(([[2.085, 0.29], [2.25, 0.27], [2.4, 0.217], [2.53, 0.145], [2.62, 0.075], [2.665, 0.012]] as P2[]).map(ring), sky, dark, sky);
  // blades with the chord and twist the sim flies them with, at a cruising pitch
  const rows: [number, number, number][] = [[0.14, 0.11, 24 * RAD], ...r.blade.map(([f, c, t]): [number, number, number] => [f, c, t]), [1, 0.05, r.blade[r.blade.length - 1][2]]];
  for (let n = 0; n < r.blades; n++) {
    const turn = n / r.blades * Math.PI * 2, c = Math.cos(turn), s = Math.sin(turn), sect = ([f, ch, t]: [number, number, number]): V3[] => { const p = 34 * RAD + t, y = f * r.radius, thick = 0.02 * (1.3 - f); return ([[0.45, 0], [0, thick], [-0.55, 0], [0, -thick]] as P2[]).map(([u, v]): V3 => { const x = u * ch * Math.sin(p) + v * Math.cos(p), z = u * ch * Math.cos(p) - v * Math.sin(p); return [x, y * c - z * s, y * s + z * c]; }); };
    blades.tube(rows.map(sect), (i) => (i >= rows.length - 2 ? yellow : black));
  }
  return { id: r.id, at, spinner, blades, radius: r.radius };
}

export function spitfire(plan: Blueprint): Kit {
  const h = hood(), wheels = plan.parts.flatMap((p) => (p.kind === 'contact' && p.out === 'gear' ? [p] : []));
  return {
    pieces: [body(), { skin: h.frame }, pilot(), ...wing(plan, 1), ...wing(plan, -1), ...tailplane(plan, 1), ...tailplane(plan, -1), ...fin(plan)],
    glass: h.glass, legs: wheels.map((w) => leg(w.at[2] > 0 ? 1 : -1, w.at)), airscrew: airscrew(plan),
  };
}
