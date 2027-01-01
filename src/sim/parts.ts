/**
 * What the sim can be given. A machine is a list of parts that weigh something, push air about,
 * turn shafts, touch the ground or launch things. Nothing in src/sim knows what the parts add up to.
 */
import type { V3 } from './math';

/** How a section of foil behaves at every angle. Angles in radians, slopes per radian, all two-dimensional. */
export interface Section {
  slope: number; zero: number;
  /** angle from zero lift where the flow lets go, upright and inverted, and how sharply */
  stall: number; stallNeg: number; soft: number;
  cd0: number; cdLift: number; cm: number;
  /** Mach number where drag starts to climb at zero lift, and how much lift brings it forward */
  mach: number; machLift: number;
  /** the stalling angle shrinks with Mach: from where, and the share of it lost per Mach beyond; [0.12, 0.6] if left out */
  stallMach?: [number, number];
}
/** A hinged trailing part of a foil. Follows an actuator. */
export interface Hinge {
  on: string;
  /** radians at actuator +1 and at -1; positive is trailing edge towards the back of the normal (more lift) */
  up: number; down: number;
  /** change of zero lift angle per radian */
  tau: number;
  /** share of that which also raises the stalling lift */
  stallGain: number;
  /** drag at full travel, on this part's own area */
  drag: number;
  /** pitching moment per radian */
  cm: number;
  /** dynamic pressure at which the structure twists away all the effect */
  twistQ?: number;
  /** [Mach number, how many times more it twists there than at low speed]: the pull of the hinged part moves back, and grows, near the speed of sound. Not counted if left out */
  twistMach?: readonly (readonly [number, number])[];
  /** its own piece of the control run: once that is cut it trails in the wind */
  via?: string;
  /** speed at sea level density, m/s, past which it starts to shake itself off */
  flutter?: number;
}
export interface Common {
  id: string; at: V3;
  mass?: number; size?: V3;
  /** hit points; at 0 a part has come off, or is wrecked where it is if it `stays`. Omitted: cannot be damaged */
  hp?: number;
  stays?: boolean;
  /** where it can be hit, when that is not the box its weight fills */
  zone?: { at: V3; size: V3 };
  /** what a round has to get through, in mm of hard steel plate: on each face, and for every metre inside */
  skin?: number; dense?: number;
  /** the largest hole, mm2, that closes itself */
  seals?: number;
  /** comes off when this one does */
  parent?: string;
}
export interface Lump extends Common {
  kind: 'lump';
  /** weight comes from what is left in a store */
  store?: string;
  /** drag areas (Cd times A) moving along each body axis, m2 */
  drag?: V3;
  /** air volume of a long body, which makes it want to turn broadside */
  volume?: number;
  /** extra drag area that an actuator puts out, m2 */
  dragOn?: { on: string; area: number };
  /** without this part control inputs go nowhere */
  brain?: boolean;
  /** which part of a store is in here, as shares of what it holds when full: a hole only drains what is above it */
  holds?: { store: string; from: number; to: number };
  /** bending moment at its front end that breaks it, N m, from the foils that hang on it */
  strength?: number;
}
export interface Foil extends Common {
  kind: 'foil';
  /** foils in one group form one continuous sheet */
  group: string;
  area: number; chord: number;
  /** half span vector from this point to its right hand edge */
  half: V3;
  /** chord direction (forward) and normal, unit */
  fwd: V3; up: V3;
  section: Section;
  hinges?: Hinge[];
  /** bending moment at the inner edge that breaks it, N m, when the load is along `up` */
  strength?: number;
  /** twisting moment at the inner edge that breaks it, N m */
  twist?: number;
  build: Build;
}
/** How a foil is put together. Two booms, one near each face, joined by a web, with a skin over it that shares the bending and carries the twisting. */
export interface Build {
  /** thickness over chord */
  thick: number;
  /** each face, in mm of hard plate */
  skin: number;
  /** where the web stands, as a share of the chord from the front, how wide the booms are and how deep, m */
  web: number; wide: number; deep: number;
  /** share of the bending carried by the booms; the rest is in the skin */
  share: number;
  /** strength against load the other way, over strength along `up` */
  down: number;
  /** share of the breaking load where it starts to stay bent */
  yields: number;
}
/**
 * Something kept in a vessel or made on the way, that has to reach a place to do its work: a liquid or a gas in pipes, or current in wires.
 * Holes in whatever it runs through let it out.
 */
