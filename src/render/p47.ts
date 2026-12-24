/**
 * The P-47D-10 as drawn: razorback, narrow blades without cuffs or spinner, no pylons, four guns in each wing. An aircraft of the autumn of 1943, like the one in the trials.
 * Not to be mixed in: the bubble hood and the fin's fillet of the D-25 on, wide blades, wing pylons, bare metal, the dive flaps of the D-30.
 *
 * Metres, from the sim's origin: thrust line, level with the wing's quarter chord at the root. x forward, y up, z right.
 * Where the numbers come from:
 *   body, wing, tail   NACA's drawing of its razorback tunnel model (checks/shapes/p47d.ts), good to 1 or 2 cm; the nose moved forward to the flight drawing
 *   hinges, wheels     dimensions on the flight drawing of a D-30, NACA RM L8A06
 *   air intake, hub    NACA's photograph of a P-47C with this very airscrew (ACR L4L07, figure 3); sizes by eye
 *   hood frames, doors the side views of the same reports; sizes by eye
 *   paint              olive drab over neutral grey, star and bars edged in blue (from September 1943) and the white bands P-47s wore in England
 *                      so as not to be taken for Fw 190s. The order for those was not found; their places are as remembered from photographs
 */
import { cross, sub, unit, type V3 } from '../sim/math';
import type { Blueprint, Foil, Rotor } from '../sim/parts';
import { along, camber, disc, drape, fold, ink, naca, propeller, Shape, type Kit, type Leg, type P2, type Piece, type Tri } from './kit';

const RAD = Math.PI / 180;
const olive = ink(0x545339), grey = ink(0x878c8f), white = ink(0xdfe0da), black = ink(0x1c1d1f), dark = ink(0x2a2c2a), well = ink(0x4d5a35), steel = ink(0x8b9094), burnt = ink(0x4d3d33), blue = ink(0x24335a), yellow = ink(0xd9b03c), leather = ink(0x4a3524), cloth = ink(0x5b6350), metal = ink(0x6c6f70);

// ---- body: [x, height of the widest point, half width, top, bottom, squareness of the top, of the bottom (1 is an ellipse, more is a ridge)]
type Frame = [number, number, number, number, number, number, number];
const SPINE = 1.42;
export const FRAMES: Frame[] = [
  [2.61, 0, 0.53, 0.53, -0.84, 1, 0.96], [2.56, 0, 0.59, 0.585, -0.89, 1, 0.96], [2.46, 0, 0.63, 0.626, -0.93, 1, 0.96], [2.26, 0, 0.672, 0.674, -1.009, 1, 0.96], [2.06, 0, 0.692, 0.706, -1.057, 1, 0.97], [1.8, 0, 0.705, 0.745, -1.085, 1, 0.98], [1.53, 0, 0.722, 0.785, -1.097, 1, 1],
  [1.3, 0, 0.732, 0.82, -1.11, 1, 1], [0.64, 0, 0.735, 0.835, -1.137, 1, 1], [-0.0, 0, 0.735, 0.87, -1.15, 1, 1], [-0.4, 0, 0.735, 0.885, -1.153, 1, 1], [-0.66, 0, 0.733, 0.883, -1.142, 1, 1], [-0.92, 0, 0.73, 0.88, -1.129, 1, 1], [-1.45, 0, 0.725, 0.87, -1.1, 1, 1], [-1.95, 0, 0.717, 0.86, -1.068, 1, 1],
  [-1.98, 0, 0.717, 1.235, -1.066, SPINE, 1], [-2.4, 0, 0.7, 1.225, -1.017, SPINE, 1], [-2.8, 0, 0.678, 1.177, -0.985, SPINE, 1], [-3.2, 0, 0.64, 1.113, -0.914, SPINE - 0.03, 1], [-3.6, 0, 0.603, 1.055, -0.866, SPINE - 0.07, 1], [-4.0, 0.02, 0.56, 0.985, -0.8, SPINE - 0.12, 1],
  [-4.72, 0.05, 0.476, 0.84, -0.775, 1.2, 1], [-4.75, 0.05, 0.472, 0.835, -0.56, 1.2, 1], [-5.09, 0.08, 0.424, 0.79, -0.525, 1.12, 1], [-5.41, 0.11, 0.384, 0.752, -0.5, 1.08, 1], [-5.79, 0.15, 0.335, 0.715, -0.419, 1, 1], [-6.39, 0.21, 0.245, 0.655, -0.275, 1, 1], [-6.8, 0.27, 0.16, 0.61, -0.162, 1, 1], [-7.13, 0.33, 0.06, 0.57, -0.06, 1, 1],
];
const SIDES = 20, FLAPS: P2 = [1.53, 1.3], power = (v: number, e: number) => Math.sign(v) * Math.abs(v) ** e;
const frameAt = (x: number): Frame => { let i = 0; while (i < FRAMES.length - 2 && x < FRAMES[i + 1][0]) i++; const a = FRAMES[i], b = FRAMES[i + 1], f = Math.min(1, Math.max(0, (x - a[0]) / (b[0] - a[0]))); return a.map((v, k) => v + (b[k] - v) * f) as Frame; };
const onFrame = (f: Frame, a: number): V3 => { const c = Math.cos(a), e = c > 0 ? f[5] : f[6], v = power(c, e); return [f[0], f[1] + v * (c > 0 ? f[3] - f[1] : f[1] - f[4]), f[2] * power(Math.sin(a), e)]; };
/** half width of the body at a height */
const beam = (x: number, y: number) => { const f = frameAt(x), up = y > f[1], e = up ? f[5] : f[6], v = Math.min(1, Math.abs((y - f[1]) / (up ? f[3] - f[1] : f[1] - f[4]))); return f[2] * Math.sqrt(Math.max(0, 1 - v ** (2 / e))) ** e; };
/** the grey of the underside comes up to here */
const line = (p: V3) => p[1] - along([[2.6, -0.45], [0.6, -0.62], [-2.2, -0.62], [-4.7, -0.36], [-7.2, 0.1]], p[0]);
const five = (at: P2, r: number, turn: number): P2[][] => { // a star as five kites round its middle
  const p = (i: number): P2 => { const a = turn + i * Math.PI / 5, q = i % 2 ? r * 0.382 : r; return [at[0] + q * Math.sin(a), at[1] + q * Math.cos(a)]; };
  return Array.from({ length: 5 }, (_, i): P2[] => [at, p(2 * i - 1), p(2 * i), p(2 * i + 1)]);
};
/** star and bars: the disc `r` across its half, bars either side, all edged in blue. `up` is the way the star points in the plane of the two axes */
function star(at: P2, r: number, up: 1 | -1 = 1) {
  const e = r / 8, ring = (q: number): P2[] => Array.from({ length: 24 }, (_, i): P2 => [at[0] + q * Math.cos(i / 12 * Math.PI), at[1] + q * Math.sin(i / 12 * Math.PI)]), box = (a: number, b: number, h: number, l: number): P2[] => [[at[0] + a, at[1] + l], [at[0] + b, at[1] + l], [at[0] + b, at[1] + h], [at[0] + a, at[1] + h]];
  const h = r / 4; return { back: [...[1, -1].map((s) => ({ p: box(s * (r * 0.8), s * (2 * r + e), h + e, -h - e), k: blue })), { p: ring(r + e * 0.6), k: blue }], front: [...[1, -1].map((s) => ({ p: box(s * r * 0.98, s * 2 * r, h, -h), k: white })), ...five(at, r, up > 0 ? 0 : Math.PI).map((p) => ({ p, k: white }))] };
}

