/** Small vector helpers. Axes everywhere in the sim: x forward, y up, z right. */
export type V3 = [number, number, number];
export type Quat = [number, number, number, number]; // x y z w

export const v3 = (x = 0, y = 0, z = 0): V3 => [x, y, z];
export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a: V3) => Math.sqrt(dot(a, a));
export const unit = (a: V3): V3 => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const clamp = (x: number, lo: number, hi: number) => (x < lo ? lo : x > hi ? hi : x);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Body to world, row by row, from a quaternion. */
export function matFrom(q: Quat, m: Float64Array) {
  const [x, y, z, w] = q;
  m[0] = 1 - 2 * (y * y + z * z); m[1] = 2 * (x * y - w * z); m[2] = 2 * (x * z + w * y);
  m[3] = 2 * (x * y + w * z); m[4] = 1 - 2 * (x * x + z * z); m[5] = 2 * (y * z - w * x);
  m[6] = 2 * (x * z - w * y); m[7] = 2 * (y * z + w * x); m[8] = 1 - 2 * (x * x + y * y);
}
export const toWorld = (m: Float64Array, a: V3): V3 => [
  m[0] * a[0] + m[1] * a[1] + m[2] * a[2], m[3] * a[0] + m[4] * a[1] + m[5] * a[2], m[6] * a[0] + m[7] * a[1] + m[8] * a[2]];
export const toBody = (m: Float64Array, a: V3): V3 => [
  m[0] * a[0] + m[3] * a[1] + m[6] * a[2], m[1] * a[0] + m[4] * a[1] + m[7] * a[2], m[2] * a[0] + m[5] * a[1] + m[8] * a[2]];

/** Turn a quaternion by a body-axis rate over dt. */
export function spin(q: Quat, w: V3, dt: number) {
  const r = Math.sqrt(w[0] * w[0] + w[1] * w[1] + w[2] * w[2]), h = r * dt * 0.5;
  const s = r > 1e-9 ? Math.sin(h) / r : dt * 0.5, c = Math.cos(h);
  const x = w[0] * s, y = w[1] * s, z = w[2] * s, [a, b, d, e] = q;
  const nx = e * x + a * c + b * z - d * y, ny = e * y - a * z + b * c + d * x, nz = e * z + a * y - b * x + d * c, nw = e * c - a * x - b * y - d * z;
  const l = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz + nw * nw);
  q[0] = nx * l; q[1] = ny * l; q[2] = nz * l; q[3] = nw * l;
}
/** heading: 0 faces +x, positive turns right (towards +z). pitch up and bank right positive. Radians. */
export function attitude(heading: number, pitch = 0, bank = 0): Quat {
  const q: Quat = [0, 0, 0, 1];
  spin(q, [0, -heading, 0], 1); spin(q, [0, 0, pitch], 1); spin(q, [bank, 0, 0], 1);
  return q;
}
/** Linear lookup in [x, y] pairs sorted by x, held flat at the ends. */
export function table(t: readonly (readonly [number, number])[], x: number) {
  if (x <= t[0][0]) return t[0][1];
  for (let i = 1; i < t.length; i++) if (x < t[i][0]) { const a = t[i - 1], b = t[i]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); }
  return t[t.length - 1][1];
}
/** Repeatable random numbers, so the same inputs always give the same result. */
export function dice(seed: number) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** A bell shaped spread about 0 with a standard deviation of 1, never beyond 3: chance as it comes from many small causes. */
export const bell = (random: () => number) => (random() + random() + random() - 1.5) * 2;
/** A factor that is 1 on average and never negative, spread by about `s`. */
export const rough = (random: () => number, s: number) => Math.exp(s * bell(random) - s * s / 2);
