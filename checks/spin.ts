/**
 * Stalls and spins against measured ones. Nothing in a plan is fitted to these; two figures in the engine are, to the wing by itself (SHARED and LEADS in machine.ts).
 *   the wing    held still: Ostowari and Naik, post-stall tests of NACA 44XX, figure A.43, aspect ratio 6. Turning: NACA TN 633 table I, NACA 0009 with round tips on the spinning balance.
 *   the trainer NACA TN 769, tables II and III: a whole aircraft, flown. Its left and right spins differ by 20 ft/s and half a turn, so no closer than that can be asked for.
 *   the Spitfire NACA L-353: shakes and holds its wings with the stick a little past the stall. Its Pilot's Notes forbid flicks, so a hard pull has to do one.
 */
import { rig, RATE } from './_lab';
import { attitude, clamp } from '../src/sim/math';
import { Machine } from '../src/sim/machine';
import type { Blueprint, Section } from '../src/sim/parts';
import { DEG, wing } from '../src/vehicles/shape';
import { bt9 } from '../src/vehicles/bt9';
import { spitfire } from '../src/vehicles/spitfire';
import { bf109 } from '../src/vehicles/bf109';
import { fw190 } from '../src/vehicles/fw190';
import { p47 } from '../src/vehicles/p47';
import { a6m2 } from '../src/vehicles/a6m2';

let bad = 0; const say = (ok: boolean, what: string) => { if (!ok) bad++; console.log(ok ? '  ok ' : '  BAD', what); }, f = (x: number, d = 0) => x.toFixed(d);

// ---- a wing by itself, 6 m by 1 m with round tips
function bare(section: Section) {
  const m: any = new Machine({ name: 'wing', takes: 1, shafts: [], stores: [], actuators: [], parts: wing({ name: 'wing', root: [0, 0, 0], half: 3, strips: 8, area: 5.79, chord: (t) => (t < 0.833 ? 1 : Math.sqrt(Math.max(0, 1 - ((t - 0.833) / 0.167) ** 2))),
    twist: () => 0, dihedral: 0, section: () => section, hinges: () => [], mass: 100, hp: 1, build: { thick: 0.12, skin: 1, web: 0.3, wide: 0.05, deep: 0.03, share: 0.7, down: 1, yields: 0.8 } }) }, [0, 0, 0], [0, 0, 0, 1]);
  /** angle and slip in degrees, turning about the wind at `o` times the speed over half the span */
  return (a: number, b: number, o: number) => {
    const V = 40, u = [Math.cos(a * DEG) * Math.cos(b * DEG), -Math.sin(a * DEG) * Math.cos(b * DEG), Math.sin(b * DEG)], F = [0, 0, 0], T = [0, 0, 0], N = 200, q = 0.5 * 1.225 * V * V * 5.79 * N;
    m.blow(a * DEG, V); m.vb = u.map((x) => x * V); m.omega = u.map((x) => x * o * V / 3);
    for (let i = 0; i < 2 * N; i++) m.flow(1 / 240, i < N ? [0, 0, 0] : F, i < N ? [0, 0, 0] : T, (Machine as any).quiet);
    return { push: F[1] / q, roll: (T[0] + m.cg[1] * F[2] - m.cg[2] * F[1]) / q / 6, lift: (F[1] * Math.cos(a * DEG) - F[0] * Math.sin(a * DEG)) / q, drag: -(F[0] * Math.cos(a * DEG) - F[1] * Math.sin(a * DEG)) / q };
  };
}
const thin: Section = { slope: 5.9, zero: 0, stall: 10 * DEG, stallNeg: 10 * DEG, soft: 1.5 * DEG, cd0: 0.01, cdLift: 0.01, cm: 0, mach: 0.8, machLift: 0.1 };
console.log('a wing by itself, past the stall');
{
  const w = bare({ ...thin, zero: -4 * DEG, stall: 17 * DEG, soft: 2 * DEG }); let off = 0;
  for (const [a, L, D] of [[30, 0.75, 0.42], [35, 0.77, 0.52], [40, 0.79, 0.64], [45, 0.81, 0.77], [50, 0.76, 0.86], [60, 0.66, 1.06]]) { const r = w(a, 0, 0); off = Math.max(off, Math.abs(r.lift - L), Math.abs(r.drag - D)); }
  say(off < 0.08, `held still at 30 to 60 degrees: lift and drag within ${f(off, 2)} of the wind tunnel`);
  const z = bare(thin); let sum = 0, n = 0, most = 0, push = 0;
  for (const [o, rows] of [[0.25, [[40, 1.065, -0.0163], [50, 1.182, -0.0121], [60, 1.316, -0.0099]]], [0.5, [[40, 1.2, -0.0393], [50, 1.3, -0.0321], [60, 1.412, -0.0258], [70, 1.503, -0.0197]]], [0.75, [[40, 1.483, -0.0732], [50, 1.661, -0.0524], [60, 1.634, -0.0469], [70, 1.706, -0.0347]]]] as [number, number[][]][])
    for (const [a, N, l] of rows) { const r = z(a, 0, o); sum += r.roll / l; n++; most = Math.max(most, Math.abs(r.roll - l)); push = Math.max(push, Math.abs(r.push / N - 1)); }
  say(Math.abs(sum / n - 1) < 0.15 && most < 0.018, `turning as in a spin: resists the roll ${f(sum / n, 2)} times as much as on the balance, at worst ${f(most, 4)} off; push within ${f(push * 100)}%`);
  const ways = [[40, -0.0134, -0.0574], [50, -0.012, -0.0543], [60, -0.0018, -0.0418]].map(([a, l, r]) => (z(a, 10, 0.5).roll - z(a, -10, 0.5).roll) / (r - l)), mean = ways.reduce((p, c) => p + c) / 3;
  say(mean > 0.7 && mean < 1.3, `slipping as well: rolls away from the slip ${f(mean, 2)} times as hard as on the balance`);
}

