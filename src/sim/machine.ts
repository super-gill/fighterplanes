/**
 * One machine: a rigid body made of parts. Every force comes from a part meeting air, ground or a shaft.
 * There is no lookup for how the whole thing should fly, turn or stall.
 */
import { type V3, type Quat, matFrom, toWorld, toBody, spin, add, sub, mul, dot, cross, len, unit, clamp, table, bell, rough } from './math';
import { type Air, airAt, RHO0, G } from './air';
import { Body } from './body';
import type { Platform, Face } from './platform';
import type { Cable } from './cable';
import type { Blueprint, Feed, Rating, Part, Foil, Lump, Motor, Rotor, Contact, Launcher, Hook, Round, Section, Actuator, Supply, Turbo } from './parts';

export interface Ground { height(x: number, z: number): number; /** 0 to 1, how firm underfoot */ firm(x: number, z: number): number }
export interface Shot { from: Machine; launcher: Launcher; round: Round; pos: V3; vel: V3 }
export type SimEvent =
  /** a part is finished: `off` if it came away, otherwise it is wrecked where it is */
  | { type: 'break'; who: Machine; part: Part; pos: V3; vel: V3; off: boolean }
  /** a hinged surface has torn away from the foil that carried it */
  | { type: 'shed'; who: Machine; part: Part; on: string; pos: V3; vel: V3 }
  /** `at` and `way` are in the plan's own axes */
  | { type: 'hit'; who: Machine; by: Machine; part: Part; pos: V3; at: V3; way: V3; bore: number; blast: number }
  | { type: 'scrape'; who: Machine; pos: V3; force: number }
  /** two machines have run into each other, closing at `fast` m/s where they touch. `part` is the one of `who` that met `by` */
  | { type: 'clash'; who: Machine; by: Machine; part: Part; pos: V3; fast: number }
  /** a turning blade has struck something and lost `lost` of its length, 0 to 1. `by` is the machine it struck, or nobody if that was the ground */
  | { type: 'nick'; who: Machine; part: Part; pos: V3; vel: V3; lost: number; by?: Machine }
  /** a crash has left nothing of it. `burns` is how much it still carried of what feeds a fire, `vel` how fast it came in, `by` what it ran into if that was a machine */
  | { type: 'wreck'; who: Machine; pos: V3; vel: V3; burns: number; by?: Machine }
  | { type: 'ground'; pos: V3; blast: number }
  /** a hook has a cable, moving over it at `fast` m/s */
  | { type: 'catch'; who: Machine; pos: V3; cable: string; fast: number }
  /** and the cable has parted */
  | { type: 'snap'; who: Machine; pos: V3; cable: string };
export interface Surroundings { ground: Ground; wind(p: V3): V3; random(): number; shots: Shot[]; events: SimEvent[]; /** things that move and can be stood on */ platforms: Platform[] }

export interface SupplyState {
  part: Supply; left: number; /** does its work */ on: boolean;
  /** going out through holes, per second */ out: number;
  through: { i: number; share: number; valve: boolean; cools: number; shut: boolean }[]; made: { by: number; motor: number } | null; vital: number;
}
interface FeedState { part: Feed; /** 1 full, 0 nothing left on the way */ left: number; dry: boolean }
interface RatingState { part: Rating; /** seconds used */ spent: number; over: boolean }
interface ShaftState { id: string; inertia: number; omega: number; torque: number; load: number }
export interface MotorState { part: Motor; /** the lever as the intake has caught up with it */ charge: number; /** intake pressure where each blower line gives its most */ peaks: number[]; /** the blower line in use */ line: number; /** the greatest power it can give, W */ most: number; power: number; temp: number; running: boolean; /** share of power lost for good */ wear: number; feeds: FeedState[]; ratings: RatingState[]; /** speed of the turbo's wheel, rad/s, how far its way past the turbine is shut, and the pressure it delivers */ wheel: number; gate: number; deck: number; /** push of the exhaust let past the turbine, N */ blast: number; /** what it injects is flowing */ wet: boolean }
interface RotorState { part: Rotor; pitch: number; vi: number; swirl: number; thrust: number; torque: number; through: number; axis: V3; side: V3; top: V3; /** share of its length each blade has lost, from the tip */ short: number[]; /** share of the blades that still reach each of the stations in the plan */ reach: number[]; /** what the difference between the blades pulls sideways, N: it goes round with them */ uneven: number }
interface ContactState { part: Contact; /** what it is part of has been crushed there: bare edges that dig in */ torn: boolean; /** a castor held straight */ held: boolean; force: number; angle: number; wheel: number; /** where it is in contact with a platform */ face: Face | null; /** how far it has given along and across since it came to stand, m */ lean: [number, number] }
interface HookState { part: Hook; /** radians below straight back, and how fast it goes down */ angle: number; rate: number; held: Cable | null; on: Platform | null; /** pull on it now, N */ force: number; /** where its end was a tick ago, in the axes of each platform */ was: Map<Platform, V3>; face: Face | null }
interface LauncherState { part: Launcher; wait: number; count: number }
interface FoilState {
  part: Foil; span: number; side: V3;
  /** push of a stream square on to it, as a share of its pressure and area */ broad: number;
  /** the dead air behind all foils of one sheet: mean push on the stalled part of them over the density / 2, and what is being added up for it */ wake: { mean: number; sum: number; area: number }; /** where along the sheet it is, m from the middle, and half the sheet's length */ out: number; half: number;
  attached: number; /** what `attached` would settle at if this strip were on its own */ holds: number; /** the strips it shares its flow with, itself among them, and how much each counts */ near: { f: FoilState; much: number }[]; gamma: number; alpha: number; mach: number; force: number; moment: number;
  /** [rotor index, share inside the wash, offset across the wash] */
  wash: { rotor: number; share: number; off: V3 }[];
  hinges: { act: number; hinge: NonNullable<Foil['hinges']>[number]; via: number; off: boolean; /** 0 to 1: how close it is to shaking itself off */ shake: number; /** how fast it gets there, and its own share of the planned speed */ rate: number; loose: number }[];
  parent: number; shear: number; bend: number; twist: number;
  /** what is left of the boom near each face and of the skin, 0 to 1; how far it has been bent for good */
  top: number; low: number; sheet: number; set: number; /** which way: 1 towards its `up` */ bent: 1 | -1;
  /** lump it hangs on, if not on another foil */
  root: number;
}

/** Where something broke in two: what lies on the `way` side of `at` has gone, in the plan's axes. The edge is ragged, and `seed` says how. */
export interface Cut { i: number; at: V3; way: V3; seed: number }

const out3: V3 = [0, 0, 0];
/**
 * Flow that lets go takes the flow beside it along: in wind tunnels it does so in patches typically one to two chords across (arXiv 2602.09053
 * gathers the work). So a strip feels its neighbours out to this many chords to each side, where they count for 1/e. Without it, a strip much narrower
 * than its chord can stall alone and stay so, held there by the upwash of the healthy ones beside it, and results hang on how finely the foil is cut.
 */
const PATCH = 0.7;
/**
 * How much harder a crushed underside holds on soft ground than a whole one that slides over it. Two of NACA's transports came down alike, at 4 and 5 degrees
 * (TN 4158, 1958): the one whose nose crushed back to the sharp edges of its floor ploughed in and was slowed by 6 g, the one with a smooth belly by 2.5.
 */
const PLOUGH = 2.4;
/** m/s over the surface from which a contact slides or rolls rather than stands */
const SLIDES = 0.5;
/** Share of a rotor's weight that is in its blades: an estimate. J per kg to bend and break them: solid light alloy at some 400 MPa, stretched by an eighth, 2,800 kg/m3 */
const BLADES = 0.6; export const BENDS = 18000;
/** m of a struck blade left standing across the stream; more than that snaps off. An estimate: a blade cropped clean loses next to nothing, so all the loss is in this */
const LIP = 0.05;
/** no two blades bend alike when they strike the ground: how far they stray from what it takes to clear it. An estimate */
const UNEVEN = 0.4;
/** Shaking a motor with this many times its own weight wrecks its mountings in a second. Metal tires with about the third power of the load; the figure is an estimate */
const SHAKEN = 10;
/** how far round its joint a part swings before it has torn off, radians: an estimate */
const SWING = 0.15;
/** slices a long body is cut into to find how the air holds back its turning */
const SLICES = 6;
/** Share of a motor's soundness that goes when its shaft is stopped dead; less for a part of its turning, with the square of that: an estimate. Makers want one taken apart after any sudden stop */
const JOLT = 0.5;
/** Hole, mm2, in a vessel crushed flat, and the chance that this sets light to what is in it: estimates, the first as for one that has split open */
const SPLIT = 4e4, SPARK = 0.35;
/**
 * What it takes to crush structure, J per kg of it. At 215 m/s the stopping of the weight comes to 8 to 10 times the crushing for an F-4 flown into concrete
 * (Laczak and Karolyi, WIT SUSI 2014), so 0.9 * 215^2 / 9 or about 4,600. Taken to hold for everything here, by weight: an estimate.
 */
export const CRUSH = 4600;

export class Machine {
  pos: V3; vel: V3; q: Quat; omega: V3 = [0, 0, 0];
  readonly R = new Float64Array(9);
  readonly inputs: Record<string, number> = {};
  readonly act: number[];
  readonly actIndex: Record<string, number> = {};
  readonly stores: Record<string, number> = {};
  readonly hp: Float64Array;
  /** hit points when new, and the breaking load as a share of the planned one: no two are built quite alike, see `vary` */
  private full: Float64Array; private tough: Float64Array;
  /** where each part has been hurt worst, and by how much */
  private scars: ({ at: V3; much: number } | undefined)[] = [];
  /** every place where it has broken in two */
  readonly cuts: Cut[] = [];
  /** come off */
  readonly gone: Uint8Array;
  /** does nothing any more, whether or not it is still there */
  readonly dead: Uint8Array;
  /** open holes, mm2, and how fiercely it burns, 0 to 1 */
  readonly holes: Float64Array; readonly fires: Float64Array; burning = false;
  supplies: SupplyState[] = []; private supplyBy: Record<string, SupplyState | undefined> = {};
  /** share of its first strength left where a foil is weakest for the load it was made for */
  strong = 1;
  /** how hard blades of unequal length shake it, in g, as often a second as they go round. So quick that it hardly moves the whole machine, so it is felt and does harm but is left out of the motion */
  shake = 0;
  /** worst load now on any foil and on the joints behind them, as a share of what breaks it */
  strain = 0;
  /** lumps that foils hang on, with the bending moment at their front ends */
  private joints: { i: number; my: number; mz: number }[] = []; private needy: { by: number[]; hand: number; via: number }[] = []; private since = 0; private bare = false;
  readonly index: Record<string, number> = {};
  mass = 0; cg: V3 = [0, 0, 0]; reach = 0;
  inertia = new Float64Array(9); private inv = new Float64Array(9);
  shafts: ShaftState[]; motors: MotorState[] = []; rotors: RotorState[] = []; contacts: ContactState[] = []; launchers: LauncherState[] = []; hooks: HookState[] = []; foils: FoilState[] = [];
  lumps: Lump[] = [];
  /** share of each lump inside the wash of each rotor */
  private bathed: number[][] = [];
  /** normal wash at foil i from unit circulation on foil j */
  private web: Float64Array;
  air: Air = { rho: RHO0, p: 101325, T: 288, a: 340 };
  /** what load and wounds do to whoever is at the controls; null if nobody is, or to try the machine without that */
  body: Body | null = null; private beat = 0;
  /** readings */
  speed = 0; ias = 0; alpha = 0; beta = 0; mach = 0; load: V3 = [0, 1, 0]; q̄ = 0; /** false: it is no longer there, and nothing moves it or meets it */ awake = true; /** a crash has left nothing of it */ wrecked = false; /** the machine it was smashed by, if that was the end of it, and the last one it has touched at all */ rammed: Machine | null = null; met: Machine | null = null; /** J per kg its structure has taken in by crushing */ crushed = 0; touching = false; brainless = false;
  private massAge = 1e9; private storeId: string[];

