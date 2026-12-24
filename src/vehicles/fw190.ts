/**
 * Focke-Wulf Fw 190 A-5 of early 1943: BMW 801 D-2, 3.30 m three blade VDM airscrew, two MG 17 over the engine, two MG 151/20 in the wing roots and two
 * MG FF/M outboard, no rack, about 4,060 kg full. Lever at 1 is climb and combat power, 1.32 ata and 2,400 rpm (30 minutes); 1.1 is 1.42 ata and 2,700 rpm (3 minutes).
 * Not to be mixed in: the MG 131 and four MG 151 of the A-6 to A-8, their stronger wing and heavier armour, the extra fuel tank and boost of the A-8.
 *
 * Origin as in spitfire.ts: thrust line, level with the wing's quarter chord in the middle. m, kg.
 * Published (Focke-Wulf's handbook for the A-5 and A-6, D.(Luft)T.2190, and its load sheet): span, length, areas, deepest wing chord, track, wheels, travel of every surface,
 * weights of the empty aircraft, equipment, fuel, oil and rounds, engine power and heights, balance between 0.50 and 0.73 m behind the leading edge of the root.
 * Quoted: sections NACA 23015.3 at the root and 23009 at the tip, 2 degrees of twist gone by 80% of the half span.
 * Measured off the handbook's drawings: places of the wing, tail, airscrew, wheels and pilot, sweep, taper. The three drawings disagree by up to 8 cm on where the wing sits.
 * Estimated: how the weight is spread within the balance limits, blade shape, the fan and cylinder head figures.
 * Fitted to trials (checks/trials/fw190a5.ts): drag areas, stalling angles, aileron effect, blade drag rise.
 */
import type { Blueprint, Build, Section } from '../sim/parts';
import type { V3 } from '../sim/math';
import { DEG, HP, strip, wing } from './shape';
import { belt151, belt17, beltFFM, blood, box, built, CORE, CRASH, crew, DURAL, ENGINE, FLESH, FUEL, GLASS, needs, pilot, plate, pours } from './materials';

const root: Section = { slope: 5.9, zero: -1.2 * DEG, stall: 17.5 * DEG, stallNeg: 13 * DEG, soft: 1.3 * DEG, cd0: 0.0082, cdLift: 0.026, cm: -0.012, mach: 0.67, machLift: 0.16 };
const tip: Section = { ...root, stall: 16.5 * DEG, stallNeg: 12 * DEG, soft: 1.1 * DEG, cd0: 0.0076, mach: 0.72 };
const plain: Section = { slope: 5.7, zero: 0, stall: 14 * DEG, stallNeg: 14 * DEG, soft: 1.2 * DEG, cd0: 0.008, cdLift: 0.008, cm: 0, mach: 0.77, machLift: 0.15 };
const blade: Section = { slope: 5.8, zero: -3.2 * DEG, stall: 18 * DEG, stallNeg: 11 * DEG, soft: 2.5 * DEG, cd0: 0.02, cdLift: 0.013, cm: 0, mach: 0.91, machLift: 0.14 };

/** metric horse power, as the handbook has it, in W */
const PS = 735.5, RPM = 0.10472;
/**
 * How it is built (handbook): a main spar in one piece from tip to tip through the body, part of the lower shell of the wing; a rear spar that stops at the body, part of the
 * upper shell; stressed skin on both. Spar place is off the drawing; flange size, skin (1 to 1.5 mm) and the shares are estimates.
 */
const wingBuild: Build = { thick: 0.13, skin: 1.2 * DURAL, web: 0.33, wide: 0.07, deep: 0.03, share: 0.65, down: 0.54, yields: 0.8 };
const tailBuild: Build = { thick: 0.1, skin: 0.7 * DURAL, web: 0.35, wide: 0.03, deep: 0.02, share: 0.6, down: 1, yields: 0.8 };
/** Speed, m/s at sea level density, where the control surfaces start to shake themselves off: 912 km/h, War Thunder's for this aircraft */
const SHAKES = 912 / 3.6;
/** Breaking loads for twist and for the tail, N m. Estimates */
const WRING = 90000, REAR = 125000, TAIL = 14000;
const tag = (s: 1 | -1) => (s > 0 ? 'R' : 'L');
/** two rows of seven round the crankcase, the rear one staggered to look through the gaps of the front one */
const CYLINDERS = Array.from({ length: 14 }, (_, i) => ({ id: `cylinder ${i + 1}`, x: i < 7 ? 1.22 : 0.95, a: ((i % 7) + (i < 7 ? 0 : 0.5)) / 7 * Math.PI * 2 }));

