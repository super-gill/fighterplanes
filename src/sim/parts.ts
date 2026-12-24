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
}
export interface Common {
  id: string; at: V3;
  mass?: number; size?: V3;
  /** hit points; a part at 0 has come off. Omitted: cannot be damaged */
  hp?: number;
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
  /** bending moment at the inner edge that breaks it, N m */
  strength?: number;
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
  /** measured by the power it would give unworn, W, or by speed in rad/s */
  by: 'power' | 'speed'; above: number;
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
  /** outside pressures in Pa below which the blower moves on to its next line; left out, it always runs the better one */
  change?: readonly number[];
  /** share of dynamic pressure recovered at the intake */
  ram: number;
  /** lever position to share of full power, for levers 0 to 1 and beyond */
  lever: readonly (readonly [number, number])[];
  throttle: string; ignition: string; fuel: string;
  feeds?: Feed[]; ratings?: Rating[];
  /** kg per joule */
  burn: number;
  /** thrust from the exhaust, N per W of shaft power at sea level */
  jet: number;
  /** degrees C: heat made per W, loss per degree still and per degree per m/s, limit */
  heat: { cap: number; make: number; lose: number; wind: number; limit: number; /** an actuator that lets more air through, and how much more at full travel */ vent?: { on: string; gain: number } };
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
  /** shaft speed held, rad/s, against lever position */
  governor: readonly (readonly [number, number])[];
  lever: string;
  /** blade angle is held by this motor's oil: without it the blades slide to their flattest at this rate, rad/s */
  oil?: { motor: string; slide: number };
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
  drive?: { shaft: string; gear: number; radius: number; brakes?: boolean };
  /** only touches when this actuator is out */
  out?: string;
  /** force that breaks things, and what breaks */
  limit?: number; breaks?: string[];
}
export interface Launcher extends Common {
  kind: 'launcher';
  trigger: string; store: string;
  speed: number; rate: number; dir: V3; scatter: number;
  round: { mass: number; drag: number; damage: number; blast: number; life: number; tracer: number; size: number };
}
export type Part = Lump | Foil | Motor | Rotor | Contact | Launcher;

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
}
export interface Store { id: string; amount: number; unitMass: number }
export interface Blueprint {
  name: string;
  parts: Part[]; shafts: Shaft[]; actuators: Actuator[]; stores: Store[];
}