function body(): Piece[] {
  const s = new Shape(), sides: [Tri[], Tri[]] = [[], []], ring = FRAMES.map((f) => Array.from({ length: SIDES }, (_, k) => onFrame(f, k / SIDES * Math.PI * 2))), out: Piece[] = [];
  for (let i = 0; i + 1 < ring.length; i++) for (let k = 0; k < SIDES; k++) {
    const a = FRAMES[i], b = FRAMES[i + 1], c = Math.cos((k + 0.5) / SIDES * Math.PI * 2), z = Math.sin((k + 0.5) / SIDES * Math.PI * 2);
    const q: [V3, V3, V3, V3] = [ring[i][k], ring[i + 1][k], ring[i + 1][(k + 1) % SIDES], ring[i][(k + 1) % SIDES]]; (z > 0 ? sides[0] : sides[1]).push([q[0], q[1], q[2]], [q[0], q[2], q[3]]);
    if (a[0] <= FLAPS[0] && b[0] >= FLAPS[1] && c > -0.35) { // cowl flaps, hinged at the front, over a dark gap
      const inn = q.map((p): V3 => [p[0], p[1] * 0.93, p[2] * 0.93]); s.quad(inn[0], inn[1], inn[2], inn[3], dark);
      const lid = new Shape(), at = q[0], edge = unit(sub(q[3], q[0])), m = (p: V3): V3 => sub(p, at), push: V3 = unit([0, (q[0][1] + q[3][1]) / 2, (q[0][2] + q[3][2]) / 2]);
      lid.quad(m(q[0]), m(q[1]), m(q[2]), m(q[3]), olive);
      // whichever way round the edge runs, a positive turn has to lift the back of the flap outwards
      const way = cross(edge, sub(q[1], q[0])), sign = way[1] * push[1] + way[2] * push[2] > 0 ? 1 : -1; out.push({ id: 'cooling flaps', skin: lid, hinge: { act: 'vents', at, axis: edge.map((v) => v * sign) as V3, up: 24 * RAD, down: 0, lift: push } }); continue;
    }
    if (a[0] > 2.05) s.quad(...q, white); // the ring round the nose
    else if (a[0] <= -0.66 && a[0] > -1.95 && c > 0.8) s.quad(...q, dark); // the cockpit, seen through the glass
    else if (a[0] === -1.95 && c > 0.8) s.quad(...q, cloth); // the bulkhead behind the seat
    else if (a[0] === -4.72) s.quad(...q, c < 0 ? black : olive); // where the turbo blows out
    else s.patchy(q, line, olive, grey);
  }
  s.fan(ring[ring.length - 1], dark);
  // the mouth: round for the engine with a lobe below for the oil coolers and the turbo's air. Behind it eighteen cylinders round a grey crankcase
  const lip = FRAMES[0], mouth = (x: number, k: number): V3[] => Array.from({ length: SIDES }, (_, j) => { const p = onFrame([x, lip[1], lip[2] * k, lip[3] * k, lip[4] * (k + 0.03), 1, 1], j / SIDES * Math.PI * 2); return p; });
  s.tube([ring[0], mouth(2.6, 0.87), mouth(2.42, 0.86), mouth(2.1, 0.9)], (i) => (i ? dark : white)); s.fan(mouth(2.12, 0.9), black);
  const round = (x: number, r: number, n = 12): V3[] => Array.from({ length: n }, (_, i): V3 => [x, r * Math.cos(i / n * Math.PI * 2), r * Math.sin(i / n * Math.PI * 2)]);
  s.tube([round(2.2, 0.24), round(2.36, 0.23), round(2.5, 0.16), round(2.56, 0.1)], metal, undefined, metal);
  for (let n = 0; n < 9; n++) { const a = n * 40 * RAD, c = Math.cos(a), t = Math.sin(a), box = (x: number, w: number): V3[] => [[0.2, -w], [0.43, -w * 1.15], [0.43, w * 1.15], [0.2, w]].map(([r, o]): V3 => [x, r * c - o * t, r * t + o * c]); s.tube([box(2.2, 0.075), box(2.38, 0.07)], steel, undefined, metal); }
  // the two ducts in the lobe under the engine
  for (const z of [-0.17, 0.17]) s.tube([[[2.5, -0.5, z - 0.13], [2.5, -0.5, z + 0.13], [2.5, -0.68, z + 0.09], [2.5, -0.68, z - 0.09]], [[2.3, -0.5, z - 0.13], [2.3, -0.5, z + 0.13], [2.3, -0.68, z + 0.09], [2.3, -0.68, z - 0.09]]], metal, black);
  for (const d of [1, -1]) {
    // what the turbo does not take leaves low on each side, behind the cowl
    const y = -0.72, z = beam(1.15, y), stub = (x: number, o: number): V3[] => [[x, y + 0.09, d * (z + o - 0.05)], [x, y + 0.05, d * (z + o + 0.035)], [x, y - 0.08, d * (z + o + 0.02)], [x, y - 0.11, d * (z + o - 0.09)]]; s.tube([stub(1.26, -0.03), stub(1.08, 0.03), stub(0.98, 0.04)], burnt, undefined, black);
    // doors that let the air of the intercooler out
    const door = (x: number, h: number, o: number): V3 => [x, h, d * (beam(x, h) + o)]; s.quad(door(-3.52, 0.2, 0.005), door(-4.02, 0.2, 0.05), door(-4.02, -0.18, 0.05), door(-3.52, -0.18, 0.005), olive); s.quad(door(-4.02, 0.2, 0.05), door(-4.02, 0.2, 0), door(-4.02, -0.18, 0), door(-4.02, -0.18, 0.05), black);
    for (const h of [0.2, -0.18]) s.tri(door(-3.52, h, 0.005), door(-4.02, h, 0.05), door(-4.02, h, 0), dark);
  }
  // mast, sight, headrest
  const post = (x: number, y: number, a: number, w: number): V3[] => [[x + a, y, 0], [x, y, w], [x - a, y, 0], [x, y, -w]];
  s.tube([post(-2.55, 1.18, 0.06, 0.025), post(-2.68, 1.78, 0.025, 0.012)], olive);
  s.tube([[[-0.72, 0.86, 0.07], [-0.72, 0.99, 0.05], [-0.72, 0.99, -0.05], [-0.72, 0.86, -0.07]], [[-0.88, 0.86, 0.07], [-0.88, 0.97, 0.05], [-0.88, 0.97, -0.05], [-0.88, 0.86, -0.07]]], black, black, black);
  s.tube([[[-1.78, 0.6, 0.24], [-1.78, 1.02, 0.17], [-1.78, 1.02, -0.17], [-1.78, 0.6, -0.24]], [[-1.84, 0.6, 0.24], [-1.84, 1.02, 0.17], [-1.84, 1.02, -0.17], [-1.84, 0.6, -0.24]]], well, well, well);
  const paint = new Shape(), on = star([-2.72, 0.06], 0.34), pane = [{ p: [[-2.04, 0.84], [-2.04, 1.12], [-2.42, 1.09], [-2.5, 0.84]] as P2[], k: dark }]; // the windows let into the ridge behind the hood
  for (const [k, d] of [[0, 1], [1, -1]] as const) { drape(paint, pane, sides[k], [0, 1], [0, 0, 0.01 * d]); drape(paint, on.back, sides[k], [0, 1], [0, 0, 0.01 * d]); drape(paint, on.front, sides[k], [0, 1], [0, 0, 0.018 * d]); }
  return [{ skin: s, paint }, ...out];
}