  constructor(readonly plan: Blueprint, pos: V3, q: Quat, vel: V3 = [0, 0, 0]) {
    this.pos = [...pos]; this.q = [...q]; this.vel = [...vel];
    matFrom(this.q, this.R);
    plan.actuators.forEach((a, i) => { this.actIndex[a.id] = i; this.inputs[a.input] = 0; });
    this.act = plan.actuators.map(() => 0);
    this.storeId = plan.stores.map((s) => s.id);
    for (const s of plan.stores) this.stores[s.id] = s.amount;
    this.hp = new Float64Array(plan.parts.length); this.full = new Float64Array(plan.parts.length); this.tough = new Float64Array(plan.parts.length).fill(1); this.gone = new Uint8Array(plan.parts.length); this.dead = new Uint8Array(plan.parts.length); this.holes = new Float64Array(plan.parts.length); this.fires = new Float64Array(plan.parts.length);
    this.shafts = plan.shafts.map((s) => ({ id: s.id, inertia: s.inertia, omega: s.start ?? 0, torque: 0, load: 0 }));
    plan.parts.forEach((p, i) => { this.index[p.id] = i; this.hp[i] = this.full[i] = p.hp ?? Infinity; });
    for (const p of plan.parts) if (p.kind === 'rotor') {
      const axis: V3 = [1, 0, 0];
      this.rotors.push({ part: p, pitch: p.pitch[0], vi: 0, swirl: 0, thrust: 0, torque: 0, through: 0, axis, side: [0, 0, 1], top: [0, 1, 0], short: Array(p.blades).fill(0), reach: p.blade.map(() => 1), uneven: 0 });
    }
    for (const p of plan.parts) {
      if (p.kind === 'lump') this.lumps.push(p);
      if (p.kind === 'motor') { this.motors.push({ part: p, charge: 0, line: 0, peaks: p.power.map((l) => l.reduce((a, b) => (b[1] > a[1] ? b : a))[0]), most: Math.max(...p.power.flat().map((k) => k[1])) * Math.max(...p.lever.map((k) => k[1])), power: 0, temp: 15, running: false, wear: 0, feeds: (p.feeds ?? []).map((f) => ({ part: f, left: 1, dry: false })), ratings: (p.ratings ?? []).map((r) => ({ part: r, spent: 0, over: false })), wheel: 0, gate: 0, deck: 0, blast: 0, wet: false }); this.inputs[p.throttle] ??= 0; this.inputs[p.ignition] ??= 1; }
      if (p.kind === 'contact') this.contacts.push({ part: p, torn: false, held: false, force: 0, angle: 0, wheel: 0, face: null, lean: [0, 0] });
      if (p.kind === 'hook') this.hooks.push({ part: p, angle: p.swing[0], rate: 0, held: null, on: null, force: 0, was: new Map(), face: null });
      if (p.kind === 'launcher') { this.launchers.push({ part: p, wait: 0, count: 0 }); this.inputs[p.trigger] ??= 0; }
      if (p.kind === 'foil') this.foils.push(this.foilState(p, this.foils.length));
    }
    this.bathed = this.lumps.map((p) => this.rotors.map((r) => this.inWash(p, r.part)));
    for (const f of this.foils) f.parent = this.foils.findIndex((g) => g.part.id === f.part.parent);
    const at = (id?: string) => (id === undefined ? -1 : this.index[id] ?? -1);
    for (const f of this.foils) { f.root = f.parent < 0 ? at(f.part.parent) : -1; for (const h of f.hinges) h.via = at(h.hinge.via); }
    plan.parts.forEach((p, i) => { if (p.kind === 'lump' && p.strength) this.joints.push({ i, my: 0, mz: 0 }); });
    this.supplies = (plan.supplies ?? []).map((p) => ({ part: p, left: p.full, on: true, out: 0, through: p.through.map((t) => ({ i: at(t.part), share: t.share ?? 1, valve: !!t.valve, cools: t.cools ?? 0, shut: false })), made: p.made ? { by: at(p.made.by), motor: this.motors.findIndex((m) => m.part.id === p.made!.motor) } : null, vital: at(p.vital?.part) }));
    this.supplies.forEach((k, i) => { this.supplyBy[k.part.id] = k; void i; });
    this.needy = plan.actuators.map((a) => ({ by: (a.by ?? []).map((id) => this.supplies.findIndex((k) => k.part.id === id)), hand: at(a.hand), via: at(a.via) })); if (this.supplies.length) this.inputs.cut ??= 0;
    this.web = this.weave();
    for (const f of this.foils) f.near = this.foils.filter((g) => g.part.group === f.part.group).map((g) => ({ f: g, much: g.span * Math.exp(-((len(sub(g.part.at, f.part.at)) / (PATCH * f.part.chord)) ** 2)) })).filter((k) => k.much > 0.01 * f.span);
    for (const group of new Set(this.foils.map((f) => f.part.group))) {
      const all = this.foils.filter((f) => f.part.group === group), span = all.reduce((n, f) => n + f.span, 0), area = all.reduce((n, f) => n + f.part.area, 0), wake = { mean: 0, sum: 0, area: 0 };
      const way = all[0].side, mid = all.reduce((n, f) => n + f.part.area * dot(f.part.at, way), 0) / area;
      for (const f of all) { f.broad = 1.21 + 0.018 * span * span / area; f.wake = wake; f.out = dot(f.part.at, way) - mid; f.half = span / 2; }
    }
    this.weigh();
    if (len(vel) > 5) this.settle();
    if (plan.crew) { this.body = new Body(); this.live(0); }
  }

  /** Make this one its own: strengths strayed from the plan as far as they do between examples of the same thing. Nothing here changes how it moves while whole. */
  vary(random: () => number) {
    // the plan has the load where the weakest of them gives, so each on its own is made that much better: 1.1 deviations, measured over 60 of them
    const s = this.plan.spread; if (!s) return this; const whole = 1 + s.whole * bell(random);
    this.plan.parts.forEach((p, i) => { this.tough[i] = whole * (1 + s.part * (bell(random) + 1.1)); if (p.hp) this.hp[i] = this.full[i] = p.hp * rough(random, s.hp); });
    for (const f of this.foils) for (const h of f.hinges) { h.loose = 1 + s.shake * bell(random); h.rate = 10 * rough(random, 0.35); }
    return this;
  }
  /** As if it had been running for a while: shafts at a share of rated speed, motors warm, blades set for it. */
  running(share: number, temp: number) {
    for (const m of this.motors) { this.shaft(m.part.shaft).omega = share * m.part.rated / m.part.gear; m.temp = m.part.heat.fins?.usual ?? temp; if (m.part.turbo) this.spool(m); }
    for (const r of this.rotors) r.pitch = r.part.cruise ?? r.pitch;
  }
  /** Give an input a value and find what follows it already there. */
  preset(input: string, value: number) { this.inputs[input] = value; this.plan.actuators.forEach((a, i) => { if (a.input === input) this.act[i] = value; }); }
  /** Whoever was at the controls has left. */
  abandon() { this.brainless = true; }
  /** Sixty times a second is enough for a body. */
  private live(dt: number) { const k = this.supplyBy[this.plan.crew!.blood]; this.body!.step(dt, this.load[1], k ? k.left / k.part.full : 1); }

  /** Start with the air already flowing round it, so it is not hit by a gust on the first tick. */
  settle() {
    airAt(this.pos[1], this.air); this.vb = toBody(this.R, this.vel); this.readings([0, this.mass * G, 0]);
    for (let i = 0; i < 90; i++) this.flow(1 / 240, [0, 0, 0], [0, 0, 0], Machine.quiet);
  }

