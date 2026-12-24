/**
 * Outline of the razorback P-47D, read off the three view drawing of NACA's tunnel model (ACR 5D20, figure 1), a clean scan of about 125 dots to the metre.
 * The model has the short nose of the first P-47s. From the C-1 on the engine sat further forward: everything in front of the wing is moved to where the
 * dimensioned flight drawing of a D-30 has it (NACA RM L8A06, figure 1), 0.27 m. The two drawings agree on windscreen, body and tail.
 * Metres from the sim's origin. The model's wing is 2% deeper than the published chords.
 */
type Row = [at: number, a: number, b: number];
const S = 10.78 / 1351, L = 10.78 / 1361, r3 = (v: number) => Math.round(v * 1000) / 1000, nose = (x: number) => x + 0.27 * Math.min(1, Math.max(0, (x - 0.5) / 0.5));
const sideX = (c: number) => nose(3.002 - (c - 24) * S), sideY = (r: number) => (306.5 - r) * S, planX = (r: number) => -7.77 + (r - 12) * L;
/** dots along, dots down to the top and to the bottom; left out where the turbo's hood ends in a step */
const SIDE: Row[] = [[126, 228, 423], [151, 222, 433], [176, 218, 439], [201, 215, 442], [226, 210, 443], [276, 203, 446], [326, 203, 449], [376, 198, 450], [426, 197, 451], [451, 194, 451], [476, 177, 449], [501, 158, 448], [526, 152, 448], [551, 150, 446], [601, 150, 443], [651, 152, 440], [701, 153, 434], [751, 159, 430], [801, 167, 421], [851, 174, 415], [901, 183, 406], [951, 194, 404],
  [1026, 206, 373], [1051, 209, 371], [1076, 212, 370], [1101, 215, 364], [1126, 216, 359], [1151, 183, 353], [1176, 140, 347], [1201, 102, 341], [1226, 63, 333], [1251, 34, 327], [1276, 27, 320], [1326, 53, 303], [1351, 110, 293], [1360, 147, 287]];
/** dots along, half width in metres; the wing hides the middle */
const PLAN: [number, number][] = [[310, 0.384], [350, 0.424], [390, 0.468], [430, 0.5], [470, 0.544], [510, 0.58], [550, 0.612], [590, 0.64], [1130, 0.732], [1160, 0.716], [1190, 0.708], [1220, 0.692], [1250, 0.672], [1265, 0.64]];
/** metres out, dots to the leading and trailing edge */
const WING: Row[] = [[0.9, 1068.5, 718.5], [1.2, 1065.5, 721.5], [1.5, 1063.5, 723.5], [1.8, 1061.5, 725.5], [2.1, 1060, 728.5], [3, 1052.5, 742], [3.3, 1053, 748], [3.6, 1048.5, 755], [3.9, 1046, 764], [4.2, 1045, 773.5], [4.5, 1042.5, 785], [4.8, 1039.5, 797], [5.1, 1038, 812.5], [5.4, 1033, 832.5], [5.6, 1026.5, 849], [5.8, 1018, 866.5], [6, 1006, 888], [6.1, 991, 904.5]];
const TAIL: Row[] = [[0.5, 255, 50.5], [0.7, 246, 47.5], [0.9, 238, 47], [1.1, 230, 47], [1.3, 223, 48.5], [1.5, 214.5, 52.5], [1.7, 206.5, 57.5], [1.9, 196.5, 65.5], [2.1, 189.5, 78], [2.25, 182, 91.5], [2.35, 169.5, 105]];
/** [x, top, bottom], [x, half width], [distance out, leading edge, trailing edge]; the flight drawing puts the wing 6 cm further forward on the body */
export const side = SIDE.map(([c, t, b]): Row => [r3(sideX(c)), r3(sideY(t)), r3(sideY(b))]);
export const plan = PLAN.map(([r, h]): [number, number] => [r3(nose(planX(r))), h]);
export const wing = WING.map(([z, l, t]): Row => [z, r3(planX(l) + 0.06), r3(planX(t) + 0.06)]);
export const tail = TAIL.map(([z, l, t]): Row => [z, r3(planX(l)), r3(planX(t))]);
