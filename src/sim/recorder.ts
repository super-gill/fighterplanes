/**
 * Takes notes of everything that moves, so that it can be gone through afterwards: where each machine was and what state it was in, what its controls
 * were doing, every round and where it ended, every hit and what that broke. It looks and never touches: a world runs the same with or without it.
 * Whoever uses the sim can add tracks and marks of their own; what is in those means nothing here.
 */
import { type Watcher, type Round, type World, RATE } from './world';
import { Machine, type SimEvent } from './machine';
import type { Launcher, Part } from './parts';
import type { Platform, Voyage } from './platform';
import { Track, type Channel, type Strip } from './track';

export type Plain = string | number | boolean | null | undefined | Plain[] | { [k: string]: Plain };
export interface Entry { /** seconds */ t: number; type: string; /** machines by number, parts by name */ who?: number; by?: number; part?: string; [k: string]: Plain }
export interface Craft { plan: string; about: Record<string, Plain>; parts: string[]; launchers: { id: string; store: string; /** what to call what it fires */ what: string; trigger: string; /** name and calibre in mm of what is in the belt */ belt: [string, number][] }[]; track: Track }
/** Everything known about one flight. Tracks can be read while it is still being written. */
export interface Flight {
  format: number; rate: number; /** seconds */ length: number; /** it ran out of room before the end */ cut: boolean; about: Record<string, Plain>;
  /** platforms that were there: they go the same way again from the same start */
  voyages?: Voyage[];
  crafts: Craft[]; entries: Entry[];
  /** every round: when, whose, from which launcher, which one of its belt, from where and how fast */
  shots: Track;
  /** how rounds ended: 0 fell away, 1 hit, 2 ground */
  ends: Track;
  /** changes in the state of parts: `state` is 1 come off + 2 wrecked; `hole` is 4 log2(1 + mm2) */
  parts: Track;
  extra: Record<string, Track>;
}
export const FORMAT = 1;
const HOLE = (mm2: number) => Math.round(4 * Math.log2(1 + mm2));
export const unhole = (k: number) => 2 ** (k / 4) - 1;
/** ticks after running into another machine in which whatever breaks is put down to that */
const AFTER = 0.7 * RATE;
const neat = (x: number) => Math.round(x * 1000) / 1000;

interface Seat { m: Machine; next: number; every: number; read: (() => number)[]; row: Float64Array; state: Uint8Array; scrape: number; nick: number; /** the last machine it ran into, and when */ met?: { tick: number; by: number } }

export class Recorder implements Watcher {
  readonly flight: Flight; private seats: Seat[] = []; private number = new Map<Machine, number>(); private tick0 = 0;
  private live = new Map<Round, number>(); private struck: number[] = []; private taken = 0; private newest?: SimEvent; private lastHit = new Map<Machine, { tick: number; entry: number }>(); private every: number;
  /** `every`: ticks between looks at a machine. `room`: bytes it may use before it stops */
  constructor(about: Record<string, Plain> = {}, opts: { every?: number; room?: number } = {}) {
    this.every = opts.every ?? 24; this.room = opts.room ?? 200e6; const c = (id: string, step = 1, runs = false): Channel => ({ id, step, runs });
    this.flight = {
      format: FORMAT, rate: RATE, length: 0, cut: false, about, crafts: [], entries: [], extra: {},
      shots: new Track([c('t', 1 / RATE), c('who'), c('launcher'), c('round'), c('x', 0.01), c('y', 0.01), c('z', 0.01), c('vx', 0.1), c('vy', 0.1), c('vz', 0.1)]),
      ends: new Track([c('t', 1 / RATE), c('shot'), c('how'), c('whom')]),
      parts: new Track([c('t', 1 / RATE), c('who'), c('part'), c('state'), c('sound', 0.05), c('fire', 0.1), c('hole')]),
    };
  }
  private readonly room: number; private around: Platform[] = [];
  get bytes() { const f = this.flight; let n = f.shots.size + f.ends.size + f.parts.size; for (const c of f.crafts) n += c.track.size; for (const k in f.extra) n += f.extra[k].size; return n; }

