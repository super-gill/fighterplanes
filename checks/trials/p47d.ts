/**
 * P-47D-10-RE 43-75035 as Republic and Wright Field flew it in October 1943: R-2800-63, A-17 turbo regulator, water injection, 56 inHg and 2,700 rpm (lever at 1.1),
 * Curtiss 714-1C2-12 airscrew, 13,234 lb. Later airscrews with wide blades, 100/150 fuel and boosts of 64 inHg and more are left out.
 */
import { p47 } from '../../src/vehicles/p47';
import type { Blueprint } from '../../src/sim/parts';
import type { TrialSet } from './kinds';

const OCT = 'Memorandum report Eng-47-1652-A, P-47D-10 43-75035, 11 October 1943 (wwiiaircraftperformance.org/p-47/p-47.html)';
const SEP = 'Memorandum report Eng-47-1649-A, P-47D 42-74616, 28 September 1943 (same page)';
const TUNNEL = 'NACA ACR 5D20, 0.3 scale P-47D in the Ames 16 foot tunnel, May 1945 (ntrs.nasa.gov/citations/20150011311)';
const LIFT = 'NACA ACR L4I27, P-47C-1 pulled up sharply, September 1944, figure 1 (ntrs.nasa.gov/citations/19930092728)';
/** The climb on record took longer than the emergency rating allows, and the report has no wear: its engine is spared the clock */
const spared = (plan: Blueprint): Blueprint => ({ ...plan, parts: plan.parts.map((p) => p.kind === 'motor' ? { ...p, ratings: [] } : p) });
/** speed for best climb by the handbook, 165 mph indicated, as true speed */
const v165 = (ft: number) => Math.round(165 / Math.pow(1 - ft * 0.3048 / 44331, 2.12795));

export const p47d: TrialSet = {
  what: 'P-47D-10', plan: () => p47(1),
  trials: [
    { kind: 'level', name: 'level speed, 56 inHg and water', source: OCT, role: 'tuned', standing: 'measured', allow: 2.5, lb: 13234, fit: spared, differs: 'only the speed at sea level was used for tuning', rows: [[0, 333], [5000, 353], [10000, 372], [15000, 390], [20000, 406], [25000, 421], [30000, 433], [31000, 435], [33000, 430], [35000, 422], [38000, 404]] },
    { kind: 'climb', name: 'climb, 56 inHg and water, cowl flaps open', source: OCT, role: 'tuned', standing: 'measured', allow: 8, lb: 13234, vents: 1, fit: spared, differs: 'climbing speed is not in the report: taken as 165 mph indicated, the handbook\'s. The rate low down set the drag of the cooling flaps', rows: ([[5000, 2810], [10000, 2680], [15000, 2460], [20000, 2180], [25000, 1860], [28000, 1520], [30000, 1400], [34000, 950]] as const).map(([ft, w]) => [ft, v165(ft), w]) },
    { kind: 'level', name: 'level speed, 52 inHg dry', source: SEP, role: 'kept', standing: 'measured', allow: 3, lever: 1, lb: 13200, fit: spared, differs: 'an earlier D with an A. O. Smith airscrew and the older engine without water', rows: [[5500, 329.5], [27000, 417], [27800, 415]] },
    { kind: 'climb', name: 'climb, 52 inHg dry, cowl flaps open', source: SEP, role: 'kept', standing: 'measured', allow: 10, lever: 1, lb: 13200, vents: 1, fit: spared, differs: 'as above', rows: [[5000, 176.5, 2215], [10000, 191, 2120], [15000, 206.5, 2020], [20000, 224.5, 1900], [23800, 240, 1805]] },
    { kind: 'wave', name: 'drag rise with Mach number', source: TUNNEL + ', figure 5 at a lift coefficient of 0.1', role: 'tuned', standing: 'measured', allow: 15, differs: 'a smooth model without airscrew, so its drag at low speed is less than ours', area: 27.87, cl: 0.1, rows: [[0.6, 1.04], [0.7, 1.16], [0.75, 1.42], [0.78, 1.85], [0.8, 2.35]] },
    { kind: 'roll', name: 'rate of roll, 50 lb on the stick', source: 'NACA report 868, figure 47, P-47C-1 (ntrs.nasa.gov/citations/19930090943)', role: 'tuned', standing: 'measured', allow: 8, ft: 10000, differs: 'a C-1, same wing and ailerons', rows: [[160, 57], [200, 73], [230, 83.5], [260, 84], [300, 81], [350, 74], [380, 68]] },
    { kind: 'lift', name: 'highest lift coefficient, gliding', source: 'stall at 113 mph indicated at 12,500 lb, P-47 pilot\'s handbook as given in A2A\'s manual, and 105 mph at 12,565 lb, P-47B report PHQ-M-19-1417-A as quoted on forum.il2sturmovik.com', role: 'tuned', standing: 'quoted', allow: 8, differs: 'the two stalling speeds make 1.27 and 1.48; the mean is used', ft: 5000, mph: 118, area: 27.87, value: 1.38 },
    { kind: 'lift', name: 'highest lift coefficient near Mach 0.5', source: LIFT, role: 'tuned', standing: 'measured', allow: 20, differs: 'in flight the stall came on so fast that the lift overshot what a steady test, as here, can give', ft: 25500, mph: 353, area: 27.87, value: 1.2 },
    { kind: 'dive', name: 'dive at 30 degrees from 40,000 ft', source: TUNNEL + ', figure 63', role: 'kept', standing: 'worked', allow: 4, lever: 0, lb: 13500, ft: 39900, mach: 0.4, angle: 30, fit: (p) => ({ ...p, parts: p.parts.filter((k) => k.kind !== 'rotor') }), differs: 'worked out by NACA from the tunnel drag with no airscrew thrust, so ours has its airscrew taken off', rows: [[30000, 0.8], [20000, 0.815], [10000, 0.79]] },
  ],
};
