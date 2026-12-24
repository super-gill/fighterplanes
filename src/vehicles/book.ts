/**
 * What the makers and air forces said must not be exceeded. The sim does not read this: it is for telling the player,
 * and for the damage model to be measured against. Every figure says where it comes from and how good that is.
 */
export type Grade = 'published' | 'quoted' | 'estimated';
export interface Figure { grade: Grade; source: string }
export interface Book {
  /** [height m, indicated km/h] */
  dive: Figure & { rows: readonly (readonly [number, number])[]; /** each speed holds up to its height, instead of sliding to the next */ steps?: boolean };
  flaps: Figure & { kmh: number };
  wheels: Figure & { kmh: number };
  /** load meant to be safe, at a weight, and the load where it fails */
  safe: Figure & { g: number; kg: number };
  fails: Figure & { g: number; kg: number };
}
const NOTES = 'Pilot\'s Notes, Spitfire IX, XI and XVI (zenoswarbirdvideos.com/Images/spit/SPIT9MANUAL.pdf)';
export const spitfireBook: Book = {
  dive: { grade: 'published', source: NOTES + ', worked out there for Mach 0.85', steps: true, rows: [[6096, 724], [7620, 692], [9144, 628], [10668, 547], [20000, 499]] },
  flaps: { grade: 'published', source: NOTES, kmh: 257 },
  wheels: { grade: 'published', source: NOTES, kmh: 257 },
  safe: { grade: 'estimated', source: 'the failing load below over a safety factor of 1.5; no figure for a Mk IX was found', g: 8.2, kg: 2812 },
  fails: { grade: 'quoted', source: 'two early wings tested to failure at 12.3 and 13 g, Spitfire: The History p. 57 as quoted on bbs.hitechcreations.com; 6,200 lb is from a post on forum.dcs.world. Not a Mk IX', g: 12.3, kg: 2812 },
};
export const bf109Book: Book = {
  dive: { grade: 'quoted', source: 'Generalluftzeugmeister, 28 August 1942, for the G, as posted on ww2aircraft.net. The G-2 to G-6 manual of June 1943 says 750 without heights', rows: [[3000, 750], [5000, 700], [7000, 575], [9000, 450], [11000, 400]] },
  flaps: { grade: 'estimated', source: 'no document found; about what the sim lets them hold', kmh: 300 },
  wheels: { grade: 'estimated', source: 'no document found', kmh: 350 },
  safe: { grade: 'quoted', source: 'design load of early G-6s, 6.2 g at 3,100 kg; later strengthened to 7. Posted on ww2aircraft.net without a document', g: 6.2, kg: 3100 },
  fails: { grade: 'estimated', source: 'the design load times the 1.8 a poster on secretprojects.co.uk remembers for German fighters', g: 11.2, kg: 3100 },
};
/** indicated km/h not to be passed at a height */
export function diveLimit(b: Book, h: number) {
  const r = b.dive.rows; if (b.dive.steps) return (r.find(([top]) => h <= top) ?? r[r.length - 1])[1];
  if (h <= r[0][0]) return r[0][1];
  for (let i = 1; i < r.length; i++) if (h <= r[i][0]) return r[i - 1][1] + (r[i][1] - r[i - 1][1]) * (h - r[i - 1][0]) / (r[i][0] - r[i - 1][0]);
  return r[r.length - 1][1];
}