// ---- hood: outlines across the body, right half from the sill to the top. Level at the top and running straight into the ridge
const HOOD: [number, P2[]][] = [[-0.92, [[0.4, 0.74], [0.36, 0.95], [0.2, 1.17], [0, 1.215]]], [-1.2, [[0.4, 0.73], [0.36, 0.98], [0.21, 1.2], [0, 1.249]]], [-1.6, [[0.4, 0.72], [0.355, 0.97], [0.2, 1.2], [0, 1.249]]], [-1.97, [[0.39, 0.71], [0.34, 0.95], [0.18, 1.18], [0, 1.237]]]];
function hood(): { glass: Shape; frame: Shape } {
  const glass = new Shape(), frame = new Shape(), arch = (x: number, h: P2[], k = 1): V3[] => [...h.map(([z, y]): V3 => [x, y + (k - 1) * 0.8, z * k]), ...h.slice(0, -1).reverse().map(([z, y]): V3 => [x, y + (k - 1) * 0.8, -z * k])], rows = HOOD.map(([x, h]) => arch(x, h));
  for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j + 1 < rows[i].length; j++) glass.quad(rows[i][j], rows[i + 1][j], rows[i + 1][j + 1], rows[i][j + 1], white);
  // windscreen: a V of two flat panes meeting in the middle, one curved pane each side
  const nose: V3 = [-0.36, 0.86, 0], top: V3 = [-0.92, 1.215, 0], [low, high, sill, up]: V3[] = [[-0.52, 0.86, 0.2], [-0.92, 1.17, 0.2], [-0.92, 0.74, 0.4], [-0.92, 0.95, 0.36]], left = (p: V3): V3 => [p[0], p[1], -p[2]], same = (p: V3) => p;
  for (const m of [same, left]) { glass.quad(nose, top, m(high), m(low), white); glass.tri(m(low), m(up), m(high), white); glass.tri(m(low), m(sill), m(up), white); }
  const bar = (a: V3, b: V3, w: number) => { const g = 0.01, o = (p: V3, s: number): V3 => [p[0], p[1] + g + s * w * 0.4, p[2] * 1.02 + Math.sign(p[2]) * (g - s * w)]; frame.quad(o(a, 0), o(b, 0), o(b, 1), o(a, 1), olive); };
  for (const m of [same, left]) { bar(m(low), m(high), 0.045); bar(m(sill), m(low), 0.04); } frame.quad([-0.36, 0.875, 0.02], [-0.92, 1.23, 0.02], [-0.92, 1.23, -0.02], [-0.36, 0.875, -0.02], olive);
  for (const [x, h, w] of [[-0.9, HOOD[0][1], 0.05], [-1.2, HOOD[1][1], 0.035], [-1.58, HOOD[2][1], 0.035], [-1.93, HOOD[3][1], 0.05]] as [number, P2[], number][]) { const a = arch(x, h, 1.018), b = arch(x - w, h, 1.018); for (let j = 0; j + 1 < a.length; j++) frame.quad(a[j], b[j], b[j + 1], a[j + 1], olive); }
  for (const d of [1, -1]) frame.quad([-0.92, 0.75, d * 0.41], [-1.97, 0.72, d * 0.4], [-1.97, 0.77, d * 0.393], [-0.92, 0.8, d * 0.403], olive);
  return { glass, frame };
}

