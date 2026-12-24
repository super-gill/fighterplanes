/**
 * Machines running into each other. Every part that weighs something or can be hit is a box where it really is, and a turning rotor is a disc. Where boxes
 * of two machines share the same space, both are crushed against each other, and what that takes decides everything else: which parts give way, how hard
 * both are pushed, at the place where they touch, and whether anything is left of either.
 *
 * The force is Riera's (Nuclear Engineering and Design 8, 1968), the usual one for something light and hollow flying into something hard: what it takes to crush the structure,
 * plus the weight that is stopped every second times its speed. A full scale F-4 flown into a block of concrete at 215 m/s (Sandia, OSTI 6006206 and 5886486)
 * agreed with it when nine tenths of the weight was counted. Here both sides give way: the face between them moves at the speed where both push equally hard.
 */
import { type V3, add, sub, mul, dot, cross, len, unit, toWorld, toBody, clamp } from './math';
import { BENDS, type Machine, type Surroundings } from './machine';
import { grain } from './harm';

/** share of the weight that counts as being stopped: that test */
const COUNTS = 0.9;
/**
 * What it takes to crush structure, J per kg of it. At 215 m/s the stopping of the weight comes to 8 to 10 times the crushing for that F-4
 * (Laczak and Karolyi, WIT SUSI 2014), so 0.9 * 215^2 / 9 or about 4,600. Taken to hold for everything here, by weight: an estimate.
 */
const CRUSH = 4600;
/** m the face between them moves in one look, and the most looks in one tick */
const FINE = 0.12, MOST = 24;
/** s that whatever is past saving goes on weighing something, while the other is still going through it */
const LAST = 0.15;

/** Something solid, as a box in the plan's own axes: middle, axes and half sizes. */
interface Block { i: number; at: V3; ax: [V3, V3, V3]; half: V3; r: number; /** a rotor's index, or -1 */ rotor: number; /** share of the part's weight that is in this box */ of: number }
/** The same in the world, for one tick. */
interface Solid { b: Block; c: V3; ax: [V3, V3, V3] }
interface Side { m: Machine; solids: Solid[]; energy: number }
/** Two machines that are in touch. */
export interface Meeting { a: Machine; b: Machine; /** when they last touched */ t: number; /** when each was past saving */ over: [number, number]; /** which way they ran into each other, a against b */ way: V3 }

