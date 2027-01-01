/**
 * How smooth flying is, with a hand that behaves like a hand: quick reaches, slow tracking, tremor and whole mouse counts.
 * The numbers are about what the eye sees: how suddenly the aircraft rolls and the view turns, and how much either shakes.
 */
import { rig } from './_lab';
import { type V3, cross, unit } from '../src/sim/math';
import { Chase } from '../src/game/chase';
import { spitfire } from '../src/vehicles/spitfire';
import { bf109 } from '../src/vehicles/bf109';
import { fw190 } from '../src/vehicles/fw190';
import { p47 } from '../src/vehicles/p47';
import { a6m2 } from '../src/vehicles/a6m2';
let bad = 0; const deg = 57.2958, say = (ok: boolean, t: string) => { console.log(`  ${ok ? 'ok ' : 'BAD'} ${t}`); if (!ok) bad++; };
const FPS = 120;

/** A hand on a mouse. Reaches follow the usual bell-shaped speed; `at` in s, counts across and down, and how long it takes. */
type Reach = [at: number, x: number, y: number, secs: number];
function hand(reaches: Reach[], tremor: number, drift: (t: number) => [number, number] = () => [0, 0]) {
  let cx = 0, cy = 0; // whole counts sent so far
  return (t: number): [number, number] => {
    let x = 0, y = 0; for (const [at, dx, dy, s] of reaches) { const u = Math.min(1, Math.max(0, (t - at) / s)), k = u * u * u * (10 - 15 * u + 6 * u * u); x += dx * k; y += dy * k; }
    const [a, b] = drift(t); x += a + tremor * (Math.sin(t * 57) + 0.7 * Math.sin(t * 71 + 1)); y += b + tremor * (Math.sin(t * 63 + 2) + 0.7 * Math.sin(t * 49));
    const ix = Math.round(x) - cx, iy = Math.round(y) - cy; cx += ix; cy += iy; return [ix, iy];
  };
}
/** root mean square of what is left of a signal above about `hz` */
const shake = (s: number[], rate: number, hz: number) => { const n = Math.round(rate / hz / 2); let sum = 0, k = 0; for (let i = n; i < s.length - n; i++) { let m = 0; for (let j = -n; j <= n; j++) m += s[j + i]; const d = s[i] - m / (2 * n + 1); sum += d * d; k++; } return Math.sqrt(sum / Math.max(1, k)); };
const top = (s: number[]) => { const a = s.map(Math.abs).sort((x, y) => x - y); return a[Math.floor(a.length * 0.995)] ?? 0; };

interface Limits { roll: number; turns: number; view: number; stick: number }
function fly(name: string, make: typeof spitfire, move: (t: number) => [number, number], secs: number, most: Limits, keys?: (t: number) => { pitch: number; roll: number; yaw: number }) {
  const { m, w, pilot, run } = rig(make(), 2500, 125, 1), c = new Chase(); c.reset([1, 0.02, 0]); run(2, () => unit([1, 0.02, 0])); c.reset([m.R[0], m.R[3], m.R[6]]);
  const none = { pitch: 0, roll: 0, yaw: 0 }, p: number[] = [], stick: number[] = [], view: V3[] = [], off: number[] = []; let tick = 0;
  for (let f = 0; f < secs * FPS; f++) {
    const t = f / FPS, [x, y] = move(t); if (x || y) c.mouse(x, y, 1);
    for (let k = 0; k < 240 / FPS; k++) { if (tick++ % 4 === 0) { pilot.fly(4 / 240, c.aim, keys?.(t) ?? none); stick.push(m.inputs.roll); } w.step(); }
    const was = c.look; c.step(1 / FPS, false); const turn = cross(was, c.look); view.push([turn[0] * FPS, turn[1] * FPS, turn[2] * FPS]); p.push(m.omega[0]); off.push(Math.acos(Math.min(1, c.aim[0] * m.R[0] + c.aim[1] * m.R[3] + c.aim[2] * m.R[6])));
  }
  const pdot = p.slice(1).map((v, i) => (v - p[i]) * FPS), vdot = view.slice(1).map((v, i) => Math.hypot(v[0] - view[i][0], v[1] - view[i][1], v[2] - view[i][2]) * FPS);
  // changes of roll direction that can be seen
  let turns = 0, way = 0; for (const v of p) if (Math.abs(v) > 0.14 && Math.sign(v) !== way) { if (way) turns++; way = Math.sign(v); }
  const slam = top(stick.slice(1).map((v, i) => (v - stick[i]) * 60)), a = top(pdot) * deg, b = top(vdot) * deg;
  say(a <= most.roll && turns <= most.turns && b <= most.view && slam <= most.stick, `${name}: roll changes at ${a.toFixed(0)} deg/s2, reverses ${turns} times, shakes ${(shake(p, FPS, 3) * deg).toFixed(2)} deg/s; view changes at ${b.toFixed(0)} deg/s2, shakes ${(shake(view.map((v) => Math.hypot(...v)), FPS, 3) * deg).toFixed(2)}; stick at ${slam.toFixed(1)}/s; nose ${(off[off.length - 1] * deg).toFixed(1)} deg off at the end`);
}
// the first prototype, which felt sharp: roll 146 to 425, view 103 to 1110, stick 17 to 106 on the same movements
const usual: Limits = { roll: 330, turns: 5, view: 850, stick: 6 }, calm: Limits = { roll: 90, turns: 0, view: 40, stick: 4 };
for (const make of [spitfire, bf109, fw190, p47, a6m2]) {
  const n = make().name, any = make === fw190 ? { ...usual, roll: 350 } : usual; // it has half as much aileron again as the others
  fly(`${n}, holding still`, make, hand([], 0.6), 6, calm);
  fly(`${n}, small corrections`, make, hand([[0.3, 28, -6, 0.2], [1.1, -40, 8, 0.25], [2, 22, 10, 0.2], [2.8, -14, -12, 0.2], [3.5, 30, 0, 0.25]], 0.5), 6, any);
  fly(`${n}, following a target`, make, hand([], 0.5, (t) => [180 * Math.sin(t * 1.1), 60 * Math.sin(t * 1.7)]), 9, any);
  fly(`${n}, flick to one side`, make, hand([[0.5, 250, 0, 0.18]], 0.3), 5, any);
  fly(`${n}, hard turn held`, make, hand([[0.5, 260, -30, 0.25]], 0.4, (t) => [Math.max(0, t - 0.8) * 330, 0]), 7, any);
  fly(`${n}, A and D tapped`, make, hand([], 0), 5, any, (t) => ({ pitch: 0, roll: t > 0.5 && t < 0.8 ? 1 : t > 1.8 && t < 2.1 ? -1 : 0, yaw: 0 }));
}
process.exit(bad ? 1 : 0);
