/**
 * The cockpit of the Spitfire LF Mk IX, from where the pilot sits. A mock-up: what matters for finding one's way and for what can be seen is there, small switches are not.
 *
 * Metres, from the sim's origin like the outside (../spitfire.ts): x forward, y up, z right.
 * Where it comes from:
 *   panel           photographs on Wikimedia Commons of a Mk IX (Kbely museum, "Spitifire controls") and of a Mk XVI, which shares the panel ("Cockpit instruments forward FOF 19Feb2010").
 *                   Scaled by the airspeed dial, taken as 83 mm across; that makes the panel 0.69 m wide, and the body drawn outside has room for 0.70 there. Good to 1 or 2 cm.
 *                   The order of the six middle dials is the RAF's standard one; the Kbely aircraft has two of them swapped
 *   windscreen, hood the lines drawn outside; but the armoured pane is 33 cm wide at its foot, scaled from the photographs, where the one outside is 20
 *   walls           the inside of the body drawn outside
 *   sight           the GM 2 Mark II of the Mk XVI photographs. Ring 6 degrees 44 minutes across (quoted second hand; a target crossing at 100 mph). The bars are set for a wing of 32.5 ft at 250 yards.
 *                   Where it points is worked out from where the sim's rounds go (checks/cockpit.ts)
 *   eye, seat, stick, pedals, levers   by eye from the photographs and from how a person sits: estimates, good to 5 cm
 *   scales of the dials   read off the photographs
 * Not simulated, so these dials stand still: oxygen, oil temperature, elevator trim.
 */
import type { Machine } from '../../sim/machine';
import type { V3 } from '../../sim/math';
import type { Dial, Interior, Lamp, Mover, Read } from '../cockpit';
import { along, crate, ink, rod, Shape, type P2 } from '../kit';
import { beam, HOOD } from '../spitfire';

const RAD = Math.PI / 180;
const green = ink(0x7f9a74), shade = ink(0x66805d), deep = ink(0x3c4a38), black = ink(0x202124), soft = ink(0x303235), metal = ink(0x8b9094), brass = ink(0x8a6a3c), red = ink(0xa8322a), bake = ink(0x5a3226), pad = ink(0x3a2c20), cloth = ink(0x8c8468), worn = ink(0x4c4f50);
const EYE: V3 = [-1.4, 0.5, 0], PANEL = -0.7, BACK = -1.74, FLOOR = -0.6, WALL = 0.02;
const both = (f: (m: (p: V3) => V3, side: 1 | -1) => void) => { f((p) => p, 1); f((p) => [p[0], p[1], -p[2]], -1); };

/** the edge where glass or hood meets the body: height and half width */
const edge = (x: number): P2 => (x > -1.02 ? [0.24 + (x + 1.02) / 0.4 * 0.125, 0.31 - (x + 1.02) / 0.4 * 0.14] : [0.24, along([[-1.02, 0.31], [-1.35, 0.32], [-1.75, 0.32], [-2.33, 0.31]], x)]);
const rib = (x: number): V3[] => { const [y, z] = edge(x), hs = [0.3, 0.2, 0.08, -0.08, -0.24, -0.4, -0.52, FLOOR].filter((h) => h < y - 0.02); while (hs.length < 8) hs.unshift(y - 0.015 * (8 - hs.length)); return [[x, y, z], ...hs.map((h): V3 => [x, h, Math.max(0.05, beam(x, h) - WALL)])]; };

