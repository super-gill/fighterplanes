/**
 * Thinking a few seconds ahead, as a fighting pilot does: if I pull up now, or turn level, or let the nose drop, or just run, where are we both then,
 * who is pointing at whom, and who has the height and speed left to go on? Each way out is flown in the head with what is known of both machines
 * and the best one is taken. Whichever it is, both keep turning towards each other as they go, so the answer is good for longer than the first second. The idea is that of NASA's Adaptive Maneuvering Logic (Burgin, Fogel and Phelps, NASA CR-2582, 1975), which flew against
 * test pilots in the simulator at Langley; the ways out and the weights here are our own.
 *
 * Energy is not a rule of its own here. It is spent when that brings the guns to bear or saves the pilot, and kept when it does not.
 */
import { clamp } from '../sim/math';
import type { Machine } from '../sim/machine';
import { G } from '../sim/air';
import type { Know } from './know';

/**
 * A way out: `go` after him or `run` from him. `high` tips the turn over the top (above 0) or lets it fall (below), as a share of the pull that goes towards him.
 * `hard` is the share of the load the pilot will take; with 0 it is as much as costs no energy.
 */
export interface Way { run: boolean; /** when running: keep this speed, m/s indicated, rather than climb */ at?: number; high: number; hard: number; /** up and out of reach, and wait there above him */ perch?: boolean }
export const WAYS: readonly Way[] = [
  { run: false, high: 0, hard: 1 }, { run: false, high: 0.7, hard: 1 }, { run: false, high: 2, hard: 1 }, { run: false, high: -0.7, hard: 1 },
  { run: false, high: 0, hard: 0.6 }, { run: false, high: 0.7, hard: 0.6 }, { run: false, high: 2, hard: 0.6 }, { run: false, high: 0, hard: 0 }, { run: false, high: 0.7, hard: 0 }, { run: false, high: -0.7, hard: 0 }, { run: true, high: 0, hard: 0.5 },
];
const DT = 0.5;
export const weigh = { nose: 2.2, tail: 0.9, energy: 2, energyIn: 300, slow: 0.4, stiff: 1, shot: 2.8, shotAt: 2.1, near: 0.33, nearIn: 1200, late: 1.2, hold: 0.05, after: 0.9, ahead: 12, reach: 400, front: 0.65, patience: 120, safe: 700, gone: 0.35, idle: 1100, down: 0.25, perch: 40, rest: 6, stoop: 400, lost: 0.3, turnback: 1500, unseen: 5 };

/** somebody in the head: place, direction, speed, energy, and which way he pulls */
interface Ghost { x: number; y: number; z: number; dx: number; dy: number; dz: number; v: number; e: number; px: number; py: number; pz: number }
const me: Ghost = { x: 0, y: 0, z: 0, dx: 1, dy: 0, dz: 0, v: 0, e: 0, px: 0, py: 1, pz: 0 }, he: Ghost = { ...me };
/** One step at a load: lift bends the path, weight bends it down, and speed is what is left of the energy at that height. */
function move(a: Ghost, k: Know, load: number, lift: number, thin: number) {
  a.e += k.spare(a.v * thin, load) * DT;
  const g = G * DT / a.v, l = lift * g, w = a.dy * g; a.dx += a.px * l + a.dx * w; a.dy += a.py * l - g + a.dy * w; a.dz += a.pz * l + a.dz * w;
  const n = 1 / Math.sqrt(a.dx * a.dx + a.dy * a.dy + a.dz * a.dz); a.dx *= n; a.dy *= n; a.dz *= n;
  const s = a.px * a.dx + a.py * a.dy + a.pz * a.dz; a.px -= s * a.dx; a.py -= s * a.dy; a.pz -= s * a.dz; const r = 1 / (Math.sqrt(a.px * a.px + a.py * a.py + a.pz * a.pz) || 1); a.px *= r; a.py *= r; a.pz *= r;
  const d = a.v * DT; a.x += a.dx * d; a.y += a.dy * d; a.z += a.dz * d; a.v = Math.sqrt(Math.max(400, 2 * G * (a.e - a.y)));
}
function start(a: Ghost, m: Machine, extra = 0) {
  const v = Math.max(m.speed, 20); a.x = m.pos[0]; a.y = m.pos[1]; a.z = m.pos[2]; a.dx = m.vel[0] / v; a.dy = m.vel[1] / v; a.dz = m.vel[2] / v; a.v = v; a.e = a.y + v * v / (2 * G) + extra; a.px = m.R[1]; a.py = m.R[4]; a.pz = m.R[7];
}

