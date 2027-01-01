/** Things that must stay true of the sim itself. */
import { readFileSync, readdirSync } from 'fs';
import { World, RATE } from '../src/sim/world';
import { Machine } from '../src/sim/machine';
import { finished, failing } from '../src/sim/fate';
import { attitude, unit } from '../src/sim/math';
import { spitfire } from '../src/vehicles/spitfire';
import { bf109 } from '../src/vehicles/bf109';
import { fw190 } from '../src/vehicles/fw190';
import { p47 } from '../src/vehicles/p47';
import { a6m2 } from '../src/vehicles/a6m2';
import { bt9 } from '../src/vehicles/bt9';
import { truck } from '../src/vehicles/truck';
import { hooked } from '../src/vehicles/hook';
import { essex } from '../src/vehicles/essex';
import { rig, sky } from './_lab';

let bad = 0; const say = (ok: boolean, t: string) => { console.log(`  ${ok ? 'ok ' : 'BAD'} ${t}`); if (!ok) bad++; };
const flat = { height: () => 0, firm: () => 1 };

// 1. nothing in the core names a kind of vehicle or reaches outside itself
const banned = /\b(aircraft|a(ir|ero)plane|plane|fighter|wings?|fuselage|cockpit|spitfire|bf ?109|truck|car|lorry|tail|elevator|aileron|rudder|flaps?)\b/i;
for (const f of readdirSync('src/sim')) {
  const t = readFileSync('src/sim/' + f, 'utf8'), hit = t.match(banned), out = [...t.matchAll(/from '([^']+)'/g)].filter((m) => !/^\.\/\w+$/.test(m[1]));
  say(!hit && !out.length, `src/sim/${f} does not know what it is moving${hit ? `: says "${hit[0]}"` : ''}${out.length ? ': imports from outside' : ''}`);
}
// 1b. what the core knows by name are kinds of thing, never a part, control or supply of one vehicle
const strings = (t: string) => new Set([...t.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '').matchAll(/'([^'\n]*)'|"([^"\n]*)"|\.(?:supplyBy|inputs)\.(\w+)/g)].map((m) => m[1] ?? m[2] ?? m[3]));
{
  const plans = [hooked(spitfire()), bf109(), fw190(), p47(), a6m2(), bt9(), truck()], names = new Set([essex.name, ...essex.solids.map((k) => k.id), ...essex.cables!.map((k) => k.id)].concat(plans.flatMap((p) => [p.name, ...[...p.parts, ...p.actuators, ...p.stores, ...p.shafts, ...(p.supplies ?? []), ...(p.needs ?? [])].map((k) => k.id), ...p.actuators.map((a) => a.input)])));
  for (const k of ['fuel', 'oil', 'coolant', 'cut']) names.delete(k); // what motors drink, and the shutting of valves: parts.ts defines these for every machine
  const all = (dir: string) => readdirSync(dir).filter((f) => f.endsWith('.ts')).map((f) => `${dir}/${f}`), found = (files: string[]) => files.flatMap((f) => [...strings(readFileSync(f, 'utf8'))].filter((k) => names.has(k)).map((k) => `${f} says "${k}"`));
  const core = found(all('src/sim')); say(!core.length, `the core uses none of the ${names.size} names in the plans${core.length ? ': ' + core.join(', ') : ''}`);
  // 1c. and the other way round: outside the core nobody moves, mends, breaks or stops a machine. They have its inputs, and may ask
  const own = new Set(Object.keys(new Machine(truck(), [0, 1, 0], attitude(0)))), state = /\b(?:m|me|him|who)\.(?!inputs\b)(\w+)(?:\.\w+|\[[^\]]*\])*\s*(?:[-+*/]?=(?![=>])|\+\+|--)/g, force = /\b(?:m|me|him|who)\.(hurt|weaken|pierce|ignite|lose|step)\(/g;
  const poke = [...all('src/pilot'), ...all('src/game'), ...all('src/render'), 'src/main.ts'].flatMap((f) => { const t = readFileSync(f, 'utf8'); return [...[...t.matchAll(state)].filter((k) => own.has(k[1])), ...t.matchAll(force)].map((k) => `${f} has "${k[0].trim()}"`); });
  say(!poke.length, `outside the core nothing touches a machine but its inputs${poke.length ? ': ' + poke.join(', ') : ''}`);
  // 1d. whoever flies must not lean on the parts of one aircraft either
  const parts = new Set(plans.flatMap((p) => p.parts.map((k) => k.id))), lean = all('src/pilot').flatMap((f) => [...strings(readFileSync(f, 'utf8'))].filter((k) => parts.has(k)).map((k) => `${f} says "${k}"`));
  say(!lean.length, `the pilots know no part by name${lean.length ? ': ' + lean.join(', ') : ''}`);
}
// 1e. people and endings work on something they were not written for
{
  const p = truck(); p.supplies = [{ id: 'sap', full: 5, least: 0.6, leak: 3e-4, vital: { part: 'driver', below: 0.5 }, through: [{ part: 'driver' }] }]; p.crew = { blood: 'sap', holds: ['yaw'] }; p.needs = [{ id: 'axle', parts: ['wheel FL'], off: true, final: true }, { id: 'gearbox', parts: ['engine'] }];
  const make = () => { const w = new World(flat), m = new Machine(p, [0, 1, 0], attitude(0)); w.machines.push(m); return { w, m }; }, ends: string[] = [];
  for (const [part, by] of [['wheel FL', finished], ['engine', failing], ['driver', finished]] as const) { const { w, m } = make(); ends.push(by(m)); m.hurt(m.index[part], 1e4, w); ends.push(by(m)); }
  const { w, m } = make(); m.pierce(m.index.driver, 60); let slack = false, end = ''; for (let i = 0; i < RATE * 400 && !end; i++) { m.inputs.yaw = 0.2; w.step(); if (m.body!.out && !m.brainless && m.inputs.yaw === 0) slack = true; end = finished(m); }
  say(ends.join() === ',axle,,gearbox,,crew' && slack && end === 'bled', `a truck with a driver who can bleed and parts it needs: ends by ${ends.filter(Boolean).join(', ')}; wounded, the driver lets go of the wheel first and then dies (${end})`);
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
