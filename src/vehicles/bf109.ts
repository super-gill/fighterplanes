/**
 * Messerschmitt Bf 109 G-6 as W.Nr. 16 476 in May 1943: DB 605 A, 3.0 m VDM airscrew, fixed tail wheel, no gun pods, 3,100 kg full.
 * Lever at 1 is 1.3 ata and 2,600 rpm, as in its trials (checks/trials/bf109g6.ts); 1.1 is 1.42 ata and 2,800 rpm, cleared later that year.
 * Same conventions as spitfire.ts. Places are measured off a drawing; the split of weights is an estimate that puts the balance at 18 to 26% chord
 * (21 to 25% is quoted for the G).
 * The automatic slats are a higher stalling angle on the strips behind them, and on the short tip outside them, which the tip flow keeps attached.
 */
import type { Blueprint, Build, Section } from '../sim/parts';
import { DEG, HP, strip, wing } from './shape';
import { belt131, belt151, blood, box, built, CORE, CRASH, crew, DURAL, ENGINE, FLESH, FUEL, GLASS, needs, pilot, plate, pours } from './materials';

const root: Section = { slope: 5.85, zero: -1.8 * DEG, stall: 18.5 * DEG, stallNeg: 13 * DEG, soft: 2 * DEG, cd0: 0.0078, cdLift: 0.016, cm: -0.035, mach: 0.7, machLift: 0.16 };
const slat: Section = { ...root, stall: 20.5 * DEG, soft: 1.6 * DEG, mach: 0.73 };
const plain: Section = { slope: 5.7, zero: 0, stall: 14 * DEG, stallNeg: 14 * DEG, soft: 1.2 * DEG, cd0: 0.008, cdLift: 0.008, cm: 0, mach: 0.77, machLift: 0.15 };
const blade: Section = { slope: 5.8, zero: -3.2 * DEG, stall: 18 * DEG, stallNeg: 11 * DEG, soft: 2.5 * DEG, cd0: 0.02, cdLift: 0.013, cm: 0, mach: 0.87, machLift: 0.14 };

/**
 * How it is built. Wing: a single I spar further back than usual, near 45% of the chord, with the skin in front of it as a closed tube that carries the twist.
 * A German report says the skin takes a good share of the bending, so that a hit on the flange matters less (quoted). Flange size, skin thickness (0.8 to 1.2 mm) and the shares are estimates.
 */
const wingBuild: Build = { thick: 0.125, skin: 1.0 * DURAL, web: 0.45, wide: 0.06, deep: 0.025, share: 0.68, down: 0.46, yields: 0.8 };
const tailBuild: Build = { thick: 0.1, skin: 0.6 * DURAL, web: 0.4, wide: 0.03, deep: 0.02, share: 0.6, down: 1, yields: 0.8 };
/** Speed, m/s at sea level density, where the ailerons start to shake themselves off: 790 km/h, War Thunder's for this aircraft. The order of August 1942 stops at 750; ailerons of an F gave trouble from 850 true (quoted). */
const SHAKES = 790 / 3.6;
/**
 * How far an aileron goes each way, degrees: the one going up goes twice as far as the one going down, whichever way it rolls. DVL trial of an F-2, quoted.
 * Their effect and `twistQ`, the wind pressure at which the wing twists it all away, are fitted to the roll in that trial from 200 to 800 km/h (checks/trials/bf109g6.ts).
 */
const AILERON = { up: 22 + 40 / 60, down: 11 + 20 / 60 };
/** Breaking loads for twist and for the tail, N m. Estimates */
const WRING = 55000, REAR = 85000, TAIL = 10000;