  private inWash(p: Lump, r: Rotor) {
    if (p.at[0] > r.at[0]) return 0;
    const [, h, w] = p.size ?? [0, 0, 0], N = 9; let inside = 0;
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) if (Math.hypot(p.at[1] - r.at[1] + h * ((i + 0.5) / N - 0.5), p.at[2] - r.at[2] + w * ((j + 0.5) / N - 0.5)) < r.radius * 0.86) inside++;
    return inside / (N * N);
  }

  private foilState(p: Foil, n: number): FoilState {
    const wash: FoilState['wash'] = [];
    this.rotors.forEach((r, k) => {
      if (p.at[0] > r.part.at[0]) return;
      // how much of the strip lies inside the tube of air behind the rotor
      let inside = 0; const off: V3 = [0, 0, 0], N = 9;
      for (let i = 0; i < N; i++) {
        const t = (i + 0.5) / N * 2 - 1, y = p.at[1] + p.half[1] * t - r.part.at[1], z = p.at[2] + p.half[2] * t - r.part.at[2];
        if (Math.hypot(y, z) < r.part.radius * 0.86) { inside++; off[1] += y; off[2] += z; }
      }
      if (inside) wash.push({ rotor: k, share: inside / N, off: [0, off[1] / inside, off[2] / inside] });
    });
    return {
      part: p, span: 2 * len(p.half), side: cross(p.fwd, p.up), attached: 1, holds: 1, broad: 1.3, wake: { mean: 0, sum: 0, area: 0 }, out: 0, half: 1, near: [], gamma: 0, alpha: 0, mach: 0, force: 0, moment: 0, wash,
      hinges: (p.hinges ?? []).map((h) => ({ act: this.actIndex[h.on], hinge: h, via: -1, off: false, shake: 0, rate: 7 + 3 * (n % 3), loose: 1 })), parent: -1, shear: 0, bend: 0, twist: 0, top: 1, low: 1, sheet: 1, set: 0, bent: 1, root: -1,
    };
  }

  /**
   * Each foil sheds a vortex from both edges, trailing straight back. Unit strengths are worked out once, so that
   * induced drag, tip losses, roll damping and downwash on whatever sits behind come out of the geometry.
   */
  private weave() {
    const n = this.foils.length, web = new Float64Array(n * n), back: V3 = [-1, 0, 0];
    const leg = (from: V3, P: V3, eps: number): V3 => {
      const r = sub(P, from), c = cross(back, r), d2 = dot(c, c) + eps * eps;
      return mul(c, (1 + dot(back, r) / Math.max(len(r), 1e-6)) / d2 / (4 * Math.PI));
    };
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const f = this.foils[i], g = this.foils[j], same = f.part.group === g.part.group;
      const P = f.part.at, a = sub(g.part.at, g.part.half), b = add(g.part.at, g.part.half), eps = same ? 0.02 : 0.35;
      let w = sub(leg(b, P, eps), leg(a, P, eps));
      if (!same) {
        const r1 = sub(P, a), r2 = sub(P, b), c = cross(r1, r2), d2 = dot(c, c) + eps * eps * dot(sub(b, a), sub(b, a));
        w = add(w, mul(c, dot(sub(b, a), sub(unit(r1), unit(r2))) / d2 / (4 * Math.PI)));
      }
      web[i * n + j] = dot(w, f.part.up);
    }
    return web;
  }

  partMass(p: Part) {
    if (p.kind === 'lump' && p.store) return (p.mass ?? 0) + this.stores[p.store] * this.plan.stores.find((s) => s.id === p.store)!.unitMass;
    return p.mass ?? 0;
  }

  /** Weight, balance and inertia from whatever is still attached. */
  weigh() {
    const old = this.cg; let m = 0; const c: V3 = [0, 0, 0]; this.reach = 1;
    this.plan.parts.forEach((p, i) => {
      if (this.gone[i]) return;
      const w = this.partMass(p); m += w; c[0] += w * p.at[0]; c[1] += w * p.at[1]; c[2] += w * p.at[2];
    });
    this.mass = m; this.cg = [c[0] / m, c[1] / m, c[2] / m];
    const I = this.inertia.fill(0);
    this.plan.parts.forEach((p, i) => {
      if (this.gone[i]) return;
      const w = this.partMass(p), [x, y, z] = sub(p.at, this.cg), [a, b, d] = p.size ?? [0, 0, 0];
      I[0] += w * (y * y + z * z + (b * b + d * d) / 12); I[4] += w * (x * x + z * z + (a * a + d * d) / 12); I[8] += w * (x * x + y * y + (a * a + b * b) / 12);
      I[1] -= w * x * y; I[2] -= w * x * z; I[5] -= w * y * z;
      this.reach = Math.max(this.reach, Math.hypot(x, y, z) + 0.6);
    });
    I[3] = I[1]; I[6] = I[2]; I[7] = I[5];
    const [a, b, d, , e, f, , , g] = I, A = e * g - f * f, B = d * f - b * g, C = b * f - d * e, D = 1 / (a * A + b * B + d * C), v = this.inv;
    v[0] = A * D; v[1] = v[3] = B * D; v[2] = v[6] = C * D; v[4] = (a * g - d * d) * D; v[5] = v[7] = (b * d - a * f) * D; v[8] = (a * e - b * b) * D;
    if (this.massAge < 1e8) this.pos = add(this.pos, toWorld(this.R, sub(this.cg, old)));
    this.massAge = 0;
  }

  /** where a point of the plan is in the world, and how fast it is moving */
  place(at: V3): V3 { return add(this.pos, toWorld(this.R, sub(at, this.cg))); }
  motion(at: V3): V3 { return add(this.vel, toWorld(this.R, cross(this.omega, sub(at, this.cg)))); }
  health(id: string) { const i = this.index[id]; return i === undefined ? 0 : this.sound(i); }
  /** state of a part, 0 to 1 */
  sound(i: number) { return this.dead[i] ? 0 : this.full[i] < Infinity ? clamp(this.hp[i] / this.full[i], 0, 1) : 1; }
  /** whether something that runs in pipes or wires still reaches its users. A machine without it has no need of it */
  has(id: string) { const k = this.supplyBy[id]; return !k || k.on; }
  supply(id: string) { return this.supplyBy[id]; }
  /**
   * Pressure in a motor's intake after the blower, Pa, for a gauge; 0 if its plan does not say what that is at full power (`full`). Worked out from what
   * already decides the power: the lever, and how far the air coming in falls short of what the blower needs. At rest it is the pressure outside.
   * With the lever shut it stays at 0.27 of full, an estimate.
   */
  pressure(m: MotorState) {
    const p = m.part, into = p.turbo ? m.deck : this.air.p + p.ram * this.q̄; if (!p.full || !m.running) return p.full ? this.air.p : 0;
    return p.full * Math.min(1, into / m.peaks[m.line]) * Math.max(0.27, table(p.lever, m.charge));
  }
  actuator(id: string) { return this.act[this.actIndex[id]] ?? 0; }

  private scar(i: number, at: V3 | undefined, much: number) { if (at && much > (this.scars[i]?.much ?? 0)) this.scars[i] = { at: [...at], much }; }
  /** `at`, in the plan's axes, is where; it decides where it breaks if it does */
  hurt(i: number, amount: number, env: Surroundings, at?: V3) {
    if (this.dead[i] || this.hp[i] === Infinity || !(amount > 0)) return;
    const p = this.plan.parts[i], f = p.kind === 'foil' ? this.foils.find((k) => k.part === p) : undefined;
    if (f) { const k = amount / this.full[i]; this.weaken(f, k, k, k, env, at); return; }
    this.scar(i, at, amount);
    this.hp[i] -= amount;
    if (this.hp[i] <= 0) this.lose(i, env);
  }
  /** Take away from the booms and skin of a foil, as shares of what it had when new. */
  weaken(f: FoilState, top: number, low: number, sheet: number, env: Surroundings, at?: V3) {
    const i = this.index[f.part.id]; if (this.gone[i]) return; this.scar(i, at, top + low + sheet);
    f.top = Math.max(0, f.top - top); f.low = Math.max(0, f.low - low); f.sheet = Math.max(0, f.sheet - sheet);
    this.hp[i] = this.full[i] * Math.max(0, Math.min(this.bears(f, 1), f.sheet)); this.weigh1();
    if (this.bears(f, 1) < 0.08 || f.sheet < 0.12) this.lose(i, env);
  }
  /** share of its bending strength a foil has left for a load along `up` (1) or the other way (-1). Either boom failing is enough, and the skin helps */
  private bears(f: FoilState, way: 1 | -1) { void way; const b = f.part.build; return (b.share * Math.min(f.top, f.low) + (1 - b.share) * f.sheet) * (1 - 0.25 * f.set); }
  private weigh1() { this.strong = 1; for (const f of this.foils) if (f.part.strength && !this.gone[this.index[f.part.id]]) this.strong = Math.min(this.strong, this.bears(f, 1)); }
  /** Open a hole. Small ones may close by themselves. */
  pierce(i: number, area: number) { const s = this.plan.parts[i].seals; this.holes[i] += s && area <= s ? area * 0.03 : area; }
  /** Set light to it, if there is anything in it to burn. */
  ignite(i: number) { if (this.fires[i] === 0 && this.supplies.some((k) => k.part.burns && k.left > 0 && k.through.some((t) => t.i === i))) { this.fires[i] = 0.25; this.burning = true; } }

  lose(i: number, env: Surroundings) {
    if (this.dead[i] || env === Machine.quiet) return;
    const p = this.plan.parts[i], off = !p.stays;
    env.events.push({ type: 'break', who: this, part: p, pos: this.place((p.zone ?? p).at), vel: this.motion(p.at), off });
    this.dead[i] = 1; this.hp[i] = 0;
    if (p.kind === 'lump' && p.brain) this.brainless = true;
    if (p.kind === 'lump' && p.holds && this.supplies.some((k) => k.part.burns && k.part.store === p.holds!.store)) this.holes[i] += 4e4; // split open
    if (off) { this.part(i, env); this.remove(i, env); }
  }
  /** Note where it parted: at the worst hole in it if it was hit, otherwise somewhere near the end that carries the load. */
  private part(i: number, env: Surroundings) {
    const p = this.plan.parts[i]; let end: V3, along: V3;
    if (p.kind === 'foil') { const r = this.plan.parts[this.index[p.parent ?? '']], s = r && dot(p.half, sub(p.at, r.at)) < 0 ? -1 : 1; along = mul(p.half, 2 * s); end = sub(p.at, mul(p.half, s)); }
    else if (p.kind === 'lump' && p.strength) { const z = p.zone ?? { at: p.at, size: p.size! }; along = [-z.size[0], 0, 0]; end = [z.at[0] + z.size[0] / 2, z.at[1], z.at[2]]; }
    else return;
    const hole = this.scars[i], u = env.random(), k = hole ? dot(sub(hole.at, end), along) / dot(along, along) + 0.1 * (u - 0.5) : 0.75 * u * u;
    this.cuts.push({ i, at: add(end, mul(along, clamp(k, 0.04, 0.8))), way: unit(along), seed: Math.floor(env.random() * 1e6) });
  }
  /** It comes away, and everything that hangs on it goes too, wrecked or not. */
  private remove(i: number, env: Surroundings) {
    const p = this.plan.parts[i]; this.gone[i] = this.dead[i] = 1; this.hp[i] = 0; this.fires[i] = 0; if (p.kind === 'foil') this.bare = true;
    if (p.kind === 'lump' && p.store) this.stores[p.store] = 0;
    if (p.kind === 'lump' && p.holds) { const s = p.holds.store, all = this.plan.stores.find((k) => k.id === s)!.amount; this.stores[s] = Math.min(this.stores[s], all * (p.holds.from + 1 - p.holds.to)); }
    this.plan.parts.forEach((c, k) => { if (c.parent !== p.id || this.gone[k]) return; if (!this.dead[k] && !(c.kind === 'contact' && c.hp === undefined)) /* a bare point of touch is nothing to see */ env.events.push({ type: 'break', who: this, part: c, pos: this.place((c.zone ?? c).at), vel: this.motion(c.at), off: true }); if (c.kind === 'lump' && c.brain) this.brainless = true; this.remove(k, env); });
    this.massAge = 1e3; this.weigh1();
  }
  /** Tear a hinged surface off its foil. */
  private shed(f: FoilState, h: FoilState['hinges'][number], env: Surroundings) {
    if (h.off || env === Machine.quiet) return; h.off = true; h.shake = 0; const back = add(f.part.at, mul(f.part.fwd, -0.6 * f.part.chord));
    env.events.push({ type: 'shed', who: this, part: f.part, on: h.hinge.on, pos: this.place(back), vel: this.motion(back) });
  }

  /** Whether something is making it now. */
  private making(k: SupplyState) { const m = k.made; return !!m && (m.by < 0 || !this.dead[m.by]) && (m.motor < 0 || this.motors[m.motor].running); }
  /** Whether it gets to what it works: out of the store, or straight from what makes it, however empty or broken the store is. */
  reaches(k: SupplyState) { return k.left / k.part.full > k.part.least || (!!k.part.made?.direct && this.making(k)); }
  /** What runs out, what is made again and what burns. Thirty times a second is plenty. */
  private tend(h: number, env: Surroundings) {
    const cut = this.inputs.cut > 0.5; let fed = 0;
    for (const k of this.supplies) {
      const p = k.part; let area = 0;
      const level = p.store ? this.stores[p.store] / p.full : k.left / p.full;
      for (const t of k.through) {
        if (t.i < 0) continue; const hole = this.holes[t.i], part = this.plan.parts[t.i];
        if (t.valve) t.shut = cut && (hole > 0 || !!this.dead[t.i] || t.shut);
        if (t.shut || (hole <= 0 && !this.gone[t.i])) continue;
        const above = part.kind === 'lump' && part.holds ? level - part.holds.from : 1; if (above <= 0) continue;
        area += (this.gone[t.i] ? 2000 : hole) * t.share * Math.min(1, above * 20);
      }
      let left = p.store ? this.stores[p.store] : k.left; const was = left;
      const making = this.making(k), most = making && left < p.full ? Math.min(p.full, left + p.made!.rate * h) : left;
      k.out = left > 0 || making ? Math.min(area * p.leak * (p.gas ? left / p.full : 1), most / h) : 0; left = most - k.out * h; // no more runs out than there is
      if (!making && p.drain) left -= p.drain * h;
      left = Math.max(0, left); if (left !== was) { if (p.store) this.stores[p.store] = left; else k.left = left; } k.left = left;
      k.on = this.reaches(k);
      if (p.vital && !this.dead[k.vital] && left / p.full < p.vital.below) this.lose(k.vital, env);
      if (p.burns) fed += k.out;
    }
    if (this.burning) this.burn(h, env); void fed;
  }
  /** A fire lives on what leaks. It eats its way into whatever is near, and a hard dive may blow it out. */
  private burn(h: number, env: Surroundings) {
    let any = false; const parts = this.plan.parts;
    for (let i = 0; i < parts.length; i++) {
      let f = this.fires[i]; if (!f) continue;
      let feed = 0; for (const k of this.supplies) if (k.part.burns && k.left > 0) for (const t of k.through) if (t.i === i && !t.shut) feed += (this.holes[i] + (this.dead[i] ? 500 : 0)) * k.part.leak * t.share;
      f += (clamp(feed / 0.05, 0, 1) - f) * h * 0.4; if (feed < 0.004) f -= 0.08 * h;
      if (f < 0.03 || (this.ias > 150 && env.random() < h * 0.05 * (this.ias - 150) / 30)) { this.fires[i] = 0; continue; }
      this.fires[i] = f; any = true; if (!this.dead[i]) this.holes[i] += 15 * f * h;
      const at = (parts[i].zone ?? parts[i]).at;
      for (let j = 0; j < parts.length; j++) { if (this.dead[j] || this.hp[j] === Infinity) continue; const p = parts[j], d = len(sub((p.zone ?? p).at, at)); if (d < 1.4) this.hurt(j, 2.2 * f * (1 - d / 1.4) * h, env); }
    }
    this.burning = any;
  }

  /**
   * How fast energy is being won or lost, as metres of height a second: height and speed together, so trading one for the other counts for nothing.
   * It is whatever pushes besides gravity, along the way the machine is going, good to about half a metre a second in a hard turn (the push is one step older than the speed).
   */
  get gain() { const R = this.R, v = this.vel, f = this.load; return f[0] * (R[0] * v[0] + R[3] * v[1] + R[6] * v[2]) + f[1] * (R[1] * v[0] + R[4] * v[1] + R[7] * v[2]) + f[2] * (R[2] * v[0] + R[5] * v[1] + R[8] * v[2]); }
  /**
   * Which way, and how far, a weight hung inside it would swing out of its own up and down, radians, to the right above 0: what a slip gauge shows and a seat feels.
   * It is the sideways force against the one that holds the machine up, so gravity and a clean turn leave it at nothing however steep the bank, and air on its side does not.
   * With less than 0.3 g either way nothing holds such a weight to its place, so the force is set against 0.3 g there.
   */
  get lean() { return Math.atan2(-this.load[2], Math.max(0.3, Math.abs(this.load[1]))); }
  /** Add up every force and moment in body axes about the centre of mass. dt 0 only looks, it changes nothing that lasts. */
  private F: V3 = [0, 0, 0]; private T: V3 = [0, 0, 0]; private vb: V3 = [0, 0, 0];

  step(dt: number, env: Surroundings) {
    if (this.body?.out) for (const k of this.plan.crew!.holds) this.inputs[k] = 0;
    matFrom(this.q, this.R);
    airAt(this.pos[1], this.air);
    if ((this.massAge += dt) > 0.5) this.weigh();
    if (this.supplies.length && (this.since += dt) > 0.033) { this.tend(this.since, env); this.since = 0; }
    this.moveActuators(dt, env);
    this.vb = toBody(this.R, sub(this.vel, env.wind(this.pos)));
    const F = this.F, T = this.T; F[0] = F[1] = F[2] = T[0] = T[1] = T[2] = 0;
    this.bodies(F, T); this.turnMotors(dt, F, T, env); this.turnRotors(dt, F, T, env); this.flow(dt, F, T, env);
    this.touch(dt, F, T, env); if (this.wrecked) return; for (const h of this.hooks) this.haul(h, dt, F, T, env); this.launch(dt, F, T, env); this.turnShafts(dt);
    this.readings(F);
    // rigid body: include the angular momentum of whatever is spinning inside
    const w = this.omega, I = this.inertia, V = this.inv; let hx = 0;
    for (const r of this.rotors) if (!this.gone[this.index[r.part.id]]) { const s = this.shaft(r.part.shaft); hx += s.inertia * s.omega * r.part.spin; }
    // what is left after a break-up may tumble end over end, too fast for a plain step: there the turning is taken at the middle of the step, found by trying a few times
    const x0 = w[0], y0 = w[1], z0 = w[2]; let x = x0, y = y0, z = z0;
    for (let n = this.bare ? 4 : 1; n > 0; n--) {
      const g = cross([x, y, z], [I[0] * x + I[1] * y + I[2] * z + hx, I[3] * x + I[4] * y + I[5] * z, I[6] * x + I[7] * y + I[8] * z]), t0 = T[0] - g[0], t1 = T[1] - g[1], t2 = T[2] - g[2];
      w[0] = x0 + (V[0] * t0 + V[1] * t1 + V[2] * t2) * dt; w[1] = y0 + (V[3] * t0 + V[4] * t1 + V[5] * t2) * dt; w[2] = z0 + (V[6] * t0 + V[7] * t1 + V[8] * t2) * dt;
      if (n > 1) { x = (x0 + w[0]) / 2; y = (y0 + w[1]) / 2; z = (z0 + w[2]) / 2; }
    }
    const a = toWorld(this.R, F), k = dt / this.mass;
    this.vel[0] += a[0] * k; this.vel[1] += a[1] * k - G * dt; this.vel[2] += a[2] * k;
    this.pos[0] += this.vel[0] * dt; this.pos[1] += this.vel[1] * dt; this.pos[2] += this.vel[2] * dt;
    spin(this.q, w, dt);
    if (this.body && ++this.beat === 4) { this.beat = 0; this.live(4 * dt); }
  }

  private readings(F: V3) {
    const [x, y, z] = this.vb;
    this.speed = Math.sqrt(x * x + y * y + z * z); this.q̄ = 0.5 * this.air.rho * this.speed * this.speed;
    this.ias = Math.sqrt(2 * this.q̄ / RHO0); this.mach = this.speed / this.air.a;
    this.alpha = this.speed > 3 ? Math.atan2(-y, x) : 0; this.beta = this.speed > 3 ? Math.asin(clamp(z / this.speed, -1, 1)) : 0;
    const k = 1 / (this.mass * G); this.load[0] = F[0] * k; this.load[1] = F[1] * k; this.load[2] = F[2] * k;
  }

  /** dynamic pressure up to which an actuator can still reach its full travel */
  holds(i: number) { const a = this.plan.actuators[i], h = this.needy[i].hand; return a.holdQ === undefined ? Infinity : h < 0 ? a.holdQ : a.holdQ * (0.2 + 0.8 * this.sound(h)); }
  private moveActuators(dt: number, env: Surroundings) {
    const list = this.plan.actuators;
    for (let i = 0; i < list.length; i++) {
      const a: Actuator = list[i], n = this.needy[i];
      if (n.via >= 0 && this.dead[n.via]) { this.act[i] *= 1 - Math.min(1, dt * 3); continue; } // cut loose: it streams with the wind
      let want = this.brainless ? 0 : clamp(this.inputs[a.input] ?? 0, -1, 1);
      if (a.warm && want === 0) { const t = this.motors.find((m) => m.part.id === a.warm!.motor)!.temp; want = a.warm.even ? clamp((t - a.warm.shuts) / (a.warm.opens - a.warm.shuts), 0, 1) : t > a.warm.opens ? 1 : t < a.warm.shuts ? 0 : this.act[i] > 0.5 ? 1 : 0; } else if (a.warm) want = Math.max(0, want);
      for (const k of n.by) if (!this.supplies[k].on) want = a.without === 'in' ? 0 : a.without === 'out' ? Math.max(want, this.act[i]) : this.act[i];
      const most0 = this.holds(i); if (this.q̄ > most0) { const most = most0 / this.q̄; want = clamp(want, -most, most); }
      this.act[i] += clamp(want - this.act[i], -a.rate * dt, a.rate * dt);
      if (a.maxQ && this.act[i] > 0.05 && this.q̄ * this.act[i] > a.maxQ) this.act[i] = Math.max(0, this.act[i] - 2 * dt);
      if (a.tears && this.act[i] > 0.3 && this.q̄ > a.tears.q) for (const id of a.tears.parts) this.lose(this.index[id], env);
    }
  }

  private push(F: V3, T: V3, at: V3, fx: number, fy: number, fz: number) {
    const x = at[0] - this.cg[0], y = at[1] - this.cg[1], z = at[2] - this.cg[2];
    F[0] += fx; F[1] += fy; F[2] += fz;
    T[0] += y * fz - z * fy; T[1] += z * fx - x * fz; T[2] += x * fy - y * fx;
  }

  private bodies(F: V3, T: V3, still = true) {
    // a body in a faster stream near the speed of sound pushes the air further aside: weaker than for a flat section, which goes with the square root
    const half = 0.5 * this.air.rho, w = this.omega, squeeze = Math.pow(1 - Math.min(this.mach, 0.92) ** 2, -1 / 3);
    for (let i = 0; i < this.lumps.length; i++) {
      const p = this.lumps[i];
      if (!p.drag && !p.volume && !p.dragOn) continue;
      if (this.gone[this.index[p.id]]) continue;
      const rx = p.at[0] - this.cg[0], ry = p.at[1] - this.cg[1], rz = p.at[2] - this.cg[2];
      let x = this.vb[0] + w[1] * rz - w[2] * ry; const y = this.vb[1] + w[2] * rx - w[0] * rz, z = this.vb[2] + w[0] * ry - w[1] * rx;
      if (still) for (let j = 0; j < this.rotors.length; j++) x += 1.85 * this.rotors[j].vi * this.bathed[i][j];
      const v = Math.sqrt(x * x + y * y + z * z), k = half * v, d = p.drag ?? out3;
      const more = p.dragOn ? p.dragOn.area * Math.max(0, this.act[this.actIndex[p.dragOn.on]]) : 0;
      this.push(F, T, p.at, -k * x * (d[0] + more) * squeeze, -k * y * d[1], -k * z * d[2]);
      // one that turns end over end meets the air sideways all along its length, each slice with its own speed across it. What that adds to the push at its middle is a moment
      // against the turning. Only the flow across counts (Allen and Perkins, NACA report 1048), so it hardly shows in ordinary flight and is strong in a spin
      if (p.size) { let my = 0, mz = 0; const l = p.size[0]; for (let j = 0; j < SLICES; j++) { const s = ((j + 0.5) / SLICES - 0.5) * l, a = y + w[2] * s, b = z - w[1] * s, c = half * Math.sqrt(a * a + b * b) / SLICES; my += s * c * b * d[2]; mz -= s * c * a * d[1]; } T[1] += my; T[2] += mz; }
      // air drags on a long body that turns end over end. With its foils on, they do far more of that and this is left out; a body that has lost some of them would tumble ever faster
      if (this.bare && p.size) { const l = p.size[0], k = half * d[1] * l * l / 12, r = Math.hypot(w[0], w[1], w[2]) * l / 4 + v; T[0] -= k * 0.2 * r * w[0]; }
      if (p.volume) { const m = this.air.rho * p.volume; T[1] += x * z * m; T[2] -= x * y * m; }
    }
  }

  shaft(id: string) { return this.shafts.find((s) => s.id === id)!; }

  /** true while a motor is cut off from something it needs */
  starved(m: MotorState, what: Feed['what']) { if (m.feeds.length && !this.has(what)) return true; for (const f of m.feeds) if (f.dry && f.part.what === what) return true; return false; }

  /** Liquids fall away from their outlets when the load does, and time runs out on hard running. */
  private feed(m: MotorState, dt: number, omega: number) {
    const p = m.part, up = this.load[1]; let wear = 0;
    for (const f of m.feeds) {
      const k = f.part; f.left = clamp(f.left + (up < k.below ? -dt / k.lasts : dt / k.back), 0, 1);
      if (f.left <= 0) f.dry = true; else if (f.left >= 1) f.dry = false;
      if (k.wear && (f.dry || !this.has(k.what))) wear += k.wear * omega / p.rated;
    }
    for (const r of m.ratings) {
      const k = r.part; r.over = (k.by === 'power' ? m.power / (1 - m.wear) / Math.max(0.05, this.whole(p)) : k.by === 'turbo' ? m.wheel : omega) > k.above;
      r.spent = clamp(r.spent + (r.over ? dt : -dt * k.for / k.rest), 0, k.for + 1);
      if (r.over && r.spent > k.for) wear += k.wear;
    }
    if (wear) m.wear = Math.min(0.9, m.wear + wear * dt);
  }

  /** share of the pieces a motor is made of that still work */
  private whole(p: Motor) { if (!p.pieces) return 1; let n = 0; for (const id of p.pieces) if (!this.dead[this.index[id]]) n++; return n / p.pieces.length; }
  /** How well the coolant still does its work: enough of it to go round, and branches left to cool it in. */
  private wetness() {
    const k = this.supplyBy.coolant; if (!k) return 1; let open = 0, all = 0;
    for (const t of k.through) { all += t.cools; if (!t.shut && t.i >= 0 && !this.dead[t.i]) open += t.cools; }
    return Math.max(0.1, (all ? open / all : 1) * clamp((k.left / k.part.full - k.part.least) / 0.3, 0, 1));
  }
  /** pressure a turbo's wheel makes of what the wind brings it, Pa: the air is squeezed without loss by the work it takes up */
  private squeezed(t: Turbo, ram: number, wheel: number) { const T = this.air.T + this.speed * this.speed / 2010; return (this.air.p + ram * this.q̄) * Math.pow(1 + t.head * wheel * wheel / (1005 * T), 3.5); }
  /** Set the wheel to the speed the regulator would have found for it by now. */
  private spool(m: MotorState) {
    const t = m.part.turbo!; airAt(this.pos[1], this.air); this.speed = len(this.vel); this.q̄ = 0.5 * this.air.rho * this.speed ** 2;
    let lo = 0, hi = t.most; for (let i = 0; i < 30; i++) { const mid = (lo + hi) / 2; if (this.squeezed(t, m.part.ram, mid) < t.holds) lo = mid; else hi = mid; } m.wheel = lo; m.gate = 0.4;
  }
  /** share of what goes through these that still arrives: holes let it out, and a wrecked one is torn half open */
  private tight(ids: string[] | undefined, wide = 1e4) { let hole = 0; for (const id of ids ?? []) { const i = this.index[id]; hole += this.gone[i] ? 1e9 : this.holes[i] + (this.dead[i] ? wide : 0); } return 1 / (1 + hole / wide); }
  /** Turn the turbo's wheel for a step, and find the pressure it hands to the motor. */
  private breathe(m: MotorState, dt: number) {
    const p = m.part, t = p.turbo!, out = this.air.p, whole = t.part === undefined || !this.dead[this.index[t.part]], raw = this.squeezed(t, p.ram, m.wheel);
    // what leaks is lost only as far as the ducts hold more than the air outside
    const given = whole ? out + (raw - out) * this.tight(t.ducts, t.wide) : out;
    const short = Math.min(1 - given / t.holds, 1 - m.wheel / t.most); m.gate = clamp(m.gate + clamp(short * 12, -4, 4) * dt, 0, 1);
    if (whole) {
      // the exhaust dams up behind the turbine (Stodola's law), and is let down to the air outside
      const P = m.power, dam = Math.hypot(out, t.dams * P * m.gate), won = P * m.gate * this.tight(t.pipes, t.wide) * t.gives * (1 - Math.pow(out / dam, 0.25));
      const w = Math.max(m.wheel, 0.05 * t.most), costs = Math.max(P, 0.03 * m.most) * t.draw * t.head * m.wheel * m.wheel / t.good;
      // what the turbine does not take leaves at the speed that pressure and its heat give it
      m.blast = (t.astern ?? 0) * P * t.draw * (1 - m.gate) * Math.sqrt(2 * t.gives / t.draw * (1 - Math.pow(out / dam, 0.25)));
      m.wheel = clamp(m.wheel + (won - costs) / (t.inertia * w) * dt, 0, t.most * 1.02);
    } else m.wheel = m.blast = 0;
    return m.deck = Math.max(out, Math.min(given, t.holds));
  }
  /** intake pressure where each line of a motor eased off gives its most */
  private easy = new Map<Motor, number[]>();
  /** share of its full power that the lever calls for here */
  private opened(m: MotorState, best: number, gives: (lines: Motor['power'], peaks: number[]) => number) {
    const p = m.part, e = p.eased, share = table(p.lever, m.charge); if (!e || best <= 0) return share;
    let tops = this.easy.get(p); if (!tops) this.easy.set(p, tops = e.power.map((l) => l.reduce((a, b) => (b[1] > a[1] ? b : a))[0]));
    const held = Math.min(1, gives(e.power, tops) / best); if (m.charge <= e.lever) return held * share / table(p.lever, e.lever);
    const top = p.lever[p.lever.length - 1]; return held + (top[1] - held) * clamp((m.charge - e.lever) / (top[0] - e.lever), 0, 1);
  }
  private turnMotors(dt: number, F: V3, T: V3, env: Surroundings) {
    for (const s of this.shafts) { s.torque = 0; s.load = 0; }
    for (const m of this.motors) {
      const p = m.part, s = this.shaft(p.shaft), dead = this.dead[this.index[p.id]], turns = s.omega * p.gear, x = turns / p.rated;
      if (!dead) this.feed(m, dt, turns);
      const fuel = this.stores[p.fuel] > 0 && !this.starved(m, 'fuel'), health = this.health(p.id), lit = !dead && fuel && this.inputs[p.ignition] > 0.5;
      if (lit && !m.running && x > 0.06) m.running = true;
      if (lit && !m.running) s.torque += 0.35 * p.gear * 700 * clamp(1 - x / 0.2, 0, 1); // starter
      if (!lit) m.running = false;
      // ram only helps once the blower can no longer hold its pressure; below that height the throttle takes it back out
      const intake = this.air.p + p.ram * this.q̄, deck = p.turbo ? this.breathe(m, dt) : 0;
      const line = !p.change ? -1 : p.changeBy?.some((id) => !this.has(id)) ? 0 : p.change.reduce((k, below, i) => (this.air.p < below ? i + 1 : k), 0);
      const gives = (lines: Motor['power'], peaks: number[]) => {
        const on = (k: number) => table(lines[k], p.turbo ? deck : this.air.p >= peaks[k] ? this.air.p : Math.min(intake, peaks[k])); let top = 0;
        if (line >= 0) { m.line = line; return on(line); } for (let k = 0; k < lines.length; k++) { const P = on(k); if (P > top) { top = P; m.line = k; } } return top;
      };
      const best = gives(p.power, m.peaks);
      const lever = this.brainless ? 0.6 : clamp(this.inputs[p.throttle], 0, 1.2);
      // torque stays fairly flat with speed; an idle governor keeps it from dying
      const speedShare = clamp(x * (1.9 - 0.9 * x), 0, 1.02), over = clamp((1.12 - x) / 0.06, 0, 1);
      const rub = 0.09 * best * x * x; // friction and pumping
      let P = 0;
      m.charge += (lever - m.charge) * Math.min(1, dt / 0.5); // the intake takes about half a second to fill or empty
      m.wet = false;
      if (m.running) {
        const idle = clamp((0.27 - x) * 1.5, 0, 0.25);
        const j = p.inject; m.wet = !!j && lever > j.from && this.stores[j.store] > 0; if (m.wet) this.stores[j!.store] = Math.max(0, this.stores[j!.store] - j!.use * dt);
        P = Math.max(Math.min(this.opened(m, best, gives), j && !m.wet ? j.dry : Infinity), idle) * best * speedShare * over * (0.35 + 0.65 * health) * (1 - m.wear) * this.whole(p);
      }
      const w = Math.max(turns, 4);
      s.torque += ((P - (P > 0 ? 0 : rub)) / w) * p.gear;
      if (dead && !this.gone[this.index[p.id]]) s.torque -= 700 * p.gear * Math.min(1, s.omega / 3); // seized
      m.power = P;
      if (P > 0) this.stores[p.fuel] = Math.max(0, this.stores[p.fuel] - P * p.burn * dt);
      const jet = P * p.jet * (1 + 0.45 * (1 - this.air.p / 101325)) + (P > 0 ? m.blast : 0);
      this.push(F, T, p.at, jet, 0, 0);
      const h = p.heat, wet = this.starved(m, 'coolant') ? 0.1 : this.wetness(); // with no coolant going round only the bare metal sheds heat
      const fins = h.fins, open = h.wind * (1 + (h.vent ? h.vent.gain * this.actuator(h.vent.on) : 0)); let made = P * h.make, shed = h.lose;
      if (fins) {
        // a fan and the wind push together, so their pressures add; a fan keeps blowing when the machine hardly moves
        const blow = (fins.fan ?? 0) * x, wind = Math.sqrt(this.speed * this.speed + blow * blow) * this.air.rho / RHO0;
        shed += open * 100 * Math.pow(wind / 100, fins.flow); made = P > 0 ? h.make * m.most * Math.pow(P / m.most, fins.power) * Math.max(0, fins.gas - m.temp) / (fins.gas - h.limit) : 0;
      } else shed += open * this.speed * this.air.rho / RHO0;
      m.temp += (made * (1 + 2 * (1 - health)) - wet * shed * (m.temp - (this.air.T - 273.15))) / h.cap * dt;
      if (m.temp > h.limit) m.wear = Math.min(0.9, m.wear + (m.temp - h.limit) * 0.0004 * dt);
      if (m.wear >= 0.9 && !dead && this.hp[this.index[p.id]] !== Infinity) this.lose(this.index[p.id], env);
    }
  }

  private turnRotors(dt: number, F: V3, T: V3, env: Surroundings) {
    const rho = this.air.rho, w = this.omega; this.shake = 0;
    for (const r of this.rotors) {
      const p = r.part, s = this.shaft(p.shaft);
      if (this.dead[this.index[p.id]]) { r.vi = r.swirl = r.thrust = r.torque = r.uneven = 0; continue; }
      const want = table(p.governor, this.brainless ? 0.6 : clamp(this.inputs[p.lever] ?? 1, 0, 1.2));
      const slack = p.oil && this.motors.some((m) => m.part.id === p.oil!.motor && this.starved(m, 'oil'));
      if (!p.by || this.has(p.by)) r.pitch = clamp(r.pitch + (slack ? -p.oil!.slide : clamp((s.omega - want) * 0.25, -1, 1) * p.pitchRate) * dt, p.pitch[0], p.pitch[1]);
      const rx = p.at[0] - this.cg[0], ry = p.at[1] - this.cg[1], rz = p.at[2] - this.cg[2];
      const vx = this.vb[0] + w[1] * rz - w[2] * ry, vy = this.vb[1] + w[2] * rx - w[0] * rz, vz = this.vb[2] + w[0] * ry - w[1] * rx;
      const N = 4, per = p.blades / N; let thrust = 0, torque = 0, fy = 0, fz = 0, my = 0, mz = 0;
      for (let a = 0; a < N; a++) {
        const cy = a === 0 ? 1 : a === 2 ? -1 : 0, cz = a === 1 ? 1 : a === 3 ? -1 : 0; // direction of the blade
        const ty = -p.spin * cz, tz = p.spin * cy; // direction it moves
        const side = vy * ty + vz * tz;
        for (let i = 0; i < p.blade.length; i++) {
          const b = p.blade[i], rr = b[0] * p.radius;
          const lo = i ? (p.blade[i - 1][0] + b[0]) / 2 : b[0] - (p.blade[1][0] - b[0]) / 2, hi = i < p.blade.length - 1 ? (b[0] + p.blade[i + 1][0]) / 2 : 1;
          // the wake turns with the blades, and half of that turn is already there as the air meets them
          const Vt = s.omega * rr + side - 0.5 * r.swirl, U = vx + r.vi + rr * (cy * -w[2] + cz * w[1]), V2 = Vt * Vt + U * U, V = Math.sqrt(V2);
          if (V < 1) continue;
          const alpha = r.pitch + b[2] - Math.atan2(U, Vt), M = V / this.air.a;
          coefficients(p.section, wrap(alpha), M, 0, 0, settled(p.section, wrap(alpha), M, 0, 0));
          const q = 0.5 * rho * V * b[1] * (hi - lo) * p.radius * per * r.reach[i], tip = b[0] > 0.9 ? 0.82 : 1;
          const Lf = q * CL * tip, D = q * CD; // still to be multiplied by the velocity components
          const dT = Lf * Vt - D * U, dF = Lf * U + D * Vt;
          thrust += dT; torque += dF * rr; fy -= dF * ty; fz -= dF * tz; my += rr * cz * dT; mz -= rr * cy * dT;
        }
      }
      if (r.short.some((k) => k > 0)) {
        // a blade that has been struck ends in a curled lip across the stream, which holds the shaft back
        for (const k of r.short) if (k > 0) { const at = 1 - k, R = at * p.radius, V2 = (s.omega * R) ** 2 + vx * vx; torque += 0.5 * rho * V2 * 1.2 * Math.min(LIP, k * p.radius) * table(p.blade.map((b) => [b[0], b[1]] as [number, number]), at) * R; }
        if (dt > 0) this.rattle(r, s.omega, dt, env);
      }
      const A = Math.PI * p.radius * p.radius, through = Math.max(Math.abs(vx + r.vi), 2);
      const aim = clamp(thrust / (2 * rho * A * through), -40, 60);
      r.vi += (aim - r.vi) * Math.min(1, dt / 0.04);
      r.swirl += (clamp(torque / (rho * A * through * p.radius * 0.66), -40, 40) - r.swirl) * Math.min(1, dt / 0.04);
      r.thrust = thrust; r.torque = torque; r.through = vx;
      s.load += torque;
      // the wash does not reach right to the blades' full side force; the rest goes through the hub
      this.push(F, T, p.at, thrust, fy, fz);
      T[1] += my; T[2] += mz;
    }
  }

  /** Blades of different length pull the hub round with them. That grows with the square of the speed, and it eats at whatever holds the motor. */
  private rattle(r: RotorState, omega: number, dt: number, env: Surroundings) {
    const p = r.part, blade = (p.mass ?? 0) * BLADES / p.blades; let y = 0, z = 0;
    // what is missing, as weight times distance from the hub: a blade is thinner and narrower outwards, so its weight falls off about evenly to nothing at the tip
    r.short.forEach((k, i) => { const pull = blade * k * k * p.radius * (1 - 2 * k / 3), a = i / p.blades * 2 * Math.PI; y += pull * Math.cos(a); z += pull * Math.sin(a); });
    r.uneven = Math.hypot(y, z) * omega * omega; this.shake += r.uneven / (this.mass * G);
    for (const m of this.motors) { const i = this.index[m.part.id]; if (m.part.shaft !== p.shaft || this.dead[i] || this.full[i] === Infinity) continue; const g = r.uneven / ((m.part.mass ?? 1) * G); if (g > 0.2) this.hurt(i, this.full[i] * (g / SHAKEN) ** 3 * dt, env); }
  }
  /**
   * One blade of a rotor has struck something: `lost` of its length is gone, and `work` J were taken from the shaft that drives it.
   * With half of its blade length gone a rotor is of no more use and comes off.
   */
  private nick(r: RotorState, blade: number, lost: number, work: number, pos: V3, env: Surroundings, by?: Machine) {
    const p = r.part, i = this.index[p.id], s = this.shaft(p.shaft); if (this.dead[i]) return; const was = r.short[blade]; r.short[blade] = Math.min(0.8, was + lost); lost = r.short[blade] - was;
    r.reach = p.blade.map((b, k) => { const from = k ? (p.blade[k - 1][0] + b[0]) / 2 : 0, to = k < p.blade.length - 1 ? (b[0] + p.blade[k + 1][0]) / 2 : 1; return r.short.reduce((n, x) => n + clamp((1 - x - from) / (to - from), 0, 1), 0) / p.blades; });
    const had = s.inertia * s.omega * s.omega / 2, took = had > 0 ? Math.min(1, work / had) : 0; s.omega *= Math.sqrt(1 - took);
    if (lost > 0.002) env.events.push({ type: 'nick', who: this, part: p, pos, vel: this.motion(p.at), lost, by });
    if (this.full[i] < Infinity) this.hurt(i, this.full[i] * lost / p.blades * 2, env);
    for (const m of this.motors) { const k = this.index[m.part.id]; if (m.part.shaft === p.shaft && this.full[k] < Infinity) this.hurt(k, this.full[k] * JOLT * took * took, env); }
  }
  /** A turning rotor has gone into another machine: its blades threw `cut` kg aside at `rim` m/s. That bends and breaks them: `each` is the share of the blow that goes into the blade and not into what it hits. */
  chop(i: number, cut: number, rim: number, each: number, pos: V3, env: Surroundings, by: Machine) {
    const r = this.rotors.find((k) => this.index[k.part.id] === i); if (!r) return; const p = r.part, work = cut * rim * rim / 2, k = Math.floor(env.random() * p.blades), was = r.short[k];
    // a blade weighs less and less towards its tip, so what is lost weighs as the square of its length
    this.nick(r, k, Math.sqrt(was * was + work * each / (BENDS * (p.mass ?? 1) * BLADES / p.blades)) - was, work, pos, env, by);
  }
  /** The hardest one blade can push along the axis before it folds up, N. */
  stiff(i: number) { const p = this.plan.parts[i]; return p.kind === 'rotor' ? BENDS * (p.mass ?? 0) * BLADES / p.blades / p.radius : 0; }
  /** Blades that reach into the ground are bent or broken off as far as they reach, one after the other. */
  private dig(dt: number, env: Surroundings, round: Platform[]) {
    for (const r of this.rotors) {
      const p = r.part, s = this.shaft(p.shaft); if (this.dead[this.index[p.id]] || s.omega < 1) continue;
      const ax: V3 = [this.R[0], this.R[3], this.R[6]], down = unit([ax[1] * ax[0], ax[1] * ax[1] - 1, ax[1] * ax[2]]), hub = this.place(p.at);
      if (env.random() > p.blades * s.omega / (2 * Math.PI) * dt) continue; // none is passing the lowest point just now
      const k = Math.floor(env.random() * p.blades), low = add(hub, mul(down, p.radius * (1 - r.short[k]))), land = env.ground.height(low[0], low[2]), deck = Math.max(-Infinity, ...round.map((f) => f.under([low[0], hub[1], low[2]], 0))), h = Math.max(land, deck), deep = (h - low[1]) / Math.max(0.3, -down[1]); if (deep <= 0) continue;
      const lost = deep / p.radius * (0.4 + 0.6 * (deck > land ? 1 : env.ground.firm(low[0], low[2]))) * rough(env.random, UNEVEN); this.nick(r, k, lost, BENDS * (p.mass ?? 0) * BLADES / p.blades * lost * (lost + 2 * r.short[k]), [low[0], h, low[2]], env);
    }
  }

  private turnShafts(dt: number) {
    const T = this.T;
    for (const s of this.shafts) {
      s.omega = Math.max(0, s.omega + (s.torque - s.load) / s.inertia * dt);
      // whatever turns the shaft pushes back on the frame that holds it
      const r = this.rotors.find((k) => k.part.shaft === s.id);
      if (r) T[0] -= s.torque * r.part.spin;
    }
  }

  private flow(dt: number, F: V3, T: V3, env: Surroundings) {
    for (const f of this.foils) { const k = f.wake; if (k.area) { k.mean = k.sum / k.area; k.sum = k.area = 0; } }
    const n = this.foils.length, web = this.web, fs = this.foils, vb = this.vb, w = this.omega, cg = this.cg, rho = this.air.rho, act = this.act;
    if (this.speed < 0.5 && !this.rotors.length) return; const real = env !== Machine.quiet, along = clamp(vb[0] / Math.max(this.speed, 1), 0, 1);
    for (let i = 0; i < n; i++) {
      const f = fs[i], p = f.part; f.force = f.moment = 0;
      if (this.gone[this.index[p.id]]) { f.gamma = 0; f.holds = 0; continue; }
      const rx = p.at[0] - cg[0], ry = p.at[1] - cg[1], rz = p.at[2] - cg[2];
      let x = vb[0] + w[1] * rz - w[2] * ry, y = vb[1] + w[2] * rx - w[0] * rz, z = vb[2] + w[0] * ry - w[1] * rx;
      for (const k of f.wash) {
        const r = this.rotors[k.rotor], R = r.part.radius * 0.8, s = r.part.spin * r.swirl * 0.7 * k.share / R;
        x += 1.85 * r.vi * k.share; y += s * k.off[2]; z -= s * k.off[1];
      }
      let down = 0; for (let j = 0, o = i * n; j < n; j++) down += web[o + j] * fs[j].gamma; down *= along;
      const c = p.fwd, u = p.up, vc = x * c[0] + y * c[1] + z * c[2], vn = x * u[0] + y * u[1] + z * u[2] - down;
      const V2 = vc * vc + vn * vn, V = Math.sqrt(V2);
      if (V < 0.5) { f.gamma = 0; continue; }
      const alpha = Math.atan2(-vn, vc) - 0.04 * f.set, M = V / this.air.a, qd = 0.5 * rho * V2;
      let shift = 0, gain = 0, dcd = 0, dcm = 0;
      const eas = V * Math.sqrt(rho / RHO0);
      for (const h of f.hinges) {
        if (h.off) { dcd += 0.012; continue; }
        const g = h.hinge, d = h.via >= 0 && this.dead[h.via] ? 0 : act[h.act];
        if (g.flutter && real) { const past = eas / (g.flutter * h.loose * (0.7 + 0.3 * f.sheet)) - 1; if (past > 0) { h.shake += past * dt * h.rate; if (h.shake >= 1) this.shed(f, h, env); } else if (h.shake) h.shake = Math.max(0, h.shake - dt); }
        const ang = (d > 0 ? d * g.up : -d * g.down) * (g.twistQ ? Math.max(-0.2, 1 - qd / g.twistQ * (g.twistMach ? table(g.twistMach, M) : 1)) : 1);
        const e = ang * g.tau * (1 - 0.35 * Math.min(1, Math.abs(ang)));
        shift += e; gain += e * g.stallGain; dcd += g.drag * d * d; dcm += g.cm * ang;
      }
      f.holds = settled(p.section, alpha, M, shift, gain);
      let sum = 0, all = 0; for (const k of f.near) { sum += k.much * k.f.holds; all += k.much; }
      f.attached += (sum / all - f.attached) * Math.min(1, dt * V / (3.5 * p.chord));
      const k = f.wake, loose = (1 - f.attached) * p.area, own = plate(Math.sin(alpha), f.broad), turn = w[0] * u[0] + w[1] * u[1] + w[2] * u[2], vs = x * f.side[0] + y * f.side[1] + z * f.side[2];
      k.sum += loose * own * V2; k.area += loose;
      const more = SHARED * (k.mean / Math.max(V2, 1) - own) + Math.sign(alpha) * turn * turn * Math.max(0, f.half * f.half - f.out * f.out) / Math.max(V2, 1) + LEADS * Math.atan2(vs, Math.abs(vn)) * f.out / (2 * f.half) * own;
      coefficients(p.section, alpha, M, shift, gain, f.attached, f.broad, more);
      const torn = 1 - f.sheet, cl = CL * (1 - 0.6 * torn), cd = CD + dcd + torn * 0.12 + f.set * 0.02;
      f.gamma += (0.5 * V * p.chord * cl - f.gamma) * Math.min(0.22, dt * V / p.chord);
      const q = 0.5 * rho * V * p.area, l = q * cl, d = q * cd;
      // lift is square to the local flow, drag along it
      const fc = -vn * l - vc * d, fn = vc * l - vn * d;
      this.push(F, T, p.at, fc * c[0] + fn * u[0], fc * c[1] + fn * u[1], fc * c[2] + fn * u[2]);
      const m = q * V * p.chord * (CM + dcm * f.attached), s = f.side;
      T[0] += m * s[0]; T[1] += m * s[1]; T[2] += m * s[2];
      f.alpha = alpha; f.mach = M; f.force = fn; f.moment = m;
    }
    // bending and twisting: each strip hands its load to the one inboard of it
    for (const f of fs) { f.shear = f.force - (f.part.mass ?? 0) * this.load[1] * G * f.part.up[1]; f.bend = f.shear * f.span / 2; f.twist = f.moment; }
    for (const j of this.joints) j.my = j.mz = 0;
    for (let i = n - 1; i >= 0; i--) {
      const f = fs[i], k = f.parent; if (k >= 0) { fs[k].shear += f.shear; fs[k].bend += f.bend + f.shear * fs[k].span; fs[k].twist += f.twist; continue; }
      if (f.root >= 0) for (const j of this.joints) if (j.i === f.root) { const p = this.plan.parts[j.i], z = p.zone ?? { at: p.at, size: p.size! }, arm = (z.at[0] + z.size[0] / 2 - f.part.at[0]) * f.shear; j.my += arm * f.part.up[1]; j.mz += arm * f.part.up[2]; }
    }
    if (!real) return; let worst = 0;
    for (let i = 0; i < n; i++) {
      const f = fs[i], p = f.part, at = this.index[p.id]; if (this.gone[at] || (!p.strength && !p.twist)) continue;
      const bears = this.bears(f, 1) * this.tough[at], most = (p.strength ?? Infinity) * (f.bend < 0 ? p.build.down : 1) * bears, used = Math.abs(f.bend) / most, wrung = p.twist ? Math.abs(f.twist) / (p.twist * f.sheet * this.tough[at]) : 0; worst = Math.max(worst, used, wrung);
      if (used > 1 || wrung > 1) this.lose(at, env); else if (used > p.build.yields) { const to = Math.min(1, used - p.build.yields); if (to > f.set) { f.bent = f.bend < 0 ? -1 : 1; f.set += (to - f.set) * Math.min(1, dt * 20); this.weigh1(); } }
    }
    for (const j of this.joints) { if (this.gone[j.i]) continue; const p = this.plan.parts[j.i] as Lump, used = Math.hypot(j.my, j.mz) / (p.strength! * this.tough[j.i] * (0.15 + 0.85 * this.sound(j.i))); worst = Math.max(worst, used); if (used > 1) this.lose(j.i, env); }
    this.strain = worst;
  }

  /**
   * What a blow at a point has in it, J per kg: the speed into the ground there with as much of the weight as is behind that point, and the grip on
   * the ground, which pushes in step with the blow for as long as it lasts, over the speed along it. So a shallow hit at high speed is a hard one too.
   */
  private behind(at: V3, N: V3, into: number, along: number, grip: number) {
    return into * (into / 2 + grip * Math.max(0, along - grip * into / 2)) / (this.mass * this.yields(at, N));
  }
  /** How readily a point gives way to a push along `n`, m/s for every N s: its whole weight if pushed at the middle, less further out, where it turns as well. */
  yields(at: V3, N: V3) {
    const n = toBody(this.R, N), c = cross(sub(at, this.cg), n), V = this.inv;
    return 1 / this.mass + c[0] * (V[0] * c[0] + V[1] * c[1] + V[2] * c[2]) + c[1] * (V[3] * c[0] + V[4] * c[1] + V[5] * c[2]) + c[2] * (V[6] * c[0] + V[7] * c[1] + V[8] * c[2]);
  }
  /** A push over in no time, N s, at a point of the plan. */
  shove(at: V3, J: V3) {
    const t = cross(sub(at, this.cg), toBody(this.R, J)), V = this.inv, w = this.omega; this.vel = add(this.vel, mul(J, 1 / this.mass));
    w[0] += V[0] * t[0] + V[1] * t[1] + V[2] * t[2]; w[1] += V[3] * t[0] + V[4] * t[1] + V[5] * t[2]; w[2] += V[6] * t[0] + V[7] * t[1] + V[8] * t[2];
  }
  /** whether a part can be run into or hit where it is. Points that touch the ground are only there when they are out */
  there(i: number) { const p = this.plan.parts[i]; return !this.gone[i] && !(p.kind === 'contact' && p.out && this.act[this.actIndex[p.out]] < 0.95); }
  /** what one part weighs now, kg */
  weight(i: number) { return this.gone[i] ? 0 : this.partMass(this.plan.parts[i]); }
  /** The joints between a part and the rest, nearest first: where each is, and what bends it to breaking along `n`, N m. All in the plan's axes. */
  private hangs(i: number, n: V3) {
    const out: { i: number; at: V3; most: number }[] = [];
    for (let k = i, turns = 0; k !== undefined && turns < 40; k = this.index[this.plan.parts[k].parent ?? ''], turns++) {
      const p = this.plan.parts[k]; if (this.gone[k]) break;
      if (p.kind === 'foil' && p.strength) {
        const up = this.plan.parts[this.index[p.parent ?? '']]?.at ?? this.cg, s = dot(p.half, sub(p.at, up)) < 0 ? 1 : -1, f = this.foils.find((g) => g.part === p)!, b = p.build, flat = Math.min(1, Math.abs(dot(n, p.up)));
        // along the chord only the skin bends, but over its whole width instead of its depth: for a box that is 1 / (2 thick) times as good
        const edge = (1 - b.share) / (2 * b.thick); out.push({ i: k, at: add(p.at, mul(p.half, s)), most: p.strength * this.tough[k] * Math.max(0.02, this.bears(f, 1)) / (flat + Math.sqrt(1 - flat * flat) / edge) });
      } else if (p.kind === 'lump' && p.strength) { const z = p.zone ?? { at: p.at, size: p.size! }; out.push({ i: k, at: [z.at[0] + z.size[0] / 2, z.at[1], z.at[2]], most: p.strength * this.tough[k] * (0.15 + 0.85 * this.sound(k)) }); }
    }
    return out;
  }
  private static lever = (at: V3, from: V3, n: V3) => Math.max(0.1, len(cross(sub(at, from), n)));
  /** The hardest a part can be pushed at a point, along `N`, before it breaks away from the rest somewhere, N. */
  carries(i: number, at: V3, N: V3) { const n = toBody(this.R, N); let F = Infinity; for (const j of this.hangs(i, n)) F = Math.min(F, j.most / Machine.lever(at, j.at, n)); return F; }
  /** `share` of a part has been crushed, 0 to 1, over `deep` m along `N`. What it is made of gives way where that is; what is in it runs out. */
  squash(i: number, at: V3, share: number, deep: number, N: V3, env: Surroundings) {
    if (this.dead[i] || !(share > 0)) return; const p = this.plan.parts[i];
    if (p.kind === 'foil') {
      const n = toBody(this.R, N), f = this.foils.find((k) => k.part === p)!, b = p.build, c = p.chord, along = Math.abs(dot(n, p.fwd)), off = Math.abs(dot(sub(at, p.at), p.fwd) - (0.25 - b.web) * c);
      // the booms only go once it has got as far as they are
      const boom = off < b.wide / 2 + 0.12 + 0.5 * c * (1 - along) ? deep / (along * b.wide + Math.abs(dot(n, p.up)) * 0.8 * b.thick * c + Math.abs(dot(n, f.side)) * f.span) : 0;
      this.pierce(i, SPLIT * share); this.weaken(f, boom, boom, share, env, at); return;
    }
    if (this.hp[i] === Infinity) return;
    this.pierce(i, SPLIT * share); if (env.random() < SPARK * share) this.ignite(i); this.hurt(i, this.full[i] * share, env, at);
  }
  /** It is being pushed harder than its nearest joint can take: `far` m so far, on top of what it took before. */
  tear(i: number, at: V3, far: number, N: V3, env: Surroundings) {
    const n = toBody(this.R, N), j = this.hangs(i, n)[0]; if (!j || this.dead[j.i]) return; const share = far / (SWING * Machine.lever(at, j.at, n)), f = this.foils.find((k) => this.index[k.part.id] === j.i);
    if (f) this.weaken(f, share, share, share, env, j.at); else this.hurt(j.i, this.full[j.i] * share, env, j.at);
  }
  /** Nothing is left of it. It stays where it hit, and no longer takes part. */
  wreck(env: Surroundings, pos: V3, by?: Machine) {
    let burns = 0; for (const k of this.supplies) if (k.part.burns) burns += k.part.store ? this.stores[k.part.store] : k.left;
    env.events.push({ type: 'wreck', who: this, pos, vel: [...this.vel], burns, by }); if (by) this.rammed = by;
    this.wrecked = this.brainless = this.touching = true; this.awake = this.burning = false; this.vel = [0, 0, 0]; this.omega = [0, 0, 0]; this.fires.fill(0); this.readings([0, 0, 0]); this.speed = this.ias = this.mach = this.q̄ = 0;
    this.shake = 0; for (const s of this.shafts) s.omega = 0; for (const m of this.motors) { m.running = false; m.power = 0; } for (const k of this.supplies) k.out = 0; for (const h of this.hooks) this.unhook(h);
  }

  /**
   * What stands does not slide: it gives a little, like the rubber or the metal it stands on, and is pushed back for as long as the push is less than the grip.
   * Without this, friction that fades with the speed would let anything creep on a slope or in a wind. As stiff sideways as it is upright, which is an estimate.
   * From SLIDES m/s on it is moving, and the friction of moving is all there is.
   */
  private stick(c: ContactState, va: number, vs: number, alongMost: number, acrossMost: number, sp: number, dt: number): [number, number] {
    const z = c.lean, k = c.part.k; if (sp > SLIDES) { z[0] = z[1] = 0; return [0, 0]; }
    z[0] = clamp(z[0] + va * dt, -alongMost / k, alongMost / k);
    // a wheel that rolls lays down fresh rubber all the time, and forgets in about its own length of contact
    z[1] = clamp(z[1] * (c.part.roll !== undefined ? Math.max(0, 1 - Math.abs(va) * dt / 0.3) : 1) + vs * dt, -acrossMost / k, acrossMost / k); return [-k * z[0], -k * z[1]];
  }
  private touch(dt: number, F: V3, T: V3, env: Surroundings) {
    this.touching = false;
    const floor = env.ground.height(this.pos[0], this.pos[2]);
    const round = env.platforms.filter((p) => p.near(this.pos, this.reach));
    if (this.pos[1] - floor > this.reach + 30 && !round.length) { for (const c of this.contacts) { c.force = 0; c.wheel *= 1 - dt * 0.3; } return; }
    const under = env.ground.firm(this.pos[0], this.pos[2]);
    this.dig(dt, env, round); if (this.wrecked) return;
    for (const c of this.contacts) {
      const p = c.part; c.force = 0;
      if (this.dead[this.index[p.id]] || (p.out && this.act[this.actIndex[p.out]] < 0.95)) { c.lean = [0, 0]; continue; }
      const P = this.place(p.at), v = this.motion(p.at); let meets = null; for (const k of round) if ((meets = k.meet(P, v, c.face))) break; c.face = meets && meets.face;
      const h = meets ? P[1] : env.ground.height(P[0], P[2]), pen = meets ? meets.deep : h - P[1], firm = meets ? 1 : under, soft = Math.min(1, (1 - firm) / 0.4); // a runway has nothing to plough
      if (pen <= 0) { c.wheel *= 1 - dt * 0.3; c.lean = [0, 0]; continue; }
      const e = 1.5, nx = (env.ground.height(P[0] - e, P[2]) - env.ground.height(P[0] + e, P[2])) / (2 * e), nz = (env.ground.height(P[0], P[2] - e) - env.ground.height(P[0], P[2] + e)) / (2 * e);
      const N = meets ? meets.normal : unit([nx, 1, nz]), w = meets ? sub(v, meets.vel) : v, vn = dot(w, N), wall = !!meets && N[1] < 0.5;
      const slide = sub(w, mul(N, vn)), sp = len(slide), grip = p.roll ?? p.grip * (c.torn ? 1 + (PLOUGH - 1) * soft : 1);
      if (vn < 0 && this.crushed + this.behind(p.at, N, -vn, sp, grip) > this.plan.takes) return this.wreck(env, [P[0], h, P[2]]);
      // what scrapes is sheet and frames: it crushes and stays crushed, and does not throw the machine back up as a sprung wheel does
      const back = p.roll === undefined && vn > 0 ? Math.max(0.1, 1 - vn / 0.3) : 1;
      // run into the side of something it goes in no further than it crushes, where on the ground it would slide off
      const Fn = wall && p.roll === undefined ? back * Math.min(p.k * pen + p.k * 4 * Math.max(0, pen - p.travel), CRUSH * this.mass / (2 * this.reach))
        : back * clamp(p.k * Math.min(pen, p.travel * 1.6) + (pen > p.travel ? p.k * 4 * (Math.min(pen, p.travel * 3) - p.travel) : 0) - p.c * vn, 0, (p.limit ?? 4e5) * 3);
      c.force = Fn; this.touching = true;
      if (p.limit && Fn > p.limit) c.torn = true, this.crushed += Fn * (Math.max(0, -vn) + grip * sp) * dt / this.mass;
      let push: V3 = mul(N, Fn);
      if (p.roll !== undefined) {
        const steer = p.steer ? this.act[this.actIndex[p.steer.on]] * p.steer.angle : 0;
        c.angle = steer;
        let ahead = toWorld(this.R, [Math.cos(steer), 0, Math.sin(steer)]); ahead = unit(sub(ahead, mul(N, dot(ahead, N))));
        // the pin finds its hole within about 10 degrees of straight, and stays in until it is let go
        if (p.pinned) c.held = this.act[this.actIndex[p.pinned.on]] > p.pinned.beyond && (c.held || (len(slide) > 0.5 && dot(unit(slide), ahead) > 0.985));
        if (p.castor && !c.held && len(slide) > 0.5) ahead = unit(slide);
        const across = cross(ahead, N), va = dot(slide, ahead), vs = dot(slide, across);
        const most = p.grip * Fn;
        const drag = Fn * (p.roll + (1 - firm) * 0.05), stop = p.brake ? Fn * p.brake.grip * Math.max(0, this.act[this.actIndex[p.brake.on]]) : 0, sticks = this.stick(c, va, vs, drag + stop, most, sp, dt);
        let along = clamp(-drag * clamp(va / 0.3, -1, 1) - stop * clamp(va / 0.4, -1, 1) + sticks[0], -drag - stop, drag + stop);
        if (p.drive) {
          // a slipping clutch between shaft and wheel
          const s = this.shaft(p.drive.shaft), slip = s.omega / p.drive.gear - va / p.drive.radius, tq = clamp(slip * 260, -900, 900) * clamp(s.omega / 90 - 0.9, 0, 1);
          along += tq / p.drive.radius; s.load += tq / p.drive.gear;
        }
        const sideways = clamp(-most * clamp(vs / Math.max(0.35, 0.09 * Math.abs(va)), -1, 1) + sticks[1], -most, most);
        const total = Math.hypot(along, sideways), k = total > most ? most / total : 1;
        push = add(push, add(mul(ahead, along * k), mul(across, sideways * k)));
        c.wheel = va;
      } else {
        let ahead = toWorld(this.R, [1, 0, 0]); if (Math.abs(dot(ahead, N)) > 0.9) ahead = toWorld(this.R, [0, 1, 0]); ahead = unit(sub(ahead, mul(N, dot(ahead, N))));
        const across = cross(ahead, N), most = grip * Fn, sticks = this.stick(c, dot(slide, ahead), dot(slide, across), most, most, sp, dt), f = add(mul(slide, -most / Math.max(sp, 0.4)), add(mul(ahead, sticks[0]), mul(across, sticks[1]))), size = len(f);
        push = add(push, size > most ? mul(f, most / size) : f);
        if (Fn > 4000 && sp > 4) env.events.push({ type: 'scrape', who: this, pos: P, force: Fn });
      }
      const b = toBody(this.R, push); this.push(F, T, p.at, b[0], b[1], b[2]);
      if (p.limit && Fn > p.limit) for (const id of p.breaks ?? []) this.hurt(this.index[id], (Fn / p.limit - 0.8) * 60, env);
    }
  }

  /** the end of a hook, in the plan's axes */
  tip(h: HookState): V3 { const p = h.part; return [p.at[0] - p.length * Math.cos(h.angle), p.at[1] - p.length * Math.sin(h.angle), p.at[2]]; }
  private unhook(h: HookState) { h.held?.drop(); h.held = h.on = null; h.force = 0; }
  /** Swing a hook, find out whether it has met a cable, and be pulled by the one it has. */
  private haul(h: HookState, dt: number, F: V3, T: V3, env: Surroundings) {
    const p = h.part, i = this.index[p.id], [up, down] = p.swing; if (this.gone[i]) { if (h.held) this.unhook(h); return; }
    if (this.act[this.actIndex[p.on]] < 0.5) { this.unhook(h); h.was.clear(); h.rate = 0; h.angle = Math.max(up, h.angle - dt); return; }
    if (h.held) {
      const at = this.tip(h), on = h.on!, pull = toWorld(on.R, h.held.haul(on.local(this.place(at)), dt)), b = toBody(this.R, pull); h.force = len(pull);
      if (h.held.broken) { env.events.push({ type: 'snap', who: this, pos: this.place(at), cable: h.held.plan.id }); this.unhook(h); return; }
      this.push(F, T, at, b[0], b[1], b[2]);
      // the arm swings freely, so it comes to lie along the pull
      if (h.force > 200) h.angle += (clamp(Math.atan2(-b[1], -b[0]), up, down) - h.angle) * Math.min(1, dt * 30); h.rate = 0;
      if (h.force > 1.5 * p.limit * this.tough[i]) { this.unhook(h); this.lose(i, env); }
      return;
    }
    const L = p.length, weight = p.mass ?? 1;
    h.rate += (p.press + weight * G * L / 2 * Math.cos(h.angle) - p.damp * h.rate) / (weight * L * L / 3) * dt; h.angle += h.rate * dt;
    if (h.angle > down) { h.angle = down; h.rate = Math.min(0, h.rate); } if (h.angle < up) { h.angle = up; h.rate = Math.max(0, h.rate); }
    const at = this.tip(h), P = this.place(at), v = this.motion(at), near = env.platforms.filter((k) => k.near(P, 5)); let deep = near.length ? 0 : env.ground.height(P[0], P[2]) - P[1], vn = v[1]; h.face = h.face && near.includes(h.face.on) ? h.face : null; let met = null;
    for (const k of near) if ((met = k.meet(P, v, h.face))) { deep = met.normal[1] > 0.5 ? met.deep : 0; vn = dot(sub(v, met.vel), met.normal); break; } h.face = met && met.face;
    if (deep > 0) { const arm = L * Math.max(0.2, Math.cos(h.angle)), closing = h.rate * arm - vn; h.angle = Math.max(up, h.angle - deep / arm); if (closing > 0) h.rate = (vn - p.bounce * closing) / arm; }
    for (const k of near) {
      const q = k.local(this.place(this.tip(h))), was = h.was.get(k); h.was.set(k, q); if (!was) continue;
      for (const c of k.cables) {
        if (!c.free) continue; const { a, b } = c.plan, s = sub(b, a), n: V3 = [s[2], 0, -s[0]], from = dot(sub(was, a), n), to = dot(sub(q, a), n); if (from * to > 0 || from === to) continue;
        // passed it: below it, between its ends, and going nose first, since a hook is open to the front only
        const f = from / (from - to), x = add(was, mul(sub(q, was), f)), along = dot(sub(x, a), s) / dot(s, s), high = a[1] + s[1] * along, rel = sub(v, k.motion(q)), fast = rel[0] * this.R[0] + rel[1] * this.R[3] + rel[2] * this.R[6];
        if (along < 0.02 || along > 0.98 || x[1] > high || x[1] < high - 1 || fast < 2) continue;
        c.take(q, this.mass, p.limit); h.held = c; h.on = k; env.events.push({ type: 'catch', who: this, pos: this.place(at), cable: c.plan.id, fast }); return;
      }
    }
    for (const k of h.was.keys()) if (!near.includes(k)) h.was.delete(k);
  }

  /** A launcher that has lost what works it, or the box its rounds come from. */
  jammed(l: LauncherState) { const p = l.part; return (p.box !== undefined && !!this.dead[this.index[p.box]]) || !!p.by?.some((id) => !this.has(id)); }
  private launch(dt: number, F: V3, T: V3, env: Surroundings) {
    for (const l of this.launchers) {
      l.wait = Math.max(l.wait - dt, -dt);
      const p = l.part;
      if (this.brainless || this.inputs[p.trigger] < 0.5 || this.dead[this.index[p.id]] || this.stores[p.store] < 1 || this.jammed(l)) continue;
      while (l.wait <= 0 && this.stores[p.store] >= 1) {
        l.wait += 1 / p.rate; this.stores[p.store]--; l.count++;
        const a = env.random() * Math.PI * 2, r = p.scatter * Math.sqrt(-2 * Math.log(1 - env.random() * 0.999));
        const dir = unit(add(p.dir, [0, r * Math.sin(a), r * Math.cos(a)]));
        const round = p.belt[l.count % p.belt.length], speed = round.speed ?? p.speed;
        env.shots.push({ from: this, launcher: p, round, pos: this.place(p.at), vel: add(this.motion(p.at), mul(toWorld(this.R, dir), speed)) });
        const kick = -round.mass * speed * 1.4 / Math.max(dt, 1e-4);
        this.push(F, T, p.at, p.dir[0] * kick, p.dir[1] * kick, p.dir[2] * kick);
      }
    }
  }

  private static quiet: Surroundings = { ground: { height: () => -1e9, firm: () => 1 }, wind: () => [0, 0, 0], random: () => 0, shots: [], events: [], platforms: [] };
  /** Lift in g with the flow meeting it at this angle and speed, found by trying it. */
  lift(alpha: number, speed: number) { return this.blow(alpha, speed)[0] / (this.mass * G); }
  /** The angle to the flow at which its lift carries its weight at this speed, radians: for starting one off in steady flight. Ask a spare one, because it moves the flow about. */
  bearing(speed: number) { let low = -0.1, high = 0.3; for (let i = 0; i < 12; i++) { const a = (low + high) / 2; if (this.lift(a, speed) < 1) low = a; else high = a; } return (low + high) / 2; }
  /** Held still in a stream of air, as in a wind tunnel: lift and drag in N, without motors or rotors. */
  blow(alpha: number, speed: number): [number, number] {
    airAt(this.pos[1], this.air); this.vb = [speed * Math.cos(alpha), -speed * Math.sin(alpha), 0]; this.speed = speed; this.mach = speed / this.air.a;
    let F: V3 = [0, 0, 0];
    for (let i = 0; i < 90; i++) { F = [0, 0, 0]; this.bodies(F, [0, 0, 0], false); this.flow(1 / 240, F, [0, 0, 0], Machine.quiet); }
    return [F[1] * Math.cos(alpha) - F[0] * Math.sin(alpha), -F[0] * Math.cos(alpha) - F[1] * Math.sin(alpha)];
  }

  /** Angular acceleration per unit of an input at the present flow, found by trying it. For whoever holds the controls. */
  feel(input: string, axis: 0 | 1 | 2): number {
    matFrom(this.q, this.R); airAt(this.pos[1], this.air); this.vb = toBody(this.R, this.vel); this.readings([0, 0, 0]);
    const keep = [...this.act], g = this.foils.map((f) => [f.gamma, f.attached, f.wake.mean]), out: number[] = [];
    for (const s of [-0.3, 0.3]) {
      this.plan.actuators.forEach((a, i) => { if (a.input === input) this.act[i] = s; });
      let T: V3 = [0, 0, 0];
      for (let i = 0; i < 60; i++) { T = [0, 0, 0]; this.flow(1 / 240, [0, 0, 0], T, Machine.quiet); }
      out.push(this.inv[axis * 4] * T[axis]);
      keep.forEach((k, i) => { this.act[i] = k; }); this.foils.forEach((f, i) => { [f.gamma, f.attached, f.wake.mean] = g[i]; });
    }
    return (out[1] - out[0]) / 0.6;
  }
}