// ---- wing
export const HALF = 6.215, ROOT_Y = -0.61;
/** distance out against x of the front edge, and against the chord as published */
const LE: P2[] = [[0, 0.698], [0.9, 0.658], [1.5, 0.622], [2.1, 0.588], [3, 0.538], [3.6, 0.502], [4.2, 0.471], [4.8, 0.432], [5.1, 0.412], [5.4, 0.375], [5.6, 0.325], [5.8, 0.258], [5.95, 0.185], [6.05, 0.1], [6.13, 0], [6.19, -0.13], [HALF, -0.28]];
const CHORD: P2[] = [[0, 2.79], [0.9, 2.722], [1.5, 2.64], [2.1, 2.574], [2.7, 2.47], [3, 2.41], [3.6, 2.28], [4.2, 2.105], [4.8, 1.88], [5.1, 1.75], [5.4, 1.556], [5.6, 1.377], [5.8, 1.175], [5.95, 0.98], [6.05, 0.77], [6.13, 0.54], [6.19, 0.28], [HALF, 0.06]];
const chord = (z: number) => along(CHORD, z);
export const wingEdges = (z: number): P2 => { const le = along(LE, z); return [le, le - chord(z)]; };
const quarterY = (z: number) => ROOT_Y + z * Math.tan(5.5 * RAD);
/** a point on the wing's skin: k of the chord back, on the upper (1), lower (-1) or camber (0) line, or part of the way out to it. 15% thick at the root, 9% at the tip (published) */
const onWing = (z: number, k: number, face: number): V3 => { const c = chord(z), [le] = wingEdges(z), t = z / HALF, twist = (1 - 3.96 * t) * RAD; return [le - k * c, quarterY(z) + (0.25 - k) * c * Math.sin(twist) + c * (camber(k, 0.018, 0.3) + face * naca(k, 0.15 - 0.06 * t)), z]; };
const FLAP: P2 = [0.8, 3.35], AILERON_OUT = 5.905, STRIPS = 8, FACES = [0, 0.025, 0.1, 0.25, 0.45, 0.62], INSIDE = 0.85, GUNS = [2.36, 2.51, 2.66, 2.81];
const hingeAt = (z: number) => (z < FLAP[1] ? 0.74 : 0.77);

