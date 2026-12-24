import { World, RATE } from '../src/sim/world';
import { Machine } from '../src/sim/machine';
import { attitude, clamp, mul, unit, type V3 } from '../src/sim/math';
import { Instructor } from '../src/pilot/instructor';
import type { Blueprint } from '../src/sim/parts';
export { RATE };
export const sky = { height: () => -1e6, firm: () => 1 };
const none = { pitch: 0, roll: 0, yaw: 0 };
export function rig(plan: Blueprint, alt: number, speed: number, throttle = 1.1) {
  const w = new World(sky), m = new Machine(plan, [0, alt, 0], attitude(0, 0.02), [speed, 0, 0]);
  m.body = null; // what the airframe can do, whoever would pass out doing it
  w.machines.push(m); m.inputs.throttle = throttle; m.shafts[0].omega = 0.95 * m.motors[0].part.rated / m.motors[0].part.gear;
  if (m.rotors[0]) m.rotors[0].pitch = 0.64; // as the game starts it: from flat blades the engine races and they overshoot into their own stall
  const pilot = new Instructor(m);
  /** hold constants so a figure belongs to one weight and height */
  let fuel = m.stores.fuel; const hold = () => { fuel = m.stores.fuel; }, j = m.motors[0]?.part.inject?.store, full = j ? m.stores[j] : 0;
  const run = (secs: number, aim: (t: number) => V3, each?: (t: number) => void, keys = none) => {
    for (let i = 0; i < secs * RATE; i++) { if (i % 4 === 0) pilot.fly(4 / RATE, aim(i / RATE), keys); w.step(); m.stores.fuel = fuel; if (j) m.stores[j] = full; m.motors[0].temp = 90; each?.(i / RATE); }
  };
  return { w, m, pilot, run, hold };
}
/** Top level speed in m/s at a height. */
export function levelSpeed(plan: Blueprint, alt: number, guess: number, throttle = 1.1) {
  const { m, run } = rig(plan, alt, guess, throttle);
  let trim = 0; // ease the nose to where height holds, gently, so that no speed is lost to hunting
  run(110, () => { trim = clamp(trim + ((alt - m.pos[1]) * 0.0006 - m.vel[1] * 0.006) * 4 / RATE, -0.2, 0.2); return unit([1, trim - m.vel[1] * 0.002, 0]); });
  return m.speed;
}
/** Best steady climb in m/s passing a height, trying a few speeds. */
export function climb(plan: Blueprint, alt: number, throttle = 1.1, speeds = [70, 75, 80, 86]) {
  let best = 0, at = 0;
  for (const ias of speeds) {
    const V = ias * Math.sqrt(1.225 / rho(alt)), { m, run } = rig(plan, alt - 650, V, throttle);
    let slope = 0.15, e0 = 0, n = 0, sum = 0;
    run(42, () => { slope = clamp(slope + ((m.speed - V) * 0.02) * 4 / RATE * 0.6, 0, 0.6); return unit([1, slope + (m.speed - V) * 0.03, 0]); },
      (t) => { if (t > 24) { const e = m.pos[1] + m.speed * m.speed / 19.6133; if (!n) e0 = e; n++; sum = (e - e0) / (n / RATE); } });
    if (sum > best) { best = sum; at = ias; }
  }
  return { rate: best, ias: at };
}
const rho = (h: number) => 1.225 * Math.pow(1 - h / 44331, 4.2559);
/** Quickest sustained level full circle, in seconds: find the bank where speed holds, over a range of speeds. */
export function turn(plan: Blueprint, alt: number, throttle = 1.1) {
  let best = 1e9, at = 0, g = 0;
  for (const V of [74, 80, 86, 92, 98, 104]) {
    was = V; const { m, run } = rig(plan, alt, V, throttle); let lead = 0.4, k = 0, gs = 0;
    // fly by load: bank for n, small corrections for height, and adjust n until speed stays put
    run(45, () => {
      lead = clamp(lead + ((m.speed - V) * 0.05 + (m.speed - was) * 0.25 * RATE / 4) * 4 / RATE, 0.05, 1.5); was = m.speed;
      const f: V3 = [m.vel[0], 0, m.vel[2]], l = Math.hypot(f[0], f[2]), fx = f[0] / l, fz = f[2] / l;
      return unit([fx * Math.cos(lead) - fz * Math.sin(lead), clamp((alt - m.pos[1]) * 0.01 - m.vel[1] * 0.05, -0.2, 0.2) + 0.02, fz * Math.cos(lead) + fx * Math.sin(lead)]);
    }, (t) => { if (t > 25) { k++; gs += m.load[1]; } head(m); });
    const w = (turned) / (45 - 25), T = 2 * Math.PI / w; turned = 0; 
    if (process.env.V) console.log('   turn V', V, 'g', (gs / k).toFixed(2), 'T', T.toFixed(1), 'v', m.speed.toFixed(1), 'alt', (m.pos[1] - alt).toFixed(0), 'a', (m.alpha * 57.3).toFixed(1));
    if (T < best && Math.abs(m.speed - V) < 3 && Math.abs(m.pos[1] - alt) < 60) { best = T; at = V; g = gs / k; }
  }
  return { time: best, speed: at, g };
}
let was = 0, turned = 0, ticks = 0, prev = 0;
function head(m: Machine) { const h = Math.atan2(m.vel[2], m.vel[0]); let d = h - prev; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; prev = h; ticks++; if (ticks > 45 * RATE) ticks = 1; if (ticks > 25 * RATE + 1) turned += d; }
/** Lowest indicated speed that holds height with power off, m/s. */
export function stall(plan: Blueprint, flaps = 0) {
  const { m, run, pilot } = rig(plan, 1000, 60, 0); pilot.edge = 1.0; m.inputs.flaps = flaps; m.inputs.gear = flaps;
  let low = 1e9;
  run(45, () => unit([1, clamp((1000 - m.pos[1]) * 0.02 - m.vel[1] * 0.05, -0.3, 0.5) + m.alpha, 0]), (t) => { if (t > 2 && m.load[1] > 0.97) low = Math.min(low, m.ias); });
  return low;
}
/** Rate of roll in rad/s, the most it reaches in 2 s. `steady`: the speed is kept up, as in a dive. Without that it drops or grows during the roll, which matters above top level speed. */
export function roll(plan: Blueprint, alt: number, ias: number, stick = 1, steady = false) {
  const V = ias * Math.sqrt(1.225 / rho(alt)), { w, m, run } = rig(plan, alt, V, 0.9);
  const pin = () => { if (steady) m.vel = mul(m.vel, V / m.speed); };
  run(3, () => unit([1, 0.02, 0]), pin); let best = 0;
  for (let i = 0; i < 2 * RATE; i++) { m.inputs.roll = stick; w.step(); pin(); best = Math.max(best, m.omega[0] * Math.sign(stick)); }
  return best;
}
