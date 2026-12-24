/**
 * Bf 109 G-6 as W.Nr. 16 476 flew in April and May 1943: DB 605 A at 1.3 ata and 2,600 rpm (lever at 1), VDM 9-12087 A 3.0 m airscrew,
 * fixed tail wheel, MG 131 bulges, no wheel covers, no gun pods, no rack, no sand filter. Pods, high altitude engines, MW 50 and worn captured
 * aircraft are left out. Where a G-1 or G-2 stands in, it says so: same wing and engine but no bulges, and their drag is taken off for that trial.
 */
import { bf109 } from '../../src/vehicles/bf109';
import type { Blueprint } from '../../src/sim/parts';
import type { TrialSet } from './kinds';

const VB = 'Messerschmitt report 109 10 L 43, W.Nr. 16 476, 16 June 1943 (wwiiaircraftperformance.org/me109/me109g-16476.html)';
const FIN = 'Finnish Air Force, G-2 MT-215, spring 1943 (kurfurst.org/Performance_tests/109G_MT215)';
const KMH = 1 / 1.609344, FT = 1 / 0.3048;
/** true to indicated at 1,000 m */
const AT1000 = Math.pow(1 - 1000 / 44331, 2.12795);
const metric = (rows: [number, number][]): [number, number][] => rows.map(([m, kmh]) => [Math.round(m * FT), +(kmh * KMH).toFixed(1)]);

/** A G-1 or G-2: without the MG 131 bulges, which cost 9 km/h at sea level (Messerschmitt report 109 06 L 43, 483 against 492) */
const smooth = (plan: Blueprint): Blueprint => ({ ...plan, parts: plan.parts.map((p) => p.kind === 'lump' && p.id === 'body' ? { ...p, drag: [p.drag![0] - 0.026, p.drag![1], p.drag![2]] } : p) });

/** Gun pods and sand filter fitted, wheel covers on: 492 km/h at sea level against 502 clean */
const laden = (plan: Blueprint): Blueprint => ({ ...plan, parts: plan.parts.map((p) => p.kind === 'lump' && p.id === 'body' ? { ...p, drag: [p.drag![0] + 0.03, p.drag![1], p.drag![2]] } : p) });

/** 30 kg on the stick instead of the 50 lb (22.7 kg) allowed for on every aircraft here. The same chart has full aileron up to 480 km/h with 20 kg, which is 511 with 50 lb and where `holdQ` puts it */
const strong = (plan: Blueprint): Blueprint => ({ ...plan, actuators: plan.actuators.map((a) => a.id === 'ailerons' ? { ...a, holdQ: a.holdQ! * 30 / 22.7 } : a) });

/** Gap behind the radiators on that climb: 45 mm is shut and pushed open by the wind, 360 mm the widest that report 8-18-205-001 names. [height ft, opening] */
const opened = ([[0, 80], [2000, 110], [4600, 170], [5300, 100], [6500, 275], [7000, 122], [8000, 94], [8750, 75], [9100, 142]] as const).map(([m, mm]): [number, number] => [Math.round(m * FT), +((mm - 45) / 315).toFixed(2)]);

