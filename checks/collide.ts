/** Two machines in the same place at the same time: whether it is noticed, what it breaks, and what a damaged airscrew does afterwards. */
import { World, RATE } from '../src/sim/world';
import { Machine, BENDS } from '../src/sim/machine';
import { Recorder, pack, unpack } from '../src/sim/recorder';
import { Replay } from '../src/sim/replay';
import { finished } from '../src/sim/fate';
import { attitude, dice, add, sub, mul, len, unit, type Quat, type V3 } from '../src/sim/math';
import { Platform } from '../src/sim/platform';
import type { Blueprint } from '../src/sim/parts';
import { spitfire } from '../src/vehicles/spitfire';
import { bf109 } from '../src/vehicles/bf109';
import { fw190 } from '../src/vehicles/fw190';
import { p47 } from '../src/vehicles/p47';
import { a6m2 } from '../src/vehicles/a6m2';
import { essex, DECK } from '../src/vehicles/essex';
import { truck } from '../src/vehicles/truck';
import { lines, rows } from '../src/game/debrief';
import { rig } from './_lab';

let bad = 0; const say = (ok: boolean, t: string) => { console.log(`  ${ok ? 'ok ' : 'BAD'} ${t}`); if (!ok) bad++; };
const sky = { height: () => -1e6, firm: () => 1 }, all = [['Spitfire', spitfire], ['Bf 109', bf109], ['Fw 190', fw190], ['P-47', p47], ['Zero', a6m2]] as const;
type Make = () => Blueprint;
/** two that would have their weight in the same place `off` apart after `T` s, seen from the first, the second flying at `heading` */
function two(A: Make, B: Make, va: number, vb: number, heading: number, off: V3, seed = 1, T = 0.3, secs = 1.2, each?: (w: World) => void) {
  const w = new World(sky, seed), vB: V3 = [vb * Math.cos(heading), 0, vb * Math.sin(heading)], a = new Machine(A(), [-va * T, 3000, 0], attitude(0), [va, 0, 0]).vary(dice(seed)), b = new Machine(B(), add([0, 3000, 0], sub(off, mul(vB, T))), attitude(heading), vB).vary(dice(seed + 50));
  w.machines.push(a, b); for (const m of [a, b]) if (m.foils.length) { m.running(0.9, 85); m.inputs.throttle = 0.8; }
  let met = 0, fast = 0, slowest = 0; const gone: string[][] = [[], []];
  for (let i = 0; i < RATE * secs; i++) { const t = performance.now(); w.step(); slowest = Math.max(slowest, performance.now() - t); each?.(w); for (const e of w.events) { if (e.type === 'clash') { met++; fast = e.fast; } if (e.type === 'break' && e.off) gone[e.who === a ? 0 : 1].push(e.part.id); } w.events.length = 0; }
  return { w, a, b, met, fast, gone, slowest };
}
const outer = (ids: string[]) => ids.filter((k) => /^wing/.test(k)).map((k) => +k.slice(-1)), foils = (m: Machine) => m.plan.parts.filter((p, i) => p.kind === 'foil' && m.gone[i]).map((p) => p.id);