/** the angle the path is held at while running: down to gain speed, then up at the speed that climbs best */
export const slope = (ias: number, k: Know, at?: number) => at ? clamp((ias - at) * 0.012, -weigh.down, 0.25) : clamp((ias - k.climb * 1.12) * 0.02, -0.35, 0.5);
/**
 * The speed to go straight on at after a pass, m/s indicated, or 0 for a pilot who should stay and turn. Pilots of heavy fighters were told not to turn with a
 * lighter one: make the pass, keep the speed, and come back when there is room. That needs a machine that turns worse, and has something over the other at speed.
 * The answer is the speed where it has the most, between as fast as it goes level and as fast as it can still be rolled in a dive.
 */
export function leaves(k: Know, his: Know) {
  if (his.turn < k.turn * 1.07) return 0; let at = 0, most = 1;
  for (let v = k.level; v < Math.min(k.fast, k.level * 1.35); v += 4) { const more = k.spare(v, 1) - his.spare(v, 1); if (more > most) { most = more; at = v; } }
  return at;
}
/**
 * How much distance a metre of height buys on somebody running away at full power: diving is faster than he is, but drag eats the height the sooner the faster it goes.
 * At the best speed for it a fighter gets about a metre for a metre, so 1,500 m of height does not catch a Spitfire that is 3 km ahead and knows it.
 */
export function gains(k: Know, his: Know) {
  let best = 0; for (let v = k.climb; v < k.fast; v += 5) if (v > his.level) { const s = k.spare(v, 1); if (s >= -0.5) return 99; best = Math.max(best, (v - his.level) / -s); } return best;
}
/** How far off he has to be for us to turn right round, at three quarters of the pull, and meet him nose to nose before he is in range */
export function comeback(k: Know, m: Machine, most: number, his: number) {
  const n = Math.max(1.5, Math.min(0.75 * most, 0.85 * (m.ias / k.slow) ** 2)), rate = G * Math.sqrt(n * n - 1) / Math.max(m.speed, 50); return weigh.safe + his * (Math.PI / rate + 1.2 / clamp(k.rolls(m.ias), 0.3, 2));
}

