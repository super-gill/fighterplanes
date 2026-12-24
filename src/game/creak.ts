/** The sound of metal under load, made from nothing: joints that stick and slip a few dozen times a second, each slip ringing the sheet around it. */
/** where thin sheet between ribs rings, Hz, and how much of each. Chosen to be heard over the engine, most of which lies below 1,200 Hz; not measured on an aircraft */
const RINGS = [[430, 1], [820, 0.9], [1450, 0.8], [2300, 0.6], [3400, 0.35]] as const;
/** the slips, run through the rings and brought to a peak of 1 */
function ring(slips: Float32Array, rate: number, pitch: number, long: number) {
  const out = new Float32Array(slips.length);
  for (const [f, much] of RINGS) { const w = 2 * Math.PI * f * pitch / rate, r = Math.exp(-1 / (long * Math.sqrt(430 / f) * rate)), a = 2 * r * Math.cos(w), b = r * r, k = much * Math.sin(w); let y1 = 0, y2 = 0; for (let i = 0; i < out.length; i++) { const y = slips[i] * k + a * y1 - b * y2; y2 = y1; y1 = y; out[i] += y; } }
  let top = 0; for (const x of out) top = Math.max(top, Math.abs(x)); for (let i = 0; i < out.length; i++) out[i] *= Math.min(1, (out.length - i) / (0.02 * rate)) / (top || 1); return out;
}
/** one creak of 0.35 to 0.75 s */
export function creak(rate: number, random: () => number) {
  const secs = 0.35 + 0.4 * random(), n = Math.round(secs * rate), slips = new Float32Array(n), from = 70 + 50 * random(), to = from * (0.5 + 0.8 * random()); let t = 0;
  while (t < secs - 0.03) { const u = t / secs; slips[Math.round(t * rate)] = Math.sin(Math.PI * Math.min(1, u * 1.1 + 0.05)) ** 0.7 * (0.6 + 0.4 * random()); t += (0.75 + 0.5 * random()) / (from + (to - from) * u); }
  return ring(slips, rate, 0.8 + 0.5 * random(), 0.006);
}
/** one crack: a joint giving all at once */
export function crack(rate: number, random: () => number) { const slips = new Float32Array(Math.round(0.22 * rate)); slips[0] = 1; slips[Math.round((0.006 + 0.02 * random()) * rate)] = -0.6; return ring(slips, rate, 0.7 + 0.5 * random(), 0.016); }
