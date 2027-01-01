/**
 * What aircraft are made of, as the sim wants it: how much hard steel plate each stands for, and how fast what is inside gets out of a hole.
 * Rounds and belts are here too, because both sides of a hit have to be measured in the same units.
 */
import type { V3 } from '../sim/math';
import type { Crew, Lump, Need, Round, Spread, Supply } from '../sim/parts';

/** mm of hard plate that 1 mm is worth. Dural and glass are estimates: a plate of dural has to weigh about as much as the steel it replaces. */
export const STEEL = 1, DURAL = 0.3, GLASS = 0.2;
/** the same for a metre of what a part is full of. A metre of fuel all but stops a rifle bullet; an engine stops everything here. Estimates. */
export const FUEL = 14, FLESH = 12, ENGINE = 120, CORE = 25;

/** A box that can be hit. It weighs nothing of its own: its weight is already in the lumps that balance the aircraft. */
export const box = (id: string, at: V3, size: V3, more: Partial<Lump> = {}): Lump => ({ kind: 'lump', id, at, size, stays: true, ...more });
/** A sheet put there to stop things, `mm` of some material across its thinnest side. */
export const plate = (id: string, at: V3, size: V3, mm: number, of = STEEL, more: Partial<Lump> = {}): Lump => { const thin = Math.min(...size); return box(id, at, size, { dense: mm * of / thin, ...more }); };

/** litres a second through 1 mm2 at a pressure in Pa: Torricelli, with six tenths of the hole in use */
export const pours = (pressure: number, kgPerLitre = 1) => 0.6 * Math.sqrt(2 * pressure / (1000 * kgPerLitre)) * 1e-3;

/**
 * The person flying, in the pieces that matter: chest, head, the arm on the stick, the arm on the throttle, legs on the rudder.
 * Five litres of blood. Fainting at 35 to 40% lost and dying at about half are textbook figures; how fast a wound bleeds is an estimate.
 */
export const crew = (x: number, seat: number): Lump[] => [
  box("pilot's head", [x - 0.02, seat + 0.7, 0], [0.22, 0.25, 0.17], { hp: 4, dense: FLESH, brain: true }),
  box("pilot's right arm", [x + 0.25, seat + 0.32, 0.24], [0.5, 0.14, 0.11], { hp: 12, dense: FLESH }),
  box("pilot's left arm", [x + 0.25, seat + 0.32, -0.24], [0.5, 0.14, 0.11], { hp: 12, dense: FLESH }),
  box("pilot's legs", [x + 0.5, seat - 0.02, 0], [0.8, 0.22, 0.36], { hp: 22, dense: FLESH }),
];
export const blood: Supply = {
  id: 'blood', full: 5, least: 0.6, leak: 3e-4, vital: { part: 'pilot', below: 0.5 },
  through: [{ part: 'pilot' }, { part: "pilot's head" }, { part: "pilot's right arm", share: 0.25 }, { part: "pilot's left arm", share: 0.25 }, { part: "pilot's legs", share: 0.35 }],
};

export const pilot: Crew = { blood: 'blood', holds: ['pitch', 'roll', 'yaw', 'guns', 'cannon'] };
/** What an aircraft with one engine cannot fly without. Half a wing gone is a wing gone; with fewer than three of six pieces of elevator it cannot be landed. */
export const needs = (run: string): Need[] => [
  { id: 'tail', parts: ['rear body'], off: true, final: true }, { id: 'wing', parts: ['wing R5', 'wing L5'], off: true, final: true },
  { id: 'elevators', parts: [run], hinges: { on: 'elevator', least: 3 } }, { id: 'engine', parts: ['engine'] }, { id: 'engine', parts: ['airscrew'], off: true },
];