const wrap = (a: number) => (a > Math.PI ? a - 2 * Math.PI : a < -Math.PI ? a + 2 * Math.PI : a);
let CL = 0, CD = 0, CM = 0;

const USUAL: [number, number] = [0.12, 0.6];
/**
 * What a hinged part still does once the flow has let go, per radian of shift in zero lift angle: it is a strip of plate at an angle of its own, 2.3 as for the
 * whole plate times its share of the chord. A hinge that shifts the zero lift angle by 0.58 of its travel takes up 0.4 of the chord, so 2.3 * 0.4 / 0.58.
 */
const HINGED = 1.6;
/** What a stream pushes a plate with, square to it, as a share of its pressure and area, from the sine of the angle between them and the push when square on. */
const plate = (sn: number, broad: number) => { const a = 0.56 + 0.43 * (broad - 1.32); return broad * sn / (a + (1 - a) * Math.abs(sn)); };
/**
 * What foils of one sheet do to each other once the flow has let go. All three are held against foils turned on NACA's spinning balance (TN 633, tables I and II: 30 to 70 degrees,
 * turning at a quarter to three quarters of the span speed), which is how well they are known: checks/spin.ts.
 * SHARED: the dead air behind is one space, so about half of the push, the suction on the back, is the same all along it, whatever angle each piece meets the stream at. Taking every piece
 * by itself resists a roll twice as much as the real thing. LEADS: the middle of the push lies towards the end that goes first, as it does towards the front edge, by this share of the
 * length over 12 for each radian. And dead air that turns with the foil is thrown out along it, which needs no figure: it lowers the pressure by what a turning column of air does.
 */
