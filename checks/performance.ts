/**
 * Fly both fighters in the sim and set the results beside published figures.
 * Sources: [W] en.wikipedia.org Spitfire variants table (trial figures). [I] figures published for IL-2 Great Battles, a study sim,
 * at 3,359 kg and 3,100 kg. [R] Soviet trials as quoted on ww2aircraft.net. [D] a +18 lb test quoted on the DCS forum.
 * [N] NACA flight tests of a Spitfire Va, 1942.
 */
import { levelSpeed, climb, turn, stall, roll } from './_lab';
import { spitfire } from '../src/vehicles/spitfire';
import { bf109 } from '../src/vehicles/bf109';

let bad = 0;
function row(what: string, got: number, lo: number, hi: number, unit: string, src: string) {
  const mid = (lo + hi) / 2, off = got < lo ? (got - lo) / lo : got > hi ? (got - hi) / hi : 0, ok = Math.abs(off) <= 0.08; if (!ok) bad++;
  console.log(`  ${ok ? 'ok ' : 'OFF'} ${what.padEnd(44)} ${got.toFixed(1).padStart(6)} ${unit.padEnd(5)} published ${lo === hi ? mid : lo + ' to ' + hi} ${src}  ${off ? (off * 100).toFixed(1) + '%' : 'inside'}`);
}
console.log('Spitfire LF Mk IX, full fuel, +18 lb');
const s = () => spitfire(1), kmh = 3.6, deg = 57.2958;
row('top speed at sea level', levelSpeed(s(), 0, 145) * kmh, 542, 547, 'km/h', '[I][D]');
row('top speed at 3,350 m', levelSpeed(s(), 3350, 165) * kmh, 610, 620, 'km/h', '[I][D]');
row('top speed at 6,400 m', levelSpeed(s(), 6400, 178) * kmh, 650, 660, 'km/h', '[W][I]');
row('climb near sea level', climb(s(), 250).rate, 21.5, 24.1, 'm/s', '[I][W]');
row('climb at 3,048 m', climb(s(), 3048).rate, 18.6, 24.1, 'm/s', '[I][W]');
row('best sustained circle at 1,000 m', turn(s(), 1000).time, 17.5, 18.5, 's', '[R]');
row('stall, clean, power off', stall(s()) * kmh, 143, 163, 'km/h', '[I]');
row('stall, wheels and flaps down', stall(s(), 1) * kmh, 135, 154, 'km/h', '[I]');
row('rate of roll, 370 km/h, 60% stick, 3,048 m', roll(s(), 3048, 230 * 0.44704, 0.59) * deg, 63, 63, 'deg/s', '[N] 30 lb on the stick, pb/2V 0.050 of 0.085');
// speeds, climbs and turns of the 109 are held to wartime trials in trials/bf109g6.ts
console.log('Bf 109 G-6, full fuel, 1.42 ata');
const b = () => bf109(1);
row('stall, clean, power off', stall(b()) * kmh, 160, 177, 'km/h', '[I]');
row('stall, wheels and flaps down', stall(b(), 1) * kmh, 153, 169, 'km/h', '[I]');
console.log(bad ? `${bad} outside 8%` : 'all within 8%'); process.exit(bad ? 1 : 0);