// 1. head on, fast: nothing is left of either, whoever they are
let left = 0; for (const [na, A] of all) for (const [nb, B] of all) {
  const k = [0, 1, 2].map((s) => two(A, B, 130, 130, Math.PI, [0, 0.2 * (s - 1), 0.25 * (s - 1)], s + 1, 0.3 + s * 0.0013));
  if (!k.every((r) => r.a.wrecked && r.b.wrecked && r.met === 1)) left++, say(false, `${na} into ${nb} head on: ${k.map((r) => `${finished(r.a) || 'flying'} and ${finished(r.b) || 'flying'}`).join(', ')}`);
}
say(!left, `nose to nose at 940 km/h, 16 pairs three times each: ${left ? `${left} pairs leave something` : 'nothing is left of any'}`);
// 2. the ram that showed it was missed: Jason's flight of 24 December 2026 at 72.1 s, a P-47 and a Bf 109 whose middles never came nearer than 5 m
{
  const w = new World(sky, 1), put = (make: Make, pos: V3, q: Quat, vel: V3) => { const m = new Machine(make(), add([0, 2853, 0], pos), q, vel); m.running(0.9, 90); m.inputs.throttle = 1; w.machines.push(m); return m; };
  const a = put(p47, [0, 0, 0], [0.2198, -0.9615, -0.0767, 0.1463], [-105.79, -53.77, 21.09]), b = put(bf109, [-14.318, -8.584, 7.244], [-0.2286, -0.0993, -0.1947, -0.9487], [84.9, 27.97, -12.62]); b.abandon(); let near = 99, met = 0; const off: string[][] = [[], []];
  for (let i = 0; i < RATE; i++) { w.step(); near = Math.min(near, len(sub(a.pos, b.pos))); for (const e of w.events) { if (e.type === 'clash') met++; if (e.type === 'break' && e.off) off[e.who === a ? 0 : 1].push(e.part.id); } w.events.length = 0; }
  say(met === 1 && near > 4.5 && outer(off[0]).length > 0 && outer(off[1]).length > 0, `the P-47 and the 109 that went through each other ${near.toFixed(1)} m apart now meet: the P-47 loses ${foils(a).join(', ')}, the 109 ${foils(b).join(', ')}`);
}
// 3. a clipped wing costs the end of a wing and no more
{
  const lose = [0.7, 1.4].map((over) => {
    const a = new Machine(p47(), [0, 0, 0], attitude(0)), b = new Machine(bf109(), [0, 0, 0], attitude(Math.PI)), ta = a.place(a.plan.parts[a.index['wing R8']].at), tb = b.place(b.plan.parts[b.index['wing R8']].at), z = ta[2] - tb[2] + 0.7 - over;
    return [1, 2, 3, 4, 5, 6].map((s) => two(p47, bf109, 130, 130, Math.PI, [0, ta[1] - tb[1], z], s, 0.05 + s * 0.0007));
  }).flat(), ends = lose.flatMap((k) => [k.a, k.b].map((m) => foils(m))), hit = lose.filter((k) => k.met).length;
  say(hit === lose.length && lose.every((k) => !k.a.wrecked && !k.b.wrecked && !finished(k.a) && !finished(k.b)) && ends.every((e) => e.every((id) => /^wing R[678]$/.test(id))) && ends.filter((e) => e.length).length > 8, `wing tips that overlap by 0.7 and 1.4 m at 940 km/h, 12 passes: ${hit} noticed, lost ${[...new Set(ends.map((e) => (e.length ? `the outer ${e.length} of 8` : 'nothing')))].join(', ')}, all still flying`);
  say(lose.every((k) => len(k.a.vel) > 115 && len(k.b.vel) > 110), 'and neither is stopped by it');
}
// 4. how it is cut into ticks does not matter: nothing slips through, however fast
{
  let missed = 0, n = 0; for (let i = 0; i < 40; i++) { const k = two(spitfire, bf109, 220, 220, Math.PI, [0, 0.1, 6], 3, 0.1 + i / 40 / RATE * 3, 0.2); n++; if (!k.met || !foils(k.b).length) missed++; } say(!missed, `wing through wing at 1,580 km/h, ${n} times a fraction of a tick apart: ${missed} got through whole`);
  const c = two(bf109, spitfire, 130, 130, Math.PI, [0, 4, 0]), alone = new World(sky, 1), m = new Machine(bf109(), [-39, 3000, 0], attitude(0), [130, 0, 0]).vary(dice(1)); alone.machines.push(m); m.running(0.9, 85); m.inputs.throttle = 0.8; for (let i = 0; i < RATE * 1.2; i++) alone.step();
  say(!c.met && c.a.pos.join() === m.pos.join() && c.a.q.join() === m.q.join(), 'passing 4 m over each other: not touched, and flies on exactly as if alone');
}
// 5. the push is where they touch, and what one gives the other gets
{
  const t = two(truck, truck, 12, 0, 0, [0, 0, 0.9], 1, 0.6, 1.4), gives = t.a.mass * (12 - t.a.vel[0]), gets = t.b.mass * t.b.vel[0];
  say(t.met === 1 && Math.abs(gives - gets) < 0.12 * gives && Math.abs(t.b.omega[1]) > 0.05 && !t.a.wrecked && !t.b.wrecked, `a truck into the back corner of another at 43 km/h: one loses ${gives.toFixed(0)} N s and the other gains ${gets.toFixed(0)}, it is turned at ${Math.abs(t.b.omega[1] * 57.3).toFixed(0)} degrees/s, and both are still trucks`);
  const f = two(truck, truck, 45, 45, Math.PI, [0, 0, 0], 1, 0.2, 0.6); say(f.a.wrecked && f.b.wrecked, 'two of them head on at 160 km/h each: neither is');
  const p = two(p47, truck, 90, 0, Math.PI / 2, [0, 0, 0], 1, 0.3, 0.7); say(p.met === 1 && p.b.wrecked, `a P-47 into a truck at 320 km/h: the truck is gone, the P-47 ${finished(p.a) || 'flies on'}`);
}
// 6. what has gone is not there to be hit
{
  const run = (cut: boolean) => two(p47, bf109, 130, 130, Math.PI, [0, 0, 7.5], 2, 0.3, 0.5, cut ? (w) => { if (w.time < 1.5 / RATE) for (const m of w.machines) for (const id of ['wing R2']) m.lose(m.index[id], w); } : undefined), whole = run(false), torn = run(true);
  say(whole.met === 1 && !torn.met, 'wings that meet do not once they have been shot off');
}
// 7. an airscrew in somebody's tail: cuts it, is damaged by it, and the engine shakes on
{
  const cut = [1, 2, 3, 4].map((s) => two(p47, bf109, 135, 120, 0, [11, -0.2, 0], s, 0.1, 1.3)), r = cut.map((k) => k.a.rotors[0]);
  say(cut.every((k) => k.b.gone[k.b.index['rear body']] || foils(k.b).some((f) => /^(tail|fin)/.test(f))) && r.every((k, i) => Math.max(...k.short) > 0.005 && !cut[i].a.dead[cut[i].a.index.airscrew]) && cut.every((k) => k.a.motors[0].running), `a P-47 noses into a 109's tail 54 km/h faster: the airscrew cuts off ${[...new Set(cut.flatMap((k) => k.gone[1]).map((p) => p.replace(/ [RL]?\d$/, '')))].slice(0, 5).join(', ')}, its worst blade is ${(Math.min(...r.map((k) => Math.max(...k.short))) * 100).toFixed(0)} to ${(Math.max(...r.map((k) => Math.max(...k.short))) * 100).toFixed(0)}% shorter, and the engine runs on`);
}
// 8. a damaged one: less thrust, a shake that goes with the square of the speed, and an engine that does not stand it for ever
for (const [name, make] of all) {
  const fly = (short: number, throttle: number, secs: number) => { const { m, run } = rig(make(), 1500, 125, throttle), k = m.rotors[0]; if (short) m.chop(m.index[k.part.id], short * short * BENDS * k.part.mass! * 0.6 / k.part.blades * 2 / (100 * 100), 100, 1, m.pos, new World(sky, 4), m); const was = m.health(m.motors[0].part.id); let thrust = 0, n = 0, shake = 0, lasted = secs; run(secs, () => unit([1, 0, 0]), (t) => { if (lasted === secs && m.health(m.motors[0].part.id) <= 0) lasted = t; if (t > 0.3 && t < 1.3) { thrust += k.thrust; shake += m.shake; n++; } }); return { thrust: thrust / n, shake: shake / n, was, end: m.health(m.motors[0].part.id), lasted, power: m.motors[0].power, short: Math.max(...k.short), om: m.shafts[0].omega }; };
  const rate = (k: { was: number, end: number, lasted: number }) => (k.was - k.end) / k.lasted; // by the second, since a small engine can be worn out either way before the minute is up
  const good = fly(0, 1, 5), hurt = fly(0.15, 1, 60), eased = fly(0.15, 0.25, 60), more = fly(0.3, 1, 60);
  say(!good.shake && hurt.thrust < good.thrust * 0.97 && hurt.shake > 0.05 && eased.shake < hurt.shake * 0.75 && hurt.end < hurt.was - 0.005 && more.end <= hurt.end && rate(eased) < rate(hurt) / 2, `${name}: ${(hurt.short * 100).toFixed(0)}% off one blade costs ${((1 - hurt.thrust / good.thrust) * 100).toFixed(0)}% of the thrust and shakes at ${hurt.shake.toFixed(2)} g, throttled back ${eased.shake.toFixed(2)}; a minute wears the engine from ${(hurt.was * 100).toFixed(0)} to ${(hurt.end * 100).toFixed(0)}%, throttled back to ${(eased.end * 100).toFixed(0)}${eased.end <= 0 ? ` (after ${eased.lasted.toFixed(0)} s against ${hurt.lasted.toFixed(0)})` : ''}. With ${(more.short * 100).toFixed(0)}% off it shakes at ${more.shake.toFixed(2)} g and the engine ends at ${(more.end * 100).toFixed(0)}%`);
}
// 9. blades that touch the ground, or a deck high above it
for (const [name, make] of all) {
  const over = (dip: number, deck = false) => { const w = new World({ height: () => (deck ? -50 : 0), firm: () => 1 }, 2), top = deck ? DECK.top : 0, p = make(), r = p.parts.find((k) => k.kind === 'rotor')!, m = new Machine(p, [0, 0, 0], attitude(0), [50, 0, 0]); if (r.kind !== 'rotor') throw 0; m.pos[1] = top + r.radius - dip - (r.at[1] - m.cg[1]); m.running(0.8, 85); w.machines.push(m); if (deck) w.platforms.push(new Platform({ raft: essex, from: [60, 0], heading: 0, speed: 10, sea: { trains: [], seed: 1 }, wind: [0, 0, 0] })); for (let i = 0; i < RATE * 0.25; i++) { m.pos[1] = top + r.radius - dip - (r.at[1] - m.cg[1]); m.q = attitude(0); m.omega = [0, 0, 0]; m.vel[1] = 0; w.step(); } return m; };
  const clear = over(-0.02), touch = over(0.1), deep = over(1.2), k = touch.rotors[0], above = over(-0.02, true), on = over(0.1, true), worst = Math.max(...on.rotors[0].short);
  say(!clear.rotors[0].short.some((x) => x) && Math.max(...k.short) > 0.03 && Math.max(...k.short) < 0.2 && !touch.dead[touch.index.airscrew] && touch.motors[0].running && (!!deep.dead[deep.index.airscrew] || !deep.motors[0].running), `${name}: 2 cm clear of the runway nothing happens, 10 cm into it bends ${k.short.filter((x) => x > 0.01).length} of ${k.short.length} blades by up to ${(Math.max(...k.short) * 100).toFixed(0)}% and it shakes at ${touch.shake.toFixed(2)} g with the engine running, 1.2 m into it ${deep.dead[deep.index.airscrew] ? 'breaks the airscrew off' : 'stops the engine dead'}`);
  say(!above.rotors[0].short.some((x) => x) && worst > 0.03 && worst < 0.2 && on.motors[0].running, `${name}: the same over a moving deck: clear of it nothing, 10 cm into it bends blades by up to ${(worst * 100).toFixed(0)}%`);
}
// 10. told afterwards for what it was
{
  const rec = new Recorder(); two(p47, bf109, 130, 130, Math.PI, [0, 0, 0], 1, 0.3, 1, (w) => { if (!w.watcher) { w.watcher = rec; rec.introduce(w.machines[0], { name: 'You', you: true, side: 0 }, 4); rec.introduce(w.machines[1], { name: 'Bf 109', side: 1 }); } for (const m of w.machines) if (finished(m) && !rec.flight.entries.some((e) => e.type === 'down' && e.who === w.machines.indexOf(m))) rec.mark('down', w.time, { who: m, end: finished(m) }); });
  const f = unpack(pack(rec.flight)), text = lines(f).map((l) => l.text), r = new Replay(f, sky, (n) => [p47(), bf109()].find((p) => p.name === n)); let seen = 0; for (let t = 0; t < f.length; t += 1 / 60) { r.go(t); for (const e of r.world.events) if (e.type === 'clash' || (e.type === 'wreck' && e.by)) seen++; }
  say(text.some((t) => /^You collided with Bf 109, closing at 9\d\d km\/h$/.test(t)) && text.some((t) => /^You collided with Bf 109 and went down: smashed to pieces$/.test(t)) && !text.some((t) => /ground|shot/.test(t)) && rows(f)[0].kills === 0 && seen === 3, `the debrief: ${text.filter((t) => /collided/.test(t)).join('; ')}. Played back it is there too`);
}
// 11. what it costs: 64 of them, close but not touching, and the dearest tick there is
{
  const crowd = (n: number) => { const w = new World(sky, 1); for (let i = 0; i < n; i++) { const m = new Machine((i & 1 ? spitfire : bf109)(), [(i % 8) * 14, 3000 + (i >> 3) * 6, (i >> 3) * 13], attitude(0), [120, 0, 0]); m.running(0.9, 85); m.inputs.throttle = 0.8; w.machines.push(m); } return w; };
  const w = crowd(64); for (let i = 0; i < 20; i++) w.step(); const c0 = process.cpuUsage().user; for (let i = 0; i < 200; i++) w.step(); const c1 = process.cpuUsage().user; for (let i = 0; i < 200; i++) w.clashes.step(w.machines, 0, w.time, w); const c2 = process.cpuUsage().user, worst = Math.min(...[1, 2, 3].map((s) => two(p47, bf109, 130, 130, Math.PI, [0, 0, 0], s).slowest));
  say((c2 - c1) / (c1 - c0) < 0.25, `64 packed wing tip to wing tip: looking for collisions is ${((c2 - c1) / (c1 - c0) * 100).toFixed(0)}% of the whole sim; two in the act of colliding take ${worst.toFixed(1)} ms in the worst tick`);
}
process.exit(bad ? 1 : 0);
