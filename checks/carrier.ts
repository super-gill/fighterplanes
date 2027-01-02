/** A deck that moves: the sea under it, the air behind it, standing on it, running into it, being caught by its wires, and taking off from it. */
import { World, RATE } from '../src/sim/world';
import { Machine } from '../src/sim/machine';
import { Platform, type Voyage } from '../src/sim/platform';
import { Cable } from '../src/sim/cable';
import { Recorder, pack, unpack } from '../src/sim/recorder';
import { Replay } from '../src/sim/replay';
import { attitude, dot, len, sub, type V3 } from '../src/sim/math';
import type { Blueprint } from '../src/sim/parts';
import { land } from '../src/game/land';
import { load, save } from '../src/game/keep';
import { sail, spot } from '../src/game/seas';
import { essex } from '../src/vehicles/essex';
import { hooked, SEAFIRE } from '../src/vehicles/hook';
import { spitfire } from '../src/vehicles/spitfire';
import { bf109 } from '../src/vehicles/bf109';
import { fw190 } from '../src/vehicles/fw190';
import { p47 } from '../src/vehicles/p47';
import { a6m2 } from '../src/vehicles/a6m2';
import { truck } from '../src/vehicles/truck';
import { come, go, DECK, SEAS } from './_deck';
import { call, settled, type Call } from '../src/game/batsman';
import { Instructor } from '../src/pilot/instructor';