export const bf109g6: TrialSet = {
  what: 'Bf 109 G-6', plan: () => bf109(1),
  trials: [
    { kind: 'level', name: 'level speed at sea level, clean', source: VB, role: 'tuned', standing: 'measured', allow: 2, lever: 1, lb: 6526, rows: metric([[0, 502]]) },
    { kind: 'level', name: 'level speed with gun pods and sand filter', source: VB + ', chart on sheet 9', role: 'kept', standing: 'measured', allow: 3, lever: 1, lb: 7187, fit: laden, differs: 'pods, filter and wheel covers together cost 10 km/h at sea level in the same report, allowed for as drag', rows: metric([[0, 490], [1000, 512], [2000, 538], [2550, 552], [4000, 558], [5000, 577], [6000, 600], [6420, 611], [7000, 609], [8000, 600], [9000, 578], [10000, 543]]) },
    { kind: 'climb', name: 'climb with gun pods and sand filter', source: VB + ', chart on sheet 7', role: 'kept', standing: 'measured', lever: 1, lb: 7120, vents: opened, fit: laden, differs: 'as above; radiator flaps set as recorded on sheet 8, taking 360 mm as full open. Not judged, as measured climbs disagree: to 5 km this one needs about 5.9 min, a G-2 with pods 5.1 (Soviet trial, quoted), clean G-1 and G-2 4.1 to 4.4',
      rows: ([[500, 267, 15.9], [1000, 273, 15.75], [2350, 292, 15.35], [3300, 306, 13.75], [4200, 320, 13], [5550, 344, 12.3], [6300, 362, 11.1], [7300, 385, 9.5], [7800, 396, 8.3], [8970, 425, 5.95], [9500, 440, 4.55]] as const).map(([m, v, w]) => [Math.round(m * FT), v * KMH, Math.round(w * 60 * FT)]) },
    { kind: 'level', name: 'level speed, G-1', source: 'Messerschmitt report 109 19 L 42, 19 September 1942', role: 'kept', standing: 'measured', allow: 4, lever: 1, fit: smooth, lb: 6724, differs: 'no bulges, allowed for', rows: [[0, 315], [20013, 389]] },
    { kind: 'level', name: 'level speed, Finnish G-2', source: FIN, role: 'kept', standing: 'measured', allow: 5, lever: 1, fit: smooth, lb: 6724, differs: 'no bulges, allowed for; the report doubts its blower above 6,300 m', rows: metric([[0, 522], [1000, 546], [2000, 572], [3000, 584], [4000, 589], [5000, 600], [6000, 626], [6300, 636]]) },
    { kind: 'level', name: 'level speed at sea level, radiator flaps full open', source: 'Messerschmitt report 109 18 L 42, 9 September 1942', role: 'tuned', standing: 'measured', allow: 3, lever: 1, fit: smooth, lb: 6724, vents: 1, differs: 'G-1, no bulges, allowed for: it lost 48 km/h from 503', rows: metric([[0, 454]]) },
    { kind: 'climb', name: 'climb, G-1', source: 'Messerschmitt performance summary, 14 January 1944', role: 'kept', standing: 'worked', lever: 1, fit: smooth, lb: 6724, vents: 0.5, differs: 'no bulges, allowed for; a calculation from flight results, flap setting not known', rows: [[800, 176, 3390], [18701, 233, 2644]] },
    { kind: 'climb', name: 'climb, Finnish G-2', source: FIN + ', second climb', role: 'kept', standing: 'measured', lever: 1, fit: smooth, lb: 6724, vents: 0.35, differs: 'no bulges, allowed for; flown at 300 km/h indicated in cold air, flaps shut low down, and the report calls the climbs somewhat inaccurate',
      rows: ([[1000, 23.5], [1900, 21.2], [3000, 19], [4000, 18.1], [5000, 16.6], [6000, 14.5], [7000, 11.9], [8000, 9.3]] as const).map(([m, w]) => [Math.round(m * FT), 300 * KMH / Math.pow(1 - m / 44331, 2.12795), Math.round(w * 60 * FT)]) },
    { kind: 'pace', name: 'speeding up and slowing down at 1,000 m, G-2', source: 'Finnish Air Force, Malmi, March 1943, as posted on forum.il2sturmovik.com', role: 'kept', standing: 'quoted', allow: 20, fit: smooth, lb: 6724, ft: 3281, differs: 'no bulges, allowed for; speeds taken as true, since as indicated ones they pass its own top speed',
      rows: [[300 * KMH * AT1000, 440 * KMH * AT1000, 1, 27], [440 * KMH * AT1000, 510 * KMH * AT1000, 1, 35], [510 * KMH * AT1000, 440 * KMH * AT1000, 0, 9], [440 * KMH * AT1000, 300 * KMH * AT1000, 0, 33]] },
    { kind: 'hard turn', name: 'speed left after a hard turn at 1,000 m, G-2', source: 'Finnish Air Force, Malmi, March 1943, as posted on forum.il2sturmovik.com', role: 'tuned', standing: 'quoted', allow: 8, lever: 1, fit: smooth, lb: 6724, ft: 3281, differs: 'no bulges, allowed for; speeds taken as true, since as indicated ones they pass its own top speed',
      rows: [[450 * KMH * AT1000, 180, 10, 380 * KMH * AT1000], [450 * KMH * AT1000, 360, 18, 330 * KMH * AT1000], [360 * KMH * AT1000, 360, 22, 360 * KMH * AT1000]] },
    { kind: 'turn', name: 'quickest level circle at 1,000 m, G-2', source: 'Soviet trials of a captured G-2, as quoted on forum.il2sturmovik.com', role: 'kept', standing: 'quoted', lever: 1, fit: smooth, lb: 6724, ft: 3281, differs: 'no bulges, allowed for', seconds: 20 },
    { kind: 'lift', name: 'highest lift coefficient, gliding, slats out', source: 'RAE report BA 1640 on a Bf 109 E, 1940 (kurfurst.org/Tactical_trials/109E_UKtrials)', role: 'tuned', standing: 'measured', allow: 10, differs: 'an E: squarer wing tips, other slats', ft: 6000, mph: 110, area: 16.05, value: 1.4 },
    { kind: 'roll', name: 'rate of roll, 30 kg on the stick', source: 'DVL trial of an F-2 (FB 1951), as read off its chart on bbs.hitechcreations.com, topic 160997', role: 'tuned', standing: 'quoted', allow: 12, ft: 9843, fit: strong, steady: true, differs: 'an F-2: same wing outline and ailerons, and a wing said to be a little less stiff than a G\'s. The chart mixes measured and converted values; which speeds are which is not known',
      rows: ([[200, 45], [300, 68], [400, 83], [500, 88], [600, 91], [700, 56], [800, 23]] as const).map(([kmh, w]) => [+(kmh * KMH * Math.pow(1 - 3000 / 44331, 2.12795)).toFixed(0), w]) },
    { kind: 'dive', name: 'steep dive from 10.7 km', source: 'Messerschmitt report 109 05 E 43, 15 April 1943', role: 'tuned', standing: 'measured', allow: 4, lever: 1, lb: 6393, ft: 35105, mach: 0.41, angle: 75, differs: 'lightened test aircraft; angle is what the pilot reported', rows: [[22966, 0.805], [19029, 0.793]] },
  ],
};
