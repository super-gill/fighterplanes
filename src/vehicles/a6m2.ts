/**
 * Mitsubishi A6M2 Model 21 "Zero" of 1941 to 1942: the carrier fighter with folding wing tips, Nakajima Sakae 12, Sumitomo airscrew of 2.90 m, two 7.7 mm Type 97
 * over the engine and two 20 mm Type 99 Mark 1 with drums of 60 in the wing, no drop tank, about 2,440 kg full. Lever at 1 is rated power, +150 mm and 2,500 rpm;
 * 1.1 is take-off power, +250 mm and 2,550 rpm. Not to be mixed in: the two speed Sakae 21 and clipped wing of the Model 32, the heavier skin of the Model 52.
 *
 * Origin as in spitfire.ts: thrust line, level with the wing's quarter chord in the middle. m, kg.
 * Published or read off a data plate by the Americans: span, length, wing area, empty weight and load (Tactical and Technical Trends no. 8), tanks, skin thickness, no armour, no sealing.
 * Quoted from the manual: engine power and heights, load factors. Sections NACA 2315 to 3309, spars, tail area: US design analysis of the Model 32, the same there.
 * Measured off a three view drawing (Kaboldy, Wikimedia Commons), brought to the published size: places of everything that shows, outline of wing and tail, dihedral, hook.
 * It agrees with published figures for track, tyres, airscrew, tailplane span and aileron length within 2%; its wing is 2% too deep for the published area.
 * Estimated: how the weight is spread inside the 24 to 31% of the mean chord that is quoted for its balance, blade twist, aileron travel, heat flow, power at take-off boost high up.
 * Fitted to trials (checks/trials/a6m2.ts): body drag, stalling angles, aileron effect and stiffness.
 */
import type { Blueprint, Build, Lump, Section } from '../sim/parts';
import type { V3 } from '../sim/math';
import { DEG, HP, strip, wing } from './shape';
import { belt97, belt99, blood, box, built, CORE, CRASH, crew, DURAL, ENGINE, FLESH, FUEL, needs, pilot, pours } from './materials';

const root: Section = { slope: 5.9, zero: -2.1 * DEG, stall: 18.2 * DEG, stallNeg: 12 * DEG, soft: 1.5 * DEG, cd0: 0.008, cdLift: 0.014, cm: -0.045, mach: 0.69, machLift: 0.16 };
const tip: Section = { ...root, zero: -2.8 * DEG, stall: 17.7 * DEG, cd0: 0.0075, mach: 0.74 };
const plain: Section = { slope: 5.7, zero: 0, stall: 14 * DEG, stallNeg: 14 * DEG, soft: 1.2 * DEG, cd0: 0.008, cdLift: 0.008, cm: 0, mach: 0.77, machLift: 0.15 };
/** Clark Y by the shape of the curves measured on Hamilton's blades, as in p47.ts: Sumitomo built Hamilton's airscrew under licence (published). That its blades were cut to the same section is taken for granted */
const blade: Section = { slope: 5.8, zero: -4.6 * DEG, stall: 14.8 * DEG, stallNeg: 11 * DEG, soft: 7 * DEG, cd0: 0.02, cdLift: 0.03, cm: 0, mach: 0.86, machLift: 0.14, stallMach: [0.12, 0.3] };
const RPM = 0.10472;

/** Two spars, at 32 and 65% of the chord, with a thin skin that carries less than in its opponents: 0.5 to 0.9 mm (published). The front one is the strong one. Flange size and the shares are estimates */
const wingBuild: Build = { thick: 0.13, skin: 0.65 * DURAL, web: 0.32, wide: 0.05, deep: 0.03, share: 0.7, down: 0.56, yields: 0.8 };
const tailBuild: Build = { thick: 0.09, skin: 0.45 * DURAL, web: 0.4, wide: 0.03, deep: 0.015, share: 0.6, down: 1, yields: 0.8 };
/** Speed, m/s at sea level density, where the control surfaces start to shake themselves off: 660 km/h, War Thunder's for this aircraft */
const SHAKES = 660 / 3.6;
/** Breaking loads for bending, twist and the tail, N m. Bending is set to break at 12.6 g and 2,420 kg, see book.ts; the others are estimates, set so that a full pull breaks the wing before the tail */
const BENDS = 330000, WRING = 62000, REAR = 110000, TAIL = 14500;
const side = (s: 1 | -1) => (s > 0 ? 'R' : 'L');

