/**
 * What the makers and air forces said must not be exceeded. The sim does not read this: it is for telling the player,
 * and for the damage model to be measured against. Every figure says where it comes from and how good that is.
 */
/** `borrowed` is War Thunder's figure for the same aircraft, used where no real one was found */
export type Grade = 'published' | 'quoted' | 'borrowed' | 'estimated';
export interface Figure { grade: Grade; source: string }
export interface Book {
  /** [height m, indicated km/h] */
  dive: Figure & { rows: readonly (readonly [number, number])[]; /** each speed holds up to its height, instead of sliding to the next */ steps?: boolean };
  /** [how far out, 0 to 1, indicated km/h]: each speed holds up to that setting */
  flaps: Figure & { rows: readonly (readonly [number, number])[] };
  wheels: Figure & { kmh: number };
  /** load meant to be safe, at a weight, and the load where it fails */
  safe: Figure & { g: number; kg: number };
  fails: Figure & { g: number; kg: number };
  /** the same for pushing, given as a positive number */
  failsDown: Figure & { g: number; kg: number };
}
const NOTES = 'Pilot\'s Notes, Spitfire IX, XI and XVI (zenoswarbirdvideos.com/Images/spit/SPIT9MANUAL.pdf)';
export const spitfireBook: Book = {
  dive: { grade: 'published', source: NOTES + ', worked out there for Mach 0.85', steps: true, rows: [[6096, 724], [7620, 692], [9144, 628], [10668, 547], [20000, 499]] },
  flaps: { grade: 'published', source: NOTES, rows: [[1, 257]] },
  wheels: { grade: 'published', source: NOTES, kmh: 257 },
  safe: { grade: 'estimated', source: 'the failing load below over a safety factor of 1.5; no figure for a Mk IX was found', g: 8.2, kg: 2812 },
  fails: { grade: 'quoted', source: 'two early wings tested to failure at 12.3 and 13 g, Spitfire: The History p. 57 as quoted on bbs.hitechcreations.com; 6,200 lb is from a post on forum.dcs.world. Not a Mk IX, but at our weight it comes to 10.3 g and War Thunder gives its LF Mk IX about 10', g: 12.3, kg: 2812 },
  failsDown: { grade: 'borrowed', source: 'wiki.warthunder.com/Spitfire_LF_Mk_IX, weight not stated, taken as full (its older wiki says 4)', g: 5, kg: 3359 },
};
export const bf109Book: Book = {
  dive: { grade: 'quoted', source: 'Generalluftzeugmeister, 28 August 1942, for the G, as posted on ww2aircraft.net. The G-2 to G-6 manual of June 1943 says 750 without heights', rows: [[3000, 750], [5000, 700], [7000, 575], [9000, 450], [11000, 400]] },
  flaps: { grade: 'borrowed', source: 'wiki.warthunder.com/unit/bf-109g-6: combat, take-off, landing', rows: [[0.25, 438], [0.5, 409], [1, 260]] },
  wheels: { grade: 'borrowed', source: 'wiki.warthunder.com/unit/bf-109g-6', kmh: 360 },
  safe: { grade: 'quoted', source: 'design load of early G-6s, 6.2 g at 3,100 kg; later strengthened to 7. Posted on ww2aircraft.net without a document', g: 6.2, kg: 3100 },
  fails: { grade: 'borrowed', source: 'wiki.warthunder.com/unit/bf-109g-6, weight not stated, taken as 3,100 kg. The design load times the 1.8 a poster on secretprojects.co.uk remembers for German fighters would be 11.2', g: 13, kg: 3100 },
  failsDown: { grade: 'borrowed', source: 'wiki.warthunder.com/unit/bf-109g-6, weight not stated, taken as 3,100 kg', g: 6, kg: 3100 },
};
const WT190 = 'wiki.warthunder.com, page of the Fw 190 A-5';
export const fw190Book: Book = {
  dive: { grade: 'quoted', source: 'limits of the Fw 190 A as posted on forums: 466 mph indicated to 10,000 ft, 426 to 16,000, 360 to 26,000. Above that worked out for Mach 0.79, the most W.Nr. 0022 reached in its dive trials of September 1943', steps: true, rows: [[3048, 750], [4877, 686], [7925, 579], [20000, 494]] },
  flaps: { grade: 'borrowed', source: WT190 + ': take-off, landing', rows: [[0.25, 700], [1, 310]] },
  wheels: { grade: 'borrowed', source: WT190, kmh: 310 },
  safe: { grade: 'estimated', source: 'the failing load below over 1.8, the factor a poster on secretprojects.co.uk remembers for German fighters', g: 7.2, kg: 4000 },
  fails: { grade: 'borrowed', source: WT190 + ', weight not stated, taken as 4,000 kg', g: 13, kg: 4000 },
  failsDown: { grade: 'borrowed', source: WT190 + ', weight not stated, taken as 4,000 kg', g: 7, kg: 4000 },
};
const REPUBLIC = 'P-47 pilot\'s handbook, as given in A2A Simulations\' manual';
export const p47Book: Book = {
  dive: { grade: 'quoted', source: REPUBLIC + ': 500 mph, and never over 400 mph above 25,000 ft', steps: true, rows: [[7620, 805], [20000, 644]] },
  flaps: { grade: 'quoted', source: REPUBLIC + ': 195 mph. War Thunder clears less than full flap for more on its D-22: 498 km/h up to a third, 469 up to half', rows: [[0.34, 498], [0.5, 469], [1, 314]] },
  wheels: { grade: 'quoted', source: REPUBLIC + ': 200 mph, never over 250', kmh: 322 },
  safe: { grade: 'quoted', source: 'Republic: "at 12,000 lb it can pull 8 g", second hand', g: 8, kg: 5443 },
  fails: { grade: 'estimated', source: 'the safe load over the usual American factor of 1.5. War Thunder gives its D-22 about 13', g: 12, kg: 5443 },
  failsDown: { grade: 'borrowed', source: 'wiki.warthunder.com, P-47D-22-RE, weight not stated, taken as 5,443 kg', g: 6, kg: 5443 },
};
const WTZERO = 'wiki.warthunder.com/unit/a6m2_zero';
export const a6m2Book: Book = {
  dive: { grade: 'quoted', source: '340 knots for the early types, Japanese Wikipedia\'s article on the Zero; 630 km/h for the Model 21 on ww2aircraft.net too. No fall with height was found', rows: [[20000, 630]] },
  flaps: { grade: 'borrowed', source: WTZERO + ': combat, take-off, landing. How far out the first two are is not given and is taken as for the 109', rows: [[0.25, 484], [0.5, 451], [1, 280]] },
  wheels: { grade: 'borrowed', source: WTZERO, kmh: 310 },
  safe: { grade: 'quoted', source: '7 g in the A6M2\'s manual and in Horikoshi\'s Eagles of Mitsubishi p. 37, as quoted on ww2aircraft.net; the weight is taken as the normal one', g: 7, kg: 2420 },
  fails: { grade: 'quoted', source: 'the same: parts had to stand 1.8 times that', g: 12.6, kg: 2420 },
  failsDown: { grade: 'borrowed', source: WTZERO + ', about 7 g, weight not stated, taken as 2,420 kg', g: 7, kg: 2420 },
};
/** load it was built to carry at this weight, pushing (g below 0) or pulling, as a positive number. No design load for pushing was found: the failing one over the usual factor of 1.5 */
export const safeLoad = (b: Book, g: number, kg: number) => (g < 0 ? b.failsDown.g / 1.5 * b.failsDown.kg / kg : b.safe.g * b.safe.kg / kg);
/** the same for the load where it breaks */
export const breakLoad = (b: Book, g: number, kg: number) => (g < 0 ? b.failsDown.g * b.failsDown.kg / kg : b.fails.g * b.fails.kg / kg);
/** indicated km/h not to be passed with the flaps this far out */
export const flapLimit = (b: Book, out: number) => (b.flaps.rows.find(([to]) => out <= to + 0.01) ?? b.flaps.rows[b.flaps.rows.length - 1])[1];
/** indicated km/h not to be passed at a height */
export function diveLimit(b: Book, h: number) {
  const r = b.dive.rows; if (b.dive.steps) return (r.find(([top]) => h <= top) ?? r[r.length - 1])[1];
  if (h <= r[0][0]) return r[0][1];
  for (let i = 1; i < r.length; i++) if (h <= r[i][0]) return r[i - 1][1] + (r[i][1] - r[i - 1][1]) * (h - r[i - 1][0]) / (r[i][0] - r[i - 1][0]);
  return r[r.length - 1][1];
}
