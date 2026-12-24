/**
 * Messerschmitt Bf 109 G-6, DB 605A at 1.42 ata, 3,100 kg. Same conventions and the same caveats as spitfire.ts.
 * The automatic slats are a higher stalling angle on the strips behind them.
 */
import type { Blueprint, Section } from '../sim/parts';
import { DEG, HP, strip, wing } from './shape';

const root: Section = { slope: 5.85, zero: -1.8 * DEG, stall: 17 * DEG, stallNeg: 13 * DEG, soft: 1.4 * DEG, cd0: 0.0078, cdLift: 0.03, cm: -0.035, mach: 0.72, machLift: 0.16 };
const slat: Section = { ...root, stall: 20.5 * DEG, soft: 1.6 * DEG, mach: 0.75 };
const plain: Section = { slope: 5.7, zero: 0, stall: 14 * DEG, stallNeg: 14 * DEG, soft: 1.2 * DEG, cd0: 0.008, cdLift: 0.008, cm: 0, mach: 0.77, machLift: 0.15 };
const blade: Section = { slope: 5.8, zero: -3.2 * DEG, stall: 15 * DEG, stallNeg: 11 * DEG, soft: 1.5 * DEG, cd0: 0.02, cdLift: 0.013, cm: 0, mach: 0.87, machLift: 0.14 };

