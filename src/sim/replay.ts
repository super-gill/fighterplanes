/**
 * A recorded flight, run again: a world whose machines are put where the recording has them instead of being moved by forces. It can be read and drawn
 * like any other world, at any moment, forwards or back. Between two looks everything is filled in smoothly.
 */
import { World, RATE, coast, type Round } from './world';
import { Machine, type Ground, type SimEvent } from './machine';
import type { Blueprint } from './parts';
import { Platform } from './platform';
import { matFrom, type V3 } from './math';
import { airAt, RHO0, G, type Air } from './air';
import { unhole, type Craft, type Entry, type Flight } from './recorder';

interface Puppet { m: Machine; craft: Craft; /** part of the recording to part of the plan as it is today */ part: number[]; put: ((row: number, next: number, f: number) => void)[]; weighed: number; flags: number }
export class Replay {
  readonly world: World; readonly puppets: Puppet[]; time = 0;
  private changes = 0; private entry = 0; private shot = 0; private ends = new Map<number, { t: number; how: number }>(); private live: { r: Round; until: number; how: number }[] = []; private longest = 0; private air: Air = { rho: RHO0, p: 0, T: 0, a: 340 };

  /** `plans` finds the blueprint for a name. A machine whose plan nobody knows any more cannot be shown, so that is an error. */
  constructor(readonly flight: Flight, ground: Ground, plans: (name: string, parts: string[]) => Blueprint | undefined) {
    this.world = new World(ground); this.world.platforms = (flight.voyages ?? []).map((v) => new Platform(v));
    this.puppets = flight.crafts.map((craft) => {
      const plan = plans(craft.plan, craft.parts); if (!plan) throw new Error(`No plan for "${craft.plan}"`); const m = new Machine(plan, [0, 1000, 0], [0, 0, 0, 1]); this.world.machines.push(m);
      return { m, craft, part: craft.parts.map((id) => m.index[id] ?? -1), put: this.strings(m, craft), weighed: 0, flags: 0 };
    });
    const e = flight.ends; for (let i = 0; i < e.rows; i++) this.ends.set(e.get(i, 1), { t: e.get(i, 0), how: e.get(i, 2) });
    for (const p of this.puppets) for (const l of p.m.launchers) for (const r of l.part.belt) this.longest = Math.max(this.longest, r.life);
    this.go(0);
  }

  /** What moves each figure of a machine, for whichever of them the recording has. */
  private strings(m: Machine, c: Craft) {
    const t = c.track, out: Puppet['put'] = [], line = (id: string, set: (v: number) => void) => { const k = t.column(id); if (k >= 0) out.push((a, b, f) => { const x = t.get(a, k); set(x + (t.get(b, k) - x) * f); }); };
    ['vx', 'vy', 'vz'].forEach((k, j) => line(k, (v) => { m.vel[j] = v; })); ['gx', 'gy', 'gz'].forEach((k, j) => line(k, (v) => { m.load[j] = v; }));
    line('alpha', (v) => { m.alpha = v; }); line('beta', (v) => { m.beta = v; }); line('ias', (v) => { m.ias = v; });
    for (const k of Object.keys(m.inputs)) line(`in.${k}`, (v) => { m.inputs[k] = v; }); m.plan.actuators.forEach((a, j) => line(`act.${a.id}`, (v) => { m.act[j] = v; }));
    for (const s of m.plan.stores) line(`store.${s.id}`, (v) => { m.stores[s.id] = v; });
    for (const k of m.supplies) { line(`left.${k.part.id}`, (v) => { k.left = v * k.part.full; }); line(`out.${k.part.id}`, (v) => { k.out = v; }); }
    m.shafts.forEach((s, j) => line(`shaft.${j}`, (v) => { s.omega = v; }));
    m.motors.forEach((e, j) => { line(`power.${j}`, (v) => { e.power = v; e.running = v > 0; }); line(`temp.${j}`, (v) => { e.temp = v; }); line(`wear.${j}`, (v) => { e.wear = v; }); e.ratings.forEach((r, n) => line(`spent.${j}.${n}`, (v) => { r.spent = v; })); });
    m.hooks.forEach((h, j) => { line(`hook.${j}`, (v) => { h.angle = v; }); const k = t.column(`held.${j}`); if (k >= 0) out.push((a) => { const n = t.get(a, k); h.on = n < 0 ? null : this.world.platforms[Math.floor(n / 100)] ?? null; h.held = h.on?.cables[n % 100] ?? null; }); });
    line('strong', (v) => { m.strong = v; }); line('strain', (v) => { m.strain = v; }); line('shake', (v) => { m.shake = v; });
    const b = m.body; if (b) { line('sight', (v) => { b.sight = v; }); line('red', (v) => { b.red = v; }); line('fresh', (v) => { b.fresh = v; }); line('asleep', (v) => { b.asleep = v; }); }
    return out;
  }

