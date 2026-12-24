/**
 * What a round does on its way through a machine. It is followed part by part in the order it meets them: each takes something off what it can
 * still get through, and it leaves a hole. Shells go off just inside the first thing they meet; the blast tears skin, and pieces of the case fly on
 * until something solid stops them. No two hits are alike, for reasons that are each modelled: plate and shot vary, a round is turned aside by what it
 * goes through, fuses take longer or shorter or fail, and a case splits into pieces of all sizes.
 */
import { type V3, add, sub, mul, dot, len, toBody, clamp, unit, cross, bell, rough } from './math';
import type { Machine, Surroundings } from './machine';
import type { Foil, Part } from './parts';
import { type Round, RATE } from './world';

/** Everything below is in the plan's own axes. A path is a + t d. */
interface Cross { i: number; t0: number; t1: number }
const span: [number, number] = [0, 0];

/** Clip the path to a box given as middle, axes and half sizes; false if it misses. */
function clip(o: number, v: number, h: number) {
  if (Math.abs(v) < 1e-9) return Math.abs(o) <= h;
  let a = (-h - o) / v, b = (h - o) / v; if (a > b) [a, b] = [b, a];
  if (a > span[0]) span[0] = a; if (b < span[1]) span[1] = b; return span[0] <= span[1];
}
/** Where the path is inside a part, into `span`. */
function through(p: Part, a: V3, d: V3, from: number, to: number) {
  span[0] = from; span[1] = to;
  if (p.kind === 'foil') {
    const o = sub(a, p.at), l = len(p.half), c = p.chord;
    return clip(dot(o, p.fwd) / 1 + 0.25 * c, dot(d, p.fwd), c / 2) && clip(dot(o, p.up), dot(d, p.up), p.build.thick * c * 0.4) && clip(dot(o, p.half) / l, dot(d, p.half) / l, l);
  }
  const z = p.zone ?? p, s = z.size ?? NONE;
  for (let k = 0; k < 3; k++) if (!clip(a[k] - z.at[k], d[k], s[k] / 2)) return false;
  return true;
}
/** How far things stray, as standard deviations of the usual: what a round gets through (tests of one steel by several laboratories differ by 10% in speed; a third of that here), damage done by one that gets there, size of splinters. Failing fuses: estimate */
const PLATE = 0.05, HARM = 0.35, PIECE = 0.7, CHARGE = 0.1, DUD = 0.03;
/** a factor for how much harm something does, no two times alike */
export const grain = (random: () => number) => rough(random, HARM);
const NONE: V3 = [0.4, 0.4, 0.4];
/** can it be hit where it is now? */
const there = (m: Machine, i: number) => { const p = m.plan.parts[i]; return (p.hp !== undefined || p.skin !== undefined || p.dense !== undefined) && m.there(i); };

/** hard plate between two points, mm, counting only what was put there to stop things */
function cover(m: Machine, a: V3, b: V3, but: number) {
  const d = sub(b, a), l = len(d); let mm = 0;
  m.plan.parts.forEach((p, i) => { if (i !== but && p.dense && p.dense >= 60 && !m.gone[i] && through(p, a, d, 0, 1)) mm += p.dense * (span[1] - span[0]) * l; });
  return mm;
}
/** distance from a point to the nearest bit of a part */
function away(p: Part, at: V3) {
  if (p.kind === 'foil') { const o = sub(at, p.at), l = len(p.half), c = p.chord; return Math.hypot(Math.max(0, Math.abs(dot(o, p.fwd) + 0.25 * c) - c / 2), Math.max(0, Math.abs(dot(o, p.up)) - p.build.thick * c * 0.4), Math.max(0, Math.abs(dot(o, p.half) / l) - l)); }
  const z = p.zone ?? p, s = z.size ?? NONE; return Math.hypot(...[0, 1, 2].map((k) => Math.max(0, Math.abs(at[k] - z.at[k]) - s[k] / 2)));
}

