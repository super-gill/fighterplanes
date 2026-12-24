/**
 * Supermarine Spitfire LF Mk IX, Merlin 66, +18 lb boost, standard wing, 7,400 lb.
 * Origin: thrust line, level with the wing's quarter chord. Lengths in m, weights in kg.
 *
 * Measured or published: span, area, chord at root (100 in), sections (2213 root, 2209 tip), +2 to -0.5 degrees twist,
 * weights, engine power and heights, reduction gear, airscrew size, guns.
 * From NACA's tests of a Va: fin 4.61 sq ft, rudder 8.38 sq ft hinged 22 ft 4 in behind the leading edge, 28 degrees of travel.
 * Measured off a wartime recognition drawing: tail wheel.
 * Estimated from drawings: tailplane area and arm, where the weight sits, blade shape. Fitted to trials: drag areas, stall angles, blade drag rise.
 * From trial readings: power above full throttle height (boost gauge on the climbs of BS.543), radiator flap drag (JL.165 with flaps open and shut), blower change at 13,000 ft.
 * The trials themselves are in checks/trials/spitfire9.ts.
 * Places of the airscrew, wing, ailerons, tailplane and cannon are scaled from a wartime Mk IX recognition drawing (historyofwar.org) and photos of MH434;
 * aileron power is fitted to NACA's measured roll rate of a Va.
 */
import type { Blueprint, Section } from '../sim/parts';
import { DEG, HP, strip, wing } from './shape';

const root: Section = { slope: 5.9, zero: -2 * DEG, stall: 16.2 * DEG, stallNeg: 13 * DEG, soft: 1.5 * DEG, cd0: 0.0072, cdLift: 0.016, cm: -0.045, mach: 0.74, machLift: 0.16 };
const tip: Section = { ...root, stall: 16.0 * DEG, stallNeg: 12 * DEG, cd0: 0.0068, mach: 0.79 };
const plain: Section = { slope: 5.7, zero: 0, stall: 14 * DEG, stallNeg: 14 * DEG, soft: 1.2 * DEG, cd0: 0.0075, cdLift: 0.008, cm: 0, mach: 0.78, machLift: 0.15 };
const blade: Section = { slope: 5.8, zero: -3.2 * DEG, stall: 18 * DEG, stallNeg: 11 * DEG, soft: 2.5 * DEG, cd0: 0.02, cdLift: 0.013, cm: 0, mach: 0.84, machLift: 0.14 };

const gun = (side: 1 | -1, z: number, i: number) => ({
  kind: 'launcher' as const, id: `.303 ${side > 0 ? 'R' : 'L'}${i}`, at: [0.55, -0.57 + 0.1 * z / 2, side * z] as [number, number, number], mass: 10, trigger: 'guns', store: '.303',
  speed: 744, rate: 19, dir: [1, 0.0105, -side * z / 300] as [number, number, number], scatter: 0.0014,
  round: { mass: 0.0113, drag: 0.0000142, damage: 5, blast: 0, life: 2.6, tracer: 5, size: 1 },
});
const cannon = (side: 1 | -1) => ({
  kind: 'launcher' as const, id: `20 mm ${side > 0 ? 'R' : 'L'}`, at: [1.1, -0.53, side * 1.95] as [number, number, number], mass: 50, size: [2, 0.15, 0.15] as [number, number, number], trigger: 'cannon', store: '20 mm',
  speed: 860, rate: 10, dir: [1, 0.0085, -side * 1.95 / 300] as [number, number, number], scatter: 0.0011,
  round: { mass: 0.13, drag: 0.000105, damage: 38, blast: 30, life: 3.2, tracer: 3, size: 2 },
});