export function bf109(fuel = 0.6): Blueprint {
  const gear = 0.5934;
  return {
    name: 'Bf 109 G-6', spread: built, takes: CRASH,
    shafts: [{ id: 'crank', inertia: 17 }],
    stores: [{ id: 'fuel', amount: 304 * fuel, unitMass: 1 }, { id: '20 mm', amount: 200, unitMass: 0.2 }, { id: '13 mm', amount: 600, unitMass: 0.076 }],
    actuators: [
      { id: 'elevator', input: 'pitch', rate: 3.2, holdQ: 7000, via: 'elevator rods', hand: "pilot's right arm" }, { id: 'ailerons', input: 'roll', rate: 3.6, holdQ: 9000, hand: "pilot's right arm" },
      { id: 'rudder', input: 'yaw', rate: 3, holdQ: 4800, via: 'rudder cables', hand: "pilot's legs" },
      { id: 'vents', input: 'vents', rate: 0.2, warm: { motor: 'engine', opens: 115, shuts: 90, even: true }, by: ['hydraulics'], without: 'hold' }, { id: 'flaps', input: 'flaps', rate: 0.12, maxQ: 4300, hand: "pilot's left arm" },
      // the wheels drop by their own weight once unlocked, so they still come down without oil. Torn off at 1.45 times the speed they are cleared for, an estimate
      { id: 'gear', input: 'gear', rate: 0.16, by: ['hydraulics'], without: 'out', tears: { q: 12900, parts: ['wheel R', 'wheel L'] } }, { id: 'brake R', input: 'brakeR', rate: 5 }, { id: 'brake L', input: 'brakeL', rate: 5 },
    ],
    // What runs on what (manual of the closely related K-4, quoted): oil pressure works the wheels and the radiator flaps; the landing flaps are wound by hand; the brakes have cylinders of their own on the pedals.
    // The blades are turned by an electric motor and the guns are fired by current, so without it the blades stay where they are and the guns fall silent. There is no compressed air to lose.
    supplies: [
      { id: 'fuel', store: 'fuel', full: 304, least: 0, leak: 0.75 * pours(3000, 0.75), burns: true, through: [{ part: 'fuel tank' }, { part: 'fuel tank under the seat' }] },
      // two wing radiators, each with a valve to shut it off. The parts list of the G shows the valves (quoted); how many aircraft had them in spring 1943 is not known
      { id: 'coolant', full: 70, least: 0.2, leak: pours(120000), through: [{ part: 'radiator R', cools: 0.5, valve: true }, { part: 'radiator L', cools: 0.5, valve: true }, { part: 'coolant header tank R' }, { part: 'coolant header tank L' }, { part: 'coolant pipe R', valve: true }, { part: 'coolant pipe L', valve: true }, { part: 'engine', share: 0.15 }] },
      { id: 'oil', full: 38.6, least: 0.12, leak: 0.7 * pours(60000, 0.88), burns: true, through: [{ part: 'oil tank' }, { part: 'oil cooler' }, { part: 'engine', share: 0.1 }] },
      { id: 'hydraulics', full: 6, least: 0.3, leak: pours(40000, 0.88), through: [{ part: 'hydraulic pump' }, { part: 'hydraulic pipes' }] },
      // seconds it lasts: 24 V, 7.5 Ah, about 400 W in use (the use is an estimate)
      { id: 'current', full: 1600, least: 0, leak: 10, through: [{ part: 'battery' }], drain: 1, made: { motor: 'engine', by: 'generator', rate: 4, direct: true } },
      blood,
    ],
    crew: pilot, needs: needs('elevator rods'),
    parts: [
      { kind: 'lump', id: 'body', at: [-1.6, -0.1, 0], mass: 411, size: [6.0, 1.0, 0.7], drag: [0.212, 4.6, 4.2], volume: 2.7, skin: 1.0 * DURAL, zone: { at: [-0.95, 0.02, 0], size: [2.5, 1.1, 0.76] } },
      { kind: 'lump', id: 'radiators', at: [-0.7, -0.45, 0], mass: 80, size: [0.8, 0.25, 2.4], drag: [0.075, 0, 0], dragOn: { on: 'vents', area: 0.17 } },
      { kind: 'motor', id: 'engine', at: [1.5, 0, 0], mass: 840, size: [1.9, 0.75, 0.65], hp: 130, stays: true, dense: ENGINE, zone: { at: [1.15, 0.0, 0], size: [1.5, 0.65, 0.6] }, shaft: 'crank', gear: 1 / gear, rated: 293.2,
        power: [[[15000, 360 * HP], [26500, 690 * HP], [50500, 1388 * HP], [79500, 1465 * HP], [101325, 1455 * HP], [120000, 1400 * HP]]],
        ram: 1, lever: [[0, 0], [0.3, 0.16], [0.6, 0.45], [1, 0.899], [1.1, 1]], throttle: 'throttle', ignition: 'ignition', fuel: 'fuel', burn: 8.6e-8, jet: 5.2e-4,
        // injected straight into the cylinders, so no float chamber to empty. Fuel: about 10 s, second hand; oil and coolant times are estimates. Blade angle is moved electrically, so it does not hang on the oil
        feeds: [{ id: 'tank outlet', what: 'fuel', below: 0.1, lasts: 10, back: 1 }, { id: 'oil pump inlet', what: 'oil', below: 0.1, lasts: 10, back: 2, wear: 0.006 }, { id: 'header tank outlet', what: 'coolant', below: 0.1, lasts: 20, back: 2 }],
        // 1.42 ata for 3 minutes at most, by the order of 28 May 1943. No dive limit in rpm was found: 3,000 is an estimate, as are the rest needed and the wear
        ratings: [{ by: 'power', above: 1350 * HP, for: 180, rest: 600, wear: 0.0005 }, { by: 'speed', above: 3000 * 0.10472, for: 0.5, rest: 5, wear: 0.01 }],
        heat: { cap: 125000, make: 0.52, lose: 1300, wind: 37, limit: 125, vent: { on: 'vents', gain: 0.6 } } },
      { kind: 'rotor', id: 'airscrew', at: [2.14, 0, 0], mass: 185, size: [0.4, 0.7, 0.7], hp: 90, parent: 'engine', shaft: 'crank', spin: 1, radius: 1.5, blades: 3,
        blade: [[0.28, 0.24, 19 * DEG], [0.45, 0.32, 11 * DEG], [0.6, 0.345, 4.2 * DEG], [0.75, 0.325, -2 * DEG], [0.88, 0.265, -6 * DEG], [0.96, 0.17, -8 * DEG]],
        section: blade, pitch: [23 * DEG, 65 * DEG], pitchRate: 0.3, cruise: 0.64, governor: [[0, 1500 * gear * 0.10472], [0.5, 2100 * gear * 0.10472], [1, 2600 * gear * 0.10472], [1.1, 2800 * gear * 0.10472]], lever: 'throttle', by: 'current' },
      { kind: 'lump', id: 'cowling and oil', at: [1.4, 0, 0], mass: 120, size: [1.6, 0.8, 0.8], skin: 1.0 * DURAL, zone: { at: [1.15, 0, 0], size: [1.7, 1.0, 0.76] } },
      { kind: 'lump', id: 'tank', at: [-1.45, -0.2, 0], mass: 40, size: [0.9, 0.6, 0.6], store: 'fuel' },
      { kind: 'lump', id: 'pilot', at: [-1.05, 0.25, 0], mass: 95, size: [0.45, 0.95, 0.5], hp: 14, stays: true, dense: FLESH, brain: true, zone: { at: [-1.14, 0.23, 0], size: [0.24, 0.55, 0.36] } },
      { kind: 'lump', id: 'armour and radio', at: [-2.4, 0, 0], mass: 120, size: [0.8, 0.7, 0.5] },
      // the body behind the seat: two half shells of thin sheet riveted together, carrying the tail. Strength as for the Spitfire, an estimate
      { kind: 'lump', id: 'rear body', at: [-3.2, 0.05, 0], mass: 25, size: [2.2, 0.35, 0.3], hp: 100, strength: REAR, skin: 0.8 * DURAL, zone: { at: [-3.75, 0.25, 0], size: [3.1, 0.7, 0.45] } },
      { kind: 'lump', id: 'cannon ammo', at: [-0.1, -0.35, 0], mass: 15, size: [0.4, 0.2, 1], store: '20 mm' },
      { kind: 'lump', id: 'mg ammo', at: [0.3, -0.2, 0], mass: 20, size: [0.4, 0.2, 0.5], store: '13 mm' },
      { kind: 'lump', id: 'wheels', at: [0.1, -0.75, 0], mass: 185, size: [0.6, 0.3, 3], dragOn: { on: 'gear', area: 0.42 } },
      // ---- what a hit can find. Places are read off drawings where they show, otherwise put where the real one is said to be: good to 10 or 20 cm
      // one L shaped tank behind and under the seat (published). A wartime report on captured Gs says it was mostly not self sealing, though one was: here it closes rifle holes only
      box('fuel tank', [-1.78, -0.02, 0], [0.42, 0.8, 0.6], { hp: 45, dense: FUEL, skin: 1 * DURAL, seals: 60, holds: { store: 'fuel', from: 0.3, to: 1 } }),
      box('fuel tank under the seat', [-1.2, -0.36, 0], [0.75, 0.24, 0.6], { hp: 45, dense: FUEL, skin: 1 * DURAL, seals: 60, holds: { store: 'fuel', from: 0, to: 0.3 } }),
      box('oil tank', [1.88, 0.05, 0], [0.16, 0.55, 0.55], { hp: 20, skin: 1 * DURAL }), // 38.6 litres, a ring behind the airscrew (quoted)
      box('oil cooler', [0.85, -0.5, 0], [0.5, 0.18, 0.46], { hp: 30, dense: CORE }),
      box('hydraulic pump', [0.5, -0.2, 0.25], [0.14, 0.14, 0.14], { hp: 6 }), box('hydraulic pipes', [-0.3, -0.42, 0], [0.05, 0.04, 1.8], { hp: 4 }),
      box('generator', [0.6, 0.15, -0.25], [0.25, 0.15, 0.15], { hp: 8 }), box('battery', [-2.55, 0.0, 0], [0.25, 0.2, 0.25], { hp: 8 }),
      box('elevator rods', [-3.7, 0.15, 0.06], [4.2, 0.035, 0.035], { hp: 6 }), box('rudder cables', [-3.7, 0.12, -0.08], [4.2, 0.02, 0.02], { hp: 3 }),
      ...([1, -1] as const).flatMap((s) => [box(`radiator ${s > 0 ? 'R' : 'L'}`, [-0.75, -0.42, s * 0.86], [0.45, 0.16, 0.62], { hp: 45, dense: CORE, parent: `wing ${s > 0 ? 'R' : 'L'}2` }), box(`coolant pipe ${s > 0 ? 'R' : 'L'}`, [0.0, -0.4, s * 0.4], [1.2, 0.05, 0.05], { hp: 5 }),
        box(`coolant header tank ${s > 0 ? 'R' : 'L'}`, [1.45, 0.12, s * 0.31], [0.4, 0.2, 0.08], { hp: 12 }), box(`aileron rods ${s > 0 ? 'R' : 'L'}`, [-0.6, -0.2, s * 1.9], [0.035, 0.035, 2.6], { hp: 5, parent: `wing ${s > 0 ? 'R' : 'L'}1` })]),
      box('20 mm box', [-0.1, -0.25, -1.45], [0.4, 0.14, 1.0], { hp: 18, parent: 'wing L3' }), // the belt for the cannon in the nose lies in the left wing (general knowledge)
      box('13 mm box R', [0.1, 0.0, 0.2], [0.3, 0.3, 0.12], { hp: 14 }), box('13 mm box L', [0.1, 0.0, -0.2], [0.3, 0.3, 0.12], { hp: 14 }),
      ...crew(-1.14, -0.03),
      // ---- armour of a G captured in 1943 (published): 8 mm behind the back, 10 mm behind the head fixed to the hood, a stack of dural sheets 19 mm thick behind the tank. Windscreen 60 mm of glass
      plate('back armour', [-1.42, 0.12, 0], [0.008, 0.62, 0.5], 8), plate('head armour', [-1.43, 0.64, 0], [0.01, 0.34, 0.3], 10), plate('tank armour', [-2.06, 0.0, 0], [0.019, 0.85, 0.64], 19, DURAL),
      plate('armoured windscreen', [-0.47, 0.74, 0], [0.06, 0.24, 0.3], 60, GLASS),
      ...wing({
        name: 'wing', root: [0, -0.42, 0], half: 4.96, strips: 8, area: 16.05, chord: (t) => (t < 0.85 ? 2.285 - 1.277 * t : 1.2 * ((1 - t) / 0.15) ** 0.2), twist: () => 1.7 * DEG,
        dihedral: 6.5 * DEG, section: (t) => (t < 0.5 ? root : slat), mass: 430, hp: 140, strength: 345000, wring: WRING, build: wingBuild,
        hinges: (t, side) => [
          ...(t > 0.5 && t < 0.88 ? [{ on: 'ailerons', up: (side > 0 ? -AILERON.up : AILERON.down) * DEG, down: (side > 0 ? AILERON.down : -AILERON.up) * DEG, tau: 0.4, stallGain: 0.4, drag: 0.012, cm: -0.55, twistQ: 26000, via: `aileron rods ${side > 0 ? 'R' : 'L'}`, flutter: SHAKES }] : []),
          ...(t > 0.1 && t < 0.5 ? [{ on: 'flaps', up: 40 * DEG, down: 0, tau: 0.45, stallGain: 0.55, drag: 0.075, cm: -0.25 }] : [])],
      }),
      ...wing({
        name: 'tailplane', root: [-5.37, 0.8, 0], half: 1.5, strips: 3, area: 2.42, chord: (t) => 0.97 - 0.26 * t, twist: () => 0.3 * DEG, dihedral: 0, section: () => plain,
        hinges: () => [{ on: 'elevator', up: -28 * DEG, down: 24 * DEG, tau: 0.56, stallGain: 0.5, drag: 0.03, cm: -0.6, flutter: SHAKES * 1.05 }], mass: 38, hp: 65, parent: 'rear body', strength: TAIL, build: tailBuild,
      }),
      ...[0, 1, 2].map((k) => strip({
        id: `fin ${k + 1}`, group: 'fin', at: [[-6.01, -5.37, -5.55][k], 0.42 + 0.43 * k, 0], span: 0.43, chord: [0.65, 1.4, 0.87][k], incidence: 0, up: [0, 0, 1], section: plain, mass: 10, hp: 65, parent: k ? `fin ${k}` : 'rear body', build: tailBuild,
        hinges: [{ on: 'rudder', up: -28 * DEG, down: 28 * DEG, tau: 0.55, stallGain: 0.5, drag: 0.03, cm: -0.6, flutter: SHAKES * 1.05 }],
      })),
      { kind: 'launcher', id: 'MG 151/20', at: [2.52, 0, 0], mass: 42, hp: 25, stays: true, zone: { at: [0.1, -0.05, 0], size: [1.4, 0.16, 0.16] }, by: ['current'], box: '20 mm box', trigger: 'cannon', store: '20 mm', speed: 760, rate: 12, dir: [1, 0.009, 0], scatter: 0.001, belt: belt151 },
      ...([1, -1] as const).map((s) => ({ kind: 'launcher' as const, id: s > 0 ? 'MG 131 R' : 'MG 131 L', at: [0.77, 0.51, s * 0.13] as [number, number, number], mass: 17, hp: 15, stays: true, zone: { at: [0.3, 0.42, s * 0.14] as [number, number, number], size: [0.9, 0.12, 0.1] as [number, number, number] }, by: ['current'], box: s > 0 ? '13 mm box R' : '13 mm box L', trigger: 'guns', store: '13 mm', speed: 730, rate: 13,
        dir: [1, 0.009, 0] as [number, number, number], scatter: 0.0012, belt: belt131 })),
      ...([1, -1] as const).map((s) => ({ kind: 'contact' as const, id: s > 0 ? 'wheel R' : 'wheel L', at: [0.43, -1.67, s * 1.03] as [number, number, number], k: 115000, c: 8500, travel: 0.25, grip: 0.75, roll: 0.025,
        brake: { on: s > 0 ? 'brake R' : 'brake L', grip: 0.4 }, out: 'gear', hp: 55, limit: 76000, breaks: [s > 0 ? 'wheel R' : 'wheel L', s > 0 ? 'wing R1' : 'wing L1'] })),
      { kind: 'contact', id: 'tail wheel', parent: 'rear body', at: [-5.54, -0.25, 0], k: 50000, c: 3000, travel: 0.2, grip: 0.7, roll: 0.03, castor: true, limit: 45000, breaks: ['rear body'] },
      { kind: 'contact', id: 'nose skid', at: [2.5, -0.75, 0], k: 160000, c: 9000, travel: 0.2, grip: 0.5, limit: 70000, breaks: ['airscrew', 'engine', 'pilot'] },
      { kind: 'contact', id: 'belly', at: [-0.4, -0.85, 0], k: 220000, c: 16000, travel: 0.2, grip: 0.45, limit: 150000, breaks: ['radiator R', 'radiator L', 'oil cooler', 'pilot', 'fuel tank under the seat'] },
      { kind: 'contact', id: 'tail skid', parent: 'rear body', at: [-6.4, 0.2, 0], k: 90000, c: 5000, travel: 0.2, grip: 0.5, limit: 50000, breaks: ['rear body', 'fin 3'] },
      { kind: 'contact', id: 'canopy', at: [-1, 0.75, 0], k: 150000, c: 9000, travel: 0.2, grip: 0.5, limit: 60000, breaks: ['pilot', 'fin 3'] },
      { kind: 'contact', id: 'tip skid R', parent: 'wing R8', at: [-0.1, 0.0, 4.9], k: 60000, c: 4000, travel: 0.2, grip: 0.5, limit: 25000, breaks: ['wing R8', 'wing R6'] },
      { kind: 'contact', id: 'tip skid L', parent: 'wing L8', at: [-0.1, 0.0, -4.9], k: 60000, c: 4000, travel: 0.2, grip: 0.5, limit: 25000, breaks: ['wing L8', 'wing L6'] },
    ],
  };
}
