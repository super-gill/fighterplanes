/**
 * Spitfire LF Mk IX: full-span wing, Merlin 66, +18 lb at 3,000 rpm, 0.477 gear, four-blade 10 ft 9 in Rotol airscrew.
 * Anything from another mark, rating or wing says so in `differs`. Clipped wing, Merlin 61/63/70 and Seafire figures are left out.
 */
import { spitfire } from '../../src/vehicles/spitfire';
import { HP } from '../../src/vehicles/shape';
import type { Blueprint } from '../../src/sim/parts';
import type { TrialSet } from './kinds';

const BS543 = 'A&AEE, BS.543, 4 March 1943 (spitfireperformance.com/bs543.html)';
const MA648 = 'A&AEE, MA.648, 31 March 1944 (spitfireperformance.com/ma648.html)';
const JL165 = 'A&AEE, JL.165, 1 February 1944 (spitfireperformance.com/jl165.html)';

/** Merlin 66 on 150 grade fuel: 2,000 hp at sea level, 1,860 hp at 10,500 ft (engine data page). Off full throttle it is the same engine. */
const at25 = (plan: Blueprint): Blueprint => ({ ...plan, parts: plan.parts.map((p) => p.kind !== 'motor' ? p : {
  ...p, change: [72000], power: [[...p.power[0].filter(([a]) => a <= 82000), [103000, 2000 * HP], [120000, 1930 * HP]], [...p.power[1].filter(([a]) => a <= 54900), [68100, 1860 * HP], [101325, 1690 * HP], [120000, 1600 * HP]]],
}) });

