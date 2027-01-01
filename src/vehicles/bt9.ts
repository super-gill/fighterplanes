/**
 * The low wing trainer with a fixed undercarriage that NACA spun in 1940 (Technical Note 769, Seidman and McAvoy), to hold the engine's stalls and spins against a real aircraft.
 * The report calls it only a service type lent by the Army Air Corps; span, wing area and shape are those of the North American BT-9, forerunner of the Harvard and Texan.
 * It is there to check src/sim, not to be flown in the game: it has no systems, cannot be damaged in detail and is not drawn.
 *
 * Origin as in spitfire.ts: thrust line, level with the wing's quarter chord in the middle. m, kg.
 * Measured (TN 769): weight, balance, moments of inertia about all three axes, areas, control travel, span, dihedral, chords, tail sizes.
 * Read off the report's own three view drawing, good to about 3 cm: outline of wing and tail, place of everything along the body.
 * Published elsewhere: 400 hp at 2,200 rpm, 170 mph at sea level. Sections NACA 2215 to 4412 are those quoted for its successor the BT-14, taken to be the same here.
 * Estimated: incidence, airscrew, drag split, what the weight is made of (the parts below are placed so that the total matches what was measured).
 */
import type { Blueprint, Section } from '../sim/parts';
import type { V3 } from '../sim/math';
import { DEG, HP, strip, wing } from './shape';
import { CRASH, DURAL } from './materials';

/** NACA 2215 and 4412 in the variable density tunnel's successors at a few million Reynolds number: about 1.5 and 1.55 at most, letting go gently */
const root: Section = { slope: 6, zero: -2 * DEG, stall: 16.5 * DEG, stallNeg: 13 * DEG, soft: 2 * DEG, cd0: 0.0095, cdLift: 0.014, cm: -0.045, mach: 0.68, machLift: 0.16 };
const tip: Section = { ...root, zero: -4 * DEG, stall: 17.5 * DEG, cd0: 0.009, cm: -0.09 };
const plain: Section = { slope: 5.7, zero: 0, stall: 14 * DEG, stallNeg: 14 * DEG, soft: 1.2 * DEG, cd0: 0.01, cdLift: 0.008, cm: 0, mach: 0.77, machLift: 0.15 };
const blade: Section = { slope: 5.8, zero: -4.6 * DEG, stall: 14.8 * DEG, stallNeg: 11 * DEG, soft: 7 * DEG, cd0: 0.02, cdLift: 0.03, cm: 0, mach: 0.86, machLift: 0.14, stallMach: [0.12, 0.3] };
const build = { thick: 0.13, skin: 0.6 * DURAL, web: 0.32, wide: 0.05, deep: 0.03, share: 0.7, down: 0.56, yields: 0.8 }, RPM = 0.10472, HALF = 6.4;
/** the middle has one chord, then the front edge runs back while the rear edge stays straight, to a round tip */
const chord = (t: number) => { const y = t * HALF, c = y < 1.31 ? 2.29 : 2.29 - 1.04 * (y - 1.31) / 4.61; return y < 5.92 ? c : 1.25 * Math.sqrt(Math.max(0, 1 - ((y - 5.92) / 0.48) ** 2)); };
/** tailplane and elevator ahead of and behind the hinge line, m, with how far out */
const ahead = (t: number) => Math.max(0.04, 0.94 - 0.71 * t), behind = (t: number) => 0.6 * Math.sqrt(Math.max(0, 1 - t ** 3.2)), HINGE = -5.35;