  /** Say what a machine is, for whoever reads this later, and how closely to follow it. Machines nobody has introduced are found by themselves. */
  introduce(m: Machine, about: Record<string, Plain> = {}, every = this.every) {
    const had = this.number.get(m); if (had !== undefined) { Object.assign(this.flight.crafts[had].about, about); return had; }
    const p = m.plan, i = this.seats.length, ch: Channel[] = [], read: (() => number)[] = [], on = (id: string, step: number, get: () => number, runs = false) => { ch.push({ id, step, runs }); read.push(get); };
    ['x', 'y', 'z'].forEach((k, j) => on(k, 0.01, () => m.pos[j], true)); ['qx', 'qy', 'qz', 'qw'].forEach((k, j) => on(k, 2e-4, () => m.q[j], true)); ['vx', 'vy', 'vz'].forEach((k, j) => on(k, 0.05, () => m.vel[j], true));
    ['gx', 'gy', 'gz'].forEach((k, j) => on(k, 0.02, () => m.load[j])); on('alpha', 0.002, () => m.alpha); on('beta', 0.002, () => m.beta); on('ias', 0.1, () => m.ias);
    for (const k of Object.keys(m.inputs)) on(`in.${k}`, 0.01, () => m.inputs[k]); p.actuators.forEach((a, j) => on(`act.${a.id}`, 0.01, () => m.act[j]));
    for (const s of p.stores) on(`store.${s.id}`, s.unitMass < 1 ? 1 : 0.1, () => m.stores[s.id]);
    for (const k of m.supplies) { on(`left.${k.part.id}`, 0.002, () => k.left / k.part.full); on(`out.${k.part.id}`, k.part.full * 1e-5, () => k.out); }
    m.shafts.forEach((s, j) => on(`shaft.${j}`, 0.5, () => s.omega));
    m.hooks.forEach((h, j) => { on(`hook.${j}`, 0.01, () => h.angle); on(`held.${j}`, 1, () => (h.held && h.on ? h.on.cables.indexOf(h.held) + 100 * Math.max(0, this.around.indexOf(h.on)) : -1)); });
    m.motors.forEach((e, j) => { on(`power.${j}`, 2000, () => e.power); on(`temp.${j}`, 0.5, () => e.temp); on(`wear.${j}`, 0.002, () => e.wear); e.ratings.forEach((r, n) => on(`spent.${j}.${n}`, 1, () => r.spent)); });
    on('strong', 0.01, () => m.strong); on('strain', 0.02, () => m.strain); if (m.rotors.length) on('shake', 0.02, () => m.shake);
    const b = m.body; if (b) { on('sight', 0.01, () => b.sight); on('red', 0.01, () => b.red); on('fresh', 0.02, () => b.fresh); on('asleep', 0.1, () => b.asleep); }
    on('flags', 1, () => (m.touching ? 1 : 0) + (m.brainless ? 2 : 0) + (m.burning ? 4 : 0) + (m.awake ? 8 : 0));
    // looks are spread over the ticks, so that a crowd does not make one tick in twenty-four a slow one
    const from = this.tick0 + 1 + (every === this.every ? (i * 7) % every : 0), state = new Uint8Array(p.parts.length * 4); for (let j = 0; j < p.parts.length; j++) state[j * 4 + 1] = 20;
    this.flight.crafts.push({ plan: p.name, about, parts: p.parts.map((k) => k.id), launchers: m.launchers.map((l) => ({ id: l.part.id, store: l.part.store, what: p.stores.find((s) => s.id === l.part.store)?.label ?? l.part.store, trigger: l.part.trigger, belt: l.part.belt.map((r) => [r.name, r.bore]) })), track: new Track(ch, every, from) });
    this.seats.push({ m, next: from, every, read, row: new Float64Array(ch.length), state, scrape: -1e9, nick: -1e9 }); this.number.set(m, i); return i;
  }
  /** A track of one's own. The first channel is the time in seconds. */
  keep(id: string, channels: Channel[]) { return this.flight.extra[id] = new Track(channels); }
  /** Something worth finding again. Machines in it are kept by number. */
  mark(type: string, t: number, what: Record<string, Plain | Machine> = {}) { this.flight.entries.push(this.plain(type, t, what)); }

  private plain(type: string, t: number, what: object): Entry {
    const out: Entry = { t: neat(t), type };
    for (const [k, v] of Object.entries(what)) { if (k === 'type' || v === undefined) continue; out[k] = v instanceof Machine ? this.introduce(v) : Array.isArray(v) ? v.map((x) => (typeof x === 'number' ? neat(x) : x)) : typeof v === 'number' ? neat(v) : k === 'part' && typeof v === 'object' ? (v as Part).id : v as Plain; }
    return out;
  }

  fired(r: Round, l: Launcher) {
    if (this.flight.cut) return; const who = this.introduce(r.from); this.live.set(r, this.flight.shots.rows);
    this.flight.shots.add([this.tick0 / RATE, who, this.seats[who].m.launchers.findIndex((k) => k.part === l), l.belt.indexOf(r.kind), ...r.pos, ...r.vel]);
  }
  ended(r: Round, how: 0 | 1 | 2, whom: Machine | null) {
    const shot = this.live.get(r) ?? -1; if (how === 1) this.struck.push(shot); if (shot < 0) return; this.live.delete(r);
    if (how) this.flight.ends.add([(this.tick0 + 1) / RATE, shot, how, whom ? this.introduce(whom) : -1]);
  }

