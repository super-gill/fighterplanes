/**
 * An AI pilot. It gets no favours: it picks a point to aim at, a throttle and a trigger, and the same instructor flies it there.
 * With the enemy near its nose it aims and shoots. Otherwise it thinks a few seconds ahead (`foresee`) with what it knows of both machines (`know`).
 */
import { type V3, add, clamp, dot, len, mul, sub, unit, cross } from '../sim/math';
import { Machine } from '../sim/machine';
import type { World } from '../sim/world';
import { Instructor, nose } from './instructor';
import { failing, type Lost } from '../sim/fate';
import { know, layer, type Know } from './know';
import { pullout } from './pullout';
import { comeback, foresee, gains, leaves, slope, weigh, type Way } from './foresee';

const idle = { pitch: 0, roll: 0, yaw: 0 };
/** Where to point so that a round and the target arrive together. */
export function lead(me: Machine, him: Machine, speed: number): V3 {
  const rel = sub(him.pos, me.pos), v = sub(him.vel, me.vel); let t = len(rel) / speed;
  for (let i = 0; i < 3; i++) t = len(add(rel, mul(v, t))) / (speed * (1 - 0.12 * Math.min(t, 2)));
  return unit([rel[0] + v[0] * t, rel[1] + v[1] * t + 4.9 * t * t, rel[2] + v[2] * t]);
}
export class Pilot {
  readonly hands: Instructor; private bold: number; private saving = false;
  target: Pilot | null = null;
  mood: 'hunt' | 'break' | 'climb' | 'pull up' | 'home' | 'unaware' = 'hunt';
  /** m within which he first sees an enemy, for somebody who is to be surprised: until then, or until rounds go past him, he flies straight on as he was. Once awake it stays Infinity */
  sees = Infinity; private cruise = 0;
  /** what he has settled on, or nothing: then he just points at the enemy and pulls, whatever that costs */
  course: Way | null = null; private mine: Know; /** the heights he has learned about: only the low one, unless he starts high up; then both, so that nothing has to be learned in mid fight */ private readonly aloft: boolean;
  /** what he has wrong about the enemy's energy, m; whether he has stopped thinking; and until when. Both come with less skill */
  private misread = 0; private rash = false; private mind = 0; private nerve = 1; // `nerve`: how much of the room he needs he waits for before he turns back
  /** when he fights in passes (`pass`): on his way out until then at the latest, 0 if not; and staying to fight until then */
  private out = 0; private stay = 0;
  /** whether he goes after somebody he will not catch; and, if he knows better, until when he keeps above him at the latest (`above`) */
  private lured = true; private up = 0;
  /** the load he would pull now if there were no reason to spare the speed */
  private most = 6;
  private think = 0; private until = 0; private aim: V3; private way: V3 = [0, 0, 0]; private clock = 0; private burst = 0; private wobble: V3 = [0, 0, 0]; private seed: number;
  /** skill 0 to 1 */
  constructor(readonly m: Machine, readonly side: number, public skill = 0.6) {
    this.hands = new Instructor(m); this.mine = know(m.plan); this.aloft = layer(m.pos[1]) !== layer(0); if (this.aloft) this.mine = know(m.plan, layer(m.pos[1])); this.hands.gMost = this.bold = 5.5 + 2 * skill; this.hands.edge = 0.8 + 0.12 * skill; this.aim = nose(m); this.seed = (Math.abs(m.pos[0] * 13 + m.pos[2] * 7) % 100) / 10;
  }
  get alive() { return !this.m.brainless && this.m.awake; }
  /** s that somebody has been behind him unseen. A beginner looks ahead at what he is chasing; an old hand keeps turning his head */
  private blind = 0; private looked = 0;
  /** why he jumped, if he did */
  left: Lost | '' = ''; private dread = 0;