function wing(plan: Blueprint, side: 1 | -1): Piece[] {
  const out: Piece[] = [], tag = side > 0 ? 'R' : 'L', w = (p: V3): V3 => [p[0], p[1], p[2] * side], d = HALF / STRIPS, foils = plan.parts.filter((p): p is Foil => p.kind === 'foil' && p.group === 'wing');
  const travel = (act: string) => { const f = foils.find((p) => p.at[2] * side > 0 && p.hinges?.some((h) => h.on === act)); return f!.hinges!.find((h) => h.on === act)!; };
  // seen from above, x is up the page: the star's bars lie along the span, so the axes are z and x. On top of the left wing and under the right one
  const sign = star([side * 4.35, -0.42], 0.56), wells = [{ p: Array.from({ length: 18 }, (_, i): P2 => [side * (BAY[1] + 0.47 * Math.cos(i / 9 * Math.PI)), BAY[0] + 0.47 * Math.sin(i / 9 * Math.PI)]), k: well }, { p: [[side * 1.5, 0.2], [side * 2.42, 0.2], [side * 2.42, -0.02], [side * 1.5, -0.1]] as P2[], k: well }];
  for (let n = 0; n < STRIPS; n++) {
    const a = n * d, b = a + d, s = new Shape(), paint = new Shape(), upper: Tri[] = [], lower: Tri[] = [];
    const cuts = n === 7 ? [0, 0.2, 0.46, 0.65, 0.79, 0.89, 0.965, 1] : n >= 4 ? [0, 0.5, 1] : [0, 1], zs = [...cuts.map((c) => a + c * d), ...[FLAP[1], AILERON_OUT].filter((z) => z > a + 0.03 && z < b - 0.03)].sort((p, q) => p - q);
    const flap = new Shape(), aileron = new Shape(); let flapAt: [V3, V3] | null = null, ailAt: [V3, V3] | null = null;
    for (let i = 0; i + 1 < zs.length; i++) {
      const p = zs[i], q = zs[i + 1], mid = (p + q) / 2, isFlap = mid > 0.75 && mid < FLAP[1], isAil = mid > FLAP[1] && mid < AILERON_OUT, h = hingeAt(mid), ks = [...FACES, h];
      for (const face of [1, -1] as const) for (let j = 0; j + 1 < ks.length; j++) {
        const c: [V3, V3, V3, V3] = [w(onWing(p, ks[j], face)), w(onWing(q, ks[j], face)), w(onWing(q, ks[j + 1], face)), w(onWing(p, ks[j + 1], face))]; s.quad(...c, face > 0 ? olive : grey);
        if (j) (face > 0 ? upper : lower).push([c[0], c[1], c[2]], [c[0], c[2], c[3]]);
      }
      const up: [V3, V3, V3, V3] = [w(onWing(p, h, 1)), w(onWing(q, h, 1)), w(onWing(q, 1, 0)), w(onWing(p, 1, 0))], low: V3[] = [w(onWing(p, h, -1)), w(onWing(q, h, -1)), up[2], up[3]];
      const into = (o: Shape, at: V3) => { const m = (v: V3): V3 => sub(v, at); o.quad(m(up[0]), m(up[1]), m(up[2]), m(up[3]), olive); o.quad(m(low[0]), m(low[1]), m(low[2]), m(low[3]), grey); };
      if (isFlap || isAil) s.quad(w(onWing(p, h, INSIDE)), w(onWing(q, h, INSIDE)), w(onWing(q, h, -INSIDE)), w(onWing(p, h, -INSIDE)), dark);
      if (isFlap) { flapAt = [flapAt?.[0] ?? low[0], low[1]]; into(flap, flapAt[0]); } else if (isAil) { ailAt = [ailAt?.[0] ?? w(onWing(p, h, 0)), w(onWing(q, h, 0))]; into(aileron, ailAt[0]); } else { s.quad(...up, olive); s.quad(low[0], low[1], low[2], low[3], grey); }
    }
    const rib = (z: number) => s.fan([...FACES.map((k) => w(onWing(z, k, INSIDE))), w(onWing(z, hingeAt(z), INSIDE)), w(onWing(z, hingeAt(z), -INSIDE)), ...FACES.slice(1).reverse().map((k) => w(onWing(z, k, -INSIDE)))], dark);
    if (n) rib(a); if (n < 7) rib(b);
    if (side < 0) { drape(paint, sign.back, upper, [2, 0], [0, 0.01, 0]); drape(paint, sign.front, upper, [2, 0], [0, 0.018, 0]); } else { drape(paint, sign.back, lower, [2, 0], [0, -0.01, 0]); drape(paint, sign.front, lower, [2, 0], [0, -0.018, 0]); }
    drape(paint, wells, lower, [2, 0], [0, -0.01, 0]);
    const id = `wing ${tag}${n + 1}`; out.push({ id, skin: s, paint: paint.size ? paint : undefined });
    const axis = (e: [V3, V3]): V3 => unit([0, 1, 2].map((i) => (e[1][i] - e[0][i]) * side) as V3);
    if (flapAt) { const h = travel('flaps'); out.push({ id, skin: flap, hinge: { act: 'flaps', at: flapAt[0], axis: axis(flapAt), up: h.up, down: h.down, lift: [0, 1, 0] } }); }
    if (ailAt) { const h = travel('ailerons'); out.push({ id, skin: aileron, hinge: { act: 'ailerons', at: ailAt[0], axis: axis(ailAt), up: h.up, down: h.down, lift: [0, 1, 0] } }); }
  }
  // four barrels in blast tubes, stepped so that the belts can pass each other
  GUNS.forEach((z, i) => { const g = new Shape(), [le] = wingEdges(z), y = onWing(z, 0, 0)[1], ring = (x: number, r: number): V3[] => Array.from({ length: 6 }, (_, j): V3 => [x, y + r * Math.sin(j / 3 * Math.PI), side * z + r * Math.cos(j / 3 * Math.PI)]), end = 1.14 - 0.13 * i; g.tube([ring(le - 0.12, 0.045), ring(end - 0.06, 0.036)], metal, undefined, dark); g.tube([ring(end - 0.08, 0.018), ring(end, 0.018)], black, undefined, black); out.push({ id: `.50 ${tag}${i + 1}`, skin: g }); });
  // the inner half of the wheel is covered by a door hinged beside the body
  const door = new Shape(), rim = Array.from({ length: 14 }, (_, i): V3 => { const z = BAY[1] + 0.47 * Math.cos(i / 7 * Math.PI), x = BAY[0] + 0.47 * Math.sin(i / 7 * Math.PI), p = onWing(z, (wingEdges(z)[0] - x) / chord(z), -1); return w([p[0], p[1] - 0.03, p[2]]); }), root = rim[7];
  door.fan(rim.map((p) => sub(p, root)), grey); out.push({ id: `wing ${tag}1`, skin: door, hinge: { act: 'gear', at: root, axis: [side, 0, 0], up: 88 * RAD, down: 0, lift: [0, 1, 0] } });
  // fillet: small, it grows towards the back
  const fill = new Shape(), edge: [V3, V3][] = [], T = 0.95;
  for (const k of [0, 0.06, 0.2, 0.4, 0.6, 0.8, 1]) { const p = onWing(T, k, 1), hy = p[1] + along([[0, 0], [0.06, 0.05], [0.2, 0.12], [0.5, 0.16], [0.8, 0.24], [1, 0.3]], k); edge.push([w(p), w([p[0], hy, beam(p[0], hy) - 0.005])]); }
  for (const [x, z, y, up] of [[-2.25, 0.82, -0.62, 0.24], [-2.5, 0.68, -0.6, 0.12]]) edge.push([w([x, y, z]), w([x, y + up, beam(x, y + up) - 0.005])]);
  for (let i = 0; i + 1 < edge.length; i++) { const [a, b] = edge[i], [c, e] = edge[i + 1], m = (p: V3, q: V3): V3 => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 - 0.035, (p[2] + q[2]) / 2], h = m(a, b), j = m(c, e); fill.quad(a, c, j, h, olive); fill.quad(h, j, e, b, olive); if (i >= 6) { const foot = (p: V3): V3 => [p[0], p[1] - 0.1, side * (beam(p[0], p[1] - 0.1) - 0.02)]; fill.quad(a, c, foot(c), foot(a), grey); } }
  out.push({ id: `wing ${tag}1`, skin: fill });
  return out;
}