const cannon = (id: string, s: 1 | -1, at: V3, zone: { at: V3; size: V3 }, more: { mass: number; rate: number; speed: number; store: string; box: string; strip: number }) => ({
  kind: 'launcher' as const, id: `${id} ${tag(s)}`, at, mass: more.mass, size: [1.4, 0.15, 0.15] as V3, hp: 25, stays: true, zone, parent: `wing ${tag(s)}${more.strip}`, by: ['current'], box: `${more.box} ${tag(s)}`, trigger: 'cannon', store: `${more.store} ${tag(s)}`,
  speed: more.speed, rate: more.rate, dir: [1, 0.009, -at[2] / 400] as V3, scatter: 0.0012, belt: more.store === '20 mm' ? belt151 : beltFFM,
});

export function fw190(fuel = 0.6): Blueprint {
  const gear = 0.542;
  return {
    name: 'Fw 190 A-5', spread: built, takes: CRASH,
    shafts: [{ id: 'crank', inertia: 24 }],
    stores: [
      { id: 'fuel', amount: 410 * fuel, unitMass: 1 }, { id: '7.92 mm', amount: 1800, unitMass: 0.03 },
      ...(['R', 'L'] as const).flatMap((s) => [{ id: `20 mm ${s}`, label: '20 mm', amount: 250, unitMass: 0.22 }, { id: `20 mm drum ${s}`, label: '20 mm outer', amount: 60, unitMass: 0.308 }]),
    ],
    actuators: [
      // rods all the way, with no play and little friction. The elevator gets heavy above 400 mph (US and British trials)
      { id: 'elevator', input: 'pitch', rate: 3.4, holdQ: 7600, via: 'elevator rods', hand: "pilot's right arm" }, { id: 'ailerons', input: 'roll', rate: 5, holdQ: 8050, hand: "pilot's right arm" },
      { id: 'rudder', input: 'yaw', rate: 3, holdQ: 5200, via: 'rudder cables', hand: "pilot's legs" },
      // flaps behind the engine that let the cooling air out. The real ones are set by hand with a lever; a careful pilot is taken to follow the head temperature
      { id: 'vents', input: 'vents', rate: 0.25, warm: { motor: 'engine', opens: 215, shuts: 185, even: true }, hand: "pilot's left arm" },
      { id: 'flaps', input: 'flaps', rate: 0.14, maxQ: 4600, by: ['current'], without: 'hold' },
      // electric; without current the wheels are let go with a handle and drop by their own weight. Torn off at 1.45 times the speed they are cleared for, an estimate
      { id: 'gear', input: 'gear', rate: 0.14, by: ['current'], without: 'out', tears: { q: 9550, parts: ['wheel R', 'wheel L'] } }, { id: 'brake R', input: 'brakeR', rate: 5 }, { id: 'brake L', input: 'brakeL', rate: 5 },
    ],
    // What runs on what (handbook): wheels, flaps, tailplane trim, guns and the changing of the blades are all electric; the only hydraulics are the brakes, worked by the pedals
    supplies: [
      { id: 'fuel', store: 'fuel', full: 410, least: 0, leak: 0.78 * pours(3000, 0.78), burns: true, through: [{ part: 'front fuel tank' }, { part: 'rear fuel tank' }] },
      // no coolant: a cylinder shot through loses oil instead
      { id: 'oil', full: 40, least: 0.12, leak: 0.88 * pours(60000, 0.88), burns: true, through: [{ part: 'oil tank' }, { part: 'oil cooler' }, { part: 'engine', share: 0.1 }, ...CYLINDERS.map((c) => ({ part: c.id, share: 0.05 }))] },
      // seconds it lasts: 24 V, 20 Ah, about 1 kW in use (the use is an estimate); the generator makes 2 kW
      { id: 'current', full: 1700, least: 0, leak: 10, through: [{ part: 'battery' }], drain: 1, made: { motor: 'engine', by: 'generator', rate: 2, direct: true } },
      blood,
    ],
    crew: pilot, needs: needs('elevator rods'),
    parts: [
      { kind: 'lump', id: 'body', at: [-1.5, 0.05, 0], mass: 564, size: [6.0, 1.1, 0.8], drag: [0.176, 5.0, 4.4], volume: 3.4, skin: 1.0 * DURAL, zone: { at: [-0.95, 0.0, 0], size: [2.7, 1.2, 0.9] } },
      // the air that goes through the engine, and more of it with the flaps behind it open: the maker lost 1.5 m/s of climb
      { kind: 'lump', id: 'cooling air', at: [0.9, 0, 0], drag: [0.06, 0, 0], dragOn: { on: 'vents', area: 0.2 } },
      { kind: 'motor', id: 'engine', at: [1.02, 0, 0], mass: 1130, size: [1.6, 1.0, 1.0], hp: 150, stays: true, dense: ENGINE, zone: { at: [1.05, 0, 0], size: [1.1, 0.5, 0.5] }, shaft: 'crank', gear: 1 / gear, rated: 2700 * RPM,
        // Emergency power, handbook: 1,730 PS at 0.6 km, 1,440 at 5.7 km without ram. In between and above, from its own level speed curve, power going with the cube of speed
        power: [
          [[20000, 280 * PS], [48760, 880 * PS], [70109, 1320 * PS], [84556, 1575 * PS], [94320, 1730 * PS], [101325, 1690 * PS], [120000, 1600 * PS]],
          [[15000, 340 * PS], [19330, 480 * PS], [26437, 720 * PS], [35600, 1030 * PS], [48760, 1440 * PS], [61640, 1395 * PS], [75000, 1345 * PS], [101325, 1240 * PS], [120000, 1170 * PS]]],
        // air is taken from inside the cowling: only 22% of the dynamic pressure arrives (Focke-Wulf flight report 528)
        ram: 0.22, lever: [[0, 0], [0.3, 0.16], [0.6, 0.46], [1, 0.918], [1.1, 1]], throttle: 'throttle', ignition: 'ignition', fuel: 'fuel', burn: 1.1e-7, jet: 6e-4,
        // fuel is injected into the cylinders, so there is no float chamber to empty. The times are estimates, as for the other two
        feeds: [{ id: 'tank outlet', what: 'fuel', below: 0.1, lasts: 10, back: 1 }, { id: 'oil pump inlet', what: 'oil', below: 0.1, lasts: 10, back: 2, wear: 0.006 }],
        // 3 minutes at 2,700 rpm. No limit for a dive was found: 2,900 is an estimate, as are the rest needed and the wear
        ratings: [{ by: 'speed', above: 2500 * RPM, for: 180, rest: 600, wear: 0.0005 }, { by: 'speed', above: 2900 * RPM, for: 0.5, rest: 5, wear: 0.01 }],
        // cylinder heads: 180 degrees when all is well, 220 at most (quoted). A fan of twelve blades turning faster than the airscrew blows through the cowling
        pieces: CYLINDERS.map((c) => c.id),
        heat: { cap: 260000, make: 0.46, lose: 250, wind: 26, limit: 225, vent: { on: 'vents', gain: 0.35 }, fins: { flow: 0.68, power: 0.64, gas: 620, fan: 80, usual: 180 } } },
      ...CYLINDERS.map((c) => box(c.id, [c.x, 0.42 * Math.cos(c.a), 0.42 * Math.sin(c.a)], [0.2, 0.28, 0.28], { hp: 32, dense: 60 })),
      { kind: 'rotor', id: 'airscrew', at: [1.94, 0, 0], mass: 180, size: [0.4, 0.8, 0.8], hp: 95, parent: 'engine', shaft: 'crank', spin: 1, radius: 1.65, blades: 3,
        blade: [[0.28, 0.25, 19 * DEG], [0.45, 0.35, 11 * DEG], [0.6, 0.38, 4.2 * DEG], [0.75, 0.355, -2 * DEG], [0.88, 0.29, -6 * DEG], [0.96, 0.19, -8 * DEG]],
        section: blade, pitch: [23 * DEG, 65 * DEG], pitchRate: 0.3, cruise: 0.64, governor: [[0, 1300 * gear * RPM], [0.5, 1900 * gear * RPM], [1, 2400 * gear * RPM], [1.1, 2700 * gear * RPM]], lever: 'throttle', by: 'current' },
      { kind: 'lump', id: 'cowling and oil', at: [1.4, 0, 0], mass: 200, size: [1.3, 1.1, 1.1], skin: 1.0 * DURAL, zone: { at: [1.1, 0, 0], size: [1.2, 1.24, 1.24] } },
      { kind: 'lump', id: 'tank', at: [-1.1, -0.38, 0], mass: 45, size: [1.4, 0.4, 0.7], store: 'fuel' },
      { kind: 'lump', id: 'pilot', at: [-1.35, 0.25, 0], mass: 100, size: [0.45, 0.95, 0.5], hp: 14, stays: true, dense: FLESH, brain: true, zone: { at: [-1.42, 0.28, 0], size: [0.24, 0.55, 0.36] } },
      { kind: 'lump', id: 'armour and radio', at: [-2.4, 0.1, 0], mass: 130, size: [0.8, 0.7, 0.5] },
      // the body behind the seat: a dural shell over frames about 0.45 m apart, carrying the tail. Strength as for the others by weight, an estimate
      { kind: 'lump', id: 'rear body', at: [-3.8, 0.1, 0], mass: 45, size: [2.6, 0.5, 0.35], hp: 115, strength: REAR, skin: 1.0 * DURAL, zone: { at: [-3.9, 0.08, 0], size: [3.2, 0.8, 0.5] } },
      ...([1, -1] as const).flatMap((s) => [
        { kind: 'lump' as const, id: `20 mm rounds ${tag(s)}`, at: [-0.55, -0.35, s * 0.5] as V3, mass: 4, size: [0.4, 0.2, 0.4] as V3, store: `20 mm ${tag(s)}` },
        { kind: 'lump' as const, id: `20 mm outer rounds ${tag(s)}`, at: [-0.1, -0.2, s * 2.35] as V3, mass: 0, size: [0.3, 0.2, 0.3] as V3, store: `20 mm drum ${tag(s)}` }]),
      { kind: 'lump', id: 'mg ammo', at: [0.2, 0.2, 0], mass: 8, size: [0.4, 0.3, 0.6], store: '7.92 mm' },
      { kind: 'lump', id: 'wheels', at: [0.3, -0.5, 0], mass: 250, size: [0.6, 0.3, 3], dragOn: { on: 'gear', area: 0.5 } },
      // ---- what a hit can find. Places are read off the handbook's drawings where they show, otherwise put where the real one is said to be: good to 10 or 20 cm
      // both tanks under the cockpit floor, 232 and 292 litres (load sheet), self sealing (quoted). The rear one is taken to drain first
      box('front fuel tank', [-0.72, -0.4, 0], [0.68, 0.42, 0.75], { hp: 48, dense: FUEL, skin: 1.5 * DURAL, seals: 140, holds: { store: 'fuel', from: 0, to: 0.444 } }),
      box('rear fuel tank', [-1.52, -0.32, 0], [0.8, 0.5, 0.72], { hp: 48, dense: FUEL, skin: 1.5 * DURAL, seals: 140, holds: { store: 'fuel', from: 0.444, to: 1 } }),
      // oil tank and oil cooler are two rings in the lip of the cowling, ahead of the engine, each behind a ring of armour (handbook)
      box('oil cooler', [1.6, 0, 0], [0.12, 0.95, 0.95], { hp: 30, dense: CORE * 2 }), box('oil tank', [1.46, 0.12, 0], [0.12, 0.9, 1.0], { hp: 25, skin: 1 * DURAL }),
      box('generator', [0.5, 0.2, -0.3], [0.25, 0.18, 0.18], { hp: 8 }), box('battery', [-2.55, -0.05, 0], [0.3, 0.2, 0.25], { hp: 8 }),
      box('elevator rods', [-3.9, 0.1, 0.06], [4.0, 0.035, 0.035], { hp: 6 }), box('rudder cables', [-3.9, 0.08, -0.08], [4.0, 0.02, 0.02], { hp: 3 }),
      ...([1, -1] as const).flatMap((s) => [box(`aileron rods ${tag(s)}`, [-0.9, -0.28, s * 1.8], [0.035, 0.035, 2.4], { hp: 5, parent: `wing ${tag(s)}1` }),
        box(`20 mm box ${tag(s)}`, [-0.6, -0.12, s * 0.25], [0.45, 0.3, 0.2], { hp: 18 }), box(`20 mm drum box ${tag(s)}`, [-0.2, -0.2, s * 2.45], [0.35, 0.18, 0.35], { hp: 16, parent: `wing ${tag(s)}4` }),
        box(`7.92 mm box ${tag(s)}`, [0.2, 0.2, s * 0.22], [0.3, 0.35, 0.18], { hp: 14 })]),
      ...crew(-1.42, 0.02),
      // ---- armour (quoted for the A-3 to A-5): 8 mm behind the seat and 5 above it, 12 mm behind the head, 50 mm of glass, rings of 5 mm round the oil cooler and 3 round the tank
      plate('back armour', [-1.72, 0.22, 0], [0.008, 0.62, 0.5], 8), plate('shoulder armour', [-1.78, 0.58, 0], [0.005, 0.12, 0.62], 5), plate('head armour', [-1.72, 0.76, 0], [0.012, 0.26, 0.28], 12),
      plate('armoured windscreen', [-0.85, 0.84, 0], [0.4, 0.05, 0.3], 50, GLASS), plate('oil cooler armour', [1.7, 0, 0], [0.005, 1.0, 1.0], 5), plate('oil tank armour', [1.53, 0.12, 0], [0.003, 0.95, 1.05], 3),
      ...wing({
        // taper off the handbook's silhouette: 2.30 m deep where it leaves the body, as published, and 1.05 at the tip before it is rounded off, which leaves the published 18.3 m2
        name: 'wing', root: [0, -0.44, 0], half: 5.253, strips: 8, area: 18.3, chord: (t) => (2.48 - 1.43 * t) * (t < 0.9 ? 1 : 0.97), twist: (t) => 2 * DEG * Math.max(0, 1 - t / 0.8), sweep: (t) => -0.028 * t,
        dihedral: 5 * DEG, section: (t) => (t < 0.6 ? root : tip), mass: 480, hp: 165, strength: 495000, wring: WRING, build: wingBuild,
        hinges: (t, side) => {
          // ailerons from 2.91 m out to the tip, so over 57% of strip 5; split flaps inboard of them
          const ail = t > 0.62 ? 1 : t > 0.5 ? 0.57 : 0, flap = t > 0.5 ? (t < 0.6 ? 0.4 : 0) : t > 0.12 ? 1 : 0;
          return [
            ...(ail ? [{ on: 'ailerons', up: -side * 17 * DEG, down: side * 17 * DEG, tau: 0.56 * ail, stallGain: 0.4, drag: 0.012 * ail, cm: -0.55 * ail, twistQ: 34000, via: `aileron rods ${side > 0 ? 'R' : 'L'}`, flutter: SHAKES }] : []),
            ...(flap ? [{ on: 'flaps', up: 58 * DEG, down: 0, tau: 0.3 * flap, stallGain: 0.5, drag: 0.13 * flap, cm: -0.13 * flap }] : [])];
        },
      }),
      // the published 2.73 m2 is what shows outside the body on the drawings; flown, it runs straight through
      ...wing({
        name: 'tailplane', root: [-5.19, 0.25, 0], half: 1.825, strips: 3, area: 2.87, chord: (t) => 0.98 - 0.31 * t, twist: () => 0.2 * DEG, dihedral: 0, sweep: (t) => -0.23 * t, section: () => plain,
        hinges: () => [{ on: 'elevator', up: -30 * DEG, down: 25 * DEG, tau: 0.58, stallGain: 0.5, drag: 0.03, cm: -0.6, flutter: SHAKES * 1.05 }], mass: 48, hp: 72, parent: 'rear body', strength: TAIL, build: tailBuild,
      }),
      ...[0, 1, 2].map((k) => strip({
        id: `fin ${k + 1}`, group: 'fin', at: [[-5.52, -5.67, -5.8][k], 0.36 + 0.45 * k, 0], span: 0.45, chord: [1.42, 1.17, 0.86][k], up: [0, 0, 1], section: plain, mass: 12, hp: 72, parent: k ? `fin ${k}` : 'rear body', build: tailBuild,
        hinges: [{ on: 'rudder', up: -30 * DEG, down: 30 * DEG, tau: 0.58, stallGain: 0.5, drag: 0.03, cm: -0.6, flutter: SHAKES * 1.05 }],
      })),
      ...([1, -1] as const).flatMap((s) => [
        // rates: 700 a minute for an MG 151/20 that fires between the blades, 540 for an MG FF/M, 1,100 for an MG 17 through the airscrew
        cannon('MG 151/20', s, [1.0, -0.37, s * 0.82], { at: [0.0, -0.4, s * 0.82], size: [1.5, 0.16, 0.16] }, { mass: 50, rate: 11.7, speed: 760, store: '20 mm', box: '20 mm box', strip: 2 }),
        cannon('MG FF', s, [0.72, -0.22, s * 2.45], { at: [0.1, -0.22, s * 2.45], size: [1.2, 0.15, 0.15] }, { mass: 49, rate: 9, speed: 585, store: '20 mm drum', box: '20 mm drum box', strip: 4 }),
        { kind: 'launcher' as const, id: `MG 17 ${tag(s)}`, at: [0.9, 0.66, s * 0.1] as V3, mass: 15, hp: 12, stays: true, zone: { at: [0.3, 0.6, s * 0.1] as V3, size: [0.9, 0.1, 0.08] as V3 }, by: ['current'], box: `7.92 mm box ${tag(s)}`, trigger: 'guns', store: '7.92 mm', speed: 755, rate: 18, dir: [1, 0.006, 0] as V3, scatter: 0.0014, belt: belt17 }]),
      ...([1, -1] as const).map((s) => ({ kind: 'contact' as const, id: `wheel ${tag(s)}`, at: [0.66, -2.12, s * 1.75] as V3, k: 145000, c: 11000, travel: 0.25, grip: 0.75, roll: 0.025,
        brake: { on: `brake ${tag(s)}`, grip: 0.4 }, out: 'gear', hp: 70, limit: 110000, breaks: [`wheel ${tag(s)}`, `wing ${tag(s)}3`] })),
      // swings freely, and is locked by holding the stick back (published, US report EB-104 on a captured one); how far back is an estimate
      { kind: 'contact', id: 'tail wheel', parent: 'rear body', at: [-5.77, -0.66, 0], k: 60000, c: 3600, travel: 0.2, grip: 0.7, roll: 0.03, castor: true, pinned: { on: 'elevator', beyond: 0.4 }, limit: 55000, breaks: ['rear body'] },
      { kind: 'contact', id: 'nose skid', at: [2.3, -0.8, 0], k: 200000, c: 11000, travel: 0.2, grip: 0.5, limit: 90000, breaks: ['airscrew', 'engine', 'pilot'] },
      { kind: 'contact', id: 'belly', at: [-0.4, -0.72, 0], k: 280000, c: 20000, travel: 0.2, grip: 0.45, limit: 190000, breaks: ['pilot', 'front fuel tank', 'rear fuel tank'] },
      { kind: 'contact', id: 'tail skid', parent: 'rear body', at: [-6.3, -0.15, 0], k: 90000, c: 5000, travel: 0.2, grip: 0.5, limit: 55000, breaks: ['rear body', 'fin 3'] },
      { kind: 'contact', id: 'canopy', at: [-1.2, 0.92, 0], k: 170000, c: 10000, travel: 0.2, grip: 0.5, limit: 70000, breaks: ['pilot', 'fin 3'] },
      ...([1, -1] as const).map((s) => ({ kind: 'contact' as const, id: `tip skid ${tag(s)}`, parent: `wing ${tag(s)}8`, at: [-0.3, -0.03, s * 5.2] as V3, k: 70000, c: 4500, travel: 0.2, grip: 0.5, limit: 30000, breaks: [`wing ${tag(s)}8`, `wing ${tag(s)}6`] })),
    ],
  };
}
