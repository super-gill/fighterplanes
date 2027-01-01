/**
 * Something large that moves by itself and can be stood on, run into and landed on: it is so heavy that nothing here moves it, so its way is known beforehand
 * from its course, its speed and the sea. The same start always gives the same way, at any moment asked for, so a recording needs to keep no more than the `Voyage`.
 * Axes as everywhere: x forward, y up, z right, from the middle of it at the waterline.
 */
import { type V3, type Quat, add, sub, mul, dot, cross, len, unit, attitude, matFrom, toWorld, toBody, table } from './math';
import { answers, sway, type Hull, type Sea, type Sway } from './waves';
import { Cable as Rope } from './cable';

/** A solid box, square with the platform */
export interface Solid { id: string; at: V3; size: V3 }
/** A cable from `a` to `b`, held `high` m above them over the whole span until something takes it along. */
export interface Cable { id: string; a: V3; b: V3; high: number }
/** What the cables run to. It gives way at a steady pull, whatever the speed. */
export interface Brake {
  /** the pull in the cable that suits something of `mass`, N and kg: it is set in proportion for anything else */
  pull: number; mass: number;
  /** m of cable it can let out, N that break the cable, and N at which it winds in again */
  runs: number; bears: number; back: number;
  /** N per m the cable stretches by, and kg that have to get moving with it */
  stiff: number; moves: number;
  /** how soon the jerk of that dies away, as a share of what would stop it swinging at all */
  damping: number;
}
/** What it does to the air behind it, as shares of the wind it meets. Distances in m downwind of `at`. */
export interface Wake {
  at: V3; /** nothing nearer than this, which is where it ends */ from: number;
  /** air going up, by distance */
  lift: readonly (readonly [number, number])[];
  /** gusts shed as it pitches: along the wind and upwards, per radian, at `at` and how much less for every m. They drift at `drift` of the wind */
  beat?: { along: [number, number]; up: [number, number]; drift: number };
  /** how far to the sides and up and down it reaches, where it has fallen to 1/e: m */
  wide: number; high: number;
}
export interface Raft { name: string; hull: Hull; solids: Solid[]; cables?: Cable[]; brake?: Brake; wake?: Wake }
/** One of them on its way. All of it is plain data. */
export interface Voyage { raft: Raft; /** x and z at the start */ from: [number, number]; heading: number; speed: number; sea: Sea; /** wind 10 m up */ wind: V3 }

/** Through which side of which box a point has gone in. Whoever asks keeps it, so that it stays the same side until the point is out again. */
export interface Face { on: Platform; solid: Solid; axis: 0 | 1 | 2; sign: 1 | -1 }
export interface Meeting { face: Face; /** m inside */ deep: number; /** outwards, and how the surface itself moves, in the world */ normal: V3; vel: V3 }

export class Platform {
  pos: V3 = [0, 0, 0]; vel: V3 = [0, 0, 0]; q: Quat = [0, 0, 0, 1]; /** turning, in its own axes */ omega: V3 = [0, 0, 0]; readonly R = new Float64Array(9); time = 0;
  readonly cables: Rope[]; readonly reach: number; readonly sway: Sway = { heave: 0, pitch: 0, roll: 0, dHeave: 0, dPitch: 0, dRoll: 0 };
  private readonly list; private readonly then: Sway = { ...this.sway }; private readonly way: V3;
  constructor(readonly voyage: Voyage) {
    const v = voyage; this.list = answers(v.raft.hull, v.sea, v.heading, v.speed); this.way = [Math.cos(v.heading), 0, Math.sin(v.heading)];
    this.cables = v.raft.brake ? (v.raft.cables ?? []).map((c) => new Rope({ ...c, a: [c.a[0], c.a[1] + c.high, c.a[2]], b: [c.b[0], c.b[1] + c.high, c.b[2]] }, v.raft.brake!)) : [];
    this.reach = Math.max(...v.raft.solids.map((s) => len(s.at) + len(s.size) / 2)); this.at(0);
  }
  /** Put it where it is at `t`. */
  at(t: number) {
    const v = this.voyage, s = sway(this.list, t, this.sway), c = Math.cos(s.roll), d = Math.sin(s.roll); this.time = t;
    this.pos = [v.from[0] + this.way[0] * v.speed * t, s.heave, v.from[1] + this.way[2] * v.speed * t]; this.vel = [this.way[0] * v.speed, s.dHeave, this.way[2] * v.speed];
    this.q = attitude(v.heading, s.pitch, s.roll); matFrom(this.q, this.R); this.omega = [s.dRoll, s.dPitch * d, s.dPitch * c];
  }
  place(at: V3): V3 { return add(this.pos, toWorld(this.R, at)); }
  local(p: V3): V3 { return toBody(this.R, sub(p, this.pos)); }
  motion(at: V3): V3 { return add(this.vel, toWorld(this.R, cross(this.omega, at))); }
  near(p: V3, r: number) { const d = sub(p, this.pos), k = this.reach + r; return dot(d, d) < k * k; }