export interface Supply {
  id: string;
  /** what there is when full; with `store` the amount is that store's */
  full: number; store?: string;
  /** below this share it does no more work */
  least: number;
  /** lost per second through every mm2 of hole, and for a gas in proportion to what is left */
  leak: number; gas?: boolean;
  /** what it runs through; `share` is how much of a hole there opens into it. A branch with a valve can be shut off. `cools` is the part of a motor's heat that branch gets rid of */
  through: { part: string; share?: number; valve?: boolean; cools?: number }[];
  /**
   * made by a part driven by a motor, per second at rated speed. `direct`: the store sits beside the line and not in it, so what is made reaches its
   * users even with nothing in store, or with holes in it
   */
  made?: { motor: string; by: string; rate: number; direct?: boolean };
  /** used per second when none is being made */
  drain?: number;
  /** feeds a fire */
  burns?: boolean;
  /** a part that dies when less than this share is left */
  vital?: { part: string; below: number };
}
/**
 * Something a motor needs a steady supply of, drawn from the bottom of a vessel. When the load no longer holds the liquid
 * against the outlet, what is already on its way lasts a while, then the supply stops until the outlet is covered again.
 */
export interface Feed {
  id: string; what: 'fuel' | 'oil' | 'coolant';
  /** load along the body's own up axis, in g, below which the outlet is uncovered */
  below: number;
  /** seconds until it runs dry, and seconds of proper load until it flows again */
  lasts: number; back: number;
  /** share of power lost for good each second it is dry at rated speed */
  wear?: number;
}
/** A level of effort a motor may only be held at for so long. Beyond that it loses power for good, a little at a time. */
export interface Rating {
  /** measured by the power it would give unworn, W, by speed in rad/s, or by the speed of its turbo in rad/s */
  by: 'power' | 'speed' | 'turbo'; above: number;
  /** seconds allowed, and seconds of rest that give all of it back */
  for: number; rest: number;
  /** share of power lost each second past that */
  wear: number;
}
export interface Shaft { id: string; inertia: number; start?: number }
export interface Motor extends Common {
  kind: 'motor';
  shaft: string;
  /** motor turns per shaft turn */
  gear: number;
  /** rated speed, rad/s of the motor */
  rated: number;
  /** full power in W against intake pressure in Pa, one line for each gear of the blower; best one is used */
  power: readonly (readonly (readonly [number, number])[])[];
  /** pressure after the blower at full power, Pa, for whoever wants to read it on a gauge; changes nothing about how it runs */
  full?: number;
  /** outside pressures in Pa below which the blower moves on to its next line; left out, it always runs the better one */
  change?: readonly number[];
  /** supplies that move it on; without them it stays on the first */
  changeBy?: string[];
  /** share of dynamic pressure recovered at the intake */
  ram: number;
  /** lever position to share of full power, for levers 0 to 1 and beyond */
  lever: readonly (readonly [number, number])[];
  /**
   * A lever setting held to less intake pressure than full power, with the power that gives, written as `power` is. A throttle cannot hold what the blower no
   * longer delivers, so high up it loses little against full power where low down it loses much. Settings above it lie in between, those below are shares of it by `lever`.
   */
  eased?: { lever: number; power: readonly (readonly (readonly [number, number])[])[] };
  throttle: string; ignition: string; fuel: string;
  /** `what` is also the name of a supply, if the machine has one: when that runs out the motor goes without */
  feeds?: Feed[]; ratings?: Rating[];
  /** kg per joule */
  burn: number;
  /** thrust from the exhaust, N per W of shaft power at sea level */
  jet: number;
  /** degrees C: heat made per W, loss per degree still and per degree per m/s, limit */
  heat: { cap: number; make: number; lose: number; wind: number; limit: number; /** an actuator that lets more air through, and how much more at full travel */ vent?: { on: string; gain: number }; /** cooled by air on its own metal, with no liquid in between */ fins?: Fins };
  /** without it the motor breathes what the air and its own speed give it */
  turbo?: Turbo;
  inject?: Inject;
  /** pieces it is made of, each a part of its own: a wrecked one takes its share of the power with it and the rest run on */
  pieces?: string[];
}
/**
 * A compressor in front of the motor's own intake, driven by a turbine in its exhaust. A regulator lets exhaust past the turbine as long as the intake
 * has the pressure it is set to, and shuts that way out as the air gets thinner, until the wheel is as fast as it may go. From there up the pressure falls.
 * The motor's `power` is then read at the pressure delivered, not at that of the air outside.
 */