const SQUARE: [V3, V3, V3] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], USUAL: V3 = [0.4, 0.4, 0.4], known = new WeakMap<Machine, Block[]>();
/** Every part of a machine as a box. Sizes never change, so this is worked out once. */
function blocks(m: Machine): Block[] {
  const had = known.get(m); if (had) return had; const out: Block[] = [];
  m.plan.parts.forEach((p, i) => {
    if (p.kind === 'foil') { const l = len(p.half), h: V3 = [p.chord / 2, p.build.thick * p.chord * 0.4, l]; out.push({ i, at: add(p.at, mul(p.fwd, -0.25 * p.chord)), ax: [p.fwd, p.up, mul(p.half, 1 / l)], half: h, r: len(h), rotor: -1, of: 1 }); return; }
    if (!(p.mass || p.hp !== undefined || p.skin !== undefined || p.dense !== undefined)) return;
    const z = p.zone ?? p, h = mul(z.size ?? USUAL, 0.5); out.push({ i, at: z.at, ax: SQUARE, half: h, r: len(h), rotor: -1, of: p.kind === 'rotor' ? 0.4 : 1 });
    // a square as large as the circle
    if (p.kind === 'rotor') { const k = p.radius * 0.886, d: V3 = [h[0], k, k]; out.push({ i, at: p.at, ax: SQUARE, half: d, r: len(d), rotor: m.rotors.findIndex((r) => r.part === p), of: 0.6 }); }
  });
  known.set(m, out); return out;
}
const hulls = new WeakMap<Machine, Block>();
/** One box round all of a machine, to rule out quickly those that only pass each other. */
function hull(m: Machine): Solid {
  let b = hulls.get(m);
  if (!b) {
    const lo: V3 = [1e9, 1e9, 1e9], hi: V3 = [-1e9, -1e9, -1e9]; for (const k of blocks(m)) for (let a = 0; a < 3; a++) { const r = k.half[0] * Math.abs(k.ax[0][a]) + k.half[1] * Math.abs(k.ax[1][a]) + k.half[2] * Math.abs(k.ax[2][a]); lo[a] = Math.min(lo[a], k.at[a] - r); hi[a] = Math.max(hi[a], k.at[a] + r); }
    const half = mul(sub(hi, lo), 0.5); hulls.set(m, b = { i: -1, at: mul(add(hi, lo), 0.5), ax: SQUARE, half, r: len(half), rotor: -1, of: 1 });
  }
  const R = m.R; return { b, c: m.place(b.at), ax: [[R[0], R[3], R[6]], [R[1], R[4], R[7]], [R[2], R[5], R[8]]] };
}
function solids(m: Machine, at: V3): Solid[] {
  const out: Solid[] = [];
  for (const b of blocks(m)) {
    if (!m.there(b.i) || (b.rotor >= 0 && (m.dead[b.i] || m.shaft(m.rotors[b.rotor].part.shaft).omega < 1))) continue;
    out.push({ b, c: add(at, toWorld(m.R, sub(b.at, m.cg))), ax: [toWorld(m.R, b.ax[0]), toWorld(m.R, b.ax[1]), toWorld(m.R, b.ax[2])] });
  }
  return out;
}
/** half of the room a box takes up along a direction */
const room = (s: Solid, n: V3) => s.b.half[0] * Math.abs(dot(s.ax[0], n)) + s.b.half[1] * Math.abs(dot(s.ax[1], n)) + s.b.half[2] * Math.abs(dot(s.ax[2], n));
/** Whether two boxes share any space: they do not if some direction shows a gap. */
function meet(p: Solid, q: Solid, spare = 0) {
  const d = sub(q.c, p.c), reach = p.b.r + q.b.r + spare; if (dot(d, d) > reach * reach) return false;
  const gap = (n: V3) => Math.abs(dot(d, n)) > room(p, n) + room(q, n) + spare * len(n);
  for (const n of p.ax) if (gap(n)) return false; for (const n of q.ax) if (gap(n)) return false;
  for (const u of p.ax) for (const v of q.ax) { const n = cross(u, v); if (dot(n, n) > 1e-6 && gap(n)) return false; }
  return true;
}
const square = (n: V3): [V3, V3] => { const u = unit(cross(n, Math.abs(n[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0])); return [u, cross(n, u)]; };
/** where two boxes overlap along a direction: from, to */
const both = (p: Solid, q: Solid, n: V3): [number, number] => { const a = dot(p.c, n), b = dot(q.c, n), x = room(p, n), y = room(q, n); return [Math.max(a - x, b - y), Math.min(a + x, b + y)]; };

/** One part at the face between the two: how much of it is in the way. */
interface Front { s: Solid; /** kg for every metre along the way */ line: number; /** N that crush it */ bears: number; /** share of it cut across */ across: number; long: number }

export class Clashes {
  meetings: Meeting[] = [];

  /** Everything has moved by one tick: go back over it and see who ran into whom. */
  step(ms: Machine[], dt: number, time: number, env: Surroundings) {
    let keep = 0; for (const k of this.meetings) if (k.a.awake && k.b.awake && time - k.t < 1) this.meetings[keep++] = k; this.meetings.length = keep;
    const round: Solid[] = [];
    for (let i = 0; i < ms.length; i++) { const a = ms[i]; if (!a.awake) continue; for (let j = i + 1; j < ms.length; j++) {
      const b = ms[j]; if (!b.awake) continue;
      const x = b.pos[0] - a.pos[0], y = b.pos[1] - a.pos[1], z = b.pos[2] - a.pos[2], near = a.reach + b.reach + 3; // no speed here takes them further than that in a tick
      if (x * x + y * y + z * z < near * near && meet(round[i] ??= hull(a), round[j] ??= hull(b), len(sub(a.vel, b.vel)) * dt + 0.2)) this.pair(a, b, dt, time, env);
      if (!a.awake) break;
    } }
    for (const k of this.meetings) this.settle(k, time, env);
  }
  /** Whatever took in more than it can stand is gone once the other is through it. */
  private settle(k: Meeting, time: number, env: Surroundings) {
    for (let n = 0; n < 2; n++) [k.a, k.b].forEach((m, i) => { if (m.awake && k.over[i] < Infinity && (time > k.t || time - k.over[i] > LAST || !k.a.awake || !k.b.awake)) m.wreck(env, [...m.pos], i ? k.a : k.b); });
  }

  private pair(a: Machine, b: Machine, dt: number, time: number, env: Surroundings) {
    const v = sub(a.vel, b.vel), looks = clamp(Math.ceil((len(v) + (len(a.omega) + len(b.omega)) * 2) * dt / FINE), 1, MOST), h = dt / looks;
    // back to where they were, and forwards again in small steps; what they turn in one tick is too little to matter
    const pa = sub(a.pos, mul(a.vel, dt)), pb = sub(b.pos, mul(b.vel, dt)), A: Side = { m: a, solids: solids(a, pa), energy: 0 }, B: Side = { m: b, solids: solids(b, pb), energy: 0 };
    const way = len(v) * dt, pairs: [Solid, Solid][] = []; for (const p of A.solids) for (const q of B.solids) { const r = p.b.r + q.b.r + way, x = p.c[0] - q.c[0], y = p.c[1] - q.c[1], z = p.c[2] - q.c[2]; if (x * x + y * y + z * z < r * r) pairs.push([p, q]); }
    if (!pairs.length) return; let touched = false;
    for (let n = 0; n < looks; n++) {
      const da = mul(a.vel, h), db = mul(b.vel, h); for (const s of A.solids) s.c = add(s.c, da); for (const s of B.solids) s.c = add(s.c, db); pa[0] += da[0]; pa[1] += da[1]; pa[2] += da[2]; pb[0] += db[0]; pb[1] += db[1]; pb[2] += db[2];
      const on = pairs.filter(([p, q]) => !a.gone[p.b.i] && !b.gone[q.b.i] && !(p.b.rotor >= 0 && a.dead[p.b.i]) && !(q.b.rotor >= 0 && b.dead[q.b.i]) && meet(p, q));
      for (const group of apart(on.filter(([p, q]) => p.b.rotor < 0 && q.b.rotor < 0))) if (this.crush(A, B, pa, pb, group, h, time, env)) touched = true;
      for (const s of A.solids) if (s.b.rotor >= 0) { const g = on.filter(([p]) => p === s); if (g.length && this.mow(A, B, pa, pb, s, g, h, time, env)) touched = true; }
      for (const s of B.solids) if (s.b.rotor >= 0) { const g = on.filter(([, q]) => q === s).map(([p, q]): [Solid, Solid] => [q, p]); if (g.length && this.mow(B, A, pb, pa, s, g, h, time, env)) touched = true; }
    }
    if (!touched) return; a.pos = pa; b.pos = pb;
    const k = this.known(a, b)!; k.t = time;
    for (const s of [A, B]) { const i = k.a === s.m ? 0 : 1; s.m.crushed += s.energy / s.m.mass; if (s.m.crushed > s.m.plan.takes) s.m.rammed = s === A ? b : a, k.over[i] = Math.min(k.over[i], time); }
  }

  /** One place where they touch, for a moment: how they move against each other there, and what of both lies at the face between them. Nothing if they are not pressing on each other. */
  private place(A: Side, B: Side, pa: V3, pb: V3, group: [Solid, Solid][], h: number) {
    const a = A.m, b = B.m, motion = (m: Machine, pos: V3, P: V3) => add(m.vel, cross(toWorld(m.R, m.omega), sub(P, pos)));
    // the middle of what they share, then how they move against each other there
    let n = sub(a.vel, b.vel), P: V3 = [0, 0, 0], w = 0;
    for (let k = 0; k < 2; k++) {
      n = len(n) > 1e-3 ? unit(n) : unit(sub(pb, pa)); const [u, v] = square(n); let all = 0; P = [0, 0, 0];
      for (const [p, q] of group) { const x = both(p, q, n), y = both(p, q, u), z = both(p, q, v), size = Math.max(1e-6, (x[1] - x[0]) * (y[1] - y[0]) * (z[1] - z[0])); all += size; P = add(P, mul(add(mul(n, x[0] + x[1]), add(mul(u, y[0] + y[1]), mul(v, z[0] + z[1]))), size / 2)); }
      P = mul(P, 1 / all); n = sub(motion(a, pa, P), motion(b, pb, P)); w = len(n);
    }
    if (w < 1e-3) return; n = mul(n, 1 / w); const [u, v] = square(n);
    let from = Infinity, to = -Infinity; for (const [p, q] of group) { const x = both(p, q, n); from = Math.min(from, x[0]); to = Math.max(to, x[1]); }
    // what lies at the face between them, half way into what they share. Past each other's middle they are on their way out, unless they are still going the way they came in at some speed: then they go right through
    const face = (from + to) / 2, slack = w * h, fa = new Map<Solid, Front>(), fb = new Map<Solid, Front>(); let closing = 0;
    for (const [p, q] of group) {
      const x = both(p, q, n); if (face < x[0] - slack || face > x[1] + slack) continue;
      const y = both(p, q, u), z = both(p, q, v), ma = a.weight(p.b.i) * p.b.of, mb = b.weight(q.b.i) * q.b.of; closing += (Math.min(ma, mb) + 1e-3) * dot(sub(q.c, p.c), n);
      this.front(fa, a, p, y, z, u, v, n); this.front(fb, b, q, y, z, u, v, n);
    }
    const way = this.known(a, b)?.way; if (!fa.size || (closing < 0 && !(way && w > 10 && dot(way, n) * (this.known(a, b)!.a === a ? 1 : -1) > 0.5))) return;
    return { P, n, w, La: [...fa.values()], Lb: [...fb.values()], Pa: add(toBody(a.R, sub(P, pa)), a.cg), Pb: add(toBody(b.R, sub(P, pb)), b.cg) };
  }
  private known(a: Machine, b: Machine) { return this.meetings.find((k) => (k.a === a && k.b === b) || (k.a === b && k.b === a)); }
  /** Keep in mind that these two are in touch, and say so if that is new. `n` is how the first moves against the second. */
  private note(a: Machine, b: Machine, l: Front[], P: V3, n: V3, w: number, time: number, env: Surroundings) {
    let k = this.known(a, b); if (!k) this.meetings.push(k = { a, b, t: -1e9, over: [Infinity, Infinity], way: n }); a.met = b; b.met = a;
    if (time - k.t > 1) env.events.push({ type: 'clash', who: a, by: b, part: heavy(a, l), pos: [...P], fast: w }); k.t = time;
  }

  /** A turning rotor in the other machine. Its blades cut what they meet and throw it aside at their own speed, which costs the shaft its turning and the blades their tips. */
  private mow(A: Side, B: Side, pa: V3, pb: V3, s: Solid, group: [Solid, Solid][], h: number, time: number, env: Surroundings) {
    const at = this.place(A, B, pa, pb, group, h), a = A.m, b = B.m, p = a.plan.parts[s.b.i]; if (!at || p.kind !== 'rotor') return false; const { P, n, w, Lb, Pa, Pb } = at;
    // a disc is mostly gaps: what goes through it meets as many blades as come round in the time that takes
    const om = a.shaft(p.shaft).omega, rim = om * 0.7 * p.radius, chord = p.blade[p.blade.length >> 1][1], solid = p.blades * chord / (2 * Math.PI * 0.7 * p.radius), thick = Math.max(...Lb.map((k) => k.long));
    const meets = Math.min(1, solid + p.blades * om / (2 * Math.PI) * (thick + chord) / Math.max(w, 1)), bears = Lb.reduce((t, k) => t + k.bears, 0);
    // a blade can push no harder than what bends it
    const T = Math.min(bears, a.stiff(s.b.i)) * meets, most = w / (a.yields(Pa, n) + b.yields(Pb, n)), k = Math.min(1, most / Math.max(1e-6, T * h)), deep = w * h * meets * k;
    this.note(a, b, at.La, P, n, w, time, env); a.shove(Pa, mul(n, -T * h * k)); b.shove(Pb, mul(n, T * h * k)); A.energy += T * deep / 2; B.energy += T * deep / 2;
    // the softer of the two takes the more of the blow, and that is not the blade
    let cut = 0; for (const q of Lb) cut += q.line * deep; this.break(b, Lb, Pb, n, deep, T, env);
    a.chop(s.b.i, cut, rim, CRUSH / (CRUSH + BENDS), [...P], env, b); return true;
  }

  /** Two places pressed into each other. False if they are not. */
  private crush(A: Side, B: Side, pa: V3, pb: V3, group: [Solid, Solid][], h: number, time: number, env: Surroundings) {
    const at = this.place(A, B, pa, pb, group, h), a = A.m, b = B.m; if (!at) return false; const { P, n, w, La, Lb, Pa, Pb } = at;
    const sum = (l: Front[], f: (k: Front) => number) => l.reduce((t, k) => t + f(k), 0), ma = COUNTS * sum(La, (k) => k.line), mb = COUNTS * sum(Lb, (k) => k.line), ca = sum(La, (k) => k.bears), cb = sum(Lb, (k) => k.bears);
    // ca + ma x^2 = cb + mb (w - x)^2, x being how fast the one side is used up
    let x: number; if (ca >= cb + mb * w * w) x = 0; else if (cb >= ca + ma * w * w) x = w; else { let lo = 0, hi = w; for (let k = 0; k < 24; k++) { x = (lo + hi) / 2; if (ca + ma * x * x > cb + mb * (w - x) * (w - x)) hi = x; else lo = x; } x = (lo + hi) / 2; }
    const F = Math.min(ca + ma * x * x, cb + mb * (w - x) * (w - x));
    // no more reaches the rest of a machine than what holds the part to it can carry: beyond that the part goes and takes its share of the blow along
    const through = (m: Machine, l: Front[], at: V3, x: number) => { const full = sum(l, (k) => k.bears + COUNTS * k.line * x * x); return full > 0 ? sum(l, (k) => Math.min(F * (k.bears + COUNTS * k.line * x * x) / full, m.carries(k.s.b.i, at, n))) : 0; };
    const ta = through(a, La, Pa, x), tb = through(b, Lb, Pb, w - x);
    // they stop each other at most
    const most = w / (a.yields(Pa, n) + b.yields(Pb, n)), k = Math.min(1, most / Math.max(1e-6, Math.max(ta, tb) * h)), da = x * h * k, db = (w - x) * h * k;
    this.note(a, b, La, P, n, w, time, env);
    a.shove(Pa, mul(n, -ta * h * k)); b.shove(Pb, mul(n, tb * h * k)); A.energy += ta * da; B.energy += tb * db;
    this.break(a, La, Pa, n, da, F, env); this.break(b, Lb, Pb, n, db, F, env); return true;
  }

  private front(list: Map<Solid, Front>, m: Machine, s: Solid, y: [number, number], z: [number, number], u: V3, v: V3, n: V3) {
    const long = Math.max(0.02, 2 * room(s, n)), py = clamp((y[1] - y[0]) / (2 * room(s, u)), 0, 1), pz = clamp((z[1] - z[0]) / (2 * room(s, v)), 0, 1);
    const line = m.weight(s.b.i) * s.b.of / long * py * pz, across = Math.max(py, pz), had = list.get(s);
    if (!had) list.set(s, { s, line, bears: CRUSH * line, across, long }); else { had.line = Math.max(had.line, line); had.bears = CRUSH * had.line; had.across = Math.max(had.across, across); }
  }

  /** What that does to the parts: `at` is the place in the plan's axes, `deep` how far they were crushed, and `F` what pressed on them. */
  private break(m: Machine, l: Front[], at: V3, n: V3, deep: number, F: number, env: Surroundings) {
    if (deep > 0) for (const k of l) {
      const i = k.s.b.i; if (m.gone[i]) continue; const loose = F > m.carries(i, at, n);
      if (k.s.b.rotor < 0) m.squash(i, at, deep / k.long * k.across * grain(env.random), deep, n, env); if (loose) m.tear(i, at, deep, n, env);
    }
  }
}
/** the part that says best where it was hit: the heaviest there */
const heavy = (m: Machine, l: Front[]) => m.plan.parts[l.reduce((a, b) => (m.weight(b.s.b.i) > m.weight(a.s.b.i) ? b : a)).s.b.i];
/** Pairs that hang together through a part they share are one place; the others are places of their own. */
function apart(on: [Solid, Solid][]) {
  const out: [Solid, Solid][][] = [];
  for (const k of on) { const mine = out.filter((g) => g.some(([p, q]) => p === k[0] || q === k[1])); if (!mine.length) { out.push([k]); continue; } mine[0].push(k); for (const g of mine.slice(1)) { mine[0].push(...g); out.splice(out.indexOf(g), 1); } }
  return out;
}