export const spitfire9: TrialSet = {
  what: 'Spitfire LF Mk IX', plan: () => spitfire(1),
  trials: [
    { kind: 'climb', name: 'climb, +18 lb, radiator flaps open', source: BS543, role: 'tuned', standing: 'measured', allow: 6, lb: 7110, vents: 1, rows: [
      [2000, 176.5, 4640], [4000, 182, 4660], [6000, 187, 4690], [7000, 190, 4700], [8000, 193, 4560], [10000, 199, 4280], [12000, 205, 4000], [14000, 211.5, 3860], [16000, 218.5, 3860], [18000, 223, 3860],
      [20000, 224, 3560], [22000, 225, 3270], [24000, 226, 2970], [26000, 227, 2700], [28000, 229, 2400], [30000, 230, 2120], [32000, 231, 1830], [34000, 232, 1550], [36000, 232.5, 1260]] },
    { kind: 'level', name: 'level speed, +18 lb', source: BS543, role: 'tuned', standing: 'measured', allow: 3, lb: 7110, rows: [
      [0, 336], [2000, 345], [4000, 353], [6000, 363], [8000, 372], [10000, 380], [10800, 384], [12000, 384], [16000, 381.5], [18000, 390.5], [20000, 399], [22000, 407], [24000, 406], [26000, 403], [28000, 399.5], [30000, 395], [32000, 389], [34000, 381]] },
    { kind: 'level', name: 'level speed, +18 lb, another aircraft', source: MA648, role: 'kept', standing: 'measured', allow: 3, lb: 7000, rows: [
      [0, 340], [4000, 357], [8000, 373], [9400, 379], [12000, 378], [16000, 389], [20000, 407], [21000, 411], [24000, 409], [28000, 404], [32000, 397], [36000, 386]] },
    { kind: 'climb', name: 'climb, low gear only up to 4,000 ft, +25 lb', source: JL165, role: 'kept', standing: 'measured', differs: '+25 lb boost on 150 grade fuel; engine table changed to its published power, airframe untouched. This aircraft climbed about 10% worse than BS.543 at the same boost, so it shows the spread between real ones and is not judged', fit: at25, lb: 7030, vents: 1,
      rows: [[500, 172, 5080], [2000, 176.5, 4855], [4000, 182, 4560]] },
    { kind: 'level', name: 'level speed, +25 lb', source: JL165, role: 'kept', standing: 'measured', differs: '+25 lb boost, as above. Not judged: this aircraft was already 2 to 3% slow at +18 lb, see the next line', fit: at25, lb: 7025, rows: [
      [2000, 360], [2800, 364], [10000, 370], [12000, 380], [13800, 389], [18000, 388], [22000, 387], [26000, 385], [30000, 380]] },
    { kind: 'level', name: 'level speed, +18 lb, the aircraft used at +25 lb', source: 'Rolls-Royce Hucknall, JL.165, 8 October 1943 (spitfireperformance.com/spitfire-IX.html)', role: 'kept', standing: 'measured', allow: 4, lb: 7025, rows: [[0, 330], [3200, 343], [8000, 364], [20000, 397], [25000, 394]] },
    { kind: 'spot', name: 'climb at 11,400 ft, flaps open and shut, +25 lb', source: JL165, role: 'tuned', standing: 'measured', differs: 'only the gap between open and shut was used, to set the drag of the radiator flaps; the rates themselves are those of the slower JL.165', fit: at25, lb: 7030, rows: [
      { ft: 11400, mph: 203, vents: 1, rate: 4335 }, { ft: 11400, mph: 203, vents: -1, rate: 4750 }] },
    { kind: 'spot', name: 'climb at sea level, flaps shut, +18 lb', source: 'Rolls-Royce Hucknall, JL.165, 8 October 1943 (5,740 at +25 lb less the 780 gained)', role: 'kept', standing: 'measured', allow: 5, lb: 7234, rows: [{ ft: 0, mph: 173, vents: -1, rate: 4960 }] },
    { kind: 'spot', name: 'climb at sea level, flaps shut, +25 lb', source: 'Rolls-Royce Hucknall, JL.165, 8 October 1943 (spitfireperformance.com/spitfire-IX.html)', role: 'kept', standing: 'measured', allow: 8, differs: '+25 lb boost, as above', fit: at25, lb: 7234, rows: [{ ft: 0, mph: 173, vents: -1, rate: 5740 }] },
    { kind: 'lift', name: 'highest lift coefficient in a turn', source: 'NACA wartime report on the stall of a Spitfire Va, W3119, 1942 (ntrs 19930092582)', role: 'kept', standing: 'measured', allow: 6, differs: 'Mk Va, same wing shape, gun ports covered', ft: 6000, mph: 174, area: 22.48, value: 1.21 },
    { kind: 'roll', name: 'rate of roll, 40 lb on the stick', source: 'NACA wartime report L-334 on the flying qualities of a Spitfire Va, 1942, figure 27 (ntrs 19930092582)', role: 'tuned', standing: 'measured', steady: true, differs: 'Mk Va with metal ailerons and a weaker engine, so its left and right rolls differ less. Read off the chart, mean of right and left', allow: 8, ft: 6000,
      // [indicated mph, helix angle pb/2V, aileron reached out of 45 degrees]
      rows: ([[110, 0.085, 1], [145, 0.0815, 0.89], [183, 0.066, 0.68], [220, 0.056, 0.54], [250, 0.049, 0.49], [296, 0.039, 0.43]] as const).map(([mph, helix, share]) => [mph, +(helix * 2 * mph * 0.44704 / Math.pow(1 - 6000 * 0.3048 / 44331, 2.12795) / 11.22 * 57.2958).toFixed(1), share]) },
    { kind: 'roll', name: 'rate of roll, 50 lb on the stick', source: 'NACA report 868 chart, as read by posters on ww2aircraft.net', role: 'kept', steady: true, standing: 'quoted', differs: 'Mk V with metal ailerons and full span; same ailerons in kind', allow: 12, ft: 10000, rows: [[150, 85], [200, 105], [250, 90], [300, 75], [350, 60], [400, 40]] },
    { kind: 'wave', name: 'drag at Mach 0.7 against low speed', source: 'RAE high speed tunnel, R&M 2535 (wwiiaircraftperformance.org/2535.pdf)', role: 'tuned', standing: 'measured', allow: 5, differs: 'model of a Mk I', area: 22.48, cl: 0.1, rows: [[0.7, 1.18]] },
    { kind: 'drag', name: 'zero lift drag area, sq ft', source: 'RAE drag budget, 56 lb at 100 ft/s without induced drag, quoted in Ackroyd, J. Aeronautical History', role: 'kept', standing: 'quoted', differs: 'Mk I: one small radiator and no cannon, so the Mk IX should be higher', area: 22.48, value: 4.71 },
    { kind: 'turn', name: 'quickest level circle at 1,000 m', source: 'Soviet trials as quoted on ww2aircraft.net; conditions not given', role: 'tuned', standing: 'quoted', lb: 7400, ft: 3281, seconds: 18.5 },
    { kind: 'dive', name: 'steep dive from 40,000 ft', source: 'RAE dives of EN409, 1944, as quoted from Hallion on ww2aircraft.net', role: 'kept', standing: 'quoted', differs: 'PR Mk XI: cleaner, no guns, other engine', lb: 7900, ft: 39500, mach: 0.6, angle: 50, rows: [[32000, 0.88], [29000, 0.90]] },
  ],
};