const SHARED = 0.5, LEADS = 0.84;
/** How much of the flow stays attached once things have settled, 0 to 1. */
function settled(s: Section, alpha: number, M: number, shift: number, gain: number) {
  const [from, loss] = s.stallMach ?? USUAL, e = alpha - s.zero + shift, thin = M > from ? Math.max(0.3, 1 - loss * Math.min(M - from, 0.6)) : 1;
  const most = e > 0 ? (s.stall + Math.max(-0.05, gain)) * thin : (s.stallNeg + Math.max(-0.05, -gain)) * thin;
  const x = (Math.abs(e) - most) / s.soft;
  return x > 30 ? 0 : x < -30 ? 1 : 1 / (1 + Math.exp(x));
}
/**
 * Lift, drag and moment of a section, blended between attached flow and a plate. Results in CL, CD, CM.
 * Flow that has let go can only push square to the surface, hardly along it: a NACA 0012 measured right round has under 0.07 of it along the chord (Sandia SAND80-2114, table 2).
 * A force along it would drive a flat spin for ever. `plate` is Hoerner's fit for flat plates, less round between walls, where that NACA 0012 has 1.08, 1.53 and 1.71 at 30, 45 and 60 degrees; `broad` is the push when square on, 2.06 between walls and 1.32 for one six times as long
 * as deep, as air slips round the ends. With that it gives the lift and drag of NACA 4412 foils of that length from 30 to 60 degrees within 0.06 (Ostowari and Naik, SERI, figure A.43).
 * `more` is what the rest of the sheet adds. The middle of the push moves back from about a third of the chord to 0.45 of it when square on, fitted to Sandia's figure 28.
 */
