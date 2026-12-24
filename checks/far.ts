/** Does distance from the middle of the map change anything? And what does fresh ground cost? */
import { World, RATE } from '../src/sim/world';
import { Machine } from '../src/sim/machine';
import { attitude, unit } from '../src/sim/math';
import { Instructor } from '../src/pilot/instructor';
import { spitfire } from '../src/vehicles/spitfire';
import { sky } from './_lab';
import { land } from '../src/game/land';
const fly = (x: number) => { const w = new World(sky), m = new Machine(spitfire(), [x, 3000, x], attitude(0), [120, 0, 0]), p = new Instructor(m); w.machines.push(m); m.inputs.throttle = 1; m.shafts[0].omega = 140; for (let i = 0; i < RATE * 30; i++) { if (i % 4 === 0) p.fly(4 / RATE, unit([Math.cos(i / 900), 0.2 * Math.sin(i / 500), Math.sin(i / 900)]), { pitch: 0, roll: 0, yaw: 0 }); w.step(); } return [m.pos[0] - x, m.pos[1], m.pos[2] - x]; };
const a = fly(0), b = fly(500000), gap = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
console.log(`  same 30 s flight at home and 700 km away ends ${(gap * 1e6).toFixed(2)} thousandths of a mm apart`);
const t = performance.now(); let n = 0; for (let i = 0; i < 400; i++) for (let j = 0; j < 400; j++, n++) land.height(i * 31, j * 31); console.log(`  ground height: ${((performance.now() - t) / n * 1000).toFixed(2)} microseconds a look`);
process.exit(gap < 1e-3 ? 0 : 1);