/** [m out from the middle, x of the front edge, x of the back edge], off the drawing, before its depth is brought to the published area */
export const PLAN: readonly (readonly [number, number, number])[] = [[0, 0.672, -2.03], [0.71, 0.619, -1.904], [1.341, 0.574, -1.795], [2.168, 0.512, -1.651], [2.995, 0.451, -1.511], [4.097, 0.372, -1.313], [4.924, 0.311, -1.17], [5.337, 0.263, -1.073], [5.42, 0.241, -1.04], [5.586, 0.173, -0.954], [5.751, 0.072, -0.845], [5.834, 0.01, -0.773], [5.917, -0.091, -0.678], [5.965, -0.19, -0.57], [6, -0.31, -0.45]];
const HALF = 6, edge = (z: number, k: 1 | 2) => { let i = 1; while (i < PLAN.length - 1 && PLAN[i][0] < z) i++; const [a, b] = [PLAN[i - 1], PLAN[i]]; return a[k] + (b[k] - a[k]) * (z - a[0]) / (b[0] - a[0]); };
const chord = (t: number) => edge(t * HALF, 1) - edge(t * HALF, 2), sweep = (t: number) => edge(t * HALF, 1) - 0.245 * chord(t);
/** two rows of seven round the crankcase, the rear one looking through the gaps of the front one */
const CYLINDERS = Array.from({ length: 14 }, (_, i) => ({ id: `cylinder ${i + 1}`, x: i < 7 ? 1.47 : 1.22, a: ((i % 7) + (i < 7 ? 0 : 0.5)) / 7 * Math.PI * 2 }));