export function bf109(fuel = 0.6): Blueprint {
  const gear = 0.5934;
  return {
    name: 'Bf 109 G-6',
    shafts: [{ id: 'crank', inertia: 17 }],
    stores: [{ id: 'fuel', amount: 304 * fuel, unitMass: 1 }, { id: '20 mm', amount: 200, unitMass: 0.2 }, { id: '13 mm', amount: 600, unitMass: 0.076 }],
    actuators: [
      { id: 'elevator', input: 'pitch', rate: 3.2, holdQ: 7000, via: 'cables' }, { id: 'ailerons', input: 'roll', rate: 3.6, holdQ: 4600, via: 'cables' },
      { id: 'rudder', input: 'yaw', rate: 3, holdQ: 4800, via: 'cables' },
      { id: 'flaps', input: 'flaps', rate: 0.12, maxQ: 4300 }, { id: 'gear', input: 'gear', rate: 0.16 }, { id: 'brake R', input: 'brakeR', rate: 5 }, { id: 'brake L', input: 'brakeL', rate: 5 },
    ],
    parts: [
      { kind: 'lump', id: 'body', at: [-1.6, -0.1, 0], mass: 531, size: [6.0, 1.0, 0.7], drag: [0.222, 4.6, 4.2], volume: 2.7 },
      { kind: 'lump', id: 'radiators', at: [-0.4, -0.7, 0], mass: 130, size: [0.8, 0.25, 3], drag: [0.075, 0, 0], hp: 60 },
      { kind: 'motor', id: 'engine', at: [1.5, 0, 0], mass: 790, size: [1.9, 0.75, 0.65], hp: 130, shaft: 'crank', gear: 1 / gear, rated: 293.2,
        power: [[[15000, 360 * HP], [26500, 690 * HP], [50500, 1355 * HP], [79500, 1480 * HP], [101325, 1475 * HP], [120000, 1420 * HP]]],
        ram: 1, lever: [[0, 0], [0.3, 0.16], [0.6, 0.45], [1, 0.89], [1.1, 1]], throttle: 'throttle', ignition: 'ignition', fuel: 'fuel', burn: 8.6e-8, jet: 5.2e-4,
        heat: { cap: 125000, make: 0.52, lose: 1300, wind: 37, limit: 115 } },
      { kind: 'rotor', id: 'airscrew', at: [2.6, 0, 0], mass: 185, size: [0.4, 0.7, 0.7], hp: 90, parent: 'engine', shaft: 'crank', spin: 1, radius: 1.5, blades: 3,
        blade: [[0.28, 0.24, 19 * DEG], [0.45, 0.32, 11 * DEG], [0.6, 0.345, 4.2 * DEG], [0.75, 0.325, -2 * DEG], [0.88, 0.265, -6 * DEG], [0.96, 0.17, -8 * DEG]],
        section: blade, pitch: [23 * DEG, 65 * DEG], pitchRate: 0.3, governor: [[0, 1500 * gear * 0.10472], [0.5, 2100 * gear * 0.10472], [1, 2600 * gear * 0.10472], [1.1, 2800 * gear * 0.10472]], lever: 'throttle' },
      { kind: 'lump', id: 'tank', at: [-1.45, -0.2, 0], mass: 40, size: [0.9, 0.6, 0.6], store: 'fuel', hp: 90 },
      { kind: 'lump', id: 'pilot', at: [-0.85, 0.2, 0], mass: 95, size: [0.45, 0.95, 0.5], hp: 34, brain: true },
      { kind: 'lump', id: 'armour and radio', at: [-2.4, 0, 0], mass: 120, size: [0.8, 0.7, 0.5] },
      { kind: 'lump', id: 'cables', at: [-3.2, 0.05, 0], mass: 25, size: [2.2, 0.35, 0.3], hp: 80 },
      { kind: 'lump', id: 'cannon ammo', at: [-0.1, -0.35, 0], mass: 15, size: [0.4, 0.2, 1], store: '20 mm' },
      { kind: 'lump', id: 'mg ammo', at: [0.3, -0.2, 0], mass: 20, size: [0.4, 0.2, 0.5], store: '13 mm' },
      { kind: 'lump', id: 'wheels', at: [0.1, -0.75, 0], mass: 185, size: [0.6, 0.3, 3], dragOn: { on: 'gear', area: 0.42 } },
      ...wing({
        name: 'wing', root: [0, -0.55, 0], half: 4.96, strips: 8, area: 16.1, chord: (t) => (2.12 - 1.05 * t) * Math.min(1, 2.4 * Math.sqrt(1 - t)), twist: () => 1.7 * DEG,
        dihedral: 6.5 * DEG, sweep: (t) => -0.06 * t, section: (t) => (t < 0.5 ? root : slat), mass: 430, hp: 140, strength: 270000,
        hinges: (t, side) => [
          ...(t > 0.55 && t < 0.92 ? [{ on: 'ailerons', up: -side * 22 * DEG, down: side * 12 * DEG, tau: 0.36, stallGain: 0.4, drag: 0.012, cm: -0.55, twistQ: 52000 }] : []),
          ...(t > 0.1 && t < 0.55 ? [{ on: 'flaps', up: 40 * DEG, down: 0, tau: 0.45, stallGain: 0.55, drag: 0.075, cm: -0.25 }] : [])],
      }),
      ...wing({
        name: 'tailplane', root: [-4.95, 0.45, 0], half: 1.5, strips: 3, area: 2.55, chord: (t) => 1.05 - 0.4 * t, twist: () => 0.3 * DEG, dihedral: 0, section: () => plain,
        hinges: () => [{ on: 'elevator', up: -28 * DEG, down: 24 * DEG, tau: 0.56, stallGain: 0.5, drag: 0.03, cm: -0.6 }], mass: 38, hp: 65, parent: 'cables',
      }),
      ...[0, 1, 2].map((k) => strip({
        id: `fin ${k + 1}`, group: 'fin', at: [-5.2 - 0.05 * k, 0.25 + 0.4 * k, 0], span: 0.4, chord: [1.25, 1.1, 0.8][k], incidence: 0, up: [0, 0, 1], section: plain, mass: 10, hp: 65, parent: k ? `fin ${k}` : 'cables',
        hinges: [{ on: 'rudder', up: -28 * DEG, down: 28 * DEG, tau: 0.55, stallGain: 0.5, drag: 0.03, cm: -0.6 }],
      })),
      { kind: 'launcher', id: 'MG 151/20', at: [2.6, 0, 0], mass: 42, trigger: 'cannon', store: '20 mm', speed: 760, rate: 12, dir: [1, 0.009, 0], scatter: 0.001,
        round: { mass: 0.1, drag: 0.0001, damage: 34, blast: 32, life: 3, tracer: 3, size: 2 } },
      ...([1, -1] as const).map((s) => ({ kind: 'launcher' as const, id: s > 0 ? 'MG 131 R' : 'MG 131 L', at: [1.6, 0.42, s * 0.2] as [number, number, number], mass: 17, trigger: 'guns', store: '13 mm', speed: 730, rate: 13,
        dir: [1, 0.009, 0] as [number, number, number], scatter: 0.0012, round: { mass: 0.036, drag: 0.000037, damage: 13, blast: 0, life: 2.8, tracer: 4, size: 1 } })),
      ...([1, -1] as const).map((s) => ({ kind: 'contact' as const, id: s > 0 ? 'wheel R' : 'wheel L', at: [0.52, -1.8, s * 1.0] as [number, number, number], k: 115000, c: 8500, travel: 0.25, grip: 0.75, roll: 0.025,
        brake: { on: s > 0 ? 'brake R' : 'brake L', grip: 0.4 }, out: 'gear', hp: 55, limit: 76000, breaks: [s > 0 ? 'wheel R' : 'wheel L', s > 0 ? 'wing R1' : 'wing L1'] })),
      { kind: 'contact', id: 'tail wheel', at: [-4.7, -0.5, 0], k: 50000, c: 3000, travel: 0.2, grip: 0.7, roll: 0.03, castor: true, limit: 45000, breaks: ['cables'] },
      { kind: 'contact', id: 'nose skid', at: [2.5, -0.75, 0], k: 160000, c: 9000, travel: 0.2, grip: 0.5, limit: 70000, breaks: ['airscrew', 'engine', 'pilot'] },
      { kind: 'contact', id: 'belly', at: [-0.4, -0.85, 0], k: 220000, c: 16000, travel: 0.2, grip: 0.45, limit: 150000, breaks: ['radiators', 'pilot', 'tank'] },
      { kind: 'contact', id: 'tail skid', at: [-5.8, -0.1, 0], k: 90000, c: 5000, travel: 0.2, grip: 0.5, limit: 50000, breaks: ['cables', 'fin 3'] },
      { kind: 'contact', id: 'canopy', at: [-1, 0.75, 0], k: 150000, c: 9000, travel: 0.2, grip: 0.5, limit: 60000, breaks: ['pilot', 'fin 3'] },
      { kind: 'contact', id: 'tip skid R', at: [-0.1, 0.0, 4.9], k: 60000, c: 4000, travel: 0.2, grip: 0.5, limit: 25000, breaks: ['wing R8', 'wing R6'] },
      { kind: 'contact', id: 'tip skid L', at: [-0.1, 0.0, -4.9], k: 60000, c: 4000, travel: 0.2, grip: 0.5, limit: 25000, breaks: ['wing L8', 'wing L6'] },
    ],
  };
}