// ---- tail
export const TAIL_HALF = 2.445, TAIL_Y = 0.37, ELEVATOR = -7.07, RUDDER = -7.157;
export const TAIL_LE: P2[] = [[0, -5.7], [0.5, -5.845], [0.9, -5.975], [1.3, -6.1], [1.7, -6.23], [2.1, -6.37], [2.25, -6.44], [2.35, -6.53], [2.41, -6.65], [TAIL_HALF, -6.86]], TAIL_TE: P2[] = [[0.09, -7.12], [0.32, -7.43], [0.7, -7.49], [1.1, -7.493], [1.5, -7.45], [1.9, -7.345], [2.1, -7.247], [2.25, -7.14], [2.35, -7.033], [TAIL_HALF, -6.86]];
/** height against x for the fin's front and the rudder's back edge */
export const FIN_LE: P2[] = [[0.6, -5.7], [0.72, -5.8], [0.985, -5.991], [1.329, -6.19], [1.632, -6.39], [1.943, -6.589], [2.08, -6.69], [2.17, -6.785], [2.22, -6.9], [2.23, -6.99]], RUDDER_TE: P2[] = [[-0.045, -7.2], [0.028, -7.387], [0.108, -7.586], [0.156, -7.658], [0.29, -7.722], [0.45, -7.765], [0.65, -7.765], [0.9, -7.72], [1.273, -7.658], [1.568, -7.586], [1.85, -7.48], [2.023, -7.387], [2.15, -7.25], [2.2, -7.157]];
const BAND: P2 = [0.95, 1.33];

