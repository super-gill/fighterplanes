/**
 * Outline of the Bf 109 G-6 read off a three view drawing: https://commons.wikimedia.org/wiki/File:Messerschmitt_Bf_109_G-5_3-seiten_neu.jpg
 * The G-5 is the same aeroplane outside, with a sealed cockpit. One dot is the drawing at 1000 across, about 1.6 cm.
 * The drawing's wing is 7% too wide for its length, so distances out along the wing have a scale of their own.
 * Turned into metres from the sim's origin: 9.02 m from spinner tip to rudder, 9.924 m across.
 */
type Row = [at: number, a: number, b: number];
const S = 9.02 / 580, Z = 9.924 / 678, r3 = (v: number) => Math.round(v * 1000) / 1000, sideX = (c: number) => (512.6 - c) * S, sideY = (r: number) => (121.4 - r) * S, planX = (c: number) => (184.4 - c) * S;
/** dots across, dots down to the top and to the bottom; left out where airscrew, gear, mast and hood frame confuse it */
const SIDE: Row[] = [[358, 107.25, 135.5], [394, 95.25, 146.25], [403, 93.5, 147.5], [412, 92.25, 148.75], [421, 90.75, 149.75], [430, 89.75, 150.75], [439, 88.5, 159], [448, 87.5, 159.5], [457, 86.5, 159.5], [466, 86, NaN], [475, 85, NaN], [493, 80, NaN], [502, 79.25, NaN], [511, 81, 154.25], [520, 81.5, 154.5], [529, 81.25, 154.5], [538, 79.75, 154.75],
  [556, 66.5, 157.75], [574, 66.5, 157.75], [592, 66.5, 157], [601, 66.5, 156], [619, NaN, 152.75], [646, 67.75, 150], [655, 68, 149], [673, 69, 147], [691, 70, 144.75], [709, 71, 142.25], [727, 72, 139.5], [745, 73, 136.75], [763, 74.25, 133.75], [790, 76.25, 128.75], [817, 78.5, 123.5],
  [844, 56, 117.75], [853, NaN, 116], [880, 23.25, 110.5], [889, 23.25, 108.75], [898, 25.75, 107], [907, 31.25, 105], [916, 41.75, 103], [925, 63.25, 99.75]];
/** dots across, half width in dots */
const PLAN: Row[] = [[52, 339.75, 381], [66, 338.75, 383], [320, 337.25, 382], [350, 338.75, 380.5], [380, 340.5, 378.75], [410, 342.75, 376.75], [440, 345, 374.5], [470, 347.75, 372], [490, 349.75, 370.25], [505, 351, 369]];
/** dots out from the middle, leading and trailing edge */
const WING: Row[] = [[328, 174.25, 223.25], [316, 168, 234.25], [304, 165.5, 240.25], [292, 164.75, 242.5], [280, 164, 246.25], [268, 163.25, 248.25], [256, 162.75, 248.5], [244, 162, 250.75], [232, 161.25, 252.75], [220, 160.5, 254.75], [208, 159.75, 256.75], [196, 159.25, 258.75], [184, 158.5, 261], [172, 157.75, 263], [160, 157, 265], [148, 156.25, 267], [136, 155.5, 269], [124, 155, 271.25], [112, 154.25, 273.25], [100, 153.5, 275.25], [88, 152.75, 277.25], [76, 152, 279.25], [64, 151.25, 281.5]];
/** the tailplane has a scale of its own too: 3.0 m across 187.8 dots */
const TAIL: Row[] = [[86, 521, 565.75], [80, 520.25, 567.25], [68, 518.75, 568.5], [56, 517, 571.25], [44, 515.5, 571], [32, 514, 572.25], [20, 512.5, 573.5]];
/** [x, top, bottom], [x, half width], [distance out, leading edge, trailing edge] */
export const side = SIDE.map(([c, t, b]): Row => [r3(sideX(c)), r3(sideY(t)), r3(sideY(b))]);
export const plan = PLAN.map(([c, a, b]): [number, number] => [r3(planX(c)), r3((b - a) / 2 * S)]);
export const wing = WING.map(([o, l, t]): Row => [r3(o * Z), r3(planX(l)), r3(planX(t))]);
export const tail = TAIL.map(([o, l, t]): Row => [r3(o * 3 / 187.8), r3(planX(l)), r3(planX(t))]);
