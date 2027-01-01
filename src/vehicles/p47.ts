/**
 * Republic P-47D-10-RE as AAF 43-75035 was tested in October 1943: R-2800-63, turbosupercharger with the A-17 regulator, water injection at 56 inHg and
 * 2,700 rpm, Curtiss 714-1C2-12 airscrew with the narrow blades, 12 ft 2 in. Not the wide blades and higher boosts of 1944.
 * Lever at 1 is military power, 52 inHg without water; 1.1 is 56 inHg with it. Same conventions as spitfire.ts.
 *
 * Published: span, area, twist, incidence, dihedral, areas of tail and ailerons and their travel, power at every height (torquemeter), turbo speeds, airscrew size and
 * gear, tanks, armour. Wing drag and where its shock starts are NACA's, measured in flight on a P-47D.
 * Places of wing, tail, airscrew, wheels and balance: the dimensioned drawing in NACA RM L8A06 (a D-30, the same but for hood and airscrew). Outline of the wing
 * and tailplane: the three view of the razorback tunnel model in NACA ACR 5D20.
 * Estimated: how the empty weight is spread, blade shape, heat flow, exhaust thrust. Fitted: body drag, cooling flap drag, stalling angles, aileron power.
 * The trials are in checks/trials/p47d.ts.
 */
import type { Blueprint, Build, Lump, Section } from '../sim/parts';
import type { V3 } from '../sim/math';
import { DEG, HP, strip, wing } from './shape';
import { belt50, blood, box, built, CORE, CRASH, crew, DURAL, ENGINE, FLESH, FUEL, GLASS, needs, pilot, plate, pours } from './materials';

/** Republic S-3, much like an NACA 230 section, in camouflage paint: least drag 0.0097, shock from Mach 0.69 at a lift coefficient of 0.1 and 0.62 at 0.5 (NACA L6B21). Highest lift holds to Mach 0.3 and falls quickly beyond (NACA L4I27) */
const root: Section = { slope: 5.9, zero: -1.4 * DEG, stall: 18 * DEG, stallNeg: 13 * DEG, soft: 1.3 * DEG, cd0: 0.0097, cdLift: 0.012, cm: -0.015, mach: 0.707, machLift: 0.175, stallMach: [0.3, 1.4] };
const tip: Section = { ...root, stall: 18 * DEG };
const plain: Section = { slope: 5.7, zero: 0, stall: 14 * DEG, stallNeg: 14 * DEG, soft: 1.2 * DEG, cd0: 0.0085, cdLift: 0.008, cm: 0, mach: 0.77, machLift: 0.15 };
/** Clark Y, 6.5 to 7% thick outboard. Set to two things at once: 27 runs of this airscrew in NACA ACR L4L07, and the share of the power that the climbs to 34,000 ft show it gave. Both ask for a stall that comes on slowly */
const blade: Section = { slope: 5.8, zero: -4.6 * DEG, stall: 14.8 * DEG, stallNeg: 11 * DEG, soft: 7 * DEG, cd0: 0.02, cdLift: 0.03, cm: 0, mach: 0.86, machLift: 0.14, stallMach: [0.12, 0.3] };

/** Two main spars with webs up to 6.4 mm at the root, thick stressed skin on extruded stringers (published). Flange size, skin thickness (about 1.3 mm) and shares are estimates */
const wingBuild: Build = { thick: 0.14, skin: 1.3 * DURAL, web: 0.33, wide: 0.075, deep: 0.03, share: 0.6, down: 0.5, yields: 0.8 };
const tailBuild: Build = { thick: 0.1, skin: 0.8 * DURAL, web: 0.4, wide: 0.035, deep: 0.02, share: 0.6, down: 1, yields: 0.8 };
/** Speed, m/s at sea level density, where the ailerons start to shake themselves off: 885 km/h, War Thunder's limit for the D-22. The handbook stops at 805 */
const SHAKES = 885 / 3.6;
/**
 * The wing twisting against its ailerons, from the curve NACA report 868 works out for a P-47C-1 (figure 4: 31% lost at 400 mph indicated and all of it at 545, at 4,000 ft).
 * At low speed the loss follows the wind pressure and would reach the whole at 76,500 Pa; this is how much more there is at each Mach number on that curve.
 */