function tailplane(plan: Blueprint, side: 1 | -1): Piece[] {
  const out: Piece[] = [], tag = side > 0 ? 'R' : 'L', d = TAIL_HALF / 3, h = plan.parts.find((p): p is Foil => p.kind === 'foil' && p.group === 'tailplane')!.hinges![0];
  const lens = (z: number, f: number) => 0.075 * (1 - 0.6 * z / TAIL_HALF) * along([[0, 0], [0.06, 0.5], [0.3, 1], [1, 0.62]], f);
  for (let n = 0; n < 3; n++) {
    const s = new Shape(), e = new Shape(), at: V3 = [ELEVATOR, TAIL_Y, 0], a = n * d, b = a + d, zs = [...new Set([n ? a : 0.09, ...(n ? [] : [0.32]), ...(n === 2 ? [0.4, 0.7, 0.85, 0.95].map((k) => a + k * d) : []), ...BAND.filter((z) => z > a + 0.02 && z < b - 0.02), b])].sort((p, q) => p - q);
    for (let i = 0; i + 1 < zs.length; i++) for (const face of [1, -1]) {
      const p = zs[i], q = zs[i + 1], mid = (p + q) / 2, k = mid > BAND[0] && mid < BAND[1] ? white : face > 0 ? olive : grey, fs = [0, 0.06, 0.3, 1];
      const pt = (z: number, f: number): V3 => { const l = along(TAIL_LE, z), back = Math.min(l, Math.max(ELEVATOR, along(TAIL_TE, z))); return [l + (back - l) * f, TAIL_Y + face * lens(z, f), side * z]; }; for (let j = 0; j < 3; j++) s.quad(pt(p, fs[j]), pt(q, fs[j]), pt(q, fs[j + 1]), pt(p, fs[j + 1]), k);
      if (mid > 2.3) continue; const g = (z: number): V3[] => { const v = pt(z, 1); return [sub(v, at), [Math.min(along(TAIL_TE, z), v[0]) - at[0], 0, v[2]]]; }, [u, v] = g(p), [x, y] = g(q); e.quad(u, x, y, v, k); s.quad(pt(p, 1), pt(q, 1), [ELEVATOR, TAIL_Y, side * q], [ELEVATOR, TAIL_Y, side * p], dark);
    }
    const id = `tailplane ${tag}${n + 1}`; out.push({ id, skin: s }, { id, skin: e, hinge: { act: 'elevator', at, axis: [0, 0, 1], up: h.up, down: h.down, lift: [0, 1, 0] } });
  }
  return out;
}

function fin(plan: Blueprint): Piece[] {
  const out: Piece[] = [], strips = plan.parts.filter((p): p is Foil => p.kind === 'foil' && p.group === 'fin'), h = strips[0].hinges![0], band: P2 = [1.3, 1.68];
  const lens = (y: number, f: number) => 0.07 * (1 - 0.6 * Math.max(0, y) / 2.23) * along([[0, 0], [0.08, 0.45], [0.35, 1], [1, 0.7]], f);
  strips.forEach((f, n) => {
    const low = n ? f.at[1] - Math.abs(f.half[1]) : -0.045, high = n < strips.length - 1 ? f.at[1] + Math.abs(f.half[1]) : 2.2, s = new Shape(), r = new Shape();
    const ys = (all: P2[], lo: number, hi: number) => [lo, ...all.map((v) => v[0]), ...band, hi].filter((y) => y >= lo && y <= hi).sort((a, b) => a - b).filter((y, i, l) => !i || y > l[i - 1] + 0.015), fy = ys(FIN_LE, Math.max(low, 0.6), n < strips.length - 1 ? high : 2.23), ry = ys(RUDDER_TE, low, high);
    const tint = (a: number, b: number) => ((a + b) / 2 > band[0] && (a + b) / 2 < band[1] ? white : olive);
    for (const d of [1, -1]) {
      for (let i = 0; i + 1 < fy.length; i++) { const p = (y: number, k: number): V3 => { const l = along(FIN_LE, y); return [l + (RUDDER - l) * k, Math.min(y, 2.23 - 0.03 * k), d * lens(y, k)]; }, ks = [0, 0.08, 0.35, 1]; for (let j = 0; j < 3; j++) s.quad(p(fy[i], ks[j]), p(fy[i + 1], ks[j]), p(fy[i + 1], ks[j + 1]), p(fy[i], ks[j + 1]), tint(fy[i], fy[i + 1])); }
      for (let i = 0; i + 1 < ry.length; i++) { const p = (y: number, back: boolean): V3 => (back ? [along(RUDDER_TE, y) - RUDDER, y, 0] : [0, y, d * lens(y, 1)]); r.quad(p(ry[i], false), p(ry[i + 1], false), p(ry[i + 1], true), p(ry[i], true), tint(ry[i], ry[i + 1])); }
    }
    s.quad([RUDDER, fy[0], 0.04], [RUDDER, fy[fy.length - 1], 0.03], [RUDDER, fy[fy.length - 1], -0.03], [RUDDER, fy[0], -0.04], dark);
    out.push({ id: f.id, skin: s }, { id: f.id, skin: r, hinge: { act: 'rudder', at: [RUDDER, 0, 0], axis: [0, -1, 0], up: h.up, down: h.down, lift: [0, 0, 1] } });
  });
  return out;
}

