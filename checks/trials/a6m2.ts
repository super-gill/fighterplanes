/**
 * The A6M2 Model 21 as the US Navy flew it at San Diego from September 1942: number 4593, which had come down on Akutan in the Aleutians and was repaired. 5,555 lb, 35 inHg
 * (+129 mm) and about 2,600 rpm, which is the lever at 1 here. An earlier memorandum gave the same flights 6 to 9 mph more, not yet corrected; it is not used.
 */
import { a6m2 } from '../../src/vehicles/a6m2';
import type { TrialSet } from './kinds';

const NAVY = 'Informational Intelligence Summary no. 85, December 1942 (wwiiaircraftperformance.org/japan/intelsum85-dec42.pdf)';
const tas = (ias: number, ft: number) => Math.round(ias / Math.pow(1 - ft * 0.3048 / 44331, 2.12795));

export const a6m2set: TrialSet = {
  what: 'A6M2 Zero, Model 21', plan: () => a6m2(1),
  trials: [
    { kind: 'level', name: 'level speed, rated power', source: NAVY, role: 'tuned', standing: 'measured', allow: 3, lever: 1, lb: 5555, differs: 'flown at 35 inHg where the manual has 35.8, and 100 rpm over the rated speed. Only sea level was used for tuning', rows: [[0, 270], [5000, 287], [10000, 305], [16000, 326], [20000, 321.5], [25000, 315], [30000, 306]] },
    { kind: 'climb', name: 'climb, rated power', source: NAVY, role: 'kept', standing: 'measured', allow: 20, lever: 1, lb: 5555, vents: 0, differs: 'two American trials do not agree high up: P-5016 in China (23rd Fighter Group, 6 February 1943) climbed 2,690 ft/min at 12,500 ft with its engine held to 2,050 rpm. Ours is right at sea level and lies above number 4593 higher up; climbing speed is not in the report: taken as 130 to 118 mph indicated, as P-5016 was climbed', rows: [[1000, tas(130, 1000), 2750], [15000, tas(127, 15000), 2380], [20000, tas(122, 20000), 1810], [30000, tas(112, 30000), 850]] },
    { kind: 'level', name: 'level speed by the Japanese manual', source: 'manual of 1943, 275 knots at 4,400 m, as quoted on j-aircraft.com and forum.il2sturmovik.com', role: 'kept', standing: 'quoted', allow: 4, lever: 1, lb: 5470, rows: [[14430, 316.5]] },
    { kind: 'lift', name: 'highest lift coefficient, gliding', source: NAVY + ': 78 mph indicated, 70.6 knots once the instrument is corrected (US Navy brief no. 3, quoted)', role: 'tuned', standing: 'measured', allow: 5, differs: 'P-5016 was said to stall at 70 mph, uncorrected', ft: 5000, mph: 87, area: 22.44, value: 1.37 },
    { kind: 'roll', name: 'rate of roll', source: 'two NACA reports on number 4593 read out on forum.il2sturmovik.com (fighter roll rates at 10k ft): helix angle 0.14 at 120 mph, the most at which full aileron could be held, 0.055 at 200 and 0.04 at 250 with 50 lb on the stick', role: 'tuned', standing: 'quoted', allow: 10, steady: true, ft: 10000, differs: 'the reports themselves could not be opened; an estimate by the same poster has a third more at 200', rows: [[120, 83.5], [200, 54.6], [250, 49.6]] },
    { kind: 'turn', name: 'quickest level circle at take-off power', source: 'wiki.warthunder.com/unit/a6m2_zero, 16.3 to 18.2 s', role: 'kept', standing: 'quoted', lb: 5313, ft: 3280, differs: 'another game\'s figure, not a trial. Shown, not judged', seconds: 17 },
  ],
};