function coefficients(s: Section, alpha: number, M: number, shift: number, _gain: number, f: number, broad = 1.95, more = 0) {
  const m = Math.min(M, 0.78), pg = 1 / Math.sqrt(1 - m * m), sn = Math.sin(alpha), cs = Math.cos(alpha);
  const past = M - (s.mach - s.machLift * Math.abs(CL)); // last value is close enough
  let slope = s.slope * pg; if (past > 0.08) slope *= Math.max(0.45, 1 - 2.2 * (past - 0.08));
  const lin = slope * Math.sin(clamp(alpha - s.zero + shift, -1.2, 1.2)), push = plate(sn, broad) + more + HINGED * shift * cs, flat = push * cs;
  CL = f * lin + (1 - f) * flat;
  const wave = M - (s.mach - s.machLift * Math.abs(CL)), rise = wave > 0 ? Math.min(0.12, 14 * wave * wave * wave + 0.05 * wave) : 0;
  CD = s.cd0 + s.cdLift * CL * CL * f + rise + (1 - f) * (0.02 + push * sn);
  CM = s.cm * f * pg - (1 - f) * push * (0.045 + 0.155 * 2 * Math.abs(alpha) / Math.PI) - (wave > 0.03 ? Math.min(0.06, (wave - 0.03) * 0.5) * Math.sign(CL) : 0);
}