  /** Whether a point is inside, and then through which side it came: the one it would leave by if it went straight back the way it came at `vel`. */
  meet(p: V3, vel: V3, had: Face | null): Meeting | null {
    const q = this.local(p); let face: Face | null = null;
    for (const s of this.voyage.raft.solids) {
      const x = sub(q, s.at); if (Math.abs(x[0]) >= s.size[0] / 2 || Math.abs(x[1]) >= s.size[1] / 2 || Math.abs(x[2]) >= s.size[2] / 2) continue;
      if (had && had.on === this && had.solid === s) { face = had; break; }
      // on from one box to the next where their sides lie flush: that is one surface, not an edge to run into
      if (had && had.on === this && Math.abs(s.size[had.axis] / 2 + had.sign * s.at[had.axis] - had.solid.size[had.axis] / 2 - had.sign * had.solid.at[had.axis]) < 0.1) { face = { ...had, solid: s }; break; }
      if (face) continue;
      const v = toBody(this.R, sub(vel, this.motion(q))); let best = Infinity, least = Infinity, slow: Face | null = null;
      for (const a of [0, 1, 2] as const) {
        for (const sign of [1, -1] as const) { const d = s.size[a] / 2 - sign * x[a]; if (d < least) { least = d; slow = { on: this, solid: s, axis: a, sign }; } }
        if (Math.abs(v[a]) < 1e-3) continue; const sign = v[a] > 0 ? -1 : 1, t = (s.size[a] / 2 - sign * x[a]) / Math.abs(v[a]); if (t < best) { best = t; face = { on: this, solid: s, axis: a, sign }; }
      }
      if (!face || best > 0.05) face = slow; // it has been in there for longer than one look: whatever side is nearest
    }
    if (!face) return null; const { solid: s, axis: a, sign } = face, R = this.R;
    return { face, deep: s.size[a] / 2 - sign * (q[a] - s.at[a]), normal: [sign * R[a], sign * R[3 + a], sign * R[6 + a]], vel: this.motion(q) };
  }
  /** Height of the highest thing under a point, or -Infinity. What is more than `slack` above the point does not count. */
  under(p: V3, slack: number) {
    const q = this.local(p); let top = -Infinity;
    for (const s of this.voyage.raft.solids) if (Math.abs(q[0] - s.at[0]) < s.size[0] / 2 && Math.abs(q[2] - s.at[2]) < s.size[2] / 2) { const h = s.at[1] + s.size[1] / 2; if (h < q[1] + slack) top = Math.max(top, h); }
    return top === -Infinity ? top : this.place([q[0], top, q[2]])[1];
  }

  /** What it adds to the wind at a point; `wind` is the one it would have there without it. */
  stir(p: V3, wind: V3): V3 | null {
    const k = this.voyage.raft.wake; if (!k) return null; const met: V3 = [wind[0] - this.way[0] * this.voyage.speed, 0, wind[2] - this.way[2] * this.voyage.speed], V = len(met); if (V < 1) return null;
    const d = unit(met), r = sub(p, this.place(k.at)), x = r[0] * d[0] + r[2] * d[2]; if (x < k.from || x > 1200) return null;
    const side = r[0] * d[2] - r[2] * d[0], share = Math.exp(-((side / k.wide) ** 2) - (r[1] / k.high) ** 2); if (share < 0.01) return null;
    let up = V * table(k.lift, x), along = 0;
    if (k.beat) { const b = k.beat, pitch = sway(this.list, this.time - x / (b.drift * V), this.then).pitch * V; up += pitch * Math.max(0, b.up[0] - b.up[1] * x); along = pitch * Math.max(0, b.along[0] - b.along[1] * x); }
    return [d[0] * along * share, up * share, d[2] * along * share];
  }
  step(t: number, dt: number) { this.at(t); for (const c of this.cables) c.rest(dt); }
}
