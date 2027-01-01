/**
 * Outline of the A6M2 Model 21 read off the three views by Kaboldy on Wikimedia Commons ("Mitsubishi A6M Zero drawing.svg"), in the drawing's own units. Along the body 9.06 m
 * over 664.6, across and up 12 m over 870.7. Its wing is 2.4% too deep for the published 22.44 m2. It is a modern drawing, not the maker's: no drawing of Mitsubishi's was found.
 * Aerial, guns, oil cooler, tail wheel and lines that cross the outline are left out.
 */
type Row = [at: number, a: number, b: number];
const L = 9.06 / 664.6, W = 12 / 870.7, r3 = (v: number) => Math.round(v * 1000) / 1000, X = (u: number) => r3((184 - u) * L), Y = (v: number) => r3((129 - v) * W);
/** units back, units down to the top and to the bottom */
const SIDE: Row[] = [[20, 117.3, 140.7], [28, 114, 144], [60, 88.3, 173], [68, 86.3, 176], [76, 85.7, 177], [84, 85, 177], [92, 84.7, 177], [100, 84.3, 176.7], [108, 84, NaN], [124, 85, NaN], [140, 83.7, NaN], [156, 82, NaN], [172, 79.3, NaN], [180, 73.7, 173.3], [188, 68.3, NaN], [196, 63, 173.7], [204, 58, 173.7], [212, 56, 173.7], [220, 55.3, NaN], [236, 54.7, 173.3], [252, 55.3, NaN], [260, 56, 173], [276, 58.3, 172.7], [292, 61.7, 172.3], [340, NaN, 171], [364, 84.5, 170], [388, 86.5, 169], [412, 88.2, 167.7], [436, 90, 166], [460, 91.8, 164], [484, 93.5, 162], [500, 94.8, 160.7], [508, 95.4, NaN],
  [516, 94.2, 159], [540, 72.9, 158], [556, 52.5, NaN], [572, 32, NaN], [588, 12, NaN], [636, 24.3, NaN], [644, 50.3, NaN], [652, 79, 140.3], [660, NaN, 139], [668, 123.3, 137.7]];
/** units back, half width */
const PLAN: [number, number][] = [[60, 40.5], [68, 42.5], [76, 42.9], [92, 42.4], [108, 41.4], [372, 35.2], [404, 33.2], [436, 30.9], [468, 28.2], [500, 24.9], [628, 9.9], [644, 7.5], [660, 4.9], [676, 2.2]];
/** units out from the middle, leading and trailing edge */
const WING: Row[] = [[57.3, 139, 322.7], [97.3, 141.8, 315.7], [137.3, 144.7, 308.7], [177.3, 148, 301.3], [297.3, 156.7, 280.3], [327.3, 158.7, 275], [357.3, 161, 269.7], [369.3, 162, 267.7], [381.3, 163.3, 264.7], [393.3, 166.3, 260.3], [405.3, 171.3, 254], [417.3, 178.7, 246], [429.3, 190.7, 233.7]];
const TAIL: Row[] = [[39.3, 509.3, 608], [57.3, 515.7, 606], [81.3, 524, 603], [105.3, 532.3, 600.3], [129.3, 540.7, 597.5], [141.3, 545, 596.3], [153.3, 552.7, 589.3], [165.3, 558.3, 583.7]];
/** [x, top, bottom], [x, half width], [distance out, leading edge, trailing edge] */
export const side = SIDE.map(([u, t, b]): Row => [X(u), Y(t), Y(b)]);
export const plan = PLAN.map(([u, h]): [number, number] => [X(u), r3(h * W)]);
export const wing = WING.map(([z, l, t]): Row => [r3(z * W), X(l), X(t)]);
export const tail = TAIL.map(([z, l, t]): Row => [r3(z * W), X(l), X(t)]);
