/** The ground: made from noise, the same every time, as far as anyone cares to fly. Sea level is 0. x is north, z is east. */
import { clamp, lerp } from '../sim/math';

const hash = (x: number, z: number) => { let h = Math.imul(x, 374761393) + Math.imul(z, 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export const chance = (x: number, z: number, k = 0) => hash(Math.floor(x) + k * 7919, Math.floor(z) - k * 104729);
export function noise(x: number, z: number) {
  const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  return lerp(lerp(hash(i, j), hash(i + 1, j), a), lerp(hash(i, j + 1), hash(i + 1, j + 1), a), b) * 2 - 1;
}

export interface Field { name: string; side: 0 | 1; x: number; z: number; heading: number; length: number; width: number; h: number }
export const FIELDS: Field[] = [
  { name: 'Westbourne', side: 0, x: 0, z: 0, heading: 0.35, length: 1400, width: 46, h: 0 },
  { name: 'Osthafen', side: 1, x: 15000, z: 5200, heading: 2.6, length: 1400, width: 46, h: 0 },
];
function wild(x: number, z: number) {
  let c = noise(x / 15000 + 3.1, z / 15000 + 7.7) + 0.5 * noise(x / 6100 - 9.2, z / 6100 + 1.3) + 0.22 * noise(x / 2300, z / 2300) + 0.08 * noise(x / 900, z / 900) + 0.24;
  for (const f of FIELDS) { const d = ((x - f.x) ** 2 + (z - f.z) ** 2) / 1.6e7; if (d < 6) c += 0.9 * Math.exp(-d); }
  if (c <= 0) return 0;
  const shore = Math.min(1, c * 9), hills = Math.max(0, noise(x / 5200 + 40, z / 5200 - 12) + 0.25), ridge = 1 - Math.abs(noise(x / 2100 - 3, z / 2100 + 8));
  return shore * (6 + 22 * clamp(c, 0, 1) + 14 * (noise(x / 800, z / 800) + 1) + hills * (90 + 330 * ridge * ridge * Math.min(1, c)) + 5 * noise(x / 170, z / 170) * Math.min(1, hills * 3 + 0.25));
}
for (const f of FIELDS) f.h = Math.max(14, wild(f.x, f.z));
/** how far along and across a runway a point is */
export function onField(f: Field, x: number, z: number): [number, number] {
  const c = Math.cos(f.heading), s = Math.sin(f.heading), dx = x - f.x, dz = z - f.z; return [dx * c + dz * s, -dx * s + dz * c];
}
export const land = {
  height(x: number, z: number) {
    for (const f of FIELDS) {
      const [a, b] = onField(f, x, z), d = Math.hypot(Math.max(0, Math.abs(a) - 800), Math.max(0, Math.abs(b) - 260));
      if (d < 900) { const t = d / 900, k = t * t * (3 - 2 * t); return k <= 0 ? f.h : lerp(f.h, wild(x, z), k); }
    }
    return wild(x, z);
  },
  firm(x: number, z: number) { for (const f of FIELDS) { const [a, b] = onField(f, x, z); if (Math.abs(a) < f.length / 2 && Math.abs(b) < f.width / 2) return 1; } return land.height(x, z) <= 0 ? 0 : 0.6; },
};

export type RGB = [number, number, number];
const crops: RGB[] = [[0.45, 0.56, 0.27], [0.55, 0.62, 0.3], [0.72, 0.66, 0.36], [0.38, 0.5, 0.25], [0.6, 0.5, 0.33], [0.5, 0.6, 0.35], [0.78, 0.7, 0.42]];
export const wooded = (x: number, z: number) => noise(x / 640 + 11, z / 640 - 5) + 0.35 * noise(x / 210, z / 210) > 0.42;
/** Colour of a patch of ground. `size` is how big the patch is, so that small fields blur together far away. */
export function paint(x: number, z: number, h: number, steep: number, size: number, out: RGB): RGB {
  const set = (c: RGB) => { out[0] = c[0]; out[1] = c[1]; out[2] = c[2]; return out; };
  if (h <= 0.05) { const d = 0.02 * noise(x / 900, z / 900); return set([0.13 + d, 0.33 + d, 0.45 + d]); }
  if (h < 3.2) return set([0.8, 0.74, 0.55]);
  for (const f of FIELDS) {
    const [a, b] = onField(f, x, z);
    if (Math.abs(a) < 860 && Math.abs(b) < 300) return set([0.47, 0.58, 0.31]);
  }
  if (steep > 0.55) return set([0.5, 0.47, 0.42]);
  if (h > 260) { const k = clamp((h - 260) / 140, 0, 1); return set([lerp(0.42, 0.5, k), lerp(0.5, 0.47, k), lerp(0.29, 0.38, k)]); }
  if (wooded(x, z)) { const d = 0.03 * chance(x / 30, z / 30); return set([0.2 + d, 0.33 + d, 0.18 + d]); }
  // fields: a crooked grid, each with its own crop
  const u = x * 0.94 + z * 0.34 + 60 * noise(x / 500, z / 500), v = -x * 0.34 + z * 0.94 + 60 * noise(x / 500 + 9, z / 500), row = Math.floor(v / 210), cell = Math.floor(u / 330 + (row & 1) * 0.5 + hash(row, 3) * 0.4);
  const c = crops[Math.floor(hash(cell, row) * crops.length)], k = clamp(1.35 - size / 260, 0.25, 1);
  out[0] = lerp(0.52, c[0], k); out[1] = lerp(0.58, c[1], k); out[2] = lerp(0.31, c[2], k); return out;
}