  fly(dt: number, w: World, everyone: Pilot[]) {
    const m = this.m; if (!this.alive) return;
    this.clock += dt; this.think -= dt;
    if (this.sees < Infinity && !this.wakes(w, everyone)) { this.stroll(dt); return; }
    if (this.think <= 0) { this.think = 0.35 - 0.2 * this.skill + 0.1 * w.random(); this.decide(w, everyone); }
    const i = m.inputs; let want = this.aim, b = m.body;
    // shut off what leaks, and get out a few seconds after there is nothing left to save
    i.cut = 1; const end = failing(m); this.dread = end ? this.dread + dt : 0; if (this.dread > 3) { this.left = end; m.abandon(); return; }
    if (b?.out) { this.hands.reset(); return; }
    const all = Math.min(this.bold, b ? b.holds + (this.bold - b.holds) * clamp((b.sight - 0.7) / 0.3, 0, 1) : this.bold) * Math.max(0.3, m.strong); this.hands.gMost = this.most = this.mood === 'home' ? Math.min(3, all) : all;
    // a hard pull while the eyes still have something in store, and back to what can be held before they run dry; nobody hauls round when there is nobody to fight
    // full power is rationed: rest the engine once its time is nearly up, until half of it is back
    const r = m.motors[0]?.ratings.find((k) => k.part.by === 'power'); if (r) this.saving = r.spent > r.part.for * (this.saving ? 0.5 : 0.95);
    i.throttle = this.saving ? 1 : 1.1; i.gear = 0; i.flaps = 0; i.guns = i.cannon = 0;
    if (m.motors[0] && m.motors[0].temp > m.motors[0].part.heat.limit - 5) i.throttle = 0.95;
    const t = this.target;
    if (this.mood === 'hunt' && t) {
      const gun = m.launchers[m.launchers.length - 1], d = len(sub(t.m.pos, m.pos)), pure = unit(sub(t.m.pos, m.pos));
      want = d < 900 && gun ? lead(m, t.m, gun.part.speed) : pure;
      // a poor shot, but only when there is something to shoot at: further off nobody waves the nose about
      const k = (1 - this.skill) * 0.035 * clamp((1000 - d) / 500, 0, 1); if (k) want = unit(add(want, mul([Math.sin(this.clock * 0.9 + this.seed), Math.sin(this.clock * 0.7 + 2 * this.seed), Math.sin(this.clock * 0.6 + 3 * this.seed)], k)));
      // do not hang on the airscrew chasing somebody uphill, and do not ram
      const slow = this.mine.slow; if (m.ias < slow * 1.75 && want[1] > 0.1) want = unit([want[0], 0.1 * (m.ias - slow * 1.2) / (slow * 0.55), want[2]]);
      const closing = dot(sub(m.vel, t.m.vel), pure);
      if (d < 90 + closing * 0.9 && closing > 20) want = unit(add(want, mul(unit(add(cross(pure, [0, 1, 0]), [0, 0.8, 0])), 0.5)));
      else if (d < 180 && closing > 0) i.throttle = clamp(0.9 - closing / 60, 0.3, 1);
      if (this.course) want = this.steer(this.course, want, t.m);
      // no faster downhill than it can still be rolled: ease off the power while there is time
      if (m.ias > this.mine.fast && m.vel[1] < -20) i.throttle = 0.3;
      const off = Math.acos(clamp(dot(nose(m), want), -1, 1));
      if (d < 420 && off < 0.012 + 4 / Math.max(d, 60)) this.burst = 0.35;
      if ((this.burst -= dt) > 0 && d < 500) i.guns = i.cannon = 1;
    } else want = this.way;
    if (this.mood === 'break') { const s = Math.sin(this.clock * 1.1 + this.seed); want = unit(add(this.way, [0, 0.25 * s, 0])); }
    // the ground comes first
    const alt = m.pos[1] - Math.max(w.ground.height(m.pos[0], m.pos[2]), w.ground.height(m.pos[0] + m.vel[0] * 4, m.pos[2] + m.vel[2] * 4));
    // and so does staying where the ailerons still work: past that a steep dive only ends one way
    const sink = -m.vel[1], wild = m.ias > this.mine.fast * 1.05 && sink > 0.35 * m.speed, out = wild || sink > 5 && alt < 110 + sink * 5 + m.speed ** 2 / 20 ? pullout(m, this.mine, Math.min(all, b?.holds ?? all) /* what he can still hold at the end of it */) : null, room = 110 + (out ? out.lose * 1.25 /* it gets faster on the way down */ : 0);
    if (alt < room || wild) {
      const f = unit([m.vel[0], 0, m.vel[2]]); this.hands.gMost = all; i.guns = i.cannon = 0; if (wild || sink > 60 && m.ias > 160) i.throttle = 0.3;
      want = out && sink > 0.1 * m.speed ? out.aim : unit([f[0], clamp((room - alt) / 200, 0.12, 0.8), f[2]]);
    }
    this.hands.fly(dt, want, idle);
  }

