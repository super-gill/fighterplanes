/** Getting out of a dive with the least height lost. */
import { type V3, add, clamp, cross, dot, mul, sub, unit } from '../sim/math';
import type { Machine } from '../sim/machine';
import { G } from '../sim/air';
import type { Know } from './know';

/** s between two looks at the path, how long it is followed, how long what he is doing now goes on, and how long a pull then takes to build */
const DT = 0.4, LONG = 12, LAG = 0.5, BUILDS = 0.8;
/** share of the full rate of roll he gets on the way: the stick is eased in and out */
const EASED = 0.8;
/**
 * A pilot can roll until the lift points up and pull, or pull at once whichever way the lift points, or anything in between. Slow, rolling first is best. Very
 * fast the ailerons hardly answer, and in a steep dive any pull leads out of it, so there it is best to pull at once, even on the back. Each amount of roll is
 * flown in the head, pulling more the nearer the lift is to where it is going, as the hands do, until he is level.
 * `lose` is the height the best of them takes, m, and `aim` where to put the nose for it.
 */
export function pullout(m: Machine, k: Know, most: number): { lose: number; aim: V3 } {
  const V = Math.max(m.speed, 25), f = unit(m.vel), up: V3 = [m.R[1], m.R[4], m.R[7]], l = unit(sub(up, mul(f, dot(up, f)))), s = cross(f, l);
  const rate = EASED * Math.max(k.rolls(m.ias), 0.05), load = Math.max(1.2, Math.min(most, 0.85 * (m.ias / k.slow) ** 2)), g = G * DT / V; let lose = 1e9, aim = f;
  for (let i = -5; i <= 6; i++) {
    // `c` is the height of the path, `u` that of the lift and `a` that of the side, all as directions: nothing else matters for the height that is lost
    const all = i * Math.PI / 6; let left = Math.abs(all), c = f[1], u = l[1], a = s[1] * Math.sign(all), h = 0;
    for (let t = 0; t < LONG && c < 0 && h < lose; t += DT) {
      const late = t < LAG, by = late ? 0 : Math.min(left, rate * DT), x = Math.cos(by), y = Math.sin(by), u1 = u * x + a * y; a = a * x - u * y; u = u1; left -= by;
      const pull = late ? m.load[1] : load * Math.max(0, Math.cos(left)) ** 3 * Math.min(1, (t - LAG + DT) / BUILDS), turn = (pull - u) * g, p = Math.cos(turn), q = Math.sin(turn), c1 = c * p + u * q; u = u * p - c * q; c = c1; h -= c * V * DT;
    }
    if (c < 0) h += 1e4 * -c; // not out of it in that time
    if (h < lose) { lose = h; const to = add(mul(l, Math.cos(all)), mul(s, Math.sin(all))), t = clamp(Math.atan2(-f[1], to[1]) + 0.15, 0, 1); aim = unit(add(mul(f, Math.cos(t)), mul(to, Math.sin(t)))); }
  }
  return { lose, aim };
}