// ---- wheels: wide apart, folding inwards. The real leg grows shorter by 23 cm as it folds; here the wheel ends that much nearer the body instead
const TYRE = 0.432, WIDE = 0.229, BAY: P2 = [-0.05, 1.09], PROUD = 0.02;
function leg(side: 1 | -1, foot: V3): Leg {
  const under = (x: number, z: number): V3 => onWing(z, (wingEdges(z)[0] - x) / chord(z), -1), s = new Shape(), m = (p: V3): V3 => [p[0], p[1], p[2] * side], z0 = Math.abs(foot[2]);
  const [a, b, c] = [under(BAY[0] + 0.3, BAY[1]), under(BAY[0] - 0.3, BAY[1]), under(BAY[0], BAY[1] + 0.3)], mid = a.map((v, i) => (v + b[i]) / 2) as V3, normal = unit(cross(sub(c, a), sub(b, a))), skin = (p: V3) => (p[0] - mid[0]) * normal[0] + (p[1] - mid[1]) * normal[1] + (p[2] - mid[2]) * normal[2];
  const face = WIDE * 0.52, top: V3 = [0.08, -0.45, z0]; top[1] += (skin(top) + face - PROUD) / -normal[1];
  const hub: V3 = [foot[0] - top[0], foot[1] + TYRE - top[1], 0], L = Math.hypot(...hub), post = (f: number, q: number): V3[] => [[1, 0], [0, 1], [-1, 0], [0, -1]].map(([u, v]) => m([hub[0] * f + u * q, hub[1] * f, v * q]));
  s.tube([post(0, 0.07), post(0.5, 0.07), post(0.54, 0.045), post(1, 0.045)], steel); disc(s, hub, TYRE, WIDE, black, steel);
  // cover: on the outer side when the leg is down, level with the wing when it is up
  const p = (f: number, x: number): V3 => m([hub[0] * f + x, hub[1] * f, face + 0.004]); s.fan([p(0.04, 0.11), p(0.04, -0.11), p(0.6, -0.13), p(0.78, -0.24), p(1.05, -0.26), p(1.05, 0.26), p(0.78, 0.24), p(0.6, 0.13)], grey);
  const to = sub(mid, top), flat = to.map((v, i) => v - normal[i] * (to[0] * normal[0] + to[1] * normal[1] + to[2] * normal[2])) as V3;
  return { id: side > 0 ? 'wheel R' : 'wheel L', at: m(top), skin: s, ...fold([m(hub.map((v) => v / L) as V3), m([0, 0, 1])], [m(unit(flat)), m(normal)]) };
}

/** the tail wheel folds forwards into the body, behind two doors that shut over it */
function tailLeg(foot: V3): Leg {
  const s = new Shape(), at: V3 = [-5.62, -0.22, 0], hub: V3 = [foot[0] - at[0], foot[1] + 0.15 - at[1], 0], post = (f: number, q: number): V3[] => [[q, 0], [0, q], [-q, 0], [0, -q]].map(([u, v]): V3 => [hub[0] * f + u, hub[1] * f, v]);
  s.tube([post(0, 0.05), post(1, 0.035)], steel); disc(s, hub, 0.15, 0.1, black, steel);
  return { id: 'tail wheel', at, skin: s, axis: [0, 0, 1], angle: 125 * RAD };
}

function pilot(): Piece {
  const s = new Shape(), ring = (x: number, y: number, a: number, b: number): V3[] => Array.from({ length: 7 }, (_, i): V3 => [x + a * Math.cos(i / 3.5 * Math.PI), y, b * Math.sin(i / 3.5 * Math.PI)]);
  s.tube([ring(-1.5, 0.7, 0.13, 0.25), ring(-1.52, 0.86, 0.11, 0.21), ring(-1.52, 0.9, 0.05, 0.06)], cloth); s.tube([ring(-1.5, 0.9, 0.06, 0.06), ring(-1.5, 0.96, 0.11, 0.09), ring(-1.51, 1.05, 0.11, 0.09), ring(-1.52, 1.12, 0.06, 0.05)], leather, undefined, leather);
  return { id: 'pilot', skin: s };
}

function airscrew(plan: Blueprint): Kit['airscrew'] {
  const r = plan.parts.find((p): p is Rotor => p.kind === 'rotor')!, at: V3 = [2.8, 0, 0], hub = new Shape(), blades = new Shape();
  const ring = ([x, q]: P2): V3[] => Array.from({ length: 12 }, (_, i): V3 => [x - at[0], q * Math.cos(i / 6 * Math.PI), q * Math.sin(i / 6 * Math.PI)]);
  hub.tube(([[2.56, 0.1], [2.7, 0.12], [2.72, 0.155], [2.9, 0.155], [2.93, 0.13], [3.14, 0.125], [3.215, 0.09], [3.25, 0.03]] as P2[]).map(ring), steel, dark, steel);
  propeller(blades, r, 36 * RAD, black, yellow);
  return { id: r.id, at, spinner: hub, blades, radius: r.radius };
}

export function p47(plan: Blueprint): Kit {
  const h = hood(), wheels = plan.parts.flatMap((p) => (p.kind === 'contact' && p.out === 'gear' ? [p] : []));
  return {
    pieces: [...body(), { skin: h.frame }, pilot(), ...wing(plan, 1), ...wing(plan, -1), ...tailplane(plan, 1), ...tailplane(plan, -1), ...fin(plan)],
    glass: h.glass, legs: wheels.map((w) => (w.at[2] ? leg(w.at[2] > 0 ? 1 : -1, w.at) : tailLeg(w.at))), airscrew: airscrew(plan),
  };
}