export interface Turbo {
  /** pressure it is set to deliver, Pa */
  holds: number;
  /** the fastest the wheel may turn, rad/s, and its inertia, kg m2 */
  most: number; inertia: number;
  /** work put into every kg of air, J, over the square of the speed: slip and losses in the wheel are in it, so it is that of a loss free compression */
  head: number;
  /** share of the work at the wheel that ends as pressure */
  good: number;
  /** air the motor breathes, kg per J of its work */
  draw: number;
  /** work the turbine could take out of the exhaust if it could let it down to nothing, J per J of the motor's work */
  gives: number;
  /** pressure that dams up in front of the turbine with all the exhaust going through it, Pa per W of the motor's power, as if nothing pressed from behind */
  dams: number;
  /** exhaust the regulator lets past the turbine blows overboard at that pressure: the share of its push that points backwards; none if left out */
  astern?: number;
  /** the part the wheel is in; what carries the air to the motor, and the exhaust to the turbine. `wide` is the hole, mm2, that loses as much as gets through */
  part?: string; ducts?: string[]; pipes?: string[]; wide?: number;
}
/** Something let into the intake to keep a motor from knocking, so that it can be pushed further. */
export interface Inject {
  store: string;
  /** flows with the lever beyond this, kg/s */
  from: number; use: number;
  /** greatest share of full power without it */
  dry: number;
}
/**
 * Metal cooled by the air that is pushed between its fins. What it sheds does not go up in step with the flow, and hot metal takes less heat from the
 * burning gas than cool metal does, so its temperature settles by itself where a liquid would go on to boil. The form is that of NACA report 612.
 * With this, `make` is the heat per W at the motor's greatest power with the metal at its limit, and `wind` the loss per degree per m/s at 100 m/s.
 */
export interface Fins {
  /** what the loss goes with: the flow of air to this power. NACA's cylinders: 0.68 */
  flow: number;
  /** what the heat goes with: the power to this power, 0.64 there, and the temperature the gas seems to have, degrees C, 620 there */
  power: number; gas: number;
  /** speed of the wind that would push as hard as the fan the motor drives does at rated speed, m/s */
  fan?: number;
  /** temperature it runs at when nothing is wrong, degrees C */
  usual: number;
}
export interface Rotor extends Common {
  kind: 'rotor';
  shaft: string;
  /** +1 turns clockwise seen from behind */
  spin: 1 | -1;
  radius: number; blades: number;
  /** [r/R, chord m, twist rad relative to 0.7 R] */
  blade: readonly (readonly [number, number, number])[];
  section: Section;
  /** blade angle limits at 0.7 R, radians, and how fast it moves */
  pitch: [number, number]; pitchRate: number;
  /** blade angle when it is met already running, radians */
  cruise?: number;
  /** shaft speed held, rad/s, against lever position */
  governor: readonly (readonly [number, number])[];
  lever: string;
  /** blade angle is held by this motor's oil: without it the blades slide to their flattest at this rate, rad/s */
  oil?: { motor: string; slide: number };
  /** supply that moves the blades: without it they stay at the angle they have */
  by?: string;
}
export interface Contact extends Common {
  kind: 'contact';
  /** spring N/m, damping N s/m, travel m */
  k: number; c: number; travel: number;
  grip: number;
  /** a wheel rolls forward with this resistance; without it the point just scrapes */
  roll?: number;
  brake?: { on: string; grip: number };
  /** radians of steer at +1 */
  steer?: { on: string; angle: number };
  /** swings freely */
  castor?: boolean;
  /** a castor that is pinned straight ahead while this actuator is past `beyond`; the pin drops in once the wheel trails straight */
  pinned?: { on: string; beyond: number };
  drive?: { shaft: string; gear: number; radius: number; brakes?: boolean };
  /** only touches when this actuator is out */
  out?: string;
  /** force that breaks things, and what breaks */
  limit?: number; breaks?: string[];
}
export interface Launcher extends Common {
  kind: 'launcher';
  trigger: string; store: string;
  /** muzzle speed used for aiming; a round may have its own */
  speed: number; rate: number; dir: V3; scatter: number;
  /** what is in the belt, over and over */
  belt: Round[];
  /** supplies it cannot fire without, and the part its rounds come through */
  by?: string[]; box?: string;
}
export interface Round {
  name: string;
  mass: number; drag: number; life: number;
  /** m/s, if not the launcher's own */
  speed?: number;
  /** calibre, mm */
  bore: number;
  /** mm of hard plate it goes through square on at muzzle speed */
  pierce: number;
  /** explosive, grams: goes off just inside the first thing it meets */
  blast?: number;
  /** pieces of the case thrown out, and what each goes through */
  shards?: { n: number; pierce: number };
  /** chance of setting light to what leaks where it strikes */
  fire?: number;
  /** can be seen, and how large that looks */
  tracer?: boolean; size: number;
}
/** An arm that swings down from `at`, to catch a cable with its end and be held back by it. */
export interface Hook extends Common {
  kind: 'hook';
  length: number;
  /** radians below straight back: put away, and as far down as it goes */
  swing: [number, number];
  /** lets it down; taken in it also lets go of a cable */
  on: string;
  /** what presses it down, N m, and what damps its swing, N m per rad/s */
  press: number; damp: number;
  /** share of its speed it bounces back with off something hard */
  bounce: number;
  /** pull it is made to work at, N. It tears out at half as much again, the usual margin between the two */
  limit: number;
}
export type Part = Lump | Foil | Motor | Rotor | Contact | Launcher | Hook;