const out = (m: Machine) => m.alpha < 12 * DEG && m.foils.filter((k) => k.part.group === 'wing').every((k) => k.attached > 0.5);
/** how fast it goes round an upright line, right positive, rad/s */
const round = (m: Machine) => -(m.R[3] * m.omega[0] + m.R[4] * m.omega[1] + m.R[5] * m.omega[2]);

// ---- the trainer. Control travel as in the report, degrees; rudder and ailerons positive with the spin
interface Set { el: number; rud: number; ail?: number }
function spun(dir: 1 | -1, set: Set, back?: Set) {
  const { m, w } = rig(bt9(), 3000, 40, 0), secs = 22; m.q = attitude(0, 0.15) as never; m.vel = [36, 2, 0]; let a = 0, v = 0, o = 0, n = 0, turns = 0;
  for (let i = 0; i < (secs + (back ? 20 : 0)) * RATE; i++) {
    const t = i / RATE, free = t >= secs, c = free ? back! : t < 3.5 ? { el: 26.5, rud: 34.5 } : set;
    m.inputs.throttle = 0; m.inputs.pitch = c.el > 0 ? c.el / 26.5 : c.el / 22.7; m.inputs.yaw = dir * clamp(c.rud / 34.5, -1, 1); m.inputs.roll = dir * (c.ail ?? 0);
    w.step(); m.stores.fuel = 150; m.pos[1] = 2133; // 7,000 ft, which the report works to
    if (!free && t > secs - 8) { n++; a += m.alpha / DEG; v += m.speed / 0.3048; o += Math.hypot(...m.omega) * 6.4 / m.speed; }
    if (free) { turns += round(m) * dir / RATE / 6.2832; if (out(m)) return { a: a / n, v: v / n, o: o / n, turns }; }
  }
  return { a: a / n, v: v / n, o: o / n, turns: Infinity };
}
console.log('the trainer NACA spun');
{ const m = new Machine(bt9(), [0, 2133, 0], [0, 0, 0, 1]), real = [1968.6, 3361, 5255, 7831], got = [m.mass, m.inertia[0], m.inertia[8], m.inertia[4]]; say(got.every((x, i) => Math.abs(x / real[i] - 1) < 0.02), `weighs ${f(got[0])} kg and turns as heavily as it was measured to, about all three axes`); }
for (const [name, dir, set, A, V, O] of [['stick back, right', 1, { el: 26, rud: 34.5 }, 45, 117, 0.44], ['stick nearly in the middle, right', 1, { el: 6.5, rud: 34.5 }, 43, 115, 0.6], ['stick a little forward, right', 1, { el: -5.5, rud: 34.5 }, 45, 121, 0.57], ['stick nearly in the middle, left', -1, { el: 6, rud: 35.5 }, 44, 128, 0.46]] as [string, 1 | -1, Set, number, number, number][]) {
  const r = spun(dir, set); say(Math.abs(r.a - A) < 6 && Math.abs(r.v / V - 1) < 0.2 && Math.abs(r.o / O - 1) < 0.27, `${name}: ${f(r.a)} degrees to the air (real ${A}), falls at ${f(r.v)} ft/s (${V}), turns at ${f(r.o, 2)} (${O})`);
}
const back: Set = { el: 26.5, rud: 34.5 }, turned: number[] = [];
for (const [name, dir, set, to, low, high] of [['both reversed, right', 1, back, { el: -22.7, rud: -35 }, 1.25, 1.75], ['both reversed, left', -1, back, { el: -22.7, rud: -35 }, 0.75, 1.25], ['rudder alone, stick in the middle', 1, { el: 0, rud: 34.5 }, { el: 0, rud: -35 }, 1.5, 1.75],
  ['rudder alone, stick forward', 1, { el: -22.7, rud: 34.5 }, { el: -22.7, rud: -35 }, 1.5, 1.5], ['rudder alone, stick held back', 1, back, { el: 26.5, rud: -35 }, 4, Infinity]] as [string, 1 | -1, Set, Set, number, number][]) {
  const r = spun(dir, set, to).turns; say(r > low - 0.5 && (r < high + 0.5 || high > 99), `${name}: ${r < 99 ? `out after ${f(r, 2)} turns` : 'does not come out'} (real ${high < 99 ? `${low} to ${high}` : 'not in 4'})`);
}