  /**
   * Put everything where it was at `t`. Going on by less than a second, what happens on the way is left in `world.events`, as in a live world.
   * Any other move is a jump: true comes back, nothing is left there, and `before` has what led up to it.
   */
  go(t: number) {
    t = Math.max(0, Math.min(this.flight.length, t)); const jump = t < this.time || t > this.time + 1, was = this.time; this.time = this.world.time = t; this.world.events.length = 0;
    if (jump) {
      this.changes = this.entry = 0; for (const { m } of this.puppets) { m.gone.fill(0); m.dead.fill(0); m.fires.fill(0); m.holes.fill(0); m.plan.parts.forEach((p, i) => { m.hp[i] = p.hp ?? Infinity; }); for (const f of m.foils) for (const h of f.hinges) h.off = false; }
    }
    for (const p of this.world.platforms) { p.at(t); for (const c of p.cables) c.at = null; } this.pose(t); this.parts(t); for (const { m } of this.puppets) this.work(m);
    const list = this.flight.entries; for (; this.entry < list.length && list[this.entry].t <= t; this.entry++) { const e = this.revive(list[this.entry]); if (e && !jump) this.world.events.push(e); }
    this.rounds(was, t, jump); return jump;
  }

  /** What the recording leaves to be worked out: which motors run (with the throttle shut one gives no power and still runs) and which supplies get through. */
  private work(m: Machine) {
    for (const e of m.motors) { const p = e.part; e.running ||= !m.dead[m.index[p.id]] && m.stores[p.fuel] > 0 && m.inputs[p.ignition] > 0.5 && m.shaft(p.shaft).omega * p.gear > 0.06 * p.rated; }
    for (const k of m.supplies) k.on = m.reaches(k);
  }

