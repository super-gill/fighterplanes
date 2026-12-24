/**
 * Outline of the Spitfire Mk IX read off a wartime recognition drawing: https://www.historyofwar.org/Pictures/pictures_spitfire_IX_plan.html
 * Full span wing, two radiators, long nose. Its rudder is the pointed one of later aircraft, so nothing is taken from there.
 * One dot of the print is about 4 cm, and its edges are soft, so differences of 4 cm mean nothing.
 * Turned into metres from the sim's origin: 9.47 m from spinner tip to rudder, 11.23 m across.
 */
type Row = [at: number, a: number, b: number];
const X = 9.47 / 238, Z = 11.227 / 292.5, sideX = (c: number) => 2.665 - (c - 46.5) * X, sideY = (r: number) => (451.2 - r) * X, planX = (r: number) => 2.665 - (r - 142.7) * 0.0393, r3 = (v: number) => Math.round(v * 1000) / 1000;
/** dots across, dots down to the top and to the bottom of the body; left out where the mast, hood and tail wheel confuse the print */
const SIDE: Row[] = [[54, 445.2, 457], [60, 444.3, 458.2], [66, 442.9, 464.1], [72, 442.3, 466.9], [78, 441.8, 468.9], [84, 441.6, 470], [90, 441.4, 471.1], [96, 441.3, 471.2], [105, 441.3, 475.6], [114, 441.3, 475.3], [126, 441.5, 478.3], [132, NaN, 479.3], [138, NaN, 478.6], [144, 434.6, NaN], [156, 434.9, NaN],
  [180, 437.4, 471.4], [189, 438.2, 470.5], [198, 438.9, 469.6], [207, 439.8, 468.3], [216, 440.6, 467.3], [225, 441.2, 466.3], [234, 441.6, 465.2], [240, 442.1, 464.1], [246, 441.6, 463.3], [252, 434.9, 462.5], [255, 430.4, NaN], [258, 426.5, NaN]];
/** dots down, left and right edge seen from below */
const PLAN: Row[] = [[148, 158.2, 167.5], [151, 157.3, 168.3], [154, 156.7, 169], [160, 155, 171.2], [163, 154.1, 172.1], [268, 150.4, 175.6], [274, 152.8, 173.2], [280, 154.4, 171.5], [289, 154.3, 171.9], [298, 154.6, 171.4], [307, 155.1, 170.8], [316, 155.7, 170.2], [325, 156.4, 169.4], [334, 156.8, 168.5], [343, 157.5, 168.1],
  [352, 136.5, 189.7], [355, 131.8, 195.7], [358, 126.9, 199.6], [361, 125.6, 202], [364, 124.6, 203.4], [367, 124.3, 203.6], [370, 125.6, 202.3], [373, 127.6, 199], [376, 138.8, 191]];
/** dots across, leading and trailing edge of the wing, between the guns and the body */
const WING: Row[] = [[22, 208.9, 226.5], [29, 205.4, 231.1], [36, 203.3, 235.3], [43, 201.7, 240], [50, 200.3, 242.2], [57, 199, 245], [64, 198.2, 247.8], [71, 197.6, 249.3], [78, 196.9, 251.6], [85, 196.3, 252.6], [92, 195.7, 253.4], [99, 195.5, 256.2], [120, 194.7, 260.7], [127, 194.7, 261.5], [134, 194.6, 261.9],
  [190, 194.3, 261.6], [197, 194.6, 261.4], [204, 194.8, 260.9], [225, 196.4, 258.3], [232, 196.8, 256.6], [239, 197.3, 255.4], [246, 197.7, 253.3], [253, 198.2, 251.8], [260, 198.6, 250.2], [267, 199.5, 247.4], [274, 200.9, 244.2], [281, 202.1, 241.4], [288, 203.9, 238.3], [295, 205.8, 233.6], [302, 209.7, 229.8]];
/** [x, top, bottom], [x, half width], [distance out, leading edge, trailing edge] */
export const side = SIDE.map(([c, t, b]): Row => [r3(sideX(c)), r3(sideY(t)), r3(sideY(b))]);
export const plan = PLAN.map(([r, a, b]): [number, number] => [r3(planX(r)), r3((b - a) / 2 * Z)]);
export const wing = WING.map(([c, l, t]): Row => [r3((c - 162.8) * Z), r3(planX(l)), r3(planX(t))]);
