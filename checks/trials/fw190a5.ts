/**
 * Fw 190 A-5 of early 1943: BMW 801 D-2, two MG 17, two MG 151/20, two MG FF/M. Lever at 1 is climb and combat power (1.32 ata, 2,400 rpm), 1.1 is emergency power
 * (1.42 ata, 2,700 rpm). Its own flight reports and the maker's charts come first. An A-3 stands in for the British trials: same wing, tail and engine, nose 15 cm shorter.
 * Left out: the A-8, boosted fighter bombers, the American G-3 with its racks, and speeds the maker had not corrected for compressibility.
 */
import { fw190 } from '../../src/vehicles/fw190';
import type { TrialSet } from './kinds';

const SITE = 'wwiiaircraftperformance.org/fw190', FW = `Focke-Wulf performance chart, 20 October 1943 (${SITE})`, RAE = `RAE trials of a captured A-3, December 1943 (${SITE}/fw190-a3-rae-21dec43.pdf)`;
const KMH = 1 / 1.609344, FT = 1 / 0.3048;
const metric = (rows: [number, number][]): [number, number][] => rows.map(([km, kmh]) => [Math.round(km * 1000 * FT), +(kmh * KMH).toFixed(1)]);
/** indicated km/h to true mph at a height in m */
const tas = (m: number, kmh: number) => +(kmh * KMH / Math.pow(1 - m / 44331, 2.12795)).toFixed(1);

export const fw190a5: TrialSet = {
  what: 'Fw 190 A-5', plan: () => fw190(1),
  trials: [
    { kind: 'level', name: 'level speed, emergency power', source: FW + ', corrected for compressibility', role: 'tuned', standing: 'worked', allow: 4, lever: 1.1, lb: 8818, differs: 'worked out from flight results. The handbook is lower, 560 km/h at sea level', rows: metric([[0, 567], [1.3, 599], [3, 589], [6.3, 656], [10, 584]]) },
    { kind: 'level', name: 'level speed, combat power', source: FW + ', corrected for compressibility', role: 'kept', standing: 'worked', allow: 3, lever: 1, lb: 8818, differs: 'worked out from flight results', rows: metric([[0, 541], [1.35, 574], [2.8, 566], [5.8, 627], [9.5, 560]]) },
    { kind: 'level', name: 'level speed, W.Nr. 861', source: `Focke-Wulf flight report, June 1943 (${SITE}/Fw_190_861_Nr1.pdf)`, role: 'kept', standing: 'measured', allow: 4, lever: 1, lb: 8600, differs: 'an A-5 with four MG 151/20 and no rounds; weight estimated; its chart read by eye', rows: metric([[0, 525], [2, 562], [3, 557], [5.9, 635], [8, 600]]) },
    { kind: 'level', name: 'level speed, captured A-3', source: RAE, role: 'kept', standing: 'measured', allow: 4, lever: 1, lb: 8580, differs: 'an A-3 at 1.34 ata', rows: [[3000, 335], [7080, 338], [11050, 346], [16000, 369], [20030, 385], [24750, 364]] },
    { kind: 'climb', name: 'climb, combat power', source: FW, role: 'kept', standing: 'worked', allow: 8, lever: 1, lb: 8818, vents: 0.5, differs: 'setting of the cooling flaps not known, taken as half: W.Nr. 528 climbed 18 m/s with them shut and 16.5 open',
      rows: ([[600, 285, 15.2], [2450, 285, 12], [4000, 280, 11.5], [5000, 277, 11], [7000, 267, 7.3], [8500, 257, 4.3]] as const).map(([m, v, w]) => [Math.round(m * FT), tas(m, v), Math.round(w * 60 * FT)]) },
    { kind: 'spot', name: 'rate of climb at 3,250 ft, captured A-3', source: RAE, role: 'kept', standing: 'measured', lever: 1, lb: 8580, differs: 'an A-3. Not judged: with the power that gave it 335 mph level at 3,000 ft it had to climb faster than this, and the maker measured 3,280 ft/min at 8,488 lb', rows: [[175, 2810], [196, 2590], [238, 2050]].map(([mph, rate]) => ({ ft: 3250, mph, vents: -1, rate })) },
    { kind: 'spot', name: 'rate of climb at 16,000 ft, captured A-3', source: RAE, role: 'kept', standing: 'measured', lever: 1, lb: 8580, differs: 'an A-3. Not judged, as above', rows: [[208, 2495], [236, 2335], [290, 1720]].map(([mph, rate]) => ({ ft: 16000, mph, vents: -1, rate })) },
    { kind: 'roll', name: 'rate of roll, 50 lb on the stick', source: 'NACA report 868, figure 47, from British trials (ntrs.nasa.gov/citations/19930090943)', role: 'tuned', standing: 'measured', allow: 8, ft: 10000, differs: 'an earlier A; read off the chart', rows: [[160, 114], [200, 136], [240, 156], [256, 162], [300, 128], [340, 103], [380, 82]] },
    { kind: 'lift', name: 'highest lift coefficient, clean', source: 'Full scale tunnel at Chalais-Meudon, Focke-Wulf report 06006, as quoted on forum.dcs.world', role: 'tuned', standing: 'quoted', allow: 7, differs: 'measured 1.30 at a Reynolds number of 4.6 million; 1.35 here, for the larger one in flight. It also stalled at 110 mph indicated in British hands', ft: 6000, mph: 110, area: 18.3, value: 1.35 },
    { kind: 'turn', name: 'quickest level circle at 1,000 m, captured A-4', source: 'Soviet trials, 22 to 23 s, as quoted on forums', role: 'kept', standing: 'quoted', lever: 1.1, lb: 8488, ft: 3281, differs: 'an A-4; height, weight and power not stated, taken as 1,000 m, about 3,850 kg and everything it has', seconds: 22.5 },
    { kind: 'dive', name: 'near vertical dive from 10.1 km', source: `Focke-Wulf dive trial of W.Nr. 0022, 24 September 1943 (${SITE}/fw190-0022-dive.html)`, role: 'kept', standing: 'measured', allow: 4, lever: 0.9, lb: 8488, ft: 33136, mach: 0.5, angle: 80, differs: 'weight not known; height of the top speed worked out from Mach 0.79 at 912 km/h true', rows: [[16100, 0.79]] },
  ],
};