const TWISTS = [[0.28, 1], [0.425, 1.08], [0.567, 1.21], [0.638, 1.31], [0.708, 1.51], [0.772, 2.1]] as const;
/** Breaking loads for bending, twist and the tail, N m. Bending is set to break at 12 g and 12,000 lb, see book.ts; the others are estimates */
const BENDS = 640000, WRING = 170000, REAR = 210000, TAIL = 26000;

/**
 * The trim tab is set for fast cruising, about 300 mph: it holds the elevator this far up with the stick let go. The tailplane sits 2.5 degrees nose up, so without
 * a tab the nose would drop by itself. The stops stay where they are, so there is that much less travel up from there and that much more down. The setting is worked out in this sim
 */
const TAB = 4;
const HALF = 6.215, side = (s: 1 | -1) => (s > 0 ? 'R' : 'L');
/** [share of the half span, front edge, chord], m, read off the drawing and brought to the 110 in published for the root */
const PLAN: [number, number, number][] = [[0, 0.698, 2.79], [0.145, 0.663, 2.72], [0.29, 0.608, 2.61], [0.434, 0.558, 2.47], [0.531, 0.533, 2.36], [0.628, 0.485, 2.19], [0.724, 0.458, 2.0], [0.821, 0.42, 1.75], [0.869, 0.385, 1.56], [0.901, 0.34, 1.38], [0.933, 0.27, 1.18], [0.965, 0.175, 0.92], [0.982, 0.06, 0.67], [1, -0.12, 0.2]];
const at = (t: number, k: 1 | 2) => { let i = 1; while (i < PLAN.length - 1 && PLAN[i][0] < t) i++; const [a, b] = [PLAN[i - 1], PLAN[i]]; return a[k] + (b[k] - a[k]) * (t - a[0]) / (b[0] - a[0]); };
const chord = (t: number) => at(t, 2), sweep = (t: number) => at(t, 1) - at(t, 2) / 4;
const cylinders = Array.from({ length: 18 }, (_, i) => `cylinder ${i + 1}`);