/** Turns an input into a position, with speed limits and a limit on effort. */
export interface Actuator {
  id: string; input: string;
  /** share of full travel per second */
  rate: number;
  /** air load it can hold: full travel up to this dynamic pressure, less beyond it */
  holdQ?: number;
  /** torn off above this dynamic pressure when out */
  maxQ?: number;
  /** worked by a thermostat on a motor while the input is 0: opens above one temperature, shuts below another. Input +1 holds it open, -1 shut */
  warm?: { motor: string; opens: number; shuts: number; /** moves smoothly between the two instead of snapping */ even?: boolean };
  /** lives in this part */
  via?: string;
  /** supply that moves it, and what happens without: it stays put, goes back in, or can still be let out once */
  by?: string[]; without?: 'hold' | 'in' | 'out';
  /** the part that does the pushing: the worse its state the less it can hold */
  hand?: string;
  /** dynamic pressure at which these are torn off when it is out */
  tears?: { q: number; parts: string[] };
}
/** Whoever works the controls, as far as their body matters. Parts marked `brain` are where they can be killed. */
export interface Crew {
  /** the supply that is their blood */
  blood: string;
  /** inputs that go slack when they pass out; the rest stay where they were left */
  holds: string[];
}
/** Something it cannot do without. Lost when any of `parts` is wrecked, or has come `off`, or when fewer than `least` foils still have their hinged part on this actuator. */
export interface Need {
  id: string; parts: string[]; off?: boolean;
  hinges?: { on: string; least: number };
  /** nobody can save it after that; otherwise it can still be left in good order */
  final?: boolean;
}
export interface Store { id: string; amount: number; unitMass: number; /** what to call it, when several belong together */ label?: string }
/** How far one example strays from the next, as standard deviations about the figures in the plan. */
export interface Spread {
  /** breaking load, of all of it together and of each part on its own */
  whole: number; part: number;
  /** what a hit part puts up with */
  hp: number;
  /** speed at which hinged parts start to shake */
  shake: number;
}
export interface Blueprint {
  /** left out, every example is exactly as planned */
  spread?: Spread;
  name: string;
  /** the hardest crash that leaves anything standing, J for each kg of it: what its structure can take in by crushing, over all the blows it has had */
  takes: number;
  parts: Part[]; shafts: Shaft[]; actuators: Actuator[]; stores: Store[]; supplies?: Supply[];
  crew?: Crew; needs?: Need[];
}
