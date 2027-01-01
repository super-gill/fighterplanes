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
import type { Blueprint, Build, Section } from '../sim/parts';
import { DEG, HP, strip, wing } from './shape';
import { belt303, beltHispano, blood, box, built, CORE, CRASH, crew, DURAL, ENGINE, FLESH, FUEL, GLASS, needs, pilot, plate, pours, STEEL } from './materials';

/**
 * How the stall spreads, from NACA's tests of a Va with tufts on the wing (L-353, 1942, figures 8 to 19): it starts beside the body and grows out to about the
 * inner end of the ailerons, and the far tips go too, but the flow ahead of the ailerons stayed on with the gun ports covered, even with nearly full up elevator
 * in a glide. That is why it shakes long before it drops a wing, and why lift stays about level past the stall. Ours has covered ports: what opening them did
 * (a roll to the right past 10 degrees of up elevator) is not modelled. The angles are fitted to that and to the highest lift in the same report.
 */
const root: Section = { slope: 5.9, zero: -2 * DEG, stall: 15.3 * DEG, stallNeg: 13 * DEG, soft: 2 * DEG, cd0: 0.0072, cdLift: 0.016, cm: -0.045, mach: 0.74, machLift: 0.16 };
const outer: Section = { ...root, stall: 19 * DEG, soft: 1.5 * DEG, stallNeg: 12 * DEG, cd0: 0.0068, mach: 0.79 };
const tip: Section = { ...outer, stall: 17 * DEG };
const plain: Section = { slope: 5.7, zero: 0, stall: 14 * DEG, stallNeg: 14 * DEG, soft: 1.2 * DEG, cd0: 0.0075, cdLift: 0.008, cm: 0, mach: 0.78, machLift: 0.15 };
const blade: Section = { slope: 5.8, zero: -3.2 * DEG, stall: 18 * DEG, stallNeg: 11 * DEG, soft: 2.5 * DEG, cd0: 0.02, cdLift: 0.013, cm: 0, mach: 0.84, machLift: 0.14 };

/**
 * How it is built. Wing: one main spar a quarter of the way back, its two booms each five square tubes one inside the other, with a thick skinned nose
 * that makes a D shaped box and carries most of the load (published). Tube size, skin thickness (about 1.6 mm in front, 0.8 behind) and the split of the load are estimates.
 * The failing load the other way up is half: War Thunder's -5 g against 10.
 */
const wingBuild: Build = { thick: 0.125, skin: 1.1 * DURAL, web: 0.25, wide: 0.045, deep: 0.045, share: 0.8, down: 0.5, yields: 0.8 };
/** two light spars; 0.6 mm skins; the elevators and rudder behind them are fabric */
const tailBuild: Build = { thick: 0.1, skin: 0.6 * DURAL, web: 0.35, wide: 0.03, deep: 0.02, share: 0.6, down: 1, yields: 0.8 };
const side = (s: 1 | -1) => (s > 0 ? 'R' : 'L');

const gun = (side: 1 | -1, z: number, i: number) => ({
  kind: 'launcher' as const, id: `.303 ${side > 0 ? 'R' : 'L'}${i}`, at: [0.55, -0.57 + 0.1 * z / 2, side * z] as [number, number, number], mass: 10, hp: 12, stays: true, zone: { at: [-0.1, -0.68 + 0.105 * (z - 0.79), side * z] as [number, number, number], size: [1.1, 0.1, 0.08] as [number, number, number] }, parent: `wing ${side > 0 ? 'R' : 'L'}${i + 4}`, by: ['air'], box: `.303 box ${side > 0 ? 'R' : 'L'}`, trigger: 'guns', store: `.303 ${side > 0 ? 'R' : 'L'}`,
  speed: 744, rate: 19, dir: [1, 0.0105, -side * z / 300] as [number, number, number], scatter: 0.0014, belt: belt303,
});
const cannon = (side: 1 | -1) => ({
  kind: 'launcher' as const, id: `20 mm ${side > 0 ? 'R' : 'L'}`, at: [1.1, -0.53, side * 1.95] as [number, number, number], mass: 50, size: [2, 0.15, 0.15] as [number, number, number], hp: 25, stays: true, parent: `wing ${side > 0 ? 'R' : 'L'}3`, by: ['air'], box: `20 mm box ${side > 0 ? 'R' : 'L'}`, trigger: 'cannon', store: `20 mm ${side > 0 ? 'R' : 'L'}`,
  speed: 860, rate: 10, dir: [1, 0.0085, -side * 1.95 / 300] as [number, number, number], scatter: 0.0011, belt: beltHispano,
});