export function spitfire(fuel = 0.6): Blueprint {
  const gear = 0.477;
  return {
    name: 'Spitfire LF Mk IX',
    shafts: [{ id: 'crank', inertia: 19 }],
    stores: [{ id: 'fuel', amount: 274 * fuel, unitMass: 1 }, { id: '20 mm', amount: 240, unitMass: 0.26 }, { id: '.303', amount: 1400, unitMass: 0.025 }],
    actuators: [
      { id: 'elevator', input: 'pitch', rate: 3.5, holdQ: 9000, via: 'cables' }, { id: 'ailerons', input: 'roll', rate: 4, holdQ: 5600, via: 'cables' },
      { id: 'rudder', input: 'yaw', rate: 3, holdQ: 5500, via: 'cables' },
      { id: 'flaps', input: 'flaps', rate: 0.6, maxQ: 3600 }, { id: 'vents', input: 'vents', rate: 0.5, warm: { motor: 'engine', opens: 115, shuts: 105 } }, { id: 'gear', input: 'gear', rate: 0.16 }, { id: 'brake R', input: 'brakeR', rate: 5 }, { id: 'brake L', input: 'brakeL', rate: 5 },
    ],
    parts: [
      { kind: 'lump', id: 'body', at: [-2.0, -0.12, 0], mass: 625, size: [6.4, 1.0, 0.7], drag: [0.182, 5.2, 4.6], volume: 2.0 },
      { kind: 'lump', id: 'radiators', at: [-0.7, -0.72, 0], mass: 150, size: [0.8, 0.25, 3], drag: [0.075, 0, 0], dragOn: { on: 'vents', area: 0.168 }, hp: 60 },
      { kind: 'motor', id: 'engine', at: [1.55, -0.05, 0], mass: 760, size: [1.9, 0.75, 0.6], hp: 130, shaft: 'crank', gear: 1 / gear, rated: 314.16,
        power: [
          [[20000, 380 * HP], [54900, 1165 * HP], [60800, 1287 * HP], [67800, 1438 * HP], [73300, 1537 * HP], [82000, 1705 * HP], [101325, 1595 * HP], [120000, 1500 * HP]],
          [[15000, 420 * HP], [20500, 620 * HP], [27200, 850 * HP], [32700, 1010 * HP], [39000, 1185 * HP], [46500, 1370 * HP], [54900, 1580 * HP], [101325, 1330 * HP], [120000, 1250 * HP]]],
        change: [61900], ram: 1, lever: [[0, 0], [0.3, 0.16], [0.6, 0.42], [1, 0.82], [1.1, 1]], throttle: 'throttle', ignition: 'ignition', fuel: 'fuel', burn: 9.2e-8, jet: 6e-4,
        // a pressure carburettor, so no float chamber to empty. Oil: 10 s is the P-51's limit with the same family of engine; the other times are estimates
        feeds: [{ id: 'tank outlet', what: 'fuel', below: 0.1, lasts: 15, back: 1 }, { id: 'oil pump inlet', what: 'oil', below: 0.1, lasts: 10, back: 2, wear: 0.006 }, { id: 'header tank outlet', what: 'coolant', below: 0.1, lasts: 20, back: 2 }],
        // Counted by power, because boost fades above full throttle height: BS.543 climbed to 36,000 ft at 3,000 rpm and full throttle without tiring.
        // 5 minutes at 3,000 rpm and +18 lb, 20 s at up to 3,150 rpm in a dive (counted from 3,060, as the governor wanders). The rest needed and the wear are estimates
        ratings: [{ by: 'power', above: 1450 * HP, for: 300, rest: 600, wear: 0.0005 }, { by: 'speed', above: 3060 * 0.10472, for: 20, rest: 60, wear: 0.002 }, { by: 'speed', above: 3150 * 0.10472, for: 0.5, rest: 5, wear: 0.01 }],
        heat: { cap: 125000, make: 0.52, lose: 1400, wind: 40, limit: 135, vent: { on: 'vents', gain: 0.4 } } },
      { kind: 'rotor', id: 'airscrew', at: [2.28, 0, 0], mass: 165, size: [0.4, 0.7, 0.7], hp: 90, parent: 'engine', shaft: 'crank', spin: 1, radius: 1.638, blades: 4,
        blade: [[0.28, 0.2, 19 * DEG], [0.45, 0.27, 11 * DEG], [0.6, 0.29, 4.2 * DEG], [0.75, 0.265, -2 * DEG], [0.88, 0.21, -6 * DEG], [0.96, 0.13, -8 * DEG]],
        section: blade, pitch: [23 * DEG, 63 * DEG], pitchRate: 0.35, governor: [[0, 1800 * gear * 0.10472], [0.5, 2300 * gear * 0.10472], [1, 2850 * gear * 0.10472], [1.1, 3000 * gear * 0.10472]], lever: 'throttle', oil: { motor: 'engine', slide: 0.015 } },
      { kind: 'lump', id: 'tank', at: [0.55, 0.05, 0], mass: 55, size: [0.75, 0.75, 0.6], store: 'fuel', hp: 90 },
      { kind: 'lump', id: 'pilot', at: [-0.95, 0.2, 0], mass: 95, size: [0.45, 0.95, 0.5], hp: 34, brain: true },
      { kind: 'lump', id: 'armour and radio', at: [-1.95, 0, 0], mass: 188, size: [0.8, 0.7, 0.5] },
      { kind: 'lump', id: 'cables', at: [-3.4, 0.05, 0], mass: 25, size: [2.4, 0.35, 0.3], hp: 85 },
      { kind: 'lump', id: 'cannon ammo', at: [-0.1, -0.35, 0], mass: 20, size: [0.4, 0.2, 5], store: '20 mm' },
      { kind: 'lump', id: 'mg ammo', at: [-0.15, -0.3, 0], mass: 20, size: [0.4, 0.2, 7], store: '.303' },
      { kind: 'lump', id: 'wheels', at: [-0.25, -0.75, 0], mass: 200, size: [0.6, 0.3, 3], dragOn: { on: 'gear', area: 0.42 } },
      ...wing({
        name: 'wing', root: [0, -0.7, 0], flat: 0.79, half: 5.61, strips: 8, area: 22.48, chord: (t) => 2.54 * Math.sqrt(1 - t * t), twist: (t) => (2 - 2.5 * t) * DEG,
        dihedral: 6 * DEG, sweep: (t) => 0.02 * t, section: (t) => (t < 0.5 ? root : tip), mass: 470, hp: 150, strength: 330000,
        hinges: (t, side) => [
          ...(t > 0.5 && t < 0.87 ? [{ on: 'ailerons', up: -side * 24 * DEG, down: side * 21 * DEG, tau: 0.335, stallGain: 0.4, drag: 0.012, cm: -0.55, twistQ: 41000 }] : []),
          ...(t > 0.12 && t < 0.55 ? [{ on: 'flaps', up: 82 * DEG, down: 0, tau: 0.34, stallGain: 0.6, drag: 0.15, cm: -0.13 }] : [])],
      }),
      ...wing({
        name: 'tailplane', root: [-5.68, 0.12, 0], half: 1.6, strips: 3, area: 2.95, chord: (t) => 1.15 * Math.sqrt(1 - 0.75 * t * t), twist: () => 0.2 * DEG, dihedral: 0, section: () => plain,
        hinges: () => [{ on: 'elevator', up: -28 * DEG, down: 23 * DEG, tau: 0.58, stallGain: 0.5, drag: 0.03, cm: -0.6 }], mass: 42, hp: 70, parent: 'cables',
      }),
      ...[0, 1, 2].map((k) => strip({
        id: `fin ${k + 1}`, group: 'fin', at: [-6.05 - 0.03 * k, 0.3 + 0.42 * k, 0], span: 0.42, chord: [1.15, 1.0, 0.725][k], up: [0, 0, 1], section: plain, mass: 11, hp: 70, parent: k ? `fin ${k}` : 'cables',
        hinges: [{ on: 'rudder', up: -28 * DEG, down: 28 * DEG, tau: 0.66, stallGain: 0.5, drag: 0.03, cm: -0.6 }],
      })),
      ...([1, -1] as const).flatMap((s) => [gun(s, 3.2, 1), gun(s, 3.75, 2), cannon(s)]),
      ...([1, -1] as const).map((s) => ({ kind: 'contact' as const, id: s > 0 ? 'wheel R' : 'wheel L', at: [0.42, -1.86, s * 0.87] as [number, number, number], k: 120000, c: 9000, travel: 0.25, grip: 0.75, roll: 0.025,
        brake: { on: s > 0 ? 'brake R' : 'brake L', grip: 0.4 }, out: 'gear', hp: 60, limit: 82000, breaks: [s > 0 ? 'wheel R' : 'wheel L', s > 0 ? 'wing R1' : 'wing L1'] })),
      { kind: 'contact', id: 'tail wheel', at: [-6.05, -0.765, 0], k: 50000, c: 3000, travel: 0.2, grip: 0.7, roll: 0.03, castor: true, limit: 45000, breaks: ['cables'] },
      { kind: 'contact', id: 'nose skid', at: [2.6, -0.75, 0], k: 160000, c: 9000, travel: 0.2, grip: 0.5, limit: 70000, breaks: ['airscrew', 'engine', 'pilot'] },
      { kind: 'contact', id: 'belly', at: [-0.4, -0.85, 0], k: 220000, c: 16000, travel: 0.2, grip: 0.45, limit: 150000, breaks: ['radiators', 'pilot', 'tank'] },
      { kind: 'contact', id: 'tail skid', at: [-6.2, -0.15, 0], k: 90000, c: 5000, travel: 0.2, grip: 0.5, limit: 50000, breaks: ['cables', 'fin 3'] },
      { kind: 'contact', id: 'canopy', at: [-1, 0.75, 0], k: 150000, c: 9000, travel: 0.2, grip: 0.5, limit: 60000, breaks: ['pilot', 'fin 3'] },
      { kind: 'contact', id: 'tip skid R', at: [-0.1, 0.02, 5.5], k: 60000, c: 4000, travel: 0.2, grip: 0.5, limit: 25000, breaks: ['wing R8', 'wing R6'] },
      { kind: 'contact', id: 'tip skid L', at: [-0.1, 0.02, -5.5], k: 60000, c: 4000, travel: 0.2, grip: 0.5, limit: 25000, breaks: ['wing L8', 'wing L6'] },
    ],
  };
}
