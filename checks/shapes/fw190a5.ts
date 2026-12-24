/**
 * Outline of the Fw 190 A-5 read off Focke-Wulf's own handbook, D.(Luft)T.2190 A-5/A-6 Teil 0 (wwiiaircraftperformance.org/fw190/), scanned at 200 dots to the inch.
 * Body, tail and tips: the parts drawing on page 16, 9.00 m over 1,045 dots, about 0.9 cm each. The wing: the silhouette on page 15, whose taper gives the published
 * area where the other two drawings miss it by 6 to 12%, left and right averaged. Bomb rack, aerial and lines that cross the outline are left out.
 */
type Row = [at: number, a: number, b: number];
const S = 1 / 116.1, r3 = (v: number) => Math.round(v * 1000) / 1000, sideX = (c: number) => 2.375 - (c - 445) * S, sideY = (r: number) => (520 - r) * S, planX = (c: number) => 2.375 - (c - 428) / 115.7;
/** dots across, dots down to the top and to the bottom */
const SIDE: Row[] = [[541, 451, 598], [565, 446, 601], [589, 445, 602], [613, 444, 602], [637, 442, 602], [661, 439, NaN], [685, 438, NaN], [709, 435, 598], [733, 433, 598], [757, 435, 597], [781, 434, 596], [805, 426, 595], [829, 416, 594], [853, 412, 593], [877, 415, 592], [901, 418, 591], [925, 422, 589], [949, 426, 588], [973, 430, 586], [997, 434, 587], [1021, 438, 584], [1045, 442, 582], [1069, 446, 581], [1093, 450, 579], [1117, 453, 577], [1141, 456, 575],
  [1165, 459, 573], [1189, 462, 572], [1213, 464, 569], [1237, 466, 566], [1261, 469, 564], [1285, 470, 562], [1309, 461, 560], [1322, 446, NaN], [1336, 426, NaN], [1351, 406, NaN], [1365, 386, NaN], [1381, 366, NaN], [1460, 380, NaN], [1471, 396, NaN], [1478, 426, NaN], [1481, 446, NaN]];
/** dots across, half width in dots, outer edge of the line */
const PLAN: [number, number][] = [[990, 48.5], [1050, 43], [1110, 37.5], [1170, 31.5], [1230, 25.5]];
/** dots of the silhouette out from the middle, leading and trailing edge */
const WING: Row[] = [[115, 1864, 1683.5], [140, 1862, 1689], [165, 1860, 1693.5], [190, 1859, 1699], [215, 1857, 1703.5], [240, 1855, 1708.5], [265, 1853, 1713], [315, 1849.5, 1720], [340, 1847, 1728], [365, 1845, 1732.5], [390, 1844, 1737.5], [415, 1842, 1743]];
/** the tailplane is drawn 3.49 m across where the figure beside it says 3.65 */
const TAIL: Row[] = [[24, 1276, 1387], [72, 1285, 1388], [120, 1293, 1391], [144, 1297, 1391], [155, 1302, 1390], [178, 1306, 1388], [186, 1307, 1385], [194, 1312, 1379]];
/** [x, top, bottom], [x, half width], [distance out, leading edge, trailing edge] */
export const side = SIDE.map(([c, t, b]): Row => [r3(sideX(c)), r3(sideY(t)), r3(sideY(b))]);
export const plan = PLAN.map(([c, h]): [number, number] => [r3(planX(c)), r3(h / 115.7)]);
export const wing = WING.map(([o, l, t]): Row => [r3(o / 87.7), r3(0.62 - (1873 - l) / 87.7), r3(0.62 - (1873 - t) / 87.7)]);
export const tail = TAIL.map(([o, l, t]): Row => [r3(o / 115.3 * 1.046), r3(planX(l)), r3(planX(t))]);