/** True if the round met anything between its last two places. */
export function strike(r: Round, m: Machine, env: Surroundings) {
  const a = add(toBody(m.R, sub(r.was, m.pos)), m.cg), b = add(toBody(m.R, sub(sub(r.pos, mul(m.vel, 1 / RATE)), m.pos)), m.cg), d = sub(b, a), l = len(d), parts = m.plan.parts;
  let first = 2; for (let i = 0; i < parts.length; i++) if (there(m, i) && through(parts[i], a, d, 0, 1) && span[0] < first) first = span[0];
  if (first > 1) return false;
  // it is in: follow it right through and out of the other side
  const way = mul(d, 1 / l), start = add(a, mul(d, first)), far = 2 * m.reach + 2, seen = new Set<number>();
  /** the next thing it meets that it has not been through */
  const next = (o: V3, v: V3) => { let best: Cross | null = null; for (let i = 0; i < parts.length; i++) if (!seen.has(i) && there(m, i) && through(parts[i], o, v, 0, far) && (!best || span[0] < best.t0)) best = { i, t0: span[0], t1: span[1] }; return best; };
  const k = r.kind, meet = len(sub(r.vel, m.vel)), fast = clamp(meet / r.speed, 0.1, 1.5), full = k.pierce * Math.pow(fast, 1.43) * (1 + PLATE * bell(env.random)); // de Marre: thickness goes with speed to the power 1.43
  let left = full, wide = k.bore * k.bore * 0.785, o = start, v = way, c = next(o, v); if (!c) return false;
  const live = !!k.blast && env.random() >= DUD;
  env.events.push({ type: 'hit', who: m, by: r.from, part: parts[c.i], pos: m.place(start), at: start, way, bore: k.bore, blast: live ? k.blast! : 0 });
  if (live) { burst(m, add(start, mul(way, Math.min(0.9, 0.04 - 0.18 * Math.log(1 - env.random())))), k.blast! * (1 + CHARGE * bell(env.random)), k.shards, k.fire ?? 0, env); return true; }
  for (; c; c = next(o, v)) {
    const p = parts[c.i], speed = fast * Math.pow(left / full, 0.7), within = c.t1 - c.t0, at = add(o, mul(v, c.t0)); seen.add(c.i);
    const harm = k.bore * k.bore * 0.085 * Math.min(1.2, speed * speed) * rough(env.random, HARM);
    let cost: number;
    if (p.kind === 'foil') cost = tear(m, p, at, v, within, k.bore, wide, env);
    else {
      cost = (p.skin ?? 0) * 2 + (p.dense ?? 0) * within; const face = p.skin ?? 0; if (left <= face) break;
      if (p.hp !== undefined) { m.pierce(c.i, wide * rough(env.random, HARM)); m.hurt(c.i, harm, env, at); if (k.fire && env.random() < k.fire) m.ignite(c.i); }
    }
    left -= cost; if (left <= 0) break; wide = k.bore * k.bore * 1.25; // it tumbles once it has been through something
    // and is turned aside, the more the harder it was to get through
    const turn = Math.min(0.5, 0.01 + 0.25 * cost / left), side = unit(cross(v, Math.abs(v[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
    o = at; v = unit(add(v, add(mul(side, turn * bell(env.random)), mul(cross(v, side), turn * bell(env.random)))));
  }
  return true;
}

/** Solid shot through a foil: a hole in each skin, and a bite out of a boom or the web if it is in the way. Returns what that took out of it. */
function tear(m: Machine, p: Foil, at: V3, way: V3, within: number, bore: number, wide: number, env: Surroundings) {
  const f = m.foils.find((k) => k.part === p)!, b = p.build, o = sub(at, p.at), c = p.chord, half = b.thick * c * 0.4; let top = 0, low = 0, cost = 2 * b.skin;
  span[0] = 0; span[1] = within;
  if (clip(dot(o, p.fwd) - (0.25 - b.web) * c, dot(way, p.fwd), b.wide / 2)) {
    const n0 = dot(o, p.up) + dot(way, p.up) * span[0], n1 = dot(o, p.up) + dot(way, p.up) * span[1], bite = Math.min(0.8, bore / 1000 / b.wide * 1.1 * (0.5 + env.random())); // clipped at the edge or taken square
    if (Math.max(n0, n1) > half - b.deep) { top = bite; cost += 0.25 * b.deep * 1000 * 0.5; } if (Math.min(n0, n1) < b.deep - half) { low = bite; cost += 0.25 * b.deep * 1000 * 0.5; } cost += 0.5;
  }
  m.pierce(m.index[p.id], wide); m.weaken(f, top, low, 16 * wide * 1e-6 / p.area, env, at); return cost;
}

/** how many of many turn up when `mean` do on average */
function count(mean: number, random: () => number) { const stop = Math.exp(-mean); let n = 0, p = random(); while (p > stop) { n++; p *= random(); } return n; }

/** A shell goes off at a point. */
function burst(m: Machine, at: V3, grams: number, shards: { n: number; pierce: number } | undefined, fire: number, env: Surroundings) {
  const R = 0.36 * Math.cbrt(grams), parts = m.plan.parts;
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i]; if (m.gone[i] || p.hp === undefined || !there(m, i)) continue; const q = away(p, at); if (q > 2.5) continue;
    if (p.kind === 'foil') {
      if (q >= R) continue; const f = m.foils.find((k) => k.part === p)!, b = p.build, k = 1 - q / R, o = sub(at, p.at), near = Math.abs(dot(o, p.fwd) - (0.25 - b.web) * p.chord), n = dot(o, p.up), boom = Math.max(0, 1 - near / (0.6 * R)) * 0.02 * grams * k;
      m.weaken(f, boom * (n >= 0 ? 1 : 0.4), boom * (n < 0 ? 1 : 0.4), 0.0045 * grams * k * 2 / p.area * rough(env.random, HARM), env, at); m.pierce(m.index[p.id], 4500 * grams * k); continue;
    }
    const z = p.zone ?? p, s = z.size ?? NONE, plate = cover(m, at, z.at, i);
    // blast pushes on what has a face to push on: it bends boxes and passes round a cable
    const face = [...s].sort((x, y) => x - y), broad = Math.min(1, Math.sqrt(face[0] * face[1]) / 0.25) ** 1.5;
    if (q < R) { const k = (1 - q / R) * (plate > 3 ? 0.1 : 1); m.hurt(i, 1.8 * grams * k * broad * rough(env.random, HARM), env, at); if (k > 0.3) m.pierce(i, 60 * grams * k * broad); if (k > 0.2 && env.random() < fire * k) m.ignite(i); }
    if (shards && plate + (p.skin ?? 0) < shards.pierce) {
      const near = 2 * q + 0.3, x = Math.min(s[0], near), y = Math.min(s[1], near), w = Math.min(s[2], near), seen = (x * y + y * w + x * w) / 3 / (4 * Math.PI * Math.max(q, 0.3) ** 2), hits = count(Math.min(0.5, seen) * shards.n, env.random);
      for (let k = 0; k < hits; k++) { const size = rough(env.random, PIECE); m.pierce(i, 25 * size); m.hurt(i, 2 * size, env, at); if (env.random() < fire * 0.15) m.ignite(i); }
    }
  }
}