/** `misread` is what the pilot gets wrong about the other's energy, m; `most` the load he will pull; `ahead` how many seconds he thinks ahead */
export function foresee(m: Machine, k: Know, him: Machine, his: Know, misread: number, most: number, ahead: number, floor: number, now: Way | null): Way {
  const turns = clamp(k.rolls(m.ias), 0.3, 2), steps = Math.round(ahead / DT), thin = m.ias / Math.max(m.speed, 1), W = weigh, load0 = clamp(him.load[1], 0, 7); let best = WAYS[0], top = -1e9;
  for (const way of WAYS) {
    start(me, m); start(he, him, misread); let roll = 0, sum = 0, all = 0;
    for (let i = 0; i < steps; i++) {
      const t = (i + 0.5) * DT; let x = he.x - me.x, y = he.y - me.y, z = he.z - me.z, d = Math.sqrt(x * x + y * y + z * z) || 1;
      // he goes on as he is for a moment, and then comes after us as well as he can
      const mind = clamp(t / W.after - 0.3, 0, 1); let hers = load0;
      if (mind) {
        const s = -(x * he.dx + y * he.dy + z * he.dz), ax = -x - s * he.dx, ay = -y - s * he.dy, az = -z - s * he.dz, n = Math.sqrt(ax * ax + ay * ay + az * az) || 1, b = 0.7 * mind;
        he.px += (ax / n - he.px) * b; he.py += (ay / n - he.py) * b; he.pz += (az / n - he.pz) * b; const need = s > 0 ? clamp(n / d * he.v / G * 1.5 + 1, 1, 6) : 6; hers += (Math.min(need, 0.8 * (he.v * thin / his.slow) ** 2) - hers) * mind;
      }
      // and so do we, each time from where we have got to
      let load: number; const ux = me.px, uy = me.py, uz = me.pz;
      if (way.run) {
        const h = Math.sqrt(x * x + z * z) || 1, l = Math.sqrt(me.dx * me.dx + me.dz * me.dz) || 1, wx = me.dx / l - 0.8 * x / h, wz = me.dz / l - 0.8 * z / h, n = Math.sqrt(wx * wx + wz * wz) || 1, wy = slope(me.v * thin, k); x = wx / n; y = wy; z = wz / n;
        const s = x * me.dx + y * me.dy + z * me.dz, ax = x - s * me.dx, ay = y - s * me.dy, az = z - s * me.dz, a = Math.sqrt(ax * ax + ay * ay + az * az), q = a * me.v / G * 1.5; me.px = ax * q; me.py = ay * q + 1; me.pz = az * q; load = Math.min(Math.sqrt(me.px ** 2 + me.py ** 2 + me.pz ** 2), way.hard * most);
      } else {
        const s = x * me.dx + y * me.dy + z * me.dz, ax = x - s * me.dx, ay = y - s * me.dy, az = z - s * me.dz, a = Math.sqrt(ax * ax + ay * ay + az * az), q = s < 0 || a > 0.4 * d ? 1 : a / d / 0.4, lift = way.high * q, need = s < 0 ? 9 : a / d * me.v / G * 1.8 + 1;
        const r = a > 0.06 * d ? 1 / a : 0; if (r) { me.px = ax * r - me.dx * me.dy * lift; me.py = ay * r + (1 - me.dy * me.dy) * lift; me.pz = az * r - me.dz * me.dy * lift; }
        load = Math.min(need, way.hard ? way.hard * most : Math.min(most, k.load(me.v * thin, 5)));
      }
      { const n = 1 / (Math.sqrt(me.px ** 2 + me.py ** 2 + me.pz ** 2) || 1); me.px *= n; me.py *= n; me.pz *= n; }
      if (!i) roll = Math.acos(clamp(ux * me.px + uy * me.py + uz * me.pz, -1, 1)) / turns;
      load = Math.max(Math.min(load, 0.85 * (me.v * thin / k.slow) ** 2), 0.1);
      const turned = clamp((t + DT / 2 - roll) / DT, 0.2, 1); move(me, k, load, load * turned, thin); move(he, his, hers, hers, thin);
      x = he.x - me.x; y = he.y - me.y; z = he.z - me.z; d = Math.sqrt(x * x + y * y + z * z) || 1; const mine = (me.dx * x + me.dy * y + me.dz * z) / d, on = -(he.dx * x + he.dy * y + he.dz * z) / d;
      const close = 1 / (1 + (d / W.nearIn) ** 2), late = 0.2 + ((i + 1) / steps) ** W.late; let w = W.nose * mine * (0.3 + 0.7 * close) - W.tail * on * close - W.near * Math.min(d, 4000) / 1000 * (mine > 0 ? 1 : 0.4);
      if (d < 600) { if (mine > 0.97) w += W.shot; if (on > 0.97) w -= W.shotAt; } if (d < 50) w -= 1;
      const over = (me.e - he.e) / W.energyIn; w += W.energy * over / (1 + Math.abs(over)) - W.slow * clamp((k.slow * 1.6 - me.v * thin) / (k.slow * 0.5), 0, 1.5) - W.stiff * clamp((me.v * thin / k.fast - 1) * 6, 0, 1.5) - 6 * clamp((floor + 250 - me.y) / 250, 0, 2);
      sum += w * late; all += late;
    }
    const worth = sum / all + (way === now ? W.hold : 0); if (worth > top) { top = worth; best = way; }
  }
  return best;
}