// ---- rounds. Weights and speeds are published; drag was there before; how much is burst and how much goes through is noted at each
const rifle = { mass: 0.0113, drag: 0.0000142, life: 2.6, bore: 7.7, size: 1 };
/** .303: armour piercing had to go through 10 mm at 100 yards (proof test, published). Belts of half piercing, half incendiary are usual for 1943; the exact mix is an estimate */
const ap303: Round = { ...rifle, name: '.303 armour piercing', pierce: 11 }, inc303: Round = { ...rifle, name: '.303 incendiary', mass: 0.0098, pierce: 3, fire: 0.12 };
export const belt303: Round[] = [ap303, inc303, ap303, inc303, { ...ap303, name: '.303 tracer', tracer: true, fire: 0.03 }];
/** 20 mm Hispano: 130 g with 6 to 11 g of explosive (published); the solid one goes through 22 mm close up (War Thunder). One of each in turn is usual for the RAF. Every third is drawn as a tracer to help aiming */
const hispano = { mass: 0.13, drag: 0.000105, life: 3.2, bore: 20, size: 2 };
const heHispano: Round = { ...hispano, name: '20 mm high explosive incendiary', pierce: 6, blast: 10, shards: { n: 45, pierce: 5 }, fire: 0.35 }, sap: Round = { ...hispano, name: '20 mm semi armour piercing incendiary', pierce: 22, fire: 0.25 };
export const beltHispano: Round[] = [heHispano, sap, { ...heHispano, tracer: true }, sap, heHispano, { ...sap, tracer: true }];
/** MG 151/20. Mine shell: 92 g, 19 g of explosive, thin case, 800 m/s. Ordinary shell and piercing incendiary: 117 g, 705 m/s; the latter goes through up to 24 mm at 100 m (all published). The belt is an estimate */
const mg151 = { drag: 0.0001, life: 3, bore: 20, size: 2 };
const mine: Round = { ...mg151, name: '20 mm mine shell', mass: 0.092, speed: 800, pierce: 3, blast: 18.6, shards: { n: 12, pierce: 2 }, fire: 0.35 };
export const belt151: Round[] = [mine, { ...mg151, name: '20 mm piercing incendiary', mass: 0.117, speed: 705, pierce: 26, fire: 0.25 }, { ...mg151, name: '20 mm explosive tracer', mass: 0.117, speed: 705, pierce: 6, blast: 3.7, shards: { n: 40, pierce: 5 }, fire: 0.3, tracer: true }];
/** MG FF/M: the same shells from a shorter case, so slower: mine shell 700 m/s, the ordinary ones 585 (published). Piercing at that speed is worked down from the MG 151's with the square of the speed, an estimate */
export const beltFFM: Round[] = belt151.map((r) => ({ ...r, speed: r.mass < 0.1 ? 700 : 585, pierce: r.pierce > 10 ? 18 : r.pierce }));
/** 7.92 mm MG 17: steel cored SmK, 11.5 g at 755 m/s, through about 10 mm at 100 m; the incendiary P is 10.1 g (published). The mix is an estimate */
const mg17 = { ...rifle, bore: 7.92, mass: 0.0115 }, ap792: Round = { ...mg17, name: '7.92 mm armour piercing', pierce: 11.5 }, inc792: Round = { ...mg17, name: '7.92 mm incendiary', mass: 0.0101, pierce: 3, fire: 0.12 };
export const belt17: Round[] = [ap792, inc792, ap792, { ...ap792, name: '7.92 mm tracer', tracer: true, fire: 0.03 }];
/** 13 mm MG 131: piercing 38.5 g, 17 mm at 100 m; explosive 34 g with 3.5% of it burst (published). One of each in turn is an estimate */
const mg131 = { drag: 0.000037, life: 2.8, bore: 13, size: 1 };
const ap13: Round = { ...mg131, name: '13 mm armour piercing', mass: 0.0385, speed: 710, pierce: 19 }, he13: Round = { ...mg131, name: '13 mm explosive incendiary', mass: 0.034, speed: 750, pierce: 4, blast: 1.2, shards: { n: 15, pierce: 2.5 }, fire: 0.2 };
export const belt131: Round[] = [ap13, he13, ap13, { ...he13, tracer: true }];

/** 20 mm Type 99 Mark 1, an Oerlikon FF made in Japan: 128 g at 600 m/s (published). Piercing 19 mm close up is War Thunder's. What is burst in it and the belt are estimates, after the Oerlikon shell it came from */
const type99 = { drag: 0.000105, life: 3, bore: 20, size: 2, mass: 0.128 };
const he99: Round = { ...type99, name: '20 mm explosive incendiary', pierce: 5, blast: 9, shards: { n: 45, pierce: 4 }, fire: 0.3 };
export const belt99: Round[] = [he99, { ...he99, name: '20 mm explosive tracer', blast: 5, fire: 0.25, tracer: true }, { ...type99, name: '20 mm armour piercing', pierce: 19, fire: 0.05 }];
/** 7.7 mm Type 97: a Vickers that fires the British .303 round made in Japan, at 745 m/s (published), so the bullets are taken to be as the British ones of 1941. The mix is an estimate */
const ap77: Round = { ...ap303, name: '7.7 mm armour piercing' };
export const belt97: Round[] = [{ ...ap77, name: '7.7 mm ball', pierce: 7 }, ap77, { ...inc303, name: '7.7 mm incendiary' }, { ...ap77, name: '7.7 mm tracer', tracer: true, fire: 0.03 }];

/**
 * .50 M2 aircraft Browning. Piercing M2: 45.9 g at 875 m/s; piercing incendiary M8: 43 g at 887 m/s (published for the aircraft barrel).
 * Both go through about 22 mm of hard plate close up. Two of M8 to one of M2 with some tracer is an estimate for late 1943
 */
const fifty = { drag: 0.000036, life: 3, bore: 12.7, size: 1 };
const api50: Round = { ...fifty, name: '.50 piercing incendiary', mass: 0.043, speed: 887, pierce: 22, fire: 0.22 }, ap50: Round = { ...fifty, name: '.50 armour piercing', mass: 0.0459, speed: 875, pierce: 23 };
export const belt50: Round[] = [api50, api50, ap50, api50, { ...api50, name: '.50 tracer', tracer: true, pierce: 18 }];

/**
 * How far one aircraft strays from the next. Fourteen aluminium box beams made alike and broken in the US Navy's laboratory (report NADC-72056-VT, table 3)
 * failed 4.5% apart (standard deviation): split evenly here between the whole aircraft and each piece of it. The other two are estimates.
 */
export const built: Spread = { whole: 0.032, part: 0.032, hp: 0.2, shake: 0.025 };

/**
 * The hardest crash that still leaves a wreck lying there, J for each kg of it. NACA flew whole aircraft into the ground (TN 4158, 1958). The hardest its FH-1 fighters had was
 * 27 degrees at about 110 mph: they ploughed in and the nose broke off, but the cockpit held. That comes to 1,070 with the grip this sim gives a torn nose. Nothing harder was
 * tried with a fighter, so where one leaves nothing at all is an estimate: here, anything past the hardest that is known to have left an airframe.
 */
export const CRASH = 1070;