function shell(): Shape {
  const s = new Shape(), xs = [-0.55, PANEL, -0.86, -1.02, -1.22, -1.45, BACK - 0.02];
  both((m, side) => {
    for (let i = 0; i + 1 < xs.length; i++) { const a = rib(xs[i]).map(m), b = rib(xs[i + 1]).map(m); for (let j = 0; j + 1 < a.length; j++) s.quad(a[j], b[j], b[j + 1], a[j + 1], j < 2 ? green : shade); }
    // frames and the long member under the sill, which carries the hood's rail
    for (const x of [-1.02, -1.3, -1.56]) { const a = rib(x + 0.015).map(m), b = rib(x - 0.015).map(m), inward = (p: V3): V3 => [p[0], p[1], p[2] - side * 0.018]; for (let j = 1; j + 1 < a.length; j++) s.quad(inward(a[j]), inward(b[j]), inward(b[j + 1]), inward(a[j + 1]), green); }
    const rail = (x: number): V3[] => { const [y, z] = edge(x); return [[x, y + 0.006, z + 0.008], [x, y + 0.006, z - 0.022], [x, y - 0.03, z - 0.026], [x, y - 0.035, z + 0.005]].map((p) => m(p as V3)); }; s.tube([-0.62, -0.8, -1.02, -1.35, -1.75].map(rail), green, green, green);
    // longeron half way down
    rod(s, xs.slice(1).map((x) => m([x, 0.02, beam(x, 0.02) - WALL - 0.008])), 0.014, green, 4);
    // rudder pedals hang in front of the panel's lower edge: see movers. Heel boards:
    crate(s, m([-0.98, FLOOR + 0.03, 0.13]), [0.62, 0.015, 0.09], metal);
  });
  // floor, the tank's bulkhead ahead of the feet, the bulkhead behind the seat
  const foot = (x: number) => beam(x, FLOOR) - WALL; for (let i = 0; i + 1 < xs.length; i++) s.quad([xs[i], FLOOR, -foot(xs[i])], [xs[i + 1], FLOOR, -foot(xs[i + 1])], [xs[i + 1], FLOOR, foot(xs[i + 1])], [xs[i], FLOOR, foot(xs[i])], deep);
  const plate = (x: number, k: typeof green, top = 1, from = 0) => { const r = rib(x).slice(from), o: V3[] = [...r, ...r.map((p): V3 => [p[0], p[1], -p[2]]).reverse()]; if (top) s.fan(o, k); }; plate(-0.55, deep); plate(BACK - 0.02, shade);
  // the panel: fills the body as far up as the coaming, arched at the top, and stops above the knees
  const arch: P2[] = [[-0.096, 0.345], [0.02, 0.342], [0.13, 0.33], [0.2, 0.31], [0.25, 0.262], [0.285, 0.18], [0.3, 0.08]], row: V3[] = arch.map(([y, z]) => [PANEL, y, Math.min(z, beam(PANEL, y) - WALL + 0.004)]);
  s.fan([...row, ...row.map((p): V3 => [p[0], p[1], -p[2]]).reverse()], black); s.quad([PANEL + 0.012, -0.096, 0.345], [PANEL + 0.012, -0.096, -0.345], row[0].map((v, i) => (i === 2 ? -v : v)) as V3, row[0], soft);
  // the shelf between the panel's top and the foot of the glass, and the black bar across it that carries the sight
  both((m) => { const top = row.slice(3), far: V3[] = [[-0.66, 0.335, 0.215], [-0.64, 0.358, 0.18], [-0.612, 0.369, 0.165], [-0.612, 0.369, 0]], q = top; for (let i = 0; i + 1 < q.length; i++) s.quad(m(q[i]), m(q[i + 1]), m(far[i + 1]), m(far[i]), soft); s.tri(m(q[3]), m([PANEL, 0.302, 0]), m(far[3]), soft); rod(s, [m([-0.79, 0.2, 0.3]), m([-0.75, 0.275, 0.2]), m([-0.76, 0.315, 0.05])], 0.016, black, 6); });
  s.tri([PANEL, 0.3, 0.08], [PANEL, 0.3, -0.08], [-0.612, 0.369, 0], soft);
  // the six flying instruments sit on a plate of their own, raised on rubber
  const P = (z: number, y: number, o = 0.003): V3 => [PANEL - o, y, z], six: P2[] = [[-0.165, -0.052], [0.172, -0.052], [0.172, 0.13], [0.15, 0.165], [0.07, 0.178], [-0.07, 0.178], [-0.145, 0.165], [-0.165, 0.13]]; s.tube([six.map(([z, y]) => P(z, y, 0)), six.map(([z, y]) => P(z, y))], soft); s.fan(six.map(([z, y]) => P(z, y)), soft);
  // bits on the panel: blower switch, magneto switches, starter buttons, oxygen valve, the flap lever's block
  const knob = (z: number, y: number, r: number, k: typeof green, out = 0.018) => rod(s, [P(z, y, 0), P(z, y, out)], r, k, 8);
  knob(0.212, 0.07, 0.008, metal); knob(-0.304, -0.012, 0.007, metal); knob(-0.285, -0.012, 0.007, metal); knob(0.064, -0.075, 0.016, soft); knob(0.106, -0.075, 0.016, soft); knob(-0.203, 0.107, 0.019, soft, 0.025); crate(s, P(-0.19, 0.215, 0.012), [0.024, 0.032, 0.03], metal); knob(0.31, -0.055, 0.011, red);
  // body of the sight: bracket, two toothed rings for range and wing span, the box the glass stands on
  const sx = -0.88, ring = (y: number, r: number, teeth = 0): V3[] => Array.from({ length: 16 }, (_, i): V3 => { const q = r + (i % 2 ? teeth : 0), a = i / 8 * Math.PI; return [sx + q * Math.cos(a), y, q * Math.sin(a)]; });
  crate(s, [-0.815, 0.315, 0], [0.11, 0.03, 0.09], black); s.tube([ring(0.225, 0.03), ring(0.262, 0.036)], black, black); s.tube([ring(0.262, 0.041, 0.003), ring(0.274, 0.041, 0.003)], worn, worn, worn); s.tube([ring(0.28, 0.041, 0.003), ring(0.292, 0.041, 0.003)], worn, worn, worn); s.tube([ring(0.292, 0.036), ring(0.33, 0.036), ring(0.335, 0.044), ring(0.375, 0.04), ring(0.4, 0.036)], black);
  crate(s, [sx, 0.416, 0], [0.085, 0.036, 0.092], soft); s.fan(ring(0.4345, 0.03), ink(0x5d7478));
  both((m) => { s.tube([[[-0.846, 0.43, 0.043], [-0.834, 0.43, 0.043], [-0.834, 0.43, 0.048], [-0.846, 0.43, 0.048]], [[-0.884, 0.487, 0.043], [-0.874, 0.487, 0.043], [-0.874, 0.487, 0.048], [-0.884, 0.487, 0.048]]].map((r) => r.map((p) => m(p as V3))), black, black, black); });
  // windscreen: a deep frame round the armoured pane, a bar down each side, the arch the hood slides up to
  const bar = (a: V3, b: V3, w: number, t: number, k = green) => rod(s, [a, b], [w, t], k, 6);
  const pane = PANE, mid = (p: V3, f: number): V3 => { const c: V3 = [-0.82, 0.475, 0]; return p.map((v, i) => v + (c[i] - v) * f) as V3; };
  for (let i = 0; i < pane.length; i++) { const a = pane[i], b = pane[(i + 1) % pane.length], low = i === 0, f = low ? 0.02 : 0.13, back = (p: V3, d: number): V3 => [p[0] - d * 0.48, p[1] - d * 0.87, p[2]]; s.quad(back(a, 0), back(b, 0), back(mid(b, f), 0), back(mid(a, f), 0), green); s.quad(back(mid(a, f), 0), back(mid(b, f), 0), back(mid(b, f), -0.03), back(mid(a, f), -0.03), black); }
  const hoop = (x: number, k: number): V3[] => { const h = HOOD[0][1]; return [...h.map(([z, y]): V3 => [x, y * k, z * k]), ...h.slice(0, -1).reverse().map(([z, y]): V3 => [x, y * k, -z * k])]; };
  const band = (x0: number, x1: number, out: number, inn: number, k: typeof green) => { const a = hoop(x0, out), b = hoop(x1, out), c = hoop(x1, inn), d = hoop(x0, inn); for (let j = 0; j + 1 < a.length; j++) { s.quad(a[j], b[j], b[j + 1], a[j + 1], k); s.quad(b[j], c[j], c[j + 1], b[j + 1], k); s.quad(c[j], d[j], d[j + 1], c[j + 1], k); s.quad(d[j], a[j], a[j + 1], d[j + 1], k); } };
  band(-1.0, -1.03, 1, 0.965, green); band(-1.032, -1.05, 0.995, 0.95, shade); // the windscreen's arch, and the front edge of the hood shut against it
  both((m) => bar(m(pane[1]), m([-1.0, 0.245, 0.305]), 0.011, 0.012));
  // the back of the hood, against the fixed glass behind the seat
  { const arc = (x: number, k: number): V3[] => { const h = HOOD[2][1]; return [...h.map(([z, y]): V3 => [x, y * k, z * k]), ...h.slice(0, -1).reverse().map(([z, y]): V3 => [x, y * k, -z * k])]; }, a = arc(-1.735, 1), b = arc(-1.765, 1), c = arc(-1.75, 0.95); for (let j = 0; j + 1 < a.length; j++) { s.quad(a[j], c[j], c[j + 1], a[j + 1], green); s.quad(b[j], c[j], c[j + 1], b[j + 1], green); } }
  // seat of brown plastic, armour behind it and behind the head, headrest, straps
  const pan = (x: number, y: number, h: number): V3[] => [[x, y + h, -0.2], [x, y, -0.19], [x, y, 0.19], [x, y + h, 0.2]]; const skin = (a: V3[], b: V3[]) => { for (let j = 0; j + 1 < a.length; j++) s.quad(a[j], b[j], b[j + 1], a[j + 1], bake); };
  skin(pan(-1.16, -0.31, 0.02), pan(-1.35, -0.33, 0.12)); skin(pan(-1.35, -0.33, 0.12), pan(-1.58, -0.33, 0.18)); { const a: V3[] = [[-1.48, 0.0, -0.2], [-1.58, -0.33, -0.19], [-1.58, -0.33, 0.19], [-1.48, 0.0, 0.2]], b: V3[] = [[-1.6, 0.2, -0.19], [-1.69, 0.2, -0.17], [-1.69, 0.2, 0.17], [-1.6, 0.2, 0.19]]; skin(a, b); }
  s.fan([[BACK, 0.2, -0.27], [BACK, 0.42, -0.22], [BACK, 0.56, -0.12], [BACK, 0.56, 0.12], [BACK, 0.42, 0.22], [BACK, 0.2, 0.27]], shade); crate(s, [BACK + 0.035, 0.47, 0], [0.06, 0.12, 0.17], pad); both((m) => rod(s, [m([-1.7, 0.24, 0.09]), m([-1.64, 0.1, 0.1]), m([-1.58, -0.2, 0.1])], 0.014, cloth, 4));
  // left wall: throttle box, trim wheel, map case, the door with its crowbar
  crate(s, [-1.0, 0.06, -0.335], [0.2, 0.1, 0.05], black); rod(s, [[-1.24, -0.06, -0.345], [-1.24, -0.06, -0.3]], [0.082, 0.082], soft, 14, worn); rod(s, [[-1.24, -0.06, -0.3], [-1.24, -0.06, -0.285]], 0.018, metal, 8); crate(s, [-1.28, -0.3, -0.33], [0.26, 0.16, 0.05], shade);
  rod(s, [[-1.13, 0.16, -0.298], [-1.5, 0.16, -0.298]], 0.009, red, 6); rod(s, [[-1.13, 0.16, -0.298], [-1.1, 0.185, -0.298]], 0.009, red, 6); for (const x of [-1.07, -1.55]) s.quad([x + 0.006, 0.225, -beam(x, 0.2) + 0.03], [x - 0.006, 0.225, -beam(x, 0.2) + 0.03], [x - 0.006, -0.12, -beam(x, -0.12) + 0.028], [x + 0.006, -0.12, -beam(x, -0.12) + 0.028], deep);
  // right wall: the wheels' selector, the radio's box, a bottle of gas that blows the wheels down, pipes
  rod(s, [[-0.99, -0.15, 0.345], [-0.99, -0.15, 0.255]], 0.062, black, 14, soft); crate(s, [-1.04, -0.15, 0.33], [0.2, 0.05, 0.03], soft); crate(s, [-1.2, 0.1, 0.345], [0.16, 0.08, 0.04], black); for (const x of [-1.15, -1.18, -1.21, -1.24]) rod(s, [[x, 0.1, 0.325], [x, 0.1, 0.314]], 0.009, red, 6); rod(s, [[-1.28, -0.36, 0.31], [-1.56, -0.36, 0.31]], 0.035, black, 8); rod(s, [[-0.75, -0.14, 0.33], [-0.9, -0.24, 0.34], [-1.2, -0.27, 0.33], [-1.5, -0.3, 0.33]], 0.007, brass, 5);
  // under the panel: the compass on its bracket, the fuel cock
  rod(s, [[-0.79, -0.2, 0], [-0.79, -0.14, 0]], 0.07, worn, 14, ink(0x20302c)); crate(s, [-0.72, -0.16, 0.11], [0.02, 0.09, 0.035], black); rod(s, [[-0.735, -0.18, 0.11], [-0.765, -0.17, 0.11]], 0.008, metal, 6);
  // less light gets down there than the lamps of the sky would have it
  for (let i = 0; i < s.col.length; i += 3) { const y = s.pos[i + 1], k = 0.5 + 0.5 * Math.min(1, Math.max(0, (y + 0.5) / 0.7)); s.col[i] *= k; s.col[i + 1] *= k; s.col[i + 2] *= k; }
  return s;
}

