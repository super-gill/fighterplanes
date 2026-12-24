/** What a wartime trial looks like to the checks. One file per aircraft beside this one, all flown by ../_trials.ts. */
import type { Blueprint } from '../../src/sim/parts';

/**
 * tuned: numbers in the vehicle file were set with this trial in view, so agreeing with it proves little.
 * kept: nothing was adjusted to match it, though it was in view while the work was done.
 */
export type Role = 'tuned' | 'kept';
/** measured in flight or tunnel; worked: calculated at the time; quoted: a measurement we only have second hand */
export type Standing = 'measured' | 'worked' | 'quoted';
interface Common {
  name: string; source: string; role: Role; standing: Standing;
  /** how the trial aircraft differed from the one in the sim, if it did */
  differs?: string;
  /** biggest typical miss allowed, in percent; left out: shown but not judged */
  allow?: number;
  /** changes to the vehicle for this trial only, such as another engine rating */
  fit?(plan: Blueprint): Blueprint;
}
/** Climb on a speed schedule. [height ft, true speed mph, rate ft/min] */
export interface ClimbTrial extends Common { kind: 'climb'; lb: number; vents: 1 | -1; rows: [number, number, number][] }
/** Steady rate of climb at one height and speed */
export interface SpotTrial extends Common { kind: 'spot'; lb: number; rows: { ft: number; mph: number; vents: 1 | -1; rate: number }[] }
/** All-out level speed. [height ft, true speed mph] */
export interface LevelTrial extends Common { kind: 'level'; lb: number; rows: [number, number][] }
/** Rate of roll, stick as far as the pilot can pull it. [indicated mph, degrees a second] */
export interface RollTrial extends Common { kind: 'roll'; ft: number; rows: [number, number][] }
/** Highest lift coefficient on the whole wing area, power off, at a speed in mph and height */
export interface LiftTrial extends Common { kind: 'lift'; ft: number; mph: number; area: number; value: number }
/** Drag at one Mach number over drag at a low one, same lift coefficient, airscrew off */
export interface WaveTrial extends Common { kind: 'wave'; area: number; cl: number; rows: [number, number][] }
/** Zero lift drag area, sq ft, airscrew off, at low speed */
export interface DragTrial extends Common { kind: 'drag'; area: number; value: number }
/** Quickest circle that holds height and speed */
export interface TurnTrial extends Common { kind: 'turn'; lb: number; ft: number; seconds: number; radius?: number }
/** Long dive: [height ft, Mach number] passed on the way */
export interface DiveTrial extends Common { kind: 'dive'; lb: number; ft: number; mach: number; angle: number; rows: [number, number][] }
export type Trial = ClimbTrial | SpotTrial | LevelTrial | RollTrial | LiftTrial | WaveTrial | DragTrial | TurnTrial | DiveTrial;
export interface TrialSet { what: string; plan(): Blueprint; trials: Trial[] }