/** Speed, m/s at sea level density, where the ailerons start to shake themselves off: 774 km/h, War Thunder's for this aircraft. The Pilot's Notes stop at 724. */
const SHAKES = 774 / 3.6;
/** How far an aileron goes each way, degrees: one up, the other down, whichever way it rolls. NACA measured about 45 in all on a Va, the same both ways (L-334, figure 26) */
const AILERON = { up: 24, down: 21 };
/** Breaking loads for twist and for the tail, N m. Estimates, see `rear body` */
const WRING = 100000, REAR = 115000, TAIL = 14000;

export function spitfire(fuel = 0.6): Blueprint {
  const gear = 0.477;
  return {
    name: 'Spitfire LF Mk IX', spread: built, takes: CRASH,
    shafts: [{ id: 'crank', inertia: 19 }],
    stores: [{ id: 'fuel', amount: 274 * fuel, unitMass: 1 }, ...(['R', 'L'] as const).flatMap((s) => [{ id: `20 mm ${s}`, label: '20 mm', amount: 120, unitMass: 0.26 }, { id: `.303 ${s}`, label: '.303', amount: 700, unitMass: 0.025 }])],
    actuators: [
      { id: 'elevator', input: 'pitch', rate: 3.5, holdQ: 9000, via: 'elevator cables', hand: "pilot's right arm" }, { id: 'ailerons', input: 'roll', rate: 4, holdQ: 5600, hand: "pilot's right arm" },
      { id: 'rudder', input: 'yaw', rate: 3, holdQ: 5500, via: 'rudder cables', hand: "pilot's legs" },
      { id: 'flaps', input: 'flaps', rate: 0.6, maxQ: 3600, by: ['air'], without: 'in' }, { id: 'vents', input: 'vents', rate: 0.5, warm: { motor: 'engine', opens: 115, shuts: 105 }, by: ['air', 'current'], without: 'in' },
      // pumped up and down by oil; without it a bottle of gas can still blow the wheels down, once. Torn off at 1.6 times the speed they are cleared for, an estimate
      { id: 'gear', input: 'gear', rate: 0.16, by: ['hydraulics'], without: 'out', tears: { q: 8000, parts: ['wheel R', 'wheel L'] } }, { id: 'brake R', input: 'brakeR', rate: 5, by: ['air'], without: 'in' }, { id: 'brake L', input: 'brakeL', rate: 5, by: ['air'], without: 'in' },
    ],
    // What runs on what is from the Pilot's Notes: air works the flaps, radiator flaps, blower gear, brakes and guns; engine oil pressure turns the airscrew blades; oil pumped by the engine works the wheels and nothing else.
    // Losing the current leaves the blower in low gear and the radiator flaps shut. The engine makes its own sparks and does not need it.
    supplies: [
      { id: 'fuel', store: 'fuel', full: 274, least: 0, leak: 0.72 * pours(3000, 0.72), burns: true, through: [{ part: 'upper fuel tank' }, { part: 'lower fuel tank' }] },
      { id: 'coolant', full: 64, least: 0.2, leak: pours(120000), through: [{ part: 'radiator R', cools: 0.5 }, { part: 'radiator L', cools: 0.5 }, { part: 'coolant header tank' }, { part: 'coolant pipe R' }, { part: 'coolant pipe L' }, { part: 'engine', share: 0.15 }] },
      { id: 'oil', full: 34, least: 0.12, leak: 0.7 * pours(60000, 0.88), burns: true, through: [{ part: 'oil tank' }, { part: 'oil cooler' }, { part: 'engine', share: 0.1 }] },
      { id: 'air', full: 1, least: 0.3, leak: 0.02, gas: true, through: [{ part: 'air bottles' }, { part: 'air compressor', share: 0.3 }], made: { motor: 'engine', by: 'air compressor', rate: 0.003 } },
      { id: 'hydraulics', full: 5, least: 0.3, leak: pours(40000, 0.88), through: [{ part: 'hydraulic pump' }, { part: 'hydraulic pipes' }] },
      // seconds it lasts: 12 V, 40 Ah, about 150 W in use (the use is an estimate)
      { id: 'current', full: 11500, least: 0, leak: 60, through: [{ part: 'battery' }], drain: 1, made: { motor: 'engine', by: 'generator', rate: 5, direct: true } },
      blood,
    ],
    crew: pilot, needs: needs('elevator cables'),
    parts: [
      { kind: 'lump', id: 'body', at: [-2.0, -0.12, 0], mass: 625, size: [6.4, 1.0, 0.7], drag: [0.182, 5.2, 4.6], volume: 2.0, skin: 1.0 * DURAL, zone: { at: [-1.0, -0.2, 0], size: [2.9, 1.1, 0.78] } },
      { kind: 'lump', id: 'radiators', at: [-0.7, -0.72, 0], mass: 150, size: [0.8, 0.25, 3], drag: [0.075, 0, 0], dragOn: { on: 'vents', area: 0.168 } },
      { kind: 'motor', id: 'engine', at: [1.55, -0.05, 0], mass: 760, size: [1.9, 0.75, 0.6], hp: 130, stays: true, dense: ENGINE, zone: { at: [1.35, 0.0, 0], size: [1.5, 0.6, 0.55] }, shaft: 'crank', gear: 1 / gear, rated: 314.16,
        power: [
          [[20000, 380 * HP], [54900, 1165 * HP], [60800, 1287 * HP], [67800, 1438 * HP], [73300, 1537 * HP], [82000, 1705 * HP], [101325, 1595 * HP], [120000, 1500 * HP]],
          [[15000, 420 * HP], [20500, 620 * HP], [27200, 850 * HP], [32700, 1010 * HP], [39000, 1185 * HP], [46500, 1370 * HP], [54900, 1580 * HP], [101325, 1330 * HP], [120000, 1250 * HP]]],
        change: [61900], full: 225400 /* +18 lb/sq in over 14.7 */, changeBy: ['air', 'current'], ram: 1, lever: [[0, 0], [0.3, 0.16], [0.6, 0.42], [1, 0.82], [1.1, 1]], throttle: 'throttle', ignition: 'ignition', fuel: 'fuel', burn: 9.2e-8, jet: 6e-4,
        // a pressure carburettor, so no float chamber to empty. Oil: 10 s is the P-51's limit with the same family of engine; the other times are estimates
        feeds: [{ id: 'tank outlet', what: 'fuel', below: 0.1, lasts: 15, back: 1 }, { id: 'oil pump inlet', what: 'oil', below: 0.1, lasts: 10, back: 2, wear: 0.006 }, { id: 'header tank outlet', what: 'coolant', below: 0.1, lasts: 20, back: 2 }],
        // Counted by power, because boost fades above full throttle height: BS.543 climbed to 36,000 ft at 3,000 rpm and full throttle without tiring.
        // 5 minutes at 3,000 rpm and +18 lb, 20 s at up to 3,150 rpm in a dive (counted from 3,060, as the governor wanders). The rest needed and the wear are estimates
        ratings: [{ by: 'power', above: 1450 * HP, for: 300, rest: 600, wear: 0.0005 }, { by: 'speed', above: 3060 * 0.10472, for: 20, rest: 60, wear: 0.002 }, { by: 'speed', above: 3150 * 0.10472, for: 0.5, rest: 5, wear: 0.01 }],
        heat: { cap: 125000, make: 0.52, lose: 1400, wind: 40, limit: 135, vent: { on: 'vents', gain: 0.4 } } },
      { kind: 'rotor', id: 'airscrew', at: [2.28, 0, 0], mass: 165, size: [0.4, 0.7, 0.7], hp: 90, parent: 'engine', shaft: 'crank', spin: 1, radius: 1.638, blades: 4,
        blade: [[0.28, 0.2, 19 * DEG], [0.45, 0.27, 11 * DEG], [0.6, 0.29, 4.2 * DEG], [0.75, 0.265, -2 * DEG], [0.88, 0.21, -6 * DEG], [0.96, 0.13, -8 * DEG]],
        section: blade, pitch: [23 * DEG, 63 * DEG], pitchRate: 0.35, cruise: 0.64, governor: [[0, 1800 * gear * 0.10472], [0.5, 2300 * gear * 0.10472], [1, 2850 * gear * 0.10472], [1.1, 3000 * gear * 0.10472]], lever: 'throttle', oil: { motor: 'engine', slide: 0.015 } },
      { kind: 'lump', id: 'tank', at: [0.55, 0.05, 0], mass: 55, size: [0.75, 0.75, 0.6], store: 'fuel' },
      { kind: 'lump', id: 'pilot', at: [-0.95, 0.2, 0], mass: 95, size: [0.45, 0.95, 0.5], hp: 14, stays: true, dense: FLESH, brain: true, zone: { at: [-1.5, 0.07, 0], size: [0.24, 0.55, 0.36] } },
      { kind: 'lump', id: 'armour and radio', at: [-1.95, 0, 0], mass: 188, size: [0.8, 0.7, 0.5] },
      // the body behind the seat: a shell of 0.6 to 1 mm sheet over frames and stringers, carrying the tail. Its strength is an estimate: half as much again as the hardest flying here asks of it
      { kind: 'lump', id: 'rear body', at: [-3.4, 0.05, 0], mass: 25, size: [2.4, 0.35, 0.3], hp: 110, strength: REAR, skin: 0.8 * DURAL, zone: { at: [-4.05, -0.08, 0], size: [3.2, 0.72, 0.5] } },
      ...([1, -1] as const).flatMap((s) => [{ kind: 'lump' as const, id: `20 mm rounds ${side(s)}`, at: [-0.1, -0.35, 0] as [number, number, number], mass: 10, size: [0.4, 0.2, 5] as [number, number, number], store: `20 mm ${side(s)}` }, { kind: 'lump' as const, id: `.303 rounds ${side(s)}`, at: [-0.15, -0.3, 0] as [number, number, number], mass: 10, size: [0.4, 0.2, 7] as [number, number, number], store: `.303 ${side(s)}` }]),
      { kind: 'lump', id: 'wheels', at: [-0.25, -0.75, 0], mass: 200, size: [0.6, 0.3, 3], dragOn: { on: 'gear', area: 0.42 } },
      // ---- what a hit can find. Places are read off drawings where they show, otherwise put where the real one is said to be: good to 10 or 20 cm
      box('cowling', [1.25, -0.08, 0], [2.0, 0.9, 0.72], { skin: 1.0 * DURAL }),
      // 48 gallons above, plain; 37 below, self sealing (published). The lower one drains last
      box('upper fuel tank', [-0.15, 0.1, 0], [0.75, 0.42, 0.58], { hp: 40, dense: FUEL, skin: 1 * DURAL, holds: { store: 'fuel', from: 0.44, to: 1 } }),
      box('lower fuel tank', [-0.15, -0.36, 0], [0.75, 0.42, 0.6], { hp: 45, dense: FUEL, skin: 1.5 * DURAL, seals: 140, holds: { store: 'fuel', from: 0, to: 0.44 } }),
      box('radiator R', [-0.85, -0.97, 0.85], [0.6, 0.2, 0.58], { hp: 45, dense: CORE, parent: 'wing R1' }),
      box('radiator L', [-0.85, -0.97, -0.96], [0.6, 0.2, 0.36], { hp: 45, dense: CORE, parent: 'wing L1' }),
      box('oil cooler', [-0.85, -0.97, -0.66], [0.6, 0.2, 0.22], { hp: 30, dense: CORE, parent: 'wing L1' }), // shares the left hand duct (published)
      box('coolant header tank', [2.0, 0.22, 0], [0.2, 0.2, 0.42], { hp: 14 }), // over the reduction gear (published)
      box('coolant pipe R', [-0.1, -0.68, 0.45], [1.3, 0.05, 0.05], { hp: 5 }), box('coolant pipe L', [-0.1, -0.68, -0.45], [1.3, 0.05, 0.05], { hp: 5 }),
      box('oil tank', [1.3, -0.5, 0], [0.8, 0.16, 0.45], { hp: 20, skin: 1 * DURAL }), // under the engine (published)
      box('hydraulic pump', [0.7, -0.2, 0.22], [0.14, 0.14, 0.14], { hp: 6 }), box('hydraulic pipes', [-0.1, -0.6, 0.15], [1.4, 0.04, 0.06], { hp: 4 }),
      box('generator', [0.85, -0.1, -0.24], [0.25, 0.14, 0.14], { hp: 8 }), box('battery', [-2.75, -0.25, 0], [0.25, 0.2, 0.3], { hp: 8 }),
      box('air compressor', [0.75, 0.1, 0.2], [0.14, 0.14, 0.14], { hp: 6 }), box('air bottles', [-1.95, -0.3, -0.2], [0.5, 0.14, 0.14], { hp: 8, skin: 2 }),
      box('elevator cables', [-3.7, -0.12, 0.08], [4.4, 0.02, 0.02], { hp: 3 }), box('rudder cables', [-3.7, -0.12, -0.08], [4.4, 0.02, 0.02], { hp: 3 }),
      ...([1, -1] as const).flatMap((s) => [box(`aileron cables ${side(s)}`, [-0.75, -0.6, s * 1.85], [0.02, 0.02, 2.9], { hp: 3, parent: `wing ${side(s)}1` }),
        // boxes of rounds, inside 3 mm of plate (War Thunder; a table of weights gives 30 lb for it)
        box(`20 mm box ${side(s)}`, [-0.45, -0.52, s * 2.45], [0.35, 0.14, 0.6], { hp: 18, skin: 3 * STEEL, parent: `wing ${side(s)}4` }), box(`.303 box ${side(s)}`, [-0.45, -0.42, s * 3.95], [0.3, 0.12, 0.9], { hp: 14, skin: 3 * STEEL, parent: `wing ${side(s)}6` })]),
      ...crew(-1.5, -0.2),
      // ---- armour. Thicknesses second hand but measured: 7 mm behind the back and 6 behind the head (plates and drawing of frame 11), 4.5 under the seat, 41 mm of glass, 3 mm of dural over the upper tank
      plate('back armour', [-1.74, 0.0, 0], [0.007, 0.72, 0.5], 7), plate('head armour', [-1.76, 0.5, 0], [0.006, 0.28, 0.26], 6), plate('seat armour', [-1.4, -0.36, 0], [0.45, 0.0045, 0.42], 4.5),
      plate('armoured windscreen', [-0.82, 0.48, 0], [0.041, 0.24, 0.27], 41, GLASS), plate('tank cover', [-0.15, 0.36, 0], [0.8, 0.003, 0.55], 3, DURAL), plate('header tank armour', [2.14, 0.22, 0], [0.003, 0.24, 0.44], 3),
      ...wing({
        name: 'wing', root: [0, -0.7, 0], flat: 0.79, half: 5.61, strips: 8, area: 22.48, chord: (t) => 2.54 * Math.sqrt(1 - t * t), twist: (t) => (2 - 2.5 * t) * DEG,
        dihedral: 6 * DEG, sweep: (t) => 0.02 * t, section: (t) => (t < 0.25 ? root : t < 0.375 ? { ...root, stall: 15.8 * DEG } : t < 0.5 ? { ...root, stall: 19 * DEG, soft: 1.5 * DEG } : t < 0.875 ? outer : tip), mass: 470, hp: 150, strength: 330000, wring: WRING, build: wingBuild,
        hinges: (t, side) => [
          ...(t > 0.5 && t < 0.87 ? [{ on: 'ailerons', up: (side > 0 ? -AILERON.up : AILERON.down) * DEG, down: (side > 0 ? AILERON.down : -AILERON.up) * DEG, tau: 0.375, stallGain: 0.4, drag: 0.012, cm: -0.55, twistQ: 41000, via: `aileron cables ${side > 0 ? 'R' : 'L'}`, flutter: SHAKES }] : []),
          ...(t > 0.12 && t < 0.55 ? [{ on: 'flaps', up: 82 * DEG, down: 0, tau: 0.34, stallGain: 0.6, drag: 0.15, cm: -0.13 }] : [])],
      }),
      ...wing({
        name: 'tailplane', root: [-5.68, 0.12, 0], half: 1.6, strips: 3, area: 2.95, chord: (t) => 1.15 * Math.sqrt(1 - 0.75 * t * t), twist: () => 0.2 * DEG, dihedral: 0, section: () => plain,
        hinges: () => [{ on: 'elevator', up: -28 * DEG, down: 23 * DEG, tau: 0.58, stallGain: 0.5, drag: 0.03, cm: -0.6, flutter: SHAKES * 1.05 }], mass: 42, hp: 70, parent: 'rear body', strength: TAIL, build: tailBuild,
      }),
      ...[0, 1, 2].map((k) => strip({
        id: `fin ${k + 1}`, group: 'fin', at: [-6.05 - 0.03 * k, 0.3 + 0.42 * k, 0], span: 0.42, chord: [1.15, 1.0, 0.725][k], up: [0, 0, 1], section: plain, mass: 11, hp: 70, parent: k ? `fin ${k}` : 'rear body', build: tailBuild,
        hinges: [{ on: 'rudder', up: -28 * DEG, down: 28 * DEG, tau: 0.66, stallGain: 0.5, drag: 0.03, cm: -0.6, flutter: SHAKES * 1.05 }],
      })),
      ...([1, -1] as const).flatMap((s) => [gun(s, 3.2, 1), gun(s, 3.75, 2), cannon(s)]),
      ...([1, -1] as const).map((s) => ({ kind: 'contact' as const, id: s > 0 ? 'wheel R' : 'wheel L', at: [0.42, -1.86, s * 0.87] as [number, number, number], k: 120000, c: 9000, travel: 0.25, grip: 0.75, roll: 0.025,
        brake: { on: s > 0 ? 'brake R' : 'brake L', grip: 0.4 }, out: 'gear', hp: 60, limit: 82000, breaks: [s > 0 ? 'wheel R' : 'wheel L'] })),
      { kind: 'contact', id: 'tail wheel', parent: 'rear body', at: [-6.05, -0.765, 0], k: 50000, c: 3000, travel: 0.2, grip: 0.7, roll: 0.03, castor: true, limit: 45000, breaks: ['rear body'] },
      { kind: 'contact', id: 'nose skid', at: [2.6, -0.75, 0], k: 160000, c: 9000, travel: 0.2, grip: 0.5, limit: 70000, breaks: ['airscrew', 'engine', 'pilot'] },
      { kind: 'contact', id: 'belly', at: [-0.4, -0.85, 0], k: 220000, c: 16000, travel: 0.2, grip: 0.45, limit: 150000, breaks: ['radiator R', 'radiator L', 'oil cooler', 'pilot', 'lower fuel tank'] },
      { kind: 'contact', id: 'tail skid', parent: 'rear body', at: [-6.2, -0.15, 0], k: 90000, c: 5000, travel: 0.2, grip: 0.5, limit: 50000, breaks: ['rear body', 'fin 3'] },
      { kind: 'contact', id: 'canopy', at: [-1, 0.75, 0], k: 150000, c: 9000, travel: 0.2, grip: 0.5, limit: 60000, breaks: ['pilot', 'fin 3'] },
      { kind: 'contact', id: 'tip skid R', parent: 'wing R8', at: [-0.1, 0.02, 5.5], k: 60000, c: 4000, travel: 0.2, grip: 0.5, limit: 25000, breaks: ['wing R8', 'wing R6'] },
      { kind: 'contact', id: 'tip skid L', parent: 'wing L8', at: [-0.1, 0.02, -5.5], k: 60000, c: 4000, travel: 0.2, grip: 0.5, limit: 25000, breaks: ['wing L8', 'wing L6'] },
    ],
  };
}