// ---- the fighters: a normal spin, throttle shut, then full opposite rudder and the stick forward half a second later
console.log('the fighters');
for (const make of [spitfire, bf109, fw190, p47, a6m2] as (() => Blueprint)[]) for (const dir of [1, -1]) {
  const { m, w } = rig(make(), 4500, 55, 0); m.q = attitude(0, 0.2) as never; m.vel = [52, 6, 0]; let all = 0, at = 0, after = Infinity;
  for (let i = 0; i < 45 * RATE; i++) { const t = i / RATE, free = t >= 20; m.inputs.throttle = 0; m.inputs.yaw = free ? -dir : t > 1 ? dir : 0; m.inputs.pitch = t > 20.5 ? -0.7 : 1; w.step(); all += round(m) * dir / RATE / 6.2832; if (!free) at = all; else if (out(m)) { after = all - at; break; } }
  say(at > 2 && after < 2.5, `${make().name}: ${f(at, 1)} turns ${dir > 0 ? 'right' : 'left'}, then out after ${f(after, 1)}`);
}

// ---- the Spitfire in a turn at 174 mph, 6,000 ft, as NACA flew it, and yanked at 450 km/h. Light hands hold the ailerons against any roll
console.log('the Spitfire pulled past the stall');
function pull(kmh: number, bank: number, up: number, secs: number, hands: number) {
  const { m, w } = rig(spitfire(), 1830, kmh / 3.6 * 1.095, 1); m.q = attitude(0, 0.02, bank * DEG) as never; let sum = 0, fast = 0, g = 0, lift = 0, n = 0;
  for (let i = 0; i < RATE; i++) { m.inputs.roll = clamp(-m.omega[0] * 1.5 + (sum -= m.omega[0] * 2 / RATE), -1, 1); m.inputs.yaw = clamp(m.beta * 3 + m.omega[1] * 0.5, -1, 1); m.inputs.pitch = clamp((Math.min(3, 1 / Math.cos(bank * DEG)) - m.load[1]) * 0.1, -0.2, 0.25); w.step(); }
  const p0 = m.inputs.pitch, r0 = m.inputs.roll;
  for (let i = 0; i < secs * RATE; i++) { const t = i / RATE; m.inputs.pitch = p0 + (up / 28 - p0) * Math.min(1, t / 0.8); m.inputs.roll = clamp(r0 - hands * m.omega[0], -1, 1); w.step(); fast = Math.max(fast, Math.abs(m.omega[0]) / DEG); g = Math.max(g, m.load[1]); if (t > 1) { n++; lift += m.load[1] * m.mass * 9.81 / (m.q̄ * 22.48); } }
  return { fast, g, lift: lift / n };
}
for (const bank of [-70, 70]) { const r = pull(280, bank, 10, 6, 0.4); say(r.fast < 45 && r.lift > 1.05, `turning ${bank < 0 ? 'left' : 'right'}, elevator 10 degrees up: shakes and rocks, no more than ${f(r.fast)} degrees a second (real 11 with the gun ports covered, 35 to 43 with them open), lift stays at ${f(r.lift, 2)} (real about 1.1 to 1.2)`); }
{ const r = pull(450, 0, 28, 4, 0); say(r.fast > 120 && r.g < 9.5, `the stick hauled right back at 450 km/h: ${f(r.g, 1)} g, then it flicks at ${f(r.fast)} degrees a second`); }
process.exit(bad ? 1 : 0);