  /** Has he noticed anybody yet? */
  private wakes(w: World, all: Pilot[]) {
    const p = this.m.pos, near = all.some((q) => q.side !== this.side && q.alive && len(sub(q.m.pos, p)) < this.sees);
    if (!near && !w.rounds.some((r) => r.from !== this.m && len(sub(r.pos, p)) < 60)) return false;
    this.sees = Infinity; this.think = 0; return true;
  }
  /** Straight and level at the height and speed he had. */
  private stroll(dt: number) {
    const m = this.m, i = m.inputs; if (this.mood !== 'unaware') { this.mood = 'unaware'; this.cruise = m.speed; const l = Math.hypot(m.vel[0], m.vel[2]) || 1; this.way = [m.vel[0] / l, m.pos[1], m.vel[2] / l]; }
    i.throttle = clamp(0.7 + (this.cruise - m.speed) * 0.05, 0.3, 1); i.gear = i.flaps = i.guns = i.cannon = 0;
    this.hands.fly(dt, unit([this.way[0], clamp((this.way[1] - m.pos[1]) * 0.002 - m.vel[1] * 0.008, -0.1, 0.1), this.way[2]]), idle);
  }
  private decide(w: World, all: Pilot[]) {
    const m = this.m, f = nose(m); let best = 1e9, threat: Pilot | null = null, danger = 0;
    let pick: Pilot | null = null;
    for (const p of all) {
      if (p === this || p.side === this.side || !p.alive || p.m.pos[1] < -5) continue;
      const r = sub(p.m.pos, m.pos), d = len(r); if (d > 25000) continue;
      const u = mul(r, 1 / d); let cost = d * (1.6 - dot(f, u)); if (p === this.target) cost *= 0.7;
      for (const q of all) if (q !== this && q.side === this.side && q.target === p) cost *= 1.35;
      if (cost < best) { best = cost; pick = p; }
      const his = nose(p.m), facing = -dot(his, u);
      if (d < 750 && facing > 0.94 && dot(f, u) < 0.35) { const x = facing * (1 - d / 900); if (x > danger) { danger = x; threat = p; } }
    }
    this.target = pick; this.blind = threat ? this.blind + this.clock - this.looked : 0; this.looked = this.clock;
    if (threat && (threat === pick ? this.rash : this.blind > (1 - this.skill) * weigh.unseen) && this.clock > this.until - 0.5) {
      // break across his nose, down if slow
      const r = unit(sub(threat.m.pos, m.pos)), side = cross(f, [0, 1, 0]), s = dot(r, side) >= 0 ? 1 : -1;
      this.way = unit(add(add(mul(side, s), mul(f, -0.2)), [0, m.ias < 95 ? -0.35 : 0.1, 0])); this.mood = 'break'; this.until = this.clock + 1.2 + w.random() * 1.5; return;
    }
    if (this.clock < this.until) return;
    if (!pick) { this.mood = 'home'; const h = unit([f[0], 0, f[2]]); this.way = unit([h[0] - 0.4 * h[2], clamp((1500 - m.pos[1]) / 1500, -0.15, 0.15), h[2] + 0.4 * h[0]]); return; }
    if (m.ias < this.mine.slow * 1.35) { this.mood = 'climb'; const h = unit([f[0], 0, f[2]]); this.way = unit([h[0], -0.12, h[2]]); this.until = this.clock + 1.5; return; }
    this.mood = 'hunt'; this.ponder(w, pick.m);
  }
  /** Fly what was settled on: where to put the nose, and how hard to pull. The same turn that `foresee` flew in its head. */
  private steer(way: Way, to: V3, him: Machine): V3 {
    const m = this.m, f = unit(m.vel), k = this.mine, hands = this.hands;
    if (way.perch) { // steeply while there is speed for it, then as well as it climbs. Far above one who runs, level at speed instead: thin air is quicker, and that keeps up with him
      hands.gMost = Math.min(hands.gMost, way.hard * this.most); const d = len(sub(him.pos, m.pos)), back = d > weigh.turnback, go = back ? to : f, l = Math.hypot(go[0], go[2]) || 1;
      const a = clamp((m.ias - (back ? Math.max(k.climb, k.level * 0.95) : k.climb)) * 0.015, -0.05, 0.9); return [go[0] / l * Math.cos(a), Math.sin(a), go[2] / l * Math.cos(a)];
    }
    if (way.run) {
      hands.gMost = Math.min(hands.gMost, way.hard * this.most);
      const r = sub(m.pos, him.pos), h = Math.hypot(r[0], r[2]) || 1, l = Math.hypot(f[0], f[2]) || 1, x = f[0] / l + 0.8 * r[0] / h, z = f[2] / l + 0.8 * r[2] / h, n = Math.hypot(x, z) || 1;
      return unit([x / n, slope(m.ias, k, way.at), z / n]);
    }
    hands.gMost = Math.min(hands.gMost, way.hard ? way.hard * this.most : k.load(m.ias, 5));
    const c = dot(f, to), side = sub(to, mul(f, c)), a = len(side); if (c > 0 && a < 0.15) return to;
    const lift = way.high * (c < 0 ? 1 : Math.min(1, a / 0.4)), p = a > 0.06 ? add(mul(side, 1 / a), mul([-f[0] * f[1], 1 - f[1] * f[1], -f[2] * f[1]], lift)) : [m.R[1], m.R[4], m.R[7]] as V3, n = len(p) || 1, off = Math.min(1.1, Math.acos(clamp(c, -1, 1)));
    return unit(add(mul(f, Math.cos(off)), mul(p, Math.sin(off) / n)));
  }
  /** Close behind him, or nose to nose, there is only aiming. Otherwise think. A weak pilot sees less far, misjudges the other's energy, and now and then forgets to think at all. */
  private ponder(w: World, him: Machine) {
    const m = this.m, r = sub(him.pos, m.pos), d = len(r), ahead = dot(nose(m), r) / d;
    if (this.clock > this.mind) { this.mind = this.clock + 4 + 4 * w.random(); this.misread = (w.random() + w.random() - 1) * 500 * (1 - this.skill); this.nerve = 1 - 0.6 * (1 - this.skill) * w.random(); this.lured = w.random() < (0.85 - this.skill) * 3; this.rash = w.random() < (0.65 - this.skill) * 0.9; }
    if (!this.up && ((d < weigh.reach && ahead > Math.cos(weigh.front)) || !this.out && (this.rash || d > 5000 || ahead > 0.97 && -dot(nose(him), r) / d > 0.9))) { this.course = null; return; }
    const high = this.aloft ? layer(m.pos[1]) : undefined, his = know(him.plan, high); this.mine = know(m.plan, high); this.course = this.above(him, his, r, d, ahead) ?? this.pass(w, him, his, r, d, ahead) ??
      foresee(m, this.mine, him, his, this.misread, this.most, weigh.ahead * (0.5 + 0.5 * this.skill), w.ground.height(m.pos[0], m.pos[2]) + 100, this.course);
  }
  /**
   * Keeping the height. An enemy who runs as fast as we fly is not caught by diving after him, only followed down until the height is gone; and one who turns
   * better is not followed round either. A pilot who knows that goes back up and straight on, turns when there is room, and comes down again when the other
   * is well below and not looking. Null for everything else.
   */
  private above(him: Machine, his: Know, r: V3, d: number, ahead: number): Way | null {
    const m = this.m, tall = (x: Machine) => x.pos[1] + x.speed ** 2 / 19.6, more = tall(m) - tall(him) + this.misread, on = -dot(nose(him), r) / d, pressed = on > 0.7 && d < 700;
    // how far off he can be and still be got into range with something in hand; true speed is what closes the distance
    const reach = 300 + Math.max(0, more - 300) * gains(this.mine, his) * m.speed / Math.max(m.ias, 1);
    if (this.up) {
      if (more < 150 || pressed || this.clock > this.up + weigh.perch || (this.clock > this.up && -r[1] > weigh.stoop && on < 0.3 && d < reach * 0.9)) this.up = 0;
    } else if (!this.lured && more > 250 && !pressed) {
      const runs = ahead > 0.8 && on < 0 && d > 700 && d > reach * 1.1, turns = his.turn > this.mine.turn * 1.07 && d < 1200 && ahead < weigh.lost;
      if (runs || turns) this.up = this.clock + weigh.rest;
    }
    return this.up ? { run: false, high: 0, hard: 0.7, perch: true } : null;
  }
  /**
   * Fighting in passes, for a pilot whose machine is out-turned but better at speed: go straight on after the pass, and turn back only once there is room to
   * come round and meet him nose to nose. Until then there is nothing to be gained by turning. Null when it is time to turn and fight.
   */
  private pass(w: World, him: Machine, his: Know, r: V3, d: number, ahead: number): Way | null {
    const m = this.m, at = leaves(this.mine, his); if (!at) { this.out = 0; return null; }
    const on = -dot(nose(him), r) / d, behind = d < weigh.safe && on > 0.9, room = comeback(this.mine, m, this.most, him.speed) * this.nerve;
    if (this.out) {
      // room enough, or he has given up, or he is in range already and has to be fought off
      if (behind || d > room || this.clock > this.out || (d > weigh.idle && on < -0.2)) { this.out = 0; this.stay = this.clock + (behind ? 4 : 12); }
    } else if (this.clock > this.stay && !behind && ahead < weigh.gone && d < room * 0.8 && him.ias > his.slow * 1.5) this.out = this.clock + weigh.patience; // one who has run out of speed is worth staying for
    if (!this.out) return null;
    const low = m.pos[1] - w.ground.height(m.pos[0], m.pos[2]) < 700; return { run: true, high: 0, hard: 0.5, at: low ? Math.min(at, this.mine.level) : at };
  }
}