/** the armoured pane, from its foot round: right, over the top, left. It lies in the plane of the one drawn outside */
const PANE: V3[] = ([[-0.165, 0], [0.165, 0], [0.165, 0.6], [0.145, 0.84], [0.08, 1], [-0.08, 1], [-0.145, 0.84], [-0.165, 0.6]] as P2[]).map(([z, f]): V3 => [-0.62 - 0.4 * f, 0.365 + 0.22 * f, z]);
function glass(): Shape {
  const s = new Shape(), k = ink(0xffffff), rows = HOOD.map(([x, h]) => [...h.map(([z, y]): V3 => [x, y, z]), ...h.slice(0, -1).reverse().map(([z, y]): V3 => [x, y, -z])]);
  s.fan(PANE, k); for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j + 1 < rows[i].length; j++) s.quad(rows[i][j], rows[i + 1][j], rows[i + 1][j + 1], rows[i][j + 1], k);
  both((m) => { const up = m([-1.02, 0.44, 0.285]), foot = m([-1.02, 0.24, 0.31]); s.tri(m(PANE[1]), foot, up, k); s.tri(m(PANE[1]), up, m(PANE[2]), k); }); return s;
}

const MPH = 2.23694, FEET = 3.28084, rpm: Read = (m) => m.shafts[0].omega * m.motors[0].part.gear * 9.5493, every = (from: number, to: number, by: number) => Array.from({ length: Math.round((to - from) / by) + 1 }, (_, i) => from + i * by);
const INK = 0xe8e6d6, GREEN = 0x8fd08a, FACE = 0x121314;
/** pounds to the square inch over the pressure at sea level */
const boost: Read = (m) => (m.pressure(m.motors[0]) - 101325) / 6894.76;
/** gallons in the lower tank, the only one with a gauge: it holds 37 of the 85 and is used last */
const lower: Read = (m) => Math.min(37, m.stores.fuel / 0.72 / 4.546);
const oil: Read = (m) => (m.has('oil') && !m.starved(m.motors[0], 'oil') ? 75 * Math.min(1, rpm(m) / 1600) : 0);
const air: Read = (m) => { const s = m.supply('air'); return s ? 300 * Math.min(1, s.left / s.part.full) : 0; };