  private pose(t: number) {
    for (const p of this.puppets) {
      const { m, craft: { track: k } } = p; if (!k.rows) { m.awake = false; continue; }
      const a = Math.max(0, k.find(t, RATE)), b = Math.min(k.rows - 1, a + 1), ta = k.when(a, RATE), h = k.when(b, RATE) - ta, f = h ? Math.max(0, Math.min(1, (t - ta) / h)) : 0, at = (id: string, r: number) => k.get(r, k.column(id));
      for (const s of p.put) s(a, b, f);
      p.flags = at('flags', a); m.touching = !!(p.flags & 1); m.brainless = !!(p.flags & 2); m.burning = !!(p.flags & 4); m.awake = !!(p.flags & 8);
      // the shorter way between the two attitudes
      const qa = ['qx', 'qy', 'qz', 'qw'].map((c) => at(c, a)), qb = ['qx', 'qy', 'qz', 'qw'].map((c) => at(c, b)), s = qa.reduce((n, x, i) => n + x * qb[i], 0) < 0 ? -1 : 1, q = qa.map((x, i) => x + (s * qb[i] - x) * f), l = Math.hypot(...q) || 1; for (let i = 0; i < 4; i++) m.q[i] = q[i] / l; matFrom(m.q, m.R);
      if (Math.abs(t - p.weighed) > 1) { p.weighed = t; m.weigh(); }
      // a curve that leaves each place at the speed it had there
      ['x', 'y', 'z'].forEach((c, i) => { const A = at(c, a), B = at(c, b), va = at('v' + c, a) * h, vb = at('v' + c, b) * h, f2 = f * f, f3 = f2 * f; m.pos[i] = A * (2 * f3 - 3 * f2 + 1) + va * (f3 - 2 * f2 + f) + B * (3 * f2 - 2 * f3) + vb * (f3 - f2); });
      m.speed = Math.hypot(...m.vel); airAt(m.pos[1], m.air); m.q̄ = 0.5 * m.air.rho * m.speed ** 2; m.mach = m.speed / m.air.a;
      for (const h of m.hooks) if (h.held && h.on) h.held.at = h.on.local(m.place(m.tip(h)));
    }
  }
  private parts(t: number) {
    const p = this.flight.parts; for (; this.changes < p.rows && p.get(this.changes, 0) <= t; this.changes++) {
      const c = this.changes, u = this.puppets[p.get(c, 1)], i = u?.part[p.get(c, 2)] ?? -1; if (i < 0) continue; const m = u.m, s = p.get(c, 3);
      m.gone[i] = s & 1; m.dead[i] = s & 2 ? 1 : 0; m.hp[i] = p.get(c, 4) * (m.plan.parts[i].hp ?? Infinity); m.fires[i] = p.get(c, 5); m.holes[i] = unhole(p.get(c, 6)); u.weighed = -9;
    }
  }
  /** An entry of the recording as the event it was, for whoever draws or sounds it; undefined for what only the user of the sim put there. */
  revive(e: Entry): SimEvent | undefined {
    const u = e.who === undefined ? undefined : this.puppets[e.who]; if (!u || !['hit', 'break', 'shed', 'scrape', 'wreck', 'clash', 'nick'].includes(e.type)) return; const m = u.m, i = m.index[e.part ?? ''], part = m.plan.parts[i];
    if (e.type === 'scrape') return { ...e, type: 'scrape', who: m, pos: e.pos as V3, force: e.force as number };
    const by = e.by === undefined ? undefined : this.puppets[e.by]?.m;
    if (e.type === 'wreck') return { ...e, type: 'wreck', who: m, pos: e.pos as V3, vel: e.vel as V3, burns: e.burns as number, by };
    if (!part) return;
    if (e.type === 'clash') return by && { ...e, type: 'clash', who: m, by, part, pos: e.pos as V3, fast: e.fast as number };
    if (e.type === 'nick') return { ...e, type: 'nick', who: m, part, pos: e.pos as V3, vel: e.vel as V3, lost: e.lost as number, by };
    if (e.type === 'hit') return { ...e, type: 'hit', who: m, by: this.puppets[e.by!].m, part, pos: m.place(e.at as V3) } as unknown as SimEvent;
    if (e.type === 'break') { m.dead[i] = 1; if (e.off) m.gone[i] = 1; } else for (const f of m.foils) if (f.part === part) for (const h of f.hinges) if (h.hinge.on === e.on) h.off = true;
    return { ...e, who: m, part } as unknown as SimEvent;
  }
  /** Every hit up to now, for putting back the marks that a jump has wiped off. */
  hits() { return this.flight.entries.slice(0, this.entry).filter((e) => e.type === 'hit').map((e) => this.revive(e)).filter((e): e is SimEvent & { type: 'hit' } => !!e); }

  private rounds(was: number, t: number, jump: boolean) {
    const s = this.flight.shots, list = this.world.rounds, fly = (r: Round, to: number) => { while (r.age < to - 1e-6) coast(r, Math.min(1 / RATE, to - r.age), this.air); };
    if (jump) { this.live = []; this.shot = Math.max(0, s.find(t - this.longest, RATE) + 1); }
    const born = new Map(this.live.map((k) => [k, k.r.age + (t - was)])); let keep = 0;
    for (const k of this.live) { fly(k.r, Math.min(born.get(k)!, k.until)); if (born.get(k)! <= k.until) this.live[keep++] = k; else if (k.how === 2) this.world.events.push({ type: 'ground', pos: [...k.r.pos], blast: k.r.kind.blast ?? 0 }); }
    this.live.length = keep;
    for (; this.shot < s.rows && s.get(this.shot, 0) < t - 1e-6; this.shot++) {
      const g = (c: number) => s.get(this.shot, c), from = this.puppets[g(1)]?.m, l = from?.launchers[g(2)]?.part, kind = l?.belt[g(3)]; if (!kind) continue; const end = this.ends.get(this.shot), until = Math.min(kind.life, end ? end.t - g(0) - 1e-3 : Infinity), age = t - g(0); if (age > until) continue;
      const r: Round = { from, kind, speed: kind.speed ?? l.speed, pos: [g(4), g(5), g(6)], was: [0, 0, 0], vel: [g(7), g(8), g(9)], age: 0 }; fly(r, age); this.live.push({ r, until, how: end?.how ?? 0 });
    }
    list.length = 0; for (const k of this.live) list.push(k.r);
  }
  /** Height that all of a machine's speed and height would come to if speed were traded for height, m. */
  static energy(height: number, speed: number) { return height + speed * speed / (2 * G); }
}
