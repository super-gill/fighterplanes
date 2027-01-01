/**
 * The test range: how fast this aircraft climbs, turns and rolls as it is being flown, and the best of each so far, so that aircraft can be compared.
 * Everything is read off the machine's own movement. Only what is flown near the starting height counts, because all three change with height.
 */
import { clamp } from '../sim/math';
import type { Machine } from '../sim/machine';
import { Replay } from '../sim/replay';
import { RHO0, airAt } from '../sim/air';

export const HEIGHTS = [1000, 2000, 4000, 6000, 8000, 10000] as const;
/** Starting speeds to choose from at a height: km/h indicated, as on the dial, and m/s true. None so fast that it would start in the shock of a dive, or past `most`, the speed it must not exceed there. */
export function speeds(high: number, most = Infinity) {
  const air = airAt(high, { rho: 0, p: 0, T: 0, a: 0 });
  return [250, 300, 400, 500, 600, 700].map((ias) => ({ ias, fast: ias / 3.6 * Math.sqrt(RHO0 / air.rho) })).filter((k) => k.fast < 0.75 * air.a && k.ias <= most);
}
/** m either side of the starting height; s a climb has to be kept up; m of energy a full circle may cost; s a roll has to be kept up */
const BAND = 500, CLIMB = 10, COST = 30, ROLL = 0.5;
/** `at`: km/h indicated when it was done */
export interface Best { /** m/s */ climb?: { is: number; at: number }; /** s for a full circle */ turn?: { is: number; at: number }; /** degrees a second */ roll?: { is: number; at: number } }
export interface Table { heads: string[]; now: string[]; best: { row: string[]; mine: boolean }[]; last: string; rules: string[] }

interface Look { t: number; /** height, with the speed counted as height, m */ e: number; /** radians turned and rolled since the start */ turned: number; rolled: number; ias: number }
export class Range {
  private looks: Look[] = []; private t = 0; private way = 0; private turned = 0; private rolled = 0; private circle = { is: 0, lost: 0, till: -1, from: 0 }; private made: Table | null = null; private due = 0; private miles = false;
  /** `all`: the bests at this height, by aircraft; they outlive one flight */
  constructor(readonly m: Machine, readonly name: string, readonly high: number, readonly all: Map<string, Best>) { this.way = Math.atan2(m.vel[2], m.vel[0]); }
  get inside() { return Math.abs(this.m.pos[1] - this.high) <= BAND; }
  /** Take a look after the machine has moved on by `dt` seconds. */
  step(dt: number) {
    const m = this.m, way = Math.atan2(m.vel[2], m.vel[0]), by = Math.atan2(Math.sin(way - this.way), Math.cos(way - this.way)), l = this.looks; this.t += dt; this.way = way;
    // looping is not turning, a tumble is not a roll, and nothing counts outside the band
    if (!this.inside || m.touching) { l.length = 0; return; }
    if (Math.abs(m.vel[1]) > 0.7 * m.speed) this.turned = 0; else this.turned = by * this.turned < 0 && Math.abs(by) > 0.02 * dt ? by : this.turned + by;
    this.rolled += Math.abs(m.alpha) < 0.2 ? m.omega[0] * dt : 0;
    const now: Look = { t: this.t, e: Replay.energy(m.pos[1], m.speed), turned: this.turned, rolled: this.rolled, ias: m.ias * 3.6 }; l.push(now); while (l[0].t < this.t - 90) l.shift();
    const best = this.all.get(this.name) ?? {}, ago = (s: number) => { const k = l.length - 1 - Math.round(s / dt); return k >= 0 ? l[k] : undefined; };
    const c = ago(CLIMB), r = ago(ROLL); if (c) { const is = (now.e - c.e) / CLIMB; if (is > (best.climb?.is ?? 0)) best.climb = { is, at: now.ias }; }
    if (r) { const is = Math.abs(now.rolled - r.rolled) / ROLL * 57.2958; if (is > (best.roll?.is ?? 5)) best.roll = { is, at: now.ias }; }
    if (Math.abs(this.turned) > 2 * Math.PI) {
      // the last full circle, looking back from here
      let k = l.length - 1; while (k > 0 && Math.abs(this.turned - l[k].turned) < 2 * Math.PI) k--;
      const from = l[k]; if (Math.abs(this.turned - from.turned) >= 2 * Math.PI && from.turned * this.turned >= 0) { const is = this.t - from.t, lost = from.e - now.e; this.circle = { is, lost, till: this.t + 8, from: from.t }; if (lost <= COST && is < (best.turn?.is ?? 1e9)) best.turn = { is, at: now.ias }; }
    }
    if (best.climb || best.turn || best.roll) this.all.set(this.name, best);
  }
  /** What to show. Made four times a second: figures that change faster cannot be read. */
  table(miles: boolean): Table {
    if (this.made && this.t < this.due && miles === this.miles) return this.made; this.due = this.t + 0.25; this.miles = miles;
    const l = this.looks, now = l[l.length - 1], was = l[Math.max(0, l.length - 1 - 60)], s = now && now.t - was.t, m = this.m;
    const climb = (v: number) => miles ? `${(v * 196.85).toFixed(0)} ft/min` : `${v.toFixed(1)} m/s`, speed = (k: number) => miles ? `${(k / 1.609).toFixed(0)} mph` : `${k.toFixed(0)} km/h`, height = (h: number) => miles ? `${(h * 3.281).toFixed(0)} ft` : `${h.toFixed(0)} m`;
    const rate = s ? Math.abs(now.turned - was.turned) / s : 0, circle = this.circle, names = [this.name, ...[...this.all.keys()].filter((n) => n !== this.name)];
    return this.made = {
      heads: ['Climb', 'Full circle', 'Roll'],
      now: [s ? climb((now.e - was.e) / s) : '-', rate > 0.05 ? `${(2 * Math.PI / rate).toFixed(1)} s` : '-', `${Math.abs(clamp(m.omega[0] * 57.2958, -999, 999)).toFixed(0)}°/s`],
      best: names.map((n) => { const b = this.all.get(n); return { mine: n === this.name, row: [n, b?.climb ? climb(b.climb.is) : '-', b?.turn ? `${b.turn.is.toFixed(1)} s` : '-', b?.roll ? `${b.roll.is.toFixed(0)}°/s at ${speed(b.roll.at)}` : '-'] }; }),
      last: !this.inside ? `Too far from ${height(this.high)}: nothing counts here` : this.t < circle.till ? circle.lost > COST ? `Last circle ${circle.is.toFixed(1)} s, but it cost ${height(circle.lost)}, so it does not count` : `Last circle ${circle.is.toFixed(1)} s` : '',
      rules: [`Best so far, within ${height(BAND)} of ${height(this.high)}`, `Climb: over ${CLIMB} s, speed gained counts as height`, `Circle: may cost ${height(COST)} of height or speed`],
    };
  }
}