export function bt9(): Blueprint {
  return {
    name: 'BT-9', takes: CRASH, shafts: [{ id: 'crank', inertia: 9 }], stores: [{ id: 'fuel', amount: 150, unitMass: 1 }],
    actuators: [
      // what a pilot can hold was measured only for the rudder, 190 to 250 lb in recoveries, and that was enough for all of it; all are taken to go as far as they are pushed at the speeds of a spin
      { id: 'elevator', input: 'pitch', rate: 4, holdQ: 5000 }, { id: 'ailerons', input: 'roll', rate: 4, holdQ: 5000 }, { id: 'rudder', input: 'yaw', rate: 3.5, holdQ: 5000 },
    ],
    parts: [
      { kind: 'motor', id: 'engine', at: [1.3, 0, 0], mass: 300, size: [0.9, 1.1, 1.1], shaft: 'crank', gear: 1, rated: 2200 * RPM,
        power: [[[50000, 190 * HP], [75000, 290 * HP], [101325, 400 * HP], [120000, 440 * HP]]], ram: 0.5, lever: [[0, 0], [0.3, 0.16], [0.6, 0.46], [1, 1]], throttle: 'throttle', ignition: 'ignition', fuel: 'fuel', burn: 9.5e-8, jet: 1e-4,
        feeds: [{ id: 'float chamber', what: 'fuel', below: 0.1, lasts: 0.5, back: 2 }], heat: { cap: 90000, make: 0.42, lose: 300, wind: 14, limit: 260 } },
      { kind: 'rotor', id: 'airscrew', at: [1.95, 0, 0], mass: 75, size: [0.3, 0.7, 0.7], shaft: 'crank', spin: 1, radius: 1.37, blades: 2,
        blade: [[0.28, 0.16, 24 * DEG], [0.45, 0.2, 14 * DEG], [0.6, 0.2, 7 * DEG], [0.75, 0.18, 1 * DEG], [0.88, 0.145, -3 * DEG], [0.96, 0.1, -5 * DEG]],
        section: blade, pitch: [14 * DEG, 32 * DEG], pitchRate: 0.2, cruise: 0.6, governor: [[0, 900 * RPM], [0.5, 1800 * RPM], [1, 2200 * RPM]], lever: 'throttle' },
      // 7.24 m from the cowling to the sternpost, 1.15 m wide at most; drag across it as for the other bodies here
      { kind: 'lump', id: 'body', at: [-1.75, 0.02, 0], mass: 250, size: [7.2, 1.15, 0.95], drag: [0.3, 6.6, 5.6], volume: 5.4 },
      { kind: 'lump', id: 'canopy', at: [-1.7, 0.85, 0], mass: 12, size: [2.9, 0.45, 0.65], drag: [0.03, 0.9, 0] },
      ...([1, -1] as const).map((s) => ({ kind: 'lump' as const, id: `wheel leg ${s > 0 ? 'R' : 'L'}`, at: [0.15, -1.35, s * 1.21] as V3, mass: 48, size: [0.5, 1, 0.25] as V3, drag: [0.13, 0.45, 0.2] as V3 })),
      { kind: 'lump', id: 'front seat', at: [-0.5, 0.35, 0], mass: 100, size: [0.5, 0.95, 0.5], brain: true }, { kind: 'lump', id: 'rear seat', at: [-1.9, 0.35, 0], mass: 100, size: [0.5, 0.95, 0.5] },
      { kind: 'lump', id: 'tanks', at: [-0.1, -0.55, 0], mass: 20, size: [0.9, 0.25, 2.2], store: 'fuel' },
      // everything else, as one box of the weight, place and size that bring the whole to what was measured
      { kind: 'lump', id: 'the rest', at: REST.at, mass: REST.mass, size: REST.size },
      ...wing({
        name: 'wing', root: [0, -0.63, 0], half: HALF, strips: 8, area: 23.07, chord, twist: () => 2 * DEG, sweep: (t) => -1.7175 + 0.75 * chord(t), dihedral: 5 * DEG, flat: 1.31, section: (t) => (t < 0.5 ? root : tip), mass: 205 /* spread by area; what is more than that in the middle is in `the rest` */, hp: 100, build,
        hinges: (t, s) => { // ailerons from 3.55 to 5.83 m out, 29% of the chord
          const ail = t > 0.875 ? 0.29 : t > 0.625 ? 1 : t > 0.5 ? 0.56 : 0;
          return ail ? [{ on: 'ailerons', up: (s > 0 ? -29 : 16) * DEG, down: (s > 0 ? 13 : -32) * DEG, tau: 0.48 * ail, stallGain: 0.4, drag: 0.012 * ail, cm: -0.5 * ail }] : [];
        },
      }),
      ...wing({
        name: 'tailplane', root: [HINGE, 0.42, 0], half: 1.984, strips: 4, area: 3.772, chord: (t) => ahead(t) + behind(t), sweep: (t) => ahead(t) - 0.25 * (ahead(t) + behind(t)), twist: () => 0, dihedral: 0, section: () => plain, mass: 40, hp: 50, build,
        hinges: () => [{ on: 'elevator', up: -26.5 * DEG, down: 22.7 * DEG, tau: 0.64, stallGain: 0.5, drag: 0.03, cm: -0.55 }],
      }),
      // The rudder goes down past the tailplane to the bottom of the body: there it is all there is, with the body ahead of it
      ...([[0.03, 0.7, 0], [0.51, 0.79, 0.32], [0.99, 0.74, 0.645], [1.475, 0.47, 0.16]] as const).map(([y, back, front], k) => strip({
        id: `fin ${k + 1}`, group: 'fin', at: [HINGE + front - 0.25 * (front + back), y, 0], span: 0.48, chord: front + back, up: [0, 0, 1], section: plain, mass: 5, hp: 50, build,
        hinges: [{ on: 'rudder', up: -34.5 * DEG, down: 35.5 * DEG, tau: [0.95, 0.84, 0.7, 0.86][k], stallGain: 0.5, drag: 0.03, cm: -0.6 }],
      })),
      ...([1, -1] as const).map((s) => ({ kind: 'contact' as const, id: `wheel ${s > 0 ? 'R' : 'L'}`, at: [0.35, -1.95, s * 1.21] as V3, k: 70000, c: 6000, travel: 0.25, grip: 0.75, roll: 0.025 })),
      { kind: 'contact', id: 'tail wheel', at: [-5.2, -0.5, 0], k: 30000, c: 2000, travel: 0.2, grip: 0.7, roll: 0.03, castor: true },
    ],
  };
}
const REST: { mass: number; at: V3; size: V3 } = { mass: 600.6, at: [-0.038, -0.434, 0], size: [2.19, 0.01, 2.73] };