export function a6m2(fuel = 0.6): Blueprint {
  const gear = 0.6875; // quoted for the Sakae 12
  return {
    name: 'A6M2 Zero', spread: built, takes: CRASH,
    shafts: [{ id: 'crank', inertia: 12 }],
    stores: [{ id: 'fuel', amount: 378 * fuel, unitMass: 1 }, { id: '7.7 mm', amount: 1000, unitMass: 0.025 }, ...(['R', 'L'] as const).map((s) => ({ id: `20 mm ${s}`, label: '20 mm', amount: 60, unitMass: 0.202 }))],
    actuators: [
      // cables that stretch, by design, so that the stick moves far enough at speed (Horikoshi, quoted)
      { id: 'elevator', input: 'pitch', rate: 3.5, holdQ: 7000, via: 'elevator cables', hand: "pilot's right arm" }, { id: 'ailerons', input: 'roll', rate: 4, holdQ: 1800, hand: "pilot's right arm" },
      { id: 'rudder', input: 'yaw', rate: 3, holdQ: 4500, via: 'rudder cables', hand: "pilot's legs" },
      // cowl flaps are wound open by hand; a careful pilot is taken to follow the head temperature
      { id: 'vents', input: 'vents', rate: 0.25, warm: { motor: 'engine', opens: 245, shuts: 210, even: true }, hand: "pilot's left arm" },
      { id: 'flaps', input: 'flaps', rate: 0.2, maxQ: 3700, by: ['hydraulics'], without: 'hold' },
      // torn off at 1.5 times the speed they are cleared for, an estimate
      { id: 'gear', input: 'gear', rate: 0.1, by: ['hydraulics'], without: 'out', tears: { q: 10200, parts: ['wheel R', 'wheel L'] } }, { id: 'brake R', input: 'brakeR', rate: 5 }, { id: 'brake L', input: 'brakeL', rate: 5 },
      { id: 'arrester', input: 'arrester', rate: 1.5 },
    ],
    // Oil pressure from a pump on the engine, with a hand pump beside it, works wheels and flaps (published); the brakes have cylinders of their own. Nothing it needs to fly or fight runs on current
    supplies: [
      { id: 'fuel', store: 'fuel', full: 378, least: 0, leak: 0.72 * pours(3000, 0.72), burns: true, through: [{ part: 'wing tank R' }, { part: 'wing tank L' }, { part: 'body tank' }] },
      { id: 'oil', full: 54, least: 0.12, leak: 0.88 * pours(60000, 0.88), burns: true, through: [{ part: 'oil tank' }, { part: 'oil cooler' }, { part: 'engine', share: 0.1 }, ...CYLINDERS.map((c) => ({ part: c.id, share: 0.05 }))] },
      { id: 'hydraulics', full: 3.1, least: 0.3, leak: pours(40000, 0.88), through: [{ part: 'hydraulic pump' }, { part: 'hydraulic pipes' }] },
      blood,
    ],
    crew: pilot, needs: needs('elevator cables'),
    parts: [
      { kind: 'lump', id: 'body', at: [-1.7, -0.05, 0], mass: 227, size: [5.4, 1.1, 0.9], drag: [0.18, 4.9, 4.3], volume: 3.3, skin: 0.55 * DURAL, zone: { at: [-0.75, -0.08, 0], size: [3.0, 1.1, 0.95] } },
      { kind: 'lump', id: 'cooling air', at: [0.9, 0, 0], drag: [0.03, 0, 0], dragOn: { on: 'vents', area: 0.1 } },
      { kind: 'motor', id: 'engine', at: [1.32, 0, 0], mass: 530, size: [1.2, 1.0, 1.0], hp: 125, stays: true, dense: ENGINE, zone: { at: [1.3, 0, 0], size: [0.95, 0.48, 0.48] }, shaft: 'crank', gear: 1 / gear, rated: 2550 * RPM,
        // Take-off boost: 940 hp at sea level is quoted from the manual. Higher up it is worked out: the blower holds 1,010 mm to 3,550 m, where it gives 2.05 times what the air outside has, and power gains as much with height as at rated boost
        power: [[[20000, 270 * HP], [26500, 395 * HP], [37600, 595 * HP], [46600, 755 * HP], [60000, 968 * HP], [65300, 1055 * HP], [101325, 940 * HP], [120000, 890 * HP]]],
        // Rated boost, quoted from the manual: 830 hp at sea level, 950 at 4,200 m
        eased: { lever: 1, power: [[[20000, 265 * HP], [26500, 387 * HP], [37600, 583 * HP], [46600, 740 * HP], [60000, 950 * HP], [101325, 830 * HP], [120000, 785 * HP]]] },
        ram: 0.6, lever: [[0, 0], [0.3, 0.16], [0.6, 0.46], [1, 0.883], [1.1, 1]], throttle: 'throttle', ignition: 'ignition', fuel: 'fuel', burn: 9.5e-8, jet: 2.5e-4,
        // a float carburettor: the engine will not run under negative load (published, Akutan trials). The times are those of other engines with one, estimates
        feeds: [{ id: 'float chamber', what: 'fuel', below: 0.1, lasts: 0.5, back: 2 }, { id: 'tank outlet', what: 'fuel', below: 0.1, lasts: 12, back: 1 }, { id: 'oil pump inlet', what: 'oil', below: 0.1, lasts: 10, back: 2, wear: 0.006 }],
        // no time limit for take-off power was found: 3 minutes, the limit in a dive, the rest needed and the wear are estimates
        ratings: [{ by: 'speed', above: 2525 * RPM, for: 180, rest: 600, wear: 0.0005 }, { by: 'speed', above: 2800 * RPM, for: 0.5, rest: 5, wear: 0.01 }],
        // cylinder heads at 225 to 228 degrees flat out (measured on P-5016, at 2,050 rpm); the limit is an estimate
        pieces: CYLINDERS.map((c) => c.id),
        heat: { cap: 130000, make: 0.42, lose: 300, wind: 14, limit: 260, vent: { on: 'vents', gain: 0.6 }, fins: { flow: 0.68, power: 0.64, gas: 620, usual: 205 } } },
      ...CYLINDERS.map((c) => box(c.id, [c.x, 0.38 * Math.cos(c.a), 0.38 * Math.sin(c.a)], [0.19, 0.26, 0.26], { hp: 22, dense: 60 })),
      { kind: 'rotor', id: 'airscrew', at: [1.94, 0, 0], mass: 140, size: [0.35, 0.7, 0.7], hp: 75, parent: 'engine', shaft: 'crank', spin: 1, radius: 1.45, blades: 3,
        // width off the drawing; twist is that of a blade made for about 130 m/s
        blade: [[0.28, 0.2, 20 * DEG], [0.45, 0.235, 11 * DEG], [0.6, 0.225, 4.2 * DEG], [0.75, 0.195, -1.8 * DEG], [0.88, 0.155, -5.5 * DEG], [0.96, 0.11, -7.5 * DEG]],
        // 25 to 45 degrees, quoted
        section: blade, pitch: [25 * DEG, 45 * DEG], pitchRate: 0.3, cruise: 0.62, governor: [[0, 1500 * gear * RPM], [0.5, 2050 * gear * RPM], [1, 2500 * gear * RPM], [1.1, 2550 * gear * RPM]], lever: 'throttle', oil: { motor: 'engine', slide: 0.015 } },
      { kind: 'lump', id: 'cowling and oil', at: [0.95, -0.1, 0], mass: 155, size: [1.3, 1.1, 1.1], skin: 0.9 * DURAL, zone: { at: [1.35, -0.02, 0], size: [0.95, 1.22, 1.16] } },
      { kind: 'lump', id: 'tank', at: [-0.2, -0.32, 0], mass: 28, size: [0.8, 0.25, 3.0], store: 'fuel' },
      { kind: 'lump', id: 'pilot', at: [-0.72, 0.2, 0], mass: 88, size: [0.45, 0.95, 0.5], hp: 14, stays: true, dense: FLESH, brain: true, zone: { at: [-0.84, 0.25, 0], size: [0.24, 0.55, 0.36] } },
      { kind: 'lump', id: 'radio and fittings', at: [-1.5, 0.05, 0], mass: 75, size: [1.2, 0.7, 0.5] },
      // the body behind the seat: a shell of 0.5 mm sheet (published) over frames and stringers, carrying the tail
      { kind: 'lump', id: 'rear body', at: [-3.7, 0.02, 0], mass: 56, size: [3.4, 0.6, 0.45], hp: 85, strength: REAR, skin: 0.55 * DURAL, zone: { at: [-3.9, 0.0, 0], size: [3.4, 0.75, 0.55] } },
      ...([1, -1] as const).map((s) => ({ kind: 'lump' as const, id: `20 mm rounds ${side(s)}`, at: [-0.2, -0.25, s * 1.95] as V3, mass: 10, size: [0.35, 0.15, 0.35] as V3, store: `20 mm ${side(s)}` })),
      { kind: 'lump', id: '7.7 mm rounds', at: [0.3, 0.3, 0], mass: 8, size: [0.4, 0.25, 0.6], store: '7.7 mm' },
      { kind: 'lump', id: 'wheels', at: [0.25, -0.45, 0], mass: 150, size: [0.5, 0.25, 2.4], dragOn: { on: 'gear', area: 0.4 } },
      // ---- what a hit can find. Places are read off the drawing where they show, otherwise put where the real one is said to be: good to 10 or 20 cm
      // three plain aluminium tanks, no sealing of any kind (published): about 195 l between the spars of each wing out to 1.26 m from the body, 135 l ahead of the instruments
      ...([1, -1] as const).map((s) => box(`wing tank ${side(s)}`, [-0.5, -0.33, s * 1.12], [0.85, 0.2, 1.24], { hp: 28, dense: FUEL, skin: 1 * DURAL, parent: `wing ${side(s)}1`, holds: { store: 'fuel', from: s > 0 ? 0 : 0.371, to: s > 0 ? 0.371 : 0.743 } })),
      box('body tank', [0.3, 0.02, 0], [0.5, 0.5, 0.7], { hp: 28, dense: FUEL, skin: 1 * DURAL, holds: { store: 'fuel', from: 0.743, to: 1 } }),
      box('oil tank', [0.72, 0.1, 0], [0.25, 0.5, 0.7], { hp: 18, skin: 0.8 * DURAL }), box('oil cooler', [0.72, -0.72, 0], [0.45, 0.2, 0.32], { hp: 22, dense: CORE }),
      box('hydraulic pump', [0.85, -0.25, 0.25], [0.13, 0.13, 0.13], { hp: 6 }), box('hydraulic pipes', [-0.2, -0.45, 0.15], [1.3, 0.04, 0.06], { hp: 4 }),
      box('elevator cables', [-3.4, 0.0, 0.1], [4.0, 0.02, 0.02], { hp: 3 }), box('rudder cables', [-3.4, 0.0, -0.1], [4.0, 0.02, 0.02], { hp: 3 }),
      ...([1, -1] as const).flatMap((s): Lump[] => [box(`aileron rods ${side(s)}`, [-0.95, -0.28, s * 1.7], [0.032, 0.032, 2.4], { hp: 5, parent: `wing ${side(s)}1` }),
        box(`20 mm box ${side(s)}`, [-0.35, -0.22, s * 1.95], [0.3, 0.18, 0.3], { hp: 15, parent: `wing ${side(s)}3` }), box(`7.7 mm box ${side(s)}`, [0.25, 0.32, s * 0.2], [0.35, 0.25, 0.16], { hp: 12 })]),
      // ---- no armour and no armoured glass anywhere (published)
      ...crew(-0.84, -0.02),
      ...wing({
        // 2 degrees at the root (quoted), 2.5 less at the tip (often repeated, no document seen)
        name: 'wing', root: [0, -0.41, 0], half: HALF, strips: 8, area: 22.44, chord, twist: (t) => (2 - 2.5 * t) * DEG, sweep, dihedral: 5.4 * DEG, section: (t) => (t < 0.55 ? root : tip), mass: 385, hp: 115, strength: BENDS, wring: WRING, build: wingBuild,
        hinges: (t, s) => {
          // ailerons from 2.26 to 5.49 m out, so over a third of the last strip; split flaps inboard of them to 0.69 m
          const ail = t > 0.875 ? 0.35 : t > 0.375 ? 1 : 0, flap = t < 0.375 ? (t < 0.125 ? 0.1 : 1) : 0;
          return [
            ...(ail ? [{ on: 'ailerons', up: -s * 20 * DEG, down: s * 20 * DEG, tau: 0.47 * ail, stallGain: 0.4, drag: 0.012 * ail, cm: -0.5 * ail, twistQ: 45000, via: `aileron rods ${side(s)}`, flutter: SHAKES }] : []),
            ...(flap ? [{ on: 'flaps', up: 60 * DEG, down: 0, tau: 0.3 * flap, stallGain: 0.55, drag: 0.13 * flap, cm: -0.13 * flap }] : [])];
        },
      }),
      ...wing({
        // turned up 1.2 degrees in place of the elevator's trim tabs, so that it flies level hands off at about 420 km/h
        // 51.7 sq ft with what the body hides (US design analysis), 4.69 m across
        name: 'tailplane', root: [-4.65, 0.13, 0], half: 2.345, strips: 3, area: 4.8, chord: (t) => 1.6 - 1.03 * t - 0.25 * t ** 6, twist: () => 1.2 * DEG, dihedral: 0, sweep: (t) => -0.5 * t, section: () => plain,
        hinges: () => [{ on: 'elevator', up: -28 * DEG, down: 22 * DEG, tau: 0.48, stallGain: 0.5, drag: 0.03, cm: -0.55, flutter: SHAKES * 1.05 }], mass: 36, hp: 52, parent: 'rear body', strength: TAIL, build: tailBuild,
      }),
      ...[0, 1, 2].map((k) => strip({
        id: `fin ${k + 1}`, group: 'fin', at: [[-5.14, -5.36, -5.56][k], 0.61 + 0.42 * k, 0], span: 0.42, chord: [1.72, 1.28, 0.76][k], up: [0, 0, 1], section: plain, mass: 9, hp: 52, parent: k ? `fin ${k}` : 'rear body', build: tailBuild,
        hinges: [{ on: 'rudder', up: -30 * DEG, down: 30 * DEG, tau: 0.56, stallGain: 0.5, drag: 0.03, cm: -0.6, flutter: SHAKES * 1.05 }],
      })),
      ...([1, -1] as const).flatMap((s) => [
        // published: 520 rounds a minute, 23 kg. The muzzle is inside the front edge of the wing
        { kind: 'launcher' as const, id: `20 mm ${side(s)}`, at: [0.5, -0.23, s * 1.95] as V3, mass: 23, size: [1.3, 0.12, 0.12] as V3, hp: 22, stays: true, zone: { at: [-0.1, -0.23, s * 1.95] as V3, size: [1.2, 0.12, 0.12] as V3 }, parent: `wing ${side(s)}3`, box: `20 mm box ${side(s)}`,
          trigger: 'cannon', store: `20 mm ${side(s)}`, speed: 600, rate: 8.67, dir: [1, 0.011, -s * 1.95 / 200] as V3, scatter: 0.0014, belt: belt99 },
        // 900 a minute free, 600 to 700 through the airscrew (published)
        { kind: 'launcher' as const, id: `7.7 mm ${side(s)}`, at: [0.85, 0.54, s * 0.245] as V3, mass: 13, hp: 12, stays: true, zone: { at: [0.3, 0.52, s * 0.245] as V3, size: [1.0, 0.1, 0.08] as V3 }, box: `7.7 mm box ${side(s)}`,
          trigger: 'guns', store: '7.7 mm', speed: 745, rate: 10.8, dir: [1, 0.006, 0] as V3, scatter: 0.0014, belt: belt97 }]),
      ...([1, -1] as const).map((s) => ({ kind: 'contact' as const, id: `wheel ${side(s)}`, at: [0.39, -1.79, s * 1.745] as V3, k: 88000, c: 6800, travel: 0.25, grip: 0.75, roll: 0.025,
        brake: { on: `brake ${side(s)}`, grip: 0.4 }, out: 'gear', hp: 52, limit: 68000, breaks: [`wheel ${side(s)}`, `wing ${side(s)}2`] })),
      // swings freely, no lock and no steering; two rubber cords pull it straight, which is left out (published, Akutan trials)
      { kind: 'contact', id: 'tail wheel', parent: 'rear body', at: [-6.22, -0.45, 0], k: 38000, c: 2300, travel: 0.2, grip: 0.7, roll: 0.03, castor: true, out: 'gear', limit: 34000, breaks: ['rear body'] },
      // a lightly built nose gives way early, an estimate: a stiff one throws so light an aircraft back into the air
      { kind: 'contact', id: 'nose skid', at: [2.25, -0.75, 0], k: 107000, c: 6000, travel: 0.2, grip: 0.5, limit: 25000, breaks: ['airscrew', 'engine', 'pilot'] },
      { kind: 'contact', id: 'belly', at: [-0.4, -0.65, 0], k: 147000, c: 10700, travel: 0.2, grip: 0.45, limit: 100000, breaks: ['oil cooler', 'pilot', 'wing tank R', 'wing tank L'] },
      { kind: 'contact', id: 'tail skid', parent: 'rear body', at: [-6.5, -0.2, 0], k: 65000, c: 3700, travel: 0.2, grip: 0.5, limit: 38000, breaks: ['rear body', 'fin 3'] },
      { kind: 'contact', id: 'canopy', at: [-0.7, 1.0, 0], k: 115000, c: 7000, travel: 0.2, grip: 0.5, limit: 46000, breaks: ['pilot', 'fin 3'] },
      ...([1, -1] as const).map((s) => ({ kind: 'contact' as const, id: `tip skid ${side(s)}`, parent: `wing ${side(s)}8`, at: [-0.3, 0.13, s * 5.95] as V3, k: 46000, c: 3000, travel: 0.2, grip: 0.5, limit: 19000, breaks: [`wing ${side(s)}8`, `wing ${side(s)}6`] })),
      // The arrester hook, hung just ahead of the tail wheel, let down and pulled up with a lever in the cockpit (US report on P-5016). Place, length and angle right down are off the
      // drawing; so short a hook reaches the deck only with the tail down. No figure for its strength was found: 2.5 times the weight is an estimate, as are weight, pressing force, damping and bounce
      { kind: 'hook', id: 'arrester hook', parent: 'rear body', at: [-4.87, -0.37, 0], mass: 6, length: 0.7, swing: [0.08, 0.67], on: 'arrester', press: 180, damp: 25, bounce: 0.2, limit: 59000 },
    ],
  };
}