export function p47(fuel = 0.6): Blueprint {
  const gear = 0.5, WATER = 56.8;
  return {
    name: 'P-47D-10', spread: built, takes: CRASH,
    shafts: [{ id: 'crank', inertia: 30 }],
    stores: [{ id: 'fuel', amount: 831 * fuel, unitMass: 1 }, { id: 'water', amount: WATER, unitMass: 1 }, ...(['R', 'L'] as const).map((s) => ({ id: `.50 ${s}`, label: '.50', amount: 1068, unitMass: 0.136 }))],
    actuators: [
      { id: 'elevator', input: 'pitch', rate: 3.2, holdQ: 12000, via: 'elevator cables', hand: "pilot's right arm" }, { id: 'ailerons', input: 'roll', rate: 3.6, holdQ: 8800, hand: "pilot's right arm" },
      { id: 'rudder', input: 'yaw', rate: 3, holdQ: 6500, via: 'rudder cables', hand: "pilot's legs" },
      { id: 'flaps', input: 'flaps', rate: 0.2, maxQ: 4700, by: ['hydraulics'], without: 'hold' }, { id: 'vents', input: 'vents', rate: 0.25, warm: { motor: 'engine', opens: 245, shuts: 205, even: true }, by: ['hydraulics'], without: 'hold' },
      // torn off at 1.5 times the speed they are cleared for, an estimate
      { id: 'gear', input: 'gear', rate: 0.12, by: ['hydraulics'], without: 'out', tears: { q: 11000, parts: ['wheel R', 'wheel L'] } }, { id: 'brake R', input: 'brakeR', rate: 5 }, { id: 'brake L', input: 'brakeL', rate: 5 },
    ],
    // Oil pressure works wheels, landing flaps and cowl flaps; current turns the airscrew blades and fires the guns (published). The brakes have cylinders of their own.
    supplies: [
      { id: 'fuel', store: 'fuel', full: 831, least: 0, leak: 0.72 * pours(3000, 0.72), burns: true, through: [{ part: 'main fuel tank' }, { part: 'rear fuel tank' }] },
      { id: 'oil', full: 95, least: 0.12, leak: 0.7 * pours(60000, 0.88), burns: true, through: [{ part: 'oil tank' }, { part: 'oil cooler R' }, { part: 'oil cooler L' }, { part: 'engine', share: 0.1 }, ...cylinders.map((part) => ({ part, share: 0.05 }))] },
      { id: 'water', store: 'water', full: WATER, least: 0, leak: pours(3000), through: [{ part: 'water tank' }] },
      { id: 'hydraulics', full: 7.2, least: 0.3, leak: pours(40000, 0.88), through: [{ part: 'hydraulic pump' }, { part: 'hydraulic pipes' }] },
      // seconds it lasts: 24 V, 34 Ah, about 800 W in use (both estimates)
      { id: 'current', full: 3600, least: 0, leak: 20, through: [{ part: 'battery' }], drain: 1, made: { motor: 'engine', by: 'generator', rate: 5, direct: true } },
      blood,
    ],
    crew: pilot, needs: needs('elevator cables'),
    parts: [
      { kind: 'lump', id: 'body', at: [-1.75, -0.1, 0], mass: 680, size: [7.5, 1.6, 1.1], drag: [0.255, 8.6, 7.6], volume: 7.5, skin: 1.2 * DURAL, zone: { at: [-0.95, -0.2, 0], size: [3.6, 1.7, 1.2] } },
      { kind: 'lump', id: 'cooling flaps', at: [1.3, 0.1, 0], mass: 20, size: [0.3, 1.4, 1.4], dragOn: { on: 'vents', area: 0.16 } },
      { kind: 'motor', id: 'engine', at: [2.0, 0, 0], mass: 1060, size: [1.6, 1.25, 1.25], hp: 190, stays: true, dense: ENGINE, zone: { at: [1.95, 0, 0], size: [1.2, 0.55, 0.55] }, shaft: 'crank', gear: 1 / gear, rated: 282.74,
        // against the pressure the turbo delivers. Intake pressure is twice that, near enough: 28.2 inHg gives 56. From the torquemeter of 43-75035, and 42-74616 below 39 inHg
        power: [[[20000, 480 * HP], [47800, 1190 * HP], [58000, 1390 * HP], [66500, 1570 * HP], [78100, 1800 * HP], [86100, 2020 * HP], [95500, 2290 * HP], [101325, 2215 * HP]]],
        ram: 0.85, lever: [[0, 0], [0.3, 0.16], [0.6, 0.45], [1, 0.873], [1.1, 1]], throttle: 'throttle', ignition: 'ignition', fuel: 'fuel', burn: 1.3e-7, jet: 1.5e-4,
        // `head` is set so that 22,000 rpm holds 56 inHg up to 31,000 ft at 435 mph, as measured; the rest of the climb and level curves follow. Air per hp and the exhaust are textbook figures, the wheel's inertia is an estimate
        turbo: { holds: 95500, most: 2304, inertia: 0.03, head: 0.0146, good: 0.65, draw: 1.39e-6, gives: 1.14, dams: 0.0726, astern: 0.8, part: 'turbosupercharger', ducts: ['intercooler', 'air duct R', 'air duct L', 'air duct below'], pipes: ['exhaust pipe R', 'exhaust pipe L'], wide: 12000 },
        // 15 US gallons, gone after about 8 minutes (A2A's handbook for the D: run dry at 22,000 ft in the climb)
        inject: { store: 'water', from: 1.02, use: 0.115, dry: 0.873 },
        // a pressure carburettor. Oil: 7 s upside down, from the handbook; fuel is an estimate
        feeds: [{ id: 'tank outlet', what: 'fuel', below: 0.1, lasts: 15, back: 1 }, { id: 'oil pump inlet', what: 'oil', below: 0.1, lasts: 7, back: 2, wear: 0.006 }],
        // 5 minutes of emergency power, 15 of the turbo above 20,000 rpm (both quoted, IL-2 and the handbook). The dive limit of 3,060 rpm, the rest needed and the wear are estimates
        ratings: [{ by: 'power', above: 2060 * HP, for: 300, rest: 600, wear: 0.0005 }, { by: 'speed', above: 3060 * 0.10472, for: 0.5, rest: 5, wear: 0.01 }, { by: 'turbo', above: 20600 * 0.10472, for: 900, rest: 900, wear: 0.0005 }],
        heat: { cap: 190000, make: 0.41, lose: 900, wind: 25, limit: 260, vent: { on: 'vents', gain: 0.8 }, fins: { flow: 0.68, power: 0.64, gas: 620, usual: 200 } }, pieces: cylinders },
      { kind: 'rotor', id: 'airscrew', at: [2.8, 0, 0], mass: 215, size: [0.4, 0.9, 0.9], hp: 110, parent: 'engine', shaft: 'crank', spin: 1, radius: 1.854, blades: 4,
        // blade width and twist from NACA ACR L4L07, figure 1, cuffs included; section and losses set to its flight tests of this airscrew on a P-47C (checks/propeller.ts)
        blade: [[0.28, 0.248, 27 * DEG], [0.45, 0.267, 13.7 * DEG], [0.6, 0.271, 6 * DEG], [0.75, 0.24, 0], [0.88, 0.171, -3.7 * DEG], [0.96, 0.093, -5.6 * DEG]],
        section: blade, pitch: [22 * DEG, 65 * DEG], pitchRate: 0.3, cruise: 0.64, governor: [[0, 1400 * gear * 0.10472], [0.5, 2100 * gear * 0.10472], [1, 2700 * gear * 0.10472], [1.1, 2700 * gear * 0.10472]], lever: 'throttle', by: 'current' },
      { kind: 'lump', id: 'cowling and oil', at: [1.6, -0.15, 0], mass: 250, size: [2.0, 1.4, 1.3], skin: 1.2 * DURAL, zone: { at: [1.6, -0.1, 0], size: [2.0, 1.75, 1.3] } },
      { kind: 'lump', id: 'turbo and ducts', at: [-2.8, -0.4, 0], mass: 390, size: [4.0, 0.7, 0.8] },
      { kind: 'lump', id: 'tank', at: [-0.35, -0.4, 0], mass: 80, size: [1.6, 0.7, 0.9], store: 'fuel' },
      { kind: 'lump', id: 'water', at: [0.95, 0.2, 0], mass: 5, size: [0.2, 0.4, 0.5], store: 'water' },
      { kind: 'lump', id: 'pilot', at: [-1.35, 0.35, 0], mass: 95, size: [0.45, 0.95, 0.5], hp: 14, stays: true, dense: FLESH, brain: true, zone: { at: [-1.5, 0.42, 0], size: [0.24, 0.55, 0.36] } },
      { kind: 'lump', id: 'armour and radio', at: [-2.2, 0.2, 0], mass: 230, size: [1.4, 0.9, 0.7] },
      // the body behind the seat: skin of 0.8 to 1.3 mm over bulkheads and stringers. Strength is an estimate, as for the Spitfire but for the heavier tail
      { kind: 'lump', id: 'rear body', at: [-5.2, 0.05, 0], mass: 75, size: [3.0, 0.8, 0.6], hp: 160, strength: REAR, skin: 1.0 * DURAL, zone: { at: [-5.0, 0.1, 0], size: [4.0, 1.0, 0.7] } },
      ...([1, -1] as const).map((s) => ({ kind: 'lump' as const, id: `.50 rounds ${side(s)}`, at: [-0.35, -0.22, 0] as V3, mass: 10, size: [0.4, 0.2, 7] as V3, store: `.50 ${side(s)}` })),
      { kind: 'lump', id: 'wheels', at: [0.1, -0.6, 0], mass: 400, size: [0.6, 0.3, 4], dragOn: { on: 'gear', area: 0.55 } },
      // ---- what a hit can find. Which bay each is in is published; places are good to 10 or 20 cm
      // two rows of nine cylinders round the crankcase
      ...cylinders.map((id, i): Lump => { const a = (i * 40 + (i >= 9 ? 20 : 0)) * DEG; return box(id, [i < 9 ? 2.15 : 1.75, 0.46 * Math.cos(a), 0.46 * Math.sin(a)], [0.3, 0.27, 0.27], { hp: 16, dense: ENGINE * 0.6 }); }),
      // 205 US gallons between the two bulkheads that hold the wing, 100 behind the rear one; both self sealing
      box('main fuel tank', [-0.3, -0.4, 0], [1.1, 0.75, 0.95], { hp: 70, dense: FUEL, skin: 1.5 * DURAL, seals: 170, holds: { store: 'fuel', from: 0, to: 0.67 } }),
      box('rear fuel tank', [-1.3, -0.45, 0], [0.75, 0.6, 0.85], { hp: 55, dense: FUEL, skin: 1.5 * DURAL, seals: 170, holds: { store: 'fuel', from: 0.67, to: 1 } }),
      box('water tank', [1.0, 0.25, 0], [0.18, 0.4, 0.6], { hp: 12 }), box('oil tank', [1.05, 0.35, 0.0], [0.3, 0.45, 0.8], { hp: 25, skin: 1.5 * DURAL }),
      ...([1, -1] as const).flatMap((s) => [box(`oil cooler ${side(s)}`, [1.75, -0.7, s * 0.27], [0.4, 0.3, 0.3], { hp: 35, dense: CORE }),
        // compressed air comes forward along each side, exhaust goes back below it
        box(`air duct ${side(s)}`, [-1.2, -0.15, s * 0.52], [4.2, 0.22, 0.12], { hp: 60, skin: 0.8 * DURAL }), box(`exhaust pipe ${side(s)}`, [-1.0, -0.75, s * 0.42], [4.6, 0.17, 0.17], { hp: 45, skin: 1.2 }),
        box(`aileron rods ${side(s)}`, [-0.75, -0.35, s * 2.4], [0.035, 0.035, 3.4], { hp: 6, parent: `wing ${side(s)}1` }), box(`.50 box ${side(s)}`, [-0.35, -0.22, s * 3.9], [0.7, 0.16, 1.3], { hp: 26, parent: `wing ${side(s)}5` })]),
      box('air duct below', [-1.0, -0.95, 0], [4.4, 0.24, 0.5], { hp: 60, skin: 0.8 * DURAL }), box('intercooler', [-3.1, 0.0, 0], [0.7, 0.6, 0.75], { hp: 70, dense: CORE }),
      box('turbosupercharger', [-3.9, -0.45, 0], [0.55, 0.45, 0.6], { hp: 45, dense: ENGINE * 0.7 }), // 22 ft behind the airscrew (published)
      box('hydraulic pump', [1.2, -0.2, 0.25], [0.14, 0.14, 0.14], { hp: 6 }), box('hydraulic pipes', [-0.3, -0.7, 0.2], [1.4, 0.04, 0.06], { hp: 4 }),
      box('generator', [1.2, 0.0, -0.25], [0.28, 0.16, 0.16], { hp: 10 }), box('battery', [0.95, -0.3, 0.3], [0.25, 0.22, 0.25], { hp: 10 }),
      box('elevator cables', [-4.3, 0.1, 0.1], [5.0, 0.02, 0.02], { hp: 3 }), box('rudder cables', [-4.3, 0.1, -0.1], [5.0, 0.02, 0.02], { hp: 3 }),
      ...crew(-1.5, 0.12),
      // ---- armour: 9.5 mm of face hardened plate in front of and behind the cockpit (published), glass at the windscreen: 38 mm (1.5 in, published for the D)
      plate('front armour', [-0.62, 0.28, 0], [0.0095, 0.5, 0.75], 9.5), plate('back armour', [-1.78, 0.45, 0], [0.0095, 1.0, 0.6], 9.5), plate('armoured windscreen', [-0.75, 0.98, 0], [0.038, 0.3, 0.34], 38, GLASS),
      ...wing({
        name: 'wing', root: [0, -0.61, 0], half: HALF, strips: 8, area: 27.87, chord, twist: (t) => (1 - 3.96 * t) * DEG, dihedral: 5.5 * DEG, sweep, section: (t) => (t < 0.6 ? root : tip), mass: 1050, hp: 210, strength: BENDS, wring: WRING, build: wingBuild,
        hinges: (t, s) => [
          ...(t > 0.5 ? [{ on: 'ailerons', up: -s * 13 * DEG, down: s * 13 * DEG, tau: 0.405, stallGain: 0.4, drag: 0.012, cm: -0.55, twistQ: 76500, twistMach: TWISTS, via: `aileron rods ${side(s)}`, flutter: SHAKES }] : []),
          // slotted, 40 degrees
          ...(t > 0.1 && t < 0.5 ? [{ on: 'flaps', up: 40 * DEG, down: 0, tau: 0.42, stallGain: 0.55, drag: 0.06, cm: -0.25 }] : [])],
      }),
      ...wing({
        // 33 sq ft fixed and 22 moving (NACA), and the strip that runs through the body. Hinge line 22.6 ft behind the balance
        name: 'tailplane', root: [-6.27, 0.37, 0], half: 2.44, strips: 3, area: 5.95, chord: (t) => 1.7 * Math.sqrt(1 - 0.85 * t * t), twist: () => (2.5 - 0.55 * TAB) * DEG, dihedral: 0, sweep: (t) => -0.58 * t, section: () => plain,
        hinges: () => [{ on: 'elevator', up: (TAB - 30) * DEG, down: (20 + TAB) * DEG, tau: 0.55, stallGain: 0.5, drag: 0.03, cm: -0.6, flutter: SHAKES * 1.05 }], mass: 90, hp: 100, parent: 'rear body', strength: TAIL, build: tailBuild,
      }),
      // 13.3 sq ft fixed and 11.9 moving (NACA)
      ...[0, 1, 2].map((k) => strip({
        id: `fin ${k + 1}`, group: 'fin', at: [[-6.35, -6.63, -6.92][k], 0.65 + 0.607 * k, 0], span: 0.607, chord: [1.84, 1.35, 0.67][k], up: [0, 0, 1], section: plain, mass: 18, hp: 100, parent: k ? `fin ${k}` : 'rear body', build: tailBuild,
        hinges: [{ on: 'rudder', up: -28 * DEG, down: 28 * DEG, tau: 0.6, stallGain: 0.5, drag: 0.03, cm: -0.6, flutter: SHAKES * 1.05 }],
      })),
      ...([1, -1] as const).flatMap((s) => [0, 1, 2, 3].map((i) => { const z = 2.36 + 0.15 * i; return { kind: 'launcher' as const, id: `.50 ${side(s)}${i + 1}`, at: [1.14 - 0.13 * i, -0.6 + z * 0.096, s * z] as V3, mass: 29, hp: 18, stays: true, zone: { at: [0.3 - 0.13 * i, -0.6 + z * 0.096, s * z] as V3, size: [1.5, 0.12, 0.09] as V3 },
        parent: `wing ${side(s)}4`, by: ['current'], box: `.50 box ${side(s)}`, trigger: 'guns', store: `.50 ${side(s)}`, speed: 885, rate: 13.3, dir: [1, 0.0075, -s * z / 300] as V3, scatter: 0.0013, belt: belt50 }; })),
      ...([1, -1] as const).map((s) => ({ kind: 'contact' as const, id: s > 0 ? 'wheel R' : 'wheel L', at: [0.373, -2.15, s * 2.375] as V3, k: 215000, c: 16500, travel: 0.25, grip: 0.75, roll: 0.025,
        brake: { on: s > 0 ? 'brake R' : 'brake L', grip: 0.4 }, out: 'gear', hp: 95, limit: 150000, breaks: [s > 0 ? 'wheel R' : 'wheel L', s > 0 ? 'wing R3' : 'wing L3'] })),
      { kind: 'contact', id: 'tail wheel', parent: 'rear body', at: [-5.99, -0.78, 0], k: 90000, c: 5500, travel: 0.2, grip: 0.7, roll: 0.03, castor: true, out: 'gear', limit: 80000, breaks: ['rear body'] },
      { kind: 'contact', id: 'nose skid', at: [2.6, -0.8, 0], k: 290000, c: 16000, travel: 0.2, grip: 0.5, limit: 126000, breaks: ['airscrew', 'engine', 'pilot'] },
      { kind: 'contact', id: 'belly', at: [-0.4, -1.1, 0], k: 400000, c: 29000, travel: 0.2, grip: 0.45, limit: 270000, breaks: ['air duct below', 'main fuel tank', 'pilot', 'rear fuel tank'] },
      { kind: 'contact', id: 'tail skid', parent: 'rear body', at: [-7.4, 0.0, 0], k: 160000, c: 9000, travel: 0.2, grip: 0.5, limit: 90000, breaks: ['rear body', 'fin 3'] },
      { kind: 'contact', id: 'canopy', at: [-1.5, 1.3, 0], k: 270000, c: 16000, travel: 0.2, grip: 0.5, limit: 108000, breaks: ['pilot', 'fin 3'] },
      { kind: 'contact', id: 'tip skid R', parent: 'wing R8', at: [-0.1, -0.08, 6.1], k: 108000, c: 7000, travel: 0.2, grip: 0.5, limit: 45000, breaks: ['wing R8', 'wing R6'] },
      { kind: 'contact', id: 'tip skid L', parent: 'wing L8', at: [-0.1, -0.08, -6.1], k: 108000, c: 7000, travel: 0.2, grip: 0.5, limit: 45000, breaks: ['wing L8', 'wing L6'] },
    ],
  };
}
