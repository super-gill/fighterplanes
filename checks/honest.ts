/** Things that must stay true of the sim itself. */
import { readFileSync, readdirSync } from 'fs';
import { World, RATE } from '../src/sim/world';
import { Machine } from '../src/sim/machine';
import { attitude, unit } from '../src/sim/math';
import { spitfire } from '../src/vehicles/spitfire';
import { bf109 } from '../src/vehicles/bf109';
import { truck } from '../src/vehicles/truck';
import { rig, sky } from './_lab';

let bad = 0; const say = (ok: boolean, t: string) => { console.log(`  ${ok ? 'ok ' : 'BAD'} ${t}`); if (!ok) bad++; };
const flat = { height: () => 0, firm: () => 1 };

// 1. nothing in the core names a kind of vehicle or reaches outside itself
const banned = /\b(aircraft|a(ir|ero)plane|plane|fighter|wings?|fuselage|cockpit|spitfire|bf ?109|truck|car|lorry|tail|elevator|aileron|rudder|flaps?)\b/i;
for (const f of readdirSync('src/sim')) {
  const t = readFileSync('src/sim/' + f, 'utf8'), hit = t.match(banned), out = [...t.matchAll(/from '([^']+)'/g)].filter((m) => !/^\.\/\w+$/.test(m[1]));
  say(!hit && !out.length, `src/sim/${f} does not know what it is moving${hit ? `: says "${hit[0]}"` : ''}${out.length ? ': imports from outside' : ''}`);
}
// 2. repeatable
const go = () => {
  const w = new World(sky, 7), a = new Machine(spitfire(), [0, 1500, 0], attitude(0), [120, 0, 0]), b = new Machine(bf109(), [250, 1500, 5], attitude(0), [110, 0, 0]); w.machines.push(a, b);
  for (let i = 0; i < RATE * 8; i++) { a.inputs.throttle = 1; a.inputs.pitch = 0.1 * Math.sin(i / 200); a.inputs.guns = a.inputs.cannon = 1; b.inputs.throttle = 0.8; b.inputs.roll = 0.1; w.step(); }
  return JSON.stringify([a.pos, a.q, b.pos, b.q, w.rounds.length]);
};
say(go() === go(), 'same start and inputs give exactly the same result');
// 3. the same core drives something with wheels
{
  const w = new World(flat), m = new Machine(truck(), [0, 1, 0], attitude(0)); w.machines.push(m); m.inputs.throttle = 1;
  for (let i = 0; i < RATE * 20; i++) w.step(); const v = m.speed;
  m.inputs.yaw = 0.25; for (let i = 0; i < RATE * 3; i++) w.step(); const h = Math.atan2(m.R[6], m.R[0]);
  m.inputs.yaw = 0; m.inputs.throttle = 0; m.inputs.brake = 1; for (let i = 0; i < RATE * 8; i++) w.step();
  say(v > 12 && h > 0.3 && m.speed < 0.5 && m.R[4] > 0.98, `the truck drives (${(v * 3.6).toFixed(0)} km/h after 20 s), steers (${(h * 57.3).toFixed(0)} degrees right in 3 s) and stops`);
}
// 4. sitting still on the ground with nothing running stays still
{
  const w = new World(flat), m = new Machine(spitfire(), [0, 1.7, 0], attitude(0, 0.2)); w.machines.push(m); m.inputs.gear = 1; m.act[m.actIndex.gear] = 1; m.inputs.ignition = 0; m.shafts[0].omega = 0; m.inputs.brakeL = m.inputs.brakeR = 1;
  for (let i = 0; i < RATE * 12; i++) w.step(); const p = [...m.pos]; for (let i = 0; i < RATE * 10; i++) w.step();
  say(Math.hypot(m.pos[0] - p[0], m.pos[2] - p[2]) < 0.3 && m.speed < 0.1 && !m.gone.some((g) => g), `parked: creeps ${(Math.hypot(m.pos[0] - p[0], m.pos[2] - p[2]) * 100).toFixed(1)} cm in 10 s, nose ${(Math.asin(m.R[3]) * 57.3).toFixed(0)} degrees up`);
}
// 5. effects nobody wrote down
{
  const w = new World(flat), m = new Machine(spitfire(), [0, 1.7, 0], attitude(0, 0.2)); w.machines.push(m); m.inputs.gear = 1; m.act[m.actIndex.gear] = 1; m.inputs.throttle = 1;
  for (let i = 0; i < RATE * 3; i++) w.step(); const h = Math.atan2(m.R[6], m.R[0]) * 57.3;
  say(h < -3, `full power with the rudder left alone swings it ${Math.abs(h).toFixed(0)} degrees ${h < 0 ? 'left' : 'right'} in 3 s on the ground (a Merlin Spitfire swings left)`);
}
{
  const { w, m, run } = rig(spitfire(), 3000, 75, 0.2); run(2, () => unit([1, 0.05, 0]));
  let bank = 0; m.inputs.roll = 0; m.inputs.yaw = 1;
  for (let i = 0; i < RATE * 14; i++) { m.inputs.pitch = 1; w.step(); bank += m.omega[0] / RATE; }
  say(Math.abs(bank) > 6 && m.alpha > 0.25, `stick held back with full rudder: spins, ${(Math.abs(bank) / 6.283).toFixed(1)} turns of roll, ${(m.alpha * 57.3).toFixed(0)} degrees to the air, falling at ${(-m.vel[1]).toFixed(0)} m/s`);
}
{
  const { m, run, w } = rig(spitfire(), 1500, 190, 1); run(1, () => unit([1, 0, 0])); m.plan.actuators[0].holdQ = 1e9; m.inputs.pitch = 1; let most = 0;
  for (let i = 0; i < RATE * 2 && !m.gone.some((g) => g); i++) { w.step(); most = Math.max(most, m.load[1]); }
  say(m.gone.some((g) => g) && most > 9, `pulling as hard as it will go at 680 km/h breaks the wing at ${most.toFixed(1)} g`);
}
process.exit(bad ? 1 : 0);