const climb: [number, number][] = [[-4000, -170], [-2000, -115], [-1000, -65], [0, 0], [1000, 65], [2000, 115], [4000, 170]].map(([v, a]) => [v, a - 90] as [number, number]);
const speed: [number, number][] = [[0, -200], [60, -189], [480, 441]], fast = (v: number) => (v - 186) * 1.5, turns: [number, number][] = [[0, -200], [500, -195], [5000, 156]], rev = (v: number) => -195 + (v - 500) * 0.078, press: [number, number][] = [[-15, -155], [-7, -83], [24, 196]], psi = (b: number) => -20 + 9 * b;
const hot: [number, number][] = [[40, -150], [140, 150]], warm = (c: number) => -150 + (c - 40) * 3;
/** The side slip scale, measured off the Kbely photograph: a mark for each degree up to 5, which take up 12.8 of the needle's own, then 10 and 20 close together. Good to half a degree of needle. That its figures are degrees of lean is our reading of it */
const slips: [number, number][] = [[-20, -30.4], [-10, -20], [-5, -12.8], [0, 0], [5, 12.8], [10, 20], [20, 30.4]];
const DIALS: Dial[] = [
  // the standard six: speed, horizon, climb; height, heading, turn and slip
  { z: -0.104, y: 0.111, r: 0.0415, face: (f) => { f.disc(FACE); for (const v of every(60, 290, 10)) f.tick(fast(v), v % 20 ? 0.9 : 0.84, 0.97); for (const v of every(60, 280, 20)) f.word(String(v / 10), fast(v), 0.7, 0.19); for (const v of every(300, 480, 20)) f.tick(fast(v), 0.5, 0.56, 0.02); for (const v of [300, 340, 380, 420, 460]) f.word(String(v / 10), fast(v), 0.4, 0.15); f.text('M.P.H.', 0, 0.2, 0.12); }, hands: [{ read: (m) => m.ias * MPH, at: speed, long: 0.8 }] },
  { z: 0, y: 0.111, r: 0.045, face: (f) => { f.disc(0x26343c); f.disc(0x1c2529, 0.93); for (const a of [-60, -30, 0, 30, 60]) f.tick(180 + a, 0.82, 0.95, 0.03); f.line(-0.22, 0, -0.07, 0, 0.05); f.line(0.07, 0, 0.22, 0, 0.05); f.line(0, 0.02, 0, 0.1, 0.04); }, bar: { bank: (m) => Math.atan2(-m.R[5], m.R[4]), pitch: (m) => Math.asin(Math.max(-1, Math.min(1, m.R[3]))), rise: 0.95 } },
  { z: 0.108, y: 0.111, r: 0.0415, face: (f) => { f.disc(FACE); for (const [v, a] of climb) { f.tick(a, 0.8, 0.97); f.word(String(Math.abs(v / 1000)), a, 0.64, 0.2); } for (const v of [200, 400, 600, 800, 1500, 3000]) for (const s of [1, -1]) f.tick(along(climb, s * v), 0.88, 0.97, 0.02); f.text('UP', 0.12, 0.3, 0.14); f.text('DOWN', 0.14, -0.3, 0.14); f.text('1000 FT / MIN', 0.16, 0, 0.1); }, hands: [{ read: (m) => m.vel[1] * FEET * 60, at: climb, lag: 1.2, long: 0.82 }] },
  { z: -0.104, y: 0.0165, r: 0.0385, face: (f) => { f.disc(FACE); for (const v of every(0, 9.8, 0.2)) f.tick(v * 36, Math.abs(v - Math.round(v)) > 0.01 ? 0.89 : 0.82, 0.97, 0.025); for (const v of every(0, 9, 1)) f.word(String(v), v * 36, 0.68, 0.22); f.text('FEET', 0, 0.3, 0.12); }, hands: [{ read: (m) => m.pos[1] * FEET, at: [[-1000, -36], [60000, 2160]], long: 0.38, wide: 0.12, ink: 0xb9b7a8 }, { read: (m) => m.pos[1] * FEET, at: [[-1000, -360], [60000, 21600]], long: 0.58, wide: 0.11 }, { read: (m) => m.pos[1] * FEET, at: [[-1000, -3600], [60000, 216000]], long: 0.86, wide: 0.06 }] },
  { z: 0.002, y: 0.0165, r: 0.037, face: (f) => { f.disc(FACE); f.box(0, 0.25, 0.72, 0.32, 0x000000); f.text('DIRECTION', 0, -0.45, 0.15); }, card: { read: (m) => Math.atan2(m.R[6], m.R[0]) / RAD, seen: 60, half: [0.66, 0.26], y: 0.25 } },
  { z: 0.108, y: 0.0165, r: 0.0415, face: (f) => { f.disc(FACE); f.disc(0x1a1b1d, 0.24); for (const a of [-48, -36, -24, -12, 0, 12, 24, 36, 48]) { f.tick(180 - a, 0.84, 0.97); if (a % 24 === 0 && a) f.word(String(Math.abs(a / 12)), 180 - a, 0.72, 0.15); }
    f.arc(-30.4, 30.4, 0.76, 0.02, INK); f.tick(0, 0.76, 0.96, 0.07); for (const v of every(-5, 5, 1)) if (v) f.tick(along(slips, v), 0.76, v % 5 ? 0.83 : 0.87, 0.02); for (const v of [-20, -10, 10, 20]) f.tick(along(slips, v), 0.76, 0.87, 0.025); for (const v of [-20, -10, -5, 5, 10, 20]) f.word(String(Math.abs(v)), along(slips, v), 0.935, 0.12);
    f.text('L', -0.55, 0, 0.24); f.text('R', 0.55, 0, 0.24); for (const x of [-0.68, 0.68]) { f.text('SIDE', x, 0.36, 0.1); f.text('SLIP', x, 0.25, 0.1); } f.text('TURN', 0, -0.62, 0.12); },
    // below: a gyro, 12 degrees of needle for each 3 degrees a second. Above: a weight on an arm, held up by whatever holds the pilot up. Press the pedal on the side it points to
    hands: [{ read: (m) => -m.omega[1] / RAD, at: [[-15, 240], [15, 120]], long: 0.8, lag: 0.2, pivot: [0, 0.05] }, { read: (m) => m.lean / RAD, at: slips, long: 0.75, wide: 0.08, lag: 0.25 }] },
  // right: the engine
  { z: 0.233, y: 0.154, r: 0.042, face: (f) => { f.disc(FACE); for (const v of every(500, 5000, 100)) f.tick(rev(v), v % 500 ? 0.9 : 0.82, 0.97, 0.025); for (const v of [1000, 2000, 3000, 4000, 5000]) f.word(String(v / 100), rev(v), 0.64, 0.24); f.tick(rev(3000), 0.97, 0.8, 0.05, 0xd0452f); f.text('R.P.M.', 0, 0.3, 0.16); }, hands: [{ read: rpm, at: turns, long: 0.8 }] },
  { z: 0.287, y: 0.077, r: 0.0295, rim: 0x8c2f28, face: (f) => { f.disc(FACE); for (const v of every(-7, 24, 1)) f.tick(psi(v), v % 4 ? 0.88 : 0.78, 0.97, 0.03); for (const v of [-4, 0, 4, 8, 12, 16, 20, 24]) f.word(String(Math.abs(v)), psi(v), 0.6, 0.24); f.tick(psi(18), 0.72, 0.98, 0.06, 0xd0452f); f.text('BOOST', 0, 0.24, 0.17); }, hands: [{ read: boost, at: press, long: 0.82, wide: 0.09 }] },
  { z: 0.188, y: 0.002, r: 0.017, tall: 1.8, face: (f) => { f.box(0, 0, 1, 1, FACE); for (const v of every(0, 150, 15)) f.line(0.05, -0.8 + v / 150 * 1.5, 0.2, -0.8 + v / 150 * 1.5, 0.025); for (const v of [0, 60, 90, 150]) f.text(String(v), 0.42, -0.8 + v / 150 * 1.5, 0.2); f.box(0.02, -0.05, 0.03, 0.15, GREEN); f.text('OIL', -0.32, 0.84, 0.2); }, hands: [{ read: oil, at: [[0, 57], [150, 123]], long: 0.9, wide: 0.12, tail: 0, pivot: [-1, -0.05], lag: 0.4 }] },
  { z: 0.243, y: 0.006, r: 0.027, rim: 0x7c4a30, face: (f) => { f.disc(FACE); for (const v of every(0, 100, 10)) f.tick(-150 + v * 3, v % 20 ? 0.88 : 0.8, 0.97, 0.03); for (const v of [0, 20, 40, 60, 80, 100]) f.word(String(v), -150 + v * 3, 0.6, 0.22); f.text('OIL °C', 0, 0.22, 0.17); }, hands: [{ read: () => 70, at: [[0, -150], [100, 150]], long: 0.8, wide: 0.09 }] },
  { z: 0.306, y: 0.006, r: 0.026, rim: 0x7c4a30, face: (f) => { f.disc(FACE); for (const v of every(40, 140, 10)) f.tick(warm(v), v % 20 ? 0.88 : 0.8, 0.97, 0.03); for (const v of [40, 60, 80, 100, 120, 140]) f.word(String(v), warm(v), 0.6, 0.22); f.tick(warm(135), 0.72, 0.98, 0.07, 0xd0452f); f.text('RAD °C', 0, 0.22, 0.17); }, hands: [{ read: (m) => m.motors[0].temp, at: hot, long: 0.8, wide: 0.09, lag: 0.5 }] },
  { z: 0.235, y: -0.056, r: 0.029, face: (f) => { f.disc(FACE); for (const v of [0, 5, 10, 15, 20, 25, 30, 35]) f.tick(-75 + v * 4, v % 10 ? 0.86 : 0.8, 0.97, 0.035); for (const v of [0, 10, 20, 30]) f.word(String(v), -75 + v * 4, 0.62, 0.22); f.text('FUEL', 0, -0.35, 0.22); f.text('GALLONS', 0, -0.58, 0.16); }, hands: [{ read: lower, at: [[0, -75], [37, 73]], long: 0.82, wide: 0.08, lag: 1, pivot: [0, -0.05] }] },
  // left: oxygen, trim, brakes
  { z: -0.205, y: 0.16, r: 0.018, face: (f) => { f.disc(FACE); f.arc(-120, 120, 0.85, 0.08, INK); f.text('OXY', 0, -0.35, 0.34); }, hands: [{ read: () => 1, at: [[0, -120], [1, 110]], long: 0.75, wide: 0.12 }] },
  { z: -0.184, y: 0, r: 0.0255, face: (f) => { f.disc(FACE); f.arc(50, 130, 0.85, 0.05, INK); for (const a of [50, 70, 90, 110, 130]) f.tick(a, 0.75, 0.97, 0.04); f.text('NOSE UP', -0.05, 0.5, 0.2); f.text('NOSE DOWN', -0.05, -0.5, 0.18); }, hands: [{ read: () => 0, at: [[0, 90]], long: 0.8, wide: 0.1, pivot: [-0.3, 0] }] },
  { z: -0.24, y: -0.036, r: 0.0275, face: (f) => { f.disc(FACE); f.arc(-60, 60, 0.85, 0.04, INK); f.arc(195, 245, 0.85, 0.04, INK); f.arc(115, 165, 0.85, 0.04, INK); f.text('BRAKES', 0, -0.05, 0.16); f.text('AIR 300', 0, 0.3, 0.14); }, hands: [{ read: air, at: [[0, -60], [300, 60]], long: 0.85, wide: 0.08, lag: 0.4 }, { read: (m) => m.actuator('brake L'), at: [[0, 245], [1, 195]], long: 0.8, wide: 0.07, pivot: [-0.1, -0.1] }, { read: (m) => m.actuator('brake R'), at: [[0, 115], [1, 165]], long: 0.8, wide: 0.07, pivot: [0.1, -0.1] }] },
];
const legs: Read = (m) => m.actuator('gear');
const LAMPS: Lamp[] = [
  { z: -0.198, y: 0.068, half: [0.021, 0.0095], text: 'UP', ink: 0xff5a48, on: (m) => m.has('current') && legs(m) < 0.02 }, { z: -0.198, y: 0.044, half: [0.021, 0.0095], text: 'DOWN', ink: 0x66e07c, on: (m) => m.has('current') && legs(m) > 0.98 },
  // lit while the blower is in high gear
  { z: 0.238, y: 0.07, half: [0.006, 0.006], ink: 0xff4a36, on: (m) => m.has('current') && m.motors[0].running && m.motors[0].line === 1 },
];