let bad = 0; const say = (ok: boolean, t: string) => { console.log(`  ${ok ? 'ok ' : 'BAD'} ${t}`); if (!ok) bad++; }, top = (l: number[]) => Math.max(...l.map(Math.abs));
const [calm, fresh, rough] = SEAS, ALL = [['Spitfire', (f?: number) => hooked(spitfire(f), SEAFIRE), 40], ['Bf 109', (f?: number) => hooked(bf109(f)), 46], ['Fw 190', (f?: number) => hooked(fw190(f)), 48], ['P-47', (f?: number) => hooked(p47(f)), 48], ['Zero', (f?: number) => hooked(a6m2(f)), 34]] as const;
// 1. what the sea does to it. Essex class: up to about 3 degrees of pitch and 4 m of heave in the worst of it (the motion model quoted in arXiv 2411.05449)
{
  const most = SEAS.map((s) => { const w = new World(land), p = sail(w, essex, s, 3), a: number[] = [], h: number[] = [], r: number[] = []; for (let t = 0; t < 1800; t += 0.25) { p.at(t); a.push(p.sway.pitch * 57.3); h.push(p.sway.heave); r.push(p.sway.roll * 57.3); } return [top(a), top(h), top(r)]; });
  say(most[0][0] < 0.2 && most[1][0] > 0.4 && most[1][0] < 1.6 && most[2][0] > 1.3 && most[2][0] < 3.5 && most[2][1] < 4, `in half an hour she pitches up to ${most.map((m) => m[0].toFixed(1)).join(', ')} degrees, heaves ${most.map((m) => m[1].toFixed(1)).join(', ')} m and rolls ${most.map((m) => m[2].toFixed(1)).join(', ')} degrees in the three seas`);
  const p = sail(new World(land), essex, rough, 3), at: V3 = [-120, 16, 12]; let off = 0; for (let t = 0; t < 60; t += 3.1) { p.at(t - 5e-4); const a = p.place(at); p.at(t + 5e-4); const b = p.place(at); p.at(t); const v = p.motion(at); off = Math.max(off, ...b.map((x, i) => Math.abs((x - a[i]) * 1000 - v[i]))); } say(off < 1e-3, `its speed at the stern is that of its places, to ${(off * 1000).toFixed(2)} mm/s`);
  // a hull in waves far longer than itself goes up and down with them and lies along their slope
  const v: Voyage = { raft: { name: 'x', hull: { ...essex.hull, rolls: 5 }, solids: essex.solids }, from: [0, 0], heading: 0, speed: 0, wind: [0, 0, 0], sea: { seed: 2, trains: [{ high: 4, period: 60, to: Math.PI, spread: 0 }] } }, q = new Platform(v); let n = 0, sum = 0; for (let t = 0; t < 40000; t += 5) { q.at(t); sum += q.sway.heave ** 2; n++; } say(Math.abs(4 * Math.sqrt(sum / n) - 4) < 0.4, `in a very long swell 4 m high it goes up and down by ${(4 * Math.sqrt(sum / n)).toFixed(1)} m`);
}
// 2. the gear against its own rating: 10,000 lb at 60 knots
{
  const c = new Cable({ id: 'x', a: [0, 0, -12], b: [0, 0, 12], high: 0 }, essex.brake!), m = 4536; let x = 0.01, v = 30.9, g = 0; c.take([x, 0, 0], m, 1e9); for (let i = 0; i < 6 * RATE && v > 0; i++) { const f = c.haul([x, 0, 0], 1 / RATE); v += f[0] / m / RATE; x += v / RATE; g = Math.max(g, -f[0] / m / 9.81); } say(x > 27 && x < 34 && g < 3, `10,000 lb at 60 knots stops in ${x.toFixed(0)} m, pulled by ${g.toFixed(1)} g at most`);
}
// 3. landing and being caught
for (const [name, make, ias] of ALL) {
  const all = [calm, fresh].flatMap((s) => [1, 2].map((seed) => come(make(0.4), s, ias, { seed, secs: 90 })));
  say(all.every((r) => r.caught && r.still < 1 && r.m.pos[1] > DECK.top && !r.m.gone.some((g) => g)), `${name}: lands on deck at ${(ias * 3.6).toFixed(0)} km/h in two seas: ${all.map((r) => r.caught || 'no wire').join(', ')}, touching at ${all.map((r) => r.sink.toFixed(1)).join(', ')} m/s, stopped in ${Math.min(...all.map((r) => r.run)).toFixed(0)} to ${Math.max(...all.map((r) => r.run)).toFixed(0)} m at up to ${Math.max(...all.map((r) => r.g)).toFixed(1)} g`);
}
// a sound approach down his slope hears no wave off and is told to cut, in every sea. At the speeds above: a metre a second more and the 109 can float past every wire, and in the roughest sea a little sooner or later meets the deck coming up
{
  const l = SEAS.flatMap((s) => [ALL[0], ALL[1], ALL[2]].map(([, make, ias]) => { const said: string[] = []; let most = 0, had: Call | null = null; const r = come(make(0.4), s, ias, { high: 130, sink: 3.6, each: (m, ship) => { most ||= new Instructor(m).touch.most; had = settled(had, call(m, ship, most, 1.9, 'x')); said.push(had?.text ?? ''); } }); return { r, off: said.some((t) => t.includes('WAVE')), cut: said.some((t) => t.includes('CUT')) }; }));
  say(l.every((k) => k.r.caught && k.cut && !k.off), `the batsman: of ${l.length} sound approaches in three seas ${l.filter((k) => k.cut).length} are told to cut, ${l.filter((k) => k.off).length} waved off and ${l.filter((k) => k.r.caught).length} caught, coming down at up to ${Math.max(...l.map((k) => k.r.sink)).toFixed(1)} m/s`);
}
// and a bad one is called: too steep with the throttle shut is told so in time, and is not told to cut but sent round again. Jason's first landing, 1 January 2027, ended like that
{
  const w = new World(land, 1), ship = sail(w, essex, calm, 1), m = new Machine(hooked(spitfire(0.4), SEAFIRE), ship.place([-85 - 250, DECK.top + 1.9 + 36, 0]), attitude(0), [ship.vel[0] + 26, -5.6, 0]); for (const k of ['gear', 'flaps', 'arrester']) m.preset(k, 1); const at: [number, string][] = []; let had: Call | null = null;
  for (let d = 250; d > 15; d -= 2) { m.pos = ship.place([-85 - d, DECK.top + 1.9 + Math.max(0.5, 36 - (250 - d) * 5.6 / 26), 0]); had = settled(had, call(m, ship, 0.21, 1.9, 'x')); at.push([d, had?.word ?? '']); } const sinks = at.find((k) => k[1].startsWith('Sinking')), off = at.find((k) => k[1].startsWith('Wave')), cut = at.some((k) => k[1].startsWith('Cut'));
  say(!!sinks && sinks[0] > 150 && !!off && off[0] > 46 && !cut, `coming down at 5.6 m/s he calls the sinking ${sinks?.[0]} m out, waves off ${off?.[0]} m out and ${cut ? 'says' : 'never says'} cut`);
}
{ const r = come(hooked(spitfire(0.4), SEAFIRE), calm, 40, { hook: false, secs: 50 }); say(!r.caught && r.ship.cables.every((c) => c.out === 0), 'with the hook up it rolls over every wire'); }
{ const r = come(hooked(spitfire(0.4), 15000), calm, 40, {}); say(r.caught !== '' && r.events.some((e) => e.includes('arrester hook')) || r.run > 35, `with a hook good for a third of that the gear is set softer, and it ${r.events.some((e) => e.includes('arrester hook')) ? 'tears out' : `takes ${r.run.toFixed(0)} m`}`); }
// a landing that breaks the legs off leaves the wing as strong as it was: at the force that breaks a leg, the wing's root carries a fifth of what it can
for (const [name, make] of ALL) { const w = new World(land, 1), ship = sail(w, essex, calm, 1), m = new Machine(make(0.4), ship.place([0, DECK.top + 2.6, 0]), attitude(0, 0.1), [ship.vel[0] + 20, -7, 0]); m.preset('gear', 1); w.machines.push(m); for (let i = 0; i < RATE; i++) w.step(); const off = m.plan.parts.some((p, i) => p.id === 'wheel L' && m.gone[i]); say(off && m.strong > 0.99, `${name}: dropped on deck at 7 m/s ${off ? 'breaks its legs' : 'keeps its legs'}, and its wings keep ${(m.strong * 100).toFixed(0)}% of their strength`); }
// 4. taking off
for (const [name, make] of ALL) { const r = [calm, fresh, rough].map((s) => go(make(0.6), s, 50, { flaps: name === 'Spitfire' ? 0 : 0.25 })), low = Math.min(...r.map((k) => k.low - DECK.top)); say(r.every((k) => k.drift < 0.3) && (name === 'P-47' ? low < -5 : low > -8 && r.every((k) => k.m.awake && k.m.pos[1] > 60)), `${name}: waits on deck, creeping ${(Math.max(...r.map((k) => k.drift)) * 100).toFixed(0)} cm in 5 s, then ${name === 'P-47' ? 'drops into the sea off the end: the real ones were catapulted' : `is away after ${r.map((k) => k.off.toFixed(0)).join(', ')} m, its middle never lower than ${low.toFixed(1)} m above the deck`}`); }
// standing: with the brakes on, and on broken legs, nothing slides, however she moves and blows. With the brakes off the wind rolls it aft, which is why they were chocked
for (const [name, make] of ALL) {
  const stand = (s: (typeof SEAS)[number], brakes: number, legs: boolean) => { const w = new World(land, 1), ship = sail(w, essex, s, 1), t = spot(ship, make(0.5), 130), m = new Machine(make(0.5), t.pos, t.q, t.vel); w.machines.push(m); if (legs) m.preset('gear', 1); m.inputs.brakeL = m.inputs.brakeR = brakes; for (let i = 0; i < 4 * RATE; i++) w.step(); const a = ship.local(m.pos); for (let i = 0; i < 45 * RATE; i++) w.step(); const b = ship.local(m.pos); return Math.hypot(b[0] - a[0], b[2] - a[2]); };
  const on = Math.max(stand(calm, 1, true), stand(rough, 1, true)), flat = stand(rough, 0, false), free = stand(rough, 0, true); say(on < 0.1 && flat < 0.1 && free > on, `${name}: in 45 s of rough sea it shifts ${(on * 100).toFixed(0)} cm with the brakes on, ${(flat * 100).toFixed(0)} cm on its belly, and rolls ${free.toFixed(1)} m with them off`);
}
// 5. other things on it: a truck, parked, driven from end to end, and with a hook of its own
{
  const put = (s: (typeof SEAS)[number], x: number, plan: Blueprint = truck(), v = 0) => { const w = new World(land, 2), ship = sail(w, essex, s, 2), at: V3 = [x, DECK.top + 0.72, 0], m = new Machine(plan, ship.place(at), attitude(0, ship.sway.pitch, ship.sway.roll), ship.motion(at)); m.vel[0] += v; w.machines.push(m); return { w, ship, m }; };
  const a = put(rough, 0); a.m.inputs.brake = 1; for (let i = 0; i < 3 * RATE; i++) a.w.step(); const from = a.ship.local(a.m.pos); for (let i = 0; i < 60 * RATE; i++) a.w.step(); const to = a.ship.local(a.m.pos); say(len(sub(to, from)) < 0.1 && a.m.pos[0] - a.ship.voyage.from[0] > 150, `a truck with its brakes on rides along for a minute of rough sea and shifts ${(len(sub(to, from)) * 100).toFixed(0)} cm`);
  const b = put(calm, -100); b.m.inputs.throttle = 1; let off = 0; for (let i = 0; i < 30 * RATE && !off; i++) { b.w.step(); const q = b.ship.local(b.m.pos); if (q[1] < DECK.top - 1) off = q[0]; } say(off > 125, `driven flat out it goes over the bow, ${off.toFixed(0)} m from the middle, and falls`);
  const plan = truck(); plan.parts.push({ kind: 'hook', id: 'claw', at: [-1.9, -0.1, 0], mass: 8, length: 0.9, swing: [0, 1.2], on: 'claw', press: 150, damp: 15, bounce: 0.2, limit: 30000 }); plan.actuators.push({ id: 'claw', input: 'claw', rate: 2 });
  const c = put(calm, -118, plan, 18); c.m.preset('claw', 1); let got = ''; for (let i = 0; i < 6 * RATE; i++) { if (got && c.m.vel[0] - c.ship.vel[0] < 3) c.m.inputs.brake = 1; c.w.step(); for (const e of c.w.events) if (e.type === 'catch') got = e.cable; c.w.events.length = 0; } say(got !== '' && Math.abs(c.m.vel[0] - c.ship.vel[0]) < 1, `given a hook it is stopped by ${got || 'nothing'} from 65 km/h, like anything else`);
}
// 6. running into it, and shooting at it
{
  const hull = essex.solids.find((k) => k.id === 'hull')!, into = (low: number) => { const w = new World(land, 1), ship = sail(w, essex, calm, 1), m = new Machine(spitfire(), ship.place([DECK.stern - 40, DECK.top - low, 0]), attitude(0), [40, 0, 0]); w.machines.push(m); m.running(0.8, 85); m.inputs.throttle = 0.8; let far = -1e9; for (let i = 0; i < 5 * RATE && m.awake && m.pos[1] > 4; i++) { w.step(); const q = ship.local(m.place([2.6, -0.75, 0])); far = Math.max(far, q[0] - (hull.at[0] - hull.size[0] / 2)); } return { m, far }; };
  const r = into(0.5); say(r.far > 0 && r.far < 3 && (r.m.brainless || r.m.health('engine') === 0), `flown in under the overhang of the deck it crumples up ${r.far.toFixed(1)} m deep against the hull, and its engine ${r.m.health('engine') === 0 ? 'is wrecked' : 'is not'}`);
  const w = new World(land, 1), ship = sail(w, essex, calm, 1), m = new Machine(bf109(), [0, 900, 0], attitude(0), [100, 0, 0]), at = ship.place([0, 60, 0]); w.rounds.push({ from: m, kind: m.launchers[0].part.belt[0], speed: 700, pos: [...at], was: [...at], vel: [0, -600, 0], age: 0 }); let hit = 0; for (let i = 0; i < RATE && !hit; i++) { w.step(); for (const e of w.events) if (e.type === 'ground') hit = e.pos[1]; } say(hit > 10 && hit < DECK.top + 0.5, `a round fired down at it stops at the deck (${hit.toFixed(1)} m up)`);
  say(Math.abs(w.under(ship.place([-60, 30, 0])) - DECK.top) < 0.3 && w.under(ship.place([-60, 30, 60])) === 0 && w.under(ship.place([-60, 5, 60])) === 0, 'what is under a point is the deck over it, and the sea beside it');
}
// 7. the air behind her goes down close in
{ const w = new World(land, 1), ship = sail(w, essex, calm, 1), at = (x: number, y = 20, z = 0) => w.wind(ship.place([x, y, z]))[1]; say(at(-180) < -0.7 && at(-180) > -2 && Math.abs(at(-180, 20, 120)) < 0.05 && at(200) === 0 && at(-180, 200) === 0, `50 m behind her the air sinks at ${(-at(-180)).toFixed(1)} m/s; off to the side, high up and ahead it does not`); }
// 8. a recording has all of it
{
  const w = new World(land, 1), ship = sail(w, essex, fresh, 1), at: V3 = [-118, DECK.top + 1.3, 0], m = new Machine(hooked(spitfire(0.4), SEAFIRE), ship.place(at), attitude(0, 0.16), [ship.vel[0] + 20, 0, 0]), rec = new Recorder(); w.watcher = rec; rec.introduce(m, { you: true, side: 0 }, 4); w.machines.push(m); m.running(0.3, 85); for (const k of ['gear', 'arrester']) m.preset(k, 1); for (let i = 0; i < 5 * RATE; i++) w.step();
  const f = await load(await save(unpack(pack(rec.flight)), [])), r = new Replay(f, land, () => hooked(spitfire(0.4), SEAFIRE)); r.go(w.time); const k = r.world.machines[0], p = r.world.platforms[0], d = len(sub(p.pos, ship.pos)), held = k.hooks[0].held;
  say(!!m.hooks[0].held && held?.plan.id === m.hooks[0].held?.plan.id && !!held?.at && len(sub(held.at, m.hooks[0].held!.at!)) < 0.3 && d < 1e-6 && f.entries.some((e) => e.type === 'catch') && dot(k.vel, k.vel) > 0, `saved to a file and played back the ship is where it was and the hook is in ${held?.plan.id}`);
  const old = { ...f, voyages: undefined }; say(new Replay(old, land, () => hooked(spitfire(0.4), SEAFIRE)).world.platforms.length === 0, 'and a recording from before there were ships still opens');
}
process.exit(bad ? 1 : 0);