  /** Called at the end of every tick. */
  tick(w: World) {
    const now = this.tick0 = Math.round(w.time * RATE), f = this.flight; if (f.cut) { this.struck.length = 0; return; }
    if (w.platforms.length) { this.around = w.platforms; f.voyages ??= w.platforms.map((p) => p.voyage); }
    for (const m of w.machines) if (!this.number.has(m)) this.introduce(m);
    for (const k of w.clashes.meetings) if (Math.abs(k.t - w.time) < 1e-9) { const a = this.introduce(k.a), b = this.introduce(k.b); this.seats[a].met = { tick: now, by: b }; this.seats[b].met = { tick: now, by: a }; }
    const list = w.events; if (this.taken && list[this.taken - 1] !== this.newest) this.taken = 0; // somebody has taken the ones seen before
    for (; this.taken < list.length; this.taken++) this.event(this.newest = list[this.taken], now);
    this.struck.length = 0; f.length = now / RATE;
    for (let i = 0; i < this.seats.length; i++) { const s = this.seats[i]; if (now < s.next) continue; s.next += s.every; for (let k = 0; k < s.read.length; k++) s.row[k] = s.read[k](); f.crafts[i].track.add(s.row); if (now % this.every < s.every) this.look(s, i, now); }
    if (now % RATE === 0 && this.bytes > this.room) f.cut = true;
  }

  private event(e: SimEvent, now: number) {
    if (e.type === 'ground') return; const t = now / RATE, list = this.flight.entries;
    if (e.type === 'scrape') { const s = this.seats[this.introduce(e.who)], fresh = now - s.scrape > RATE; s.scrape = now; if (!fresh) return; }
    // blades are cut down stroke by stroke: once a second will do
    if (e.type === 'nick') { const s = this.seats[this.introduce(e.who)], fresh = now - s.nick > RATE; s.nick = now; if (!fresh) return; }
    const x = this.plain(e.type, t, e); if (e.type === 'clash' || e.type === 'nick') { list.push(x); return; }
    if (e.type === 'hit') { x.shot = this.struck.shift() ?? -1; this.lastHit.set(e.who, { tick: now, entry: list.length }); }
    else { // what did it: the round that struck in this very tick, or else how things stood
      const h = this.lastHit.get(e.who), m = e.who; if (h && h.tick === now) x.hit = h.entry; else { const met = this.seats[this.introduce(m)].met; if (met && now - met.tick < AFTER && !m.touching) x.near = met.by; if (e.type === 'wreck' && e.by) x.near = x.by; } x.ias = neat(m.ias); x.load = neat(m.load[1]); if (m.touching) x.touching = true; if (m.burning) x.burning = true;
    }
    list.push(x);
  }
  private look(s: Seat, who: number, now: number) {
    const m = s.m, old = s.state;
    for (let i = 0, k = 0; i < m.gone.length; i++, k += 4) {
      const a = m.gone[i] + 2 * m.dead[i], b = Math.round(m.sound(i) * 20), c = Math.round(m.fires[i] * 10), d = m.holes[i] ? HOLE(m.holes[i]) : 0;
      if (a === old[k] && b === old[k + 1] && c === old[k + 2] && d === old[k + 3]) continue;
      old[k] = a; old[k + 1] = b; old[k + 2] = c; old[k + 3] = d; this.flight.parts.add([now / RATE, who, i, a, b / 20, c / 10, d]);
    }
  }
}

/** A flight as plain data and bytes, and back again. */
export type Packed = Omit<Flight, 'crafts' | 'shots' | 'ends' | 'parts' | 'extra'> & { crafts: (Omit<Craft, 'track'> & { track: Strip })[]; shots: Strip; ends: Strip; parts: Strip; extra: Record<string, Strip> };
const each = <A, B>(o: Record<string, A>, f: (a: A) => B) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, f(v)]));
export const pack = (f: Flight): Packed => ({ ...f, crafts: f.crafts.map((c) => ({ ...c, track: c.track.strip() })), shots: f.shots.strip(), ends: f.ends.strip(), parts: f.parts.strip(), extra: each(f.extra, (t) => t.strip()) });
export const unpack = (p: Packed): Flight => ({ ...p, crafts: p.crafts.map((c) => ({ ...c, track: Track.of(c.track) })), shots: Track.of(p.shots), ends: Track.of(p.ends), parts: Track.of(p.parts), extra: each(p.extra, Track.of) });