function movers(): Mover[] {
  const column = new Shape(), grip = new Shape(), R = 0.062, top = 0.47;
  // the whole stick goes to and fro; only its top tips sideways, because there is no room between the knees
  rod(column, [[0, 0, 0], [0.02, 0.2, 0], [0, top, 0]], [0.026, 0.024, 0.018], green, 8); both((m) => rod(column, [m([-0.02, 0.05, 0.012]), m([-0.024, 0.3, 0.012]), m([-0.02, top, 0.01])], 0.006, black, 5));
  rod(grip, [[0, -0.015, 0], [0, 0.045, 0]], [0.022, 0.018], black, 8); rod(grip, Array.from({ length: 17 }, (_, i): V3 => { const a = i / 16 * Math.PI * 2; return [-0.012 * (1 - Math.cos(a)), 0.045 + R * (1 - Math.cos(a)), R * Math.sin(a)]; }), 0.0125, soft, 8);
  crate(grip, [-0.032, 0.145, -0.047], [0.022, 0.058, 0.026], metal); crate(grip, [-0.045, 0.145, -0.047], [0.006, 0.04, 0.016], worn); rod(grip, [[-0.005, 0.02, 0], [-0.035, 0.07, -0.02], [-0.04, 0.12, -0.03]], 0.004, metal, 5);
  const pedal = (s: 1 | -1): Mover => { const q = new Shape(); rod(q, [[0, 0, 0], [0, 0.12, 0]], 0.012, metal, 6); crate(q, [-0.01, 0.13, 0], [0.03, 0.05, 0.12], metal); crate(q, [-0.01, 0.2, 0], [0.03, 0.04, 0.12], metal); return { at: [-0.68, -0.52, s * 0.14], axis: [0, 0, 1], turn: (m) => -s * 0.3 * m.actuator('rudder'), shape: q }; };
  const lever = (l: number, k: typeof green, r: number, z: number) => { const q = new Shape(); rod(q, [[0, 0, 0], [0, l, z * 0.5], [0, l + 0.01, z]], 0.006, metal, 5); rod(q, [[0, l + 0.01, z], [0, l + 0.01, z + 0.035]], r, k, 8); return q; };
  const quadrant = (m: Machine) => 0.75 - 1.4 * Math.min(1.1, m.inputs.throttle) / 1.1, flap = new Shape(); rod(flap, [[0, 0, 0], [-0.012, 0.035, 0]], 0.006, metal, 6); crate(flap, [-0.014, 0.042, 0], [0.008, 0.026, 0.03], metal);
  const wheels = new Shape(); rod(wheels, [[0, 0, 0], [0, 0.11, -0.015]], 0.007, black, 6); rod(wheels, [[0, 0.11, 0.0], [0, 0.11, -0.05]], 0.014, bake, 8);
  return [
    { at: [-1.02, -0.57, 0], axis: [0, 0, 1], turn: (m) => 0.05 + 0.17 * m.actuator('elevator'), shape: column },
    { at: [0, top, 0], axis: [1, 0, 0], turn: (m) => 0.5 * m.actuator('ailerons'), shape: grip, on: 0 },
    pedal(1), pedal(-1),
    { at: [-1.0, 0.1, -0.315], axis: [0, 0, 1], turn: quadrant, shape: lever(0.09, black, 0.015, 0.02) },
    // the airscrew's lever is joined to the throttle, as on the Merlin 66
    { at: [-1.0, 0.1, -0.332], axis: [0, 0, 1], turn: quadrant, shape: lever(0.065, soft, 0.01, 0.005) },
    { at: [PANEL - 0.026, 0.215, -0.19], axis: [1, 0, 0], turn: (m) => (m.inputs.flaps > 0.5 ? Math.PI * 0.6 : 0), shape: flap, lag: 0.08 },
    { at: [-0.99, -0.15, 0.25], axis: [0, 0, 1], turn: (m) => (m.inputs.gear > 0.5 ? 2.3 : 0.6), shape: wheels, lag: 0.12 },
  ];
}

export function spitfire(): Interior {
  return {
    eye: EYE, panel: PANEL, shell: shell(), glass: glass(), dials: DIALS, lamps: LAMPS, movers: movers(),
    sight: { glass: [[-0.839, 0.449, -0.0425], [-0.839, 0.449, 0.0425], [-0.936, 0.546, 0.0425], [-0.936, 0.546, -0.0425]], up: 0.005, ring: 101 / 30 * RAD, gap: 9.906 / 228.6 / 2, bar: 3.05 * RAD, on: (m) => m.has('current') },
  };
}
