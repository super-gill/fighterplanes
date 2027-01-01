/** Coming down: what still lands, what leaves a wreck and what leaves nothing. */
import { World, RATE } from '../src/sim/world';
import { Machine } from '../src/sim/machine';
import { Recorder, pack, unpack } from '../src/sim/recorder';
import { Replay } from '../src/sim/replay';
import { finished } from '../src/sim/fate';
import { attitude, dice, unit, type V3 } from '../src/sim/math';
import type { Blueprint } from '../src/sim/parts';
import { Instructor } from '../src/pilot/instructor';
import { spitfire } from '../src/vehicles/spitfire';
import { bf109 } from '../src/vehicles/bf109';
import { fw190 } from '../src/vehicles/fw190';
import { p47 } from '../src/vehicles/p47';
import { a6m2 } from '../src/vehicles/a6m2';
import { truck } from '../src/vehicles/truck';
import { belt151 } from '../src/vehicles/materials';
import { lines, rows } from '../src/game/debrief';

let bad = 0; const say = (ok: boolean, t: string) => { console.log(`  ${ok ? 'ok ' : 'BAD'} ${t}`); if (!ok) bad++; };
const field = { height: () => 0, firm: () => 0.6 }, runway = { height: () => 0, firm: () => 1 }, all = [['Spitfire', spitfire], ['Bf 109', bf109], ['Fw 190', fw190], ['P-47', p47], ['Zero', a6m2]] as const, DEG = Math.PI / 180;
/** let one fly into the ground, nose along its path or held `up`, and see what comes of it. The Zero's nose is 3 degrees lower: along its path it lifts 3.6 g at 470 km/h and is off again before it arrives */
function hit(make: () => Blueprint, v: number, down: number, secs: number, o: { up?: number; bank?: number; throttle?: number; ground?: typeof field; seed?: number; before?: (m: Machine, w: World) => void } = {}) {
  const w = new World(o.ground ?? field, o.seed ?? 1), a = down * DEG, m = new Machine(make(), [0, 5, 0], attitude(0, o.up ?? -a - (make === a6m2 ? 0.05 : 0), o.bank ?? 0), [v * Math.cos(a), -v * Math.sin(a), 0]).vary(dice(o.seed ?? 1)); if (!m.foils.length) m.pos[1] = 3; else m.running(0.9, 85); m.inputs.throttle = o.throttle ?? 0; w.machines.push(m); o.before?.(m, w);
  let met = 0, high = 0, gone = 0, events = 0; for (let i = 0; i < RATE * secs; i++) { w.step(); if (m.touching && !met) met = w.time; if (met && w.time > met + 0.5) high = Math.max(high, m.pos[1]); for (const e of w.events) if (e.type === 'wreck') { events++; gone = w.time; } w.events.length = 0; }
  return { m, w, met, high, gone, events };
}
// 1. what should end well does
for (const [name, make] of all) {
  // one whose tail wheel is locked with the stick is landed that way: stick back once it is down
  const back = make().parts.some((p) => p.kind === 'contact' && p.pinned), w = new World(runway, 1), m = new Machine(make(), [0, 4, 0], attitude(0, 0.12), [46, -1.2, 0]), hands = new Instructor(m); m.running(0.5, 85); m.preset('gear', 1); m.preset('flaps', 1); w.machines.push(m); let whole = false;
  for (let i = 0; i < RATE * 30; i++) { if (i % 4 === 0) { hands.fly(4 / RATE, unit([1, m.touching ? 0.12 : 0.1, 0]), { pitch: back && m.touching && m.speed < 42 ? 1 : 0, roll: 0, yaw: 0 }); m.inputs.brakeL = m.inputs.brakeR = m.speed < 30 ? 0.5 : 0; } w.step(); if (m.speed > 15) whole = !m.gone.some((g) => g) && m.crushed === 0; }
  say(!m.wrecked && whole && m.speed < 5, `${name}: lands on its wheels at ${(46 * 3.6).toFixed(0)} km/h and rolls out over ${m.pos[0].toFixed(0)} m${m.gone.some((g) => g) ? ', though with nobody steering it swings round at walking pace and digs in a wing tip, as it did before' : ''}`);
  const b = hit(make, 45, 2, 25, { up: 0.1 }); say(!b.m.wrecked && !b.m.gone.some((g, i) => g && m.plan.parts[i].kind === 'foil') && b.high < 1.5 && b.m.speed < 0.5, `${name}: wheels up at ${(45 * 3.6).toFixed(0)} km/h it slides ${b.m.pos[0].toFixed(0)} m through a field and stops, whole`);
}
// 2. a real crash is the end of it, at once and wherever it comes from
for (const [name, make] of all) {
  const hits = [[160, 88, 0], [150, 45, 0], [150, 10, 0], [130, 6, 0], [100, 7, 0], [70, 12, 0], [110, 30, 1.6], [110, 30, 3.1]].map(([v, d, bank]) => hit(make, v, d, 6, { throttle: 1, bank })), slow = Math.max(...hits.map((k) => k.gone - k.met));
  say(hits.every((k) => k.m.wrecked && !k.m.awake && k.events === 1 && finished(k.m) === 'wrecked') && slow < 0.5, `${name}: 8 crashes from 250 to 580 km/h, shallow, steep, on edge and upside down: nothing left within ${slow.toFixed(2)} s of touching`);
  const torn = [1, 2, 3].map((seed) => { const w = new World(field, seed), m = new Machine(make(), [0, 900, 0], attitude(0), [120, 0, 0]).vary(dice(seed)); w.machines.push(m); m.running(0.9, 85); m.lose(m.index[seed === 2 ? 'rear body' : 'wing R3'], w); m.abandon(); let t = 0; for (; t < 60 && m.awake && !(m.touching && m.speed < 0.5); t += 1 / RATE) w.step(); return m; });
  say(torn.every((m) => m.wrecked), `${name}: shot apart at 900 m, what falls down does not survive it either`);
}
// 3. whatever is left of one that is not destroyed stays down
for (const [name, make] of all) {
  const left = [[50, 18], [60, 8], [45, 25], [55, 12], [90, 5]].flatMap(([v, d]) => [1, 2, 3].map((seed) => hit(make, v, d, 12, { seed }))), stay = left.filter((k) => !k.m.wrecked);
  say(stay.length > 5 && stay.every((k) => k.high < 4), `${name}: of 15 hard but slower crashes ${stay.length} leave a wreck, and none is thrown higher than ${Math.max(...stay.map((k) => k.high)).toFixed(1)} m`);
  const line = [50, 75, 100, 150].map((v) => { let lo = 1, hi = 90; if (!hit(make, v, 89, 2).m.wrecked) return `${(v * 3.6).toFixed(0)} km/h: none`; while (hi - lo > 0.5) { const d = (lo + hi) / 2; if (hit(make, v, d, 2).gone) hi = d; else lo = d; } return `${(v * 3.6).toFixed(0)} km/h: ${hi.toFixed(0)}`; }); console.log(`      ${name}, degrees down from which nothing is left: ${line.join(', ')}`);
}
// 4. the same rule for something else entirely
{
  const small = hit(truck, 15, 10, 6), big = hit(truck, 60, 60, 3); say(!small.m.wrecked && small.m.R[4] > 0.9 && big.m.wrecked && big.events === 1, 'a truck comes down a small drop at 54 km/h on its wheels and drives on; thrown at the ground at 216 km/h it is gone');
}
// 5. where it was there is nothing to hit, and a recording shows the end
{
  const w = new World(field, 3), rec = new Recorder(); w.watcher = rec; const m = new Machine(spitfire(), [0, 40, 0], attitude(0, -0.6), [110, -75, 0]), o = new Machine(bf109(), [-400, 300, 200], attitude(0), [120, 0, 0]); w.machines.push(m, o); rec.introduce(m, { name: 'You', you: true, side: 0 }, 4); rec.introduce(o, { side: 1 }); for (const k of [m, o]) k.running(0.9, 85); m.pierce(m.index['upper fuel tank'], 100);
  let end = 0; while (!end && w.time < 5) { w.step(); for (const e of w.events) if (e.type === 'wreck') end = w.time; w.events.length = 0; } rec.mark('down', w.time, { who: m, end: finished(m) }); const at: V3 = [...m.pos], fuel = m.stores.fuel;
  w.rounds.push({ from: o, kind: belt151[0], speed: 760, pos: [at[0] - 30, at[1] + 1, at[2]], was: [at[0] - 30, at[1] + 1, at[2]], vel: [700, 0, 0], age: 0 }); o.pos = [at[0] - 20, at[1] + 1.5, at[2]]; o.vel = [120, 0, 0]; const whole = [...o.hp].join(); let hits = 0; for (let i = 0; i < 60; i++) { w.step(); for (const e of w.events) if (e.type === 'hit') hits++; w.events.length = 0; o.pos[1] = at[1] + 1.5; } while (w.time < end + 3) { o.pos = [at[0], 300, 0]; w.step(); }
  say(end > 0 && !hits && [...o.hp].join() === whole && m.pos.join() === at.join() && m.stores.fuel === fuel, 'once it is gone, rounds and others pass through the place and it does not change any more');
  const f = unpack(pack(rec.flight)), r = new Replay(f, field, (n) => [spitfire(), bf109()].find((p) => p.name === n)); let seen = 0, when = 0; for (let t = 0; t < f.length; t += 1 / 60) { r.go(t); for (const e of f.entries) if (e.type === 'wreck' && e.t > t - 1 / 60 && e.t <= t && r.revive(e)) seen++; if (!when && !r.world.machines[0].awake) when = t; } r.go(end - 0.3); const back = r.world.machines[0].awake;
  say(seen === 1 && Math.abs(when - end) < 0.05 && back && rows(f)[0].end?.how === 'flew into the ground' && lines(f).some((l) => l.text === 'You went down: flew into the ground'), `played back it goes ${(when - end).toFixed(2)} s after it did, is there again on going back, and the debrief says: ${lines(f).filter((l) => l.kind === 'loss').map((l) => l.text).join()}`);
}
process.exit(bad ? 1 : 0);
