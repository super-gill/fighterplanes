/** Damage: what a hit stops and what it leaves alone, on each aircraft, and how many hits it takes. */
import { World, RATE } from '../src/sim/world';
import { Machine } from '../src/sim/machine';
import { attitude, dice, unit, type V3 } from '../src/sim/math';
import type { Blueprint, Round } from '../src/sim/parts';
import { spitfire } from '../src/vehicles/spitfire';
import { bf109 } from '../src/vehicles/bf109';
import { fw190 } from '../src/vehicles/fw190';
import { p47 } from '../src/vehicles/p47';
import { a6m2 } from '../src/vehicles/a6m2';
import { belt131, belt151, belt303, belt50, beltHispano } from '../src/vehicles/materials';
import { spitfireBook, bf109Book, fw190Book, p47Book, a6m2Book } from '../src/vehicles/book';
import { words, damage } from '../src/game/advice';
import { Body } from '../src/sim/body';
import { failing } from '../src/sim/fate';
import { ended } from '../src/game/ends';
import { Model } from '../src/render/model';
import { Loose } from '../src/render/torn';
import { rig, sky } from './_lab';

let bad = 0; const say = (ok: boolean, t: string) => { console.log(`  ${ok ? 'ok ' : 'BAD'} ${t}`); if (!ok) bad++; };
const up = (plan: Blueprint, alt = 3000, speed = 130, seed = 1) => { const w = new World(sky, seed), m = new Machine(plan, [0, alt, 0], attitude(0, 0.02), [speed, 0, 0]); w.machines.push(m); m.shafts[0].omega = 0.92 * m.motors[0].part.rated / m.motors[0].part.gear; m.motors[0].temp = 90; m.rotors[0].pitch = 0.64; m.inputs.throttle = 1; return { w, m }; };
/** one round along a line through a point of the plan */
const shoot = (w: World, m: Machine, kind: Round, v0: number, at: V3, way: V3) => { const d = unit(way), p = m.place([at[0] - d[0] * 9, at[1] - d[1] * 9, at[2] - d[2] * 9]), u = [0, 1, 2].map((i) => m.R[i * 3] * d[0] + m.R[i * 3 + 1] * d[1] + m.R[i * 3 + 2] * d[2]), v = (kind.speed ?? v0) * 0.85; w.rounds.push({ from: null as never, kind, speed: kind.speed ?? v0, pos: p, was: [...p], vel: [0, 1, 2].map((i) => u[i] * v + m.vel[i]) as V3, age: 0 }); for (let i = 0; i < 6; i++) w.step(); };
const kill = (w: World, m: Machine, ...ids: string[]) => { for (const id of ids) { if (m.index[id] === undefined) throw new Error('no ' + id); m.hurt(m.index[id], 1e4, w); } };
const both = [['Spitfire', spitfire, spitfireBook], ['Bf 109', bf109, bf109Book], ['Fw 190', fw190, fw190Book], ['P-47', p47, p47Book], ['Zero', a6m2, a6m2Book]] as const;

// 1. every name in the plans leads somewhere
for (const [name, make] of both) {
  const p = make(), ids = new Set(p.parts.map((k) => k.id)), sup = new Set(p.supplies!.map((k) => k.id)), miss: string[] = [], want = (id: string | undefined, of: Set<string>) => { if (id !== undefined && !of.has(id)) miss.push(id); };
  for (const k of p.parts) { want(k.parent, ids); if (k.kind === 'launcher') { want(k.box, ids); k.by?.forEach((b) => want(b, sup)); want(k.store, new Set(p.stores.map((s) => s.id))); } if (k.kind === 'contact') k.breaks?.forEach((b) => want(b, ids)); if (k.kind === 'foil') k.hinges?.forEach((h) => want(h.via, ids)); if (k.kind === 'rotor') want(k.by, sup); if (k.kind === 'motor') k.changeBy?.forEach((b) => want(b, sup)); }
  for (const a of p.actuators) { want(a.via, ids); want(a.hand, ids); a.by?.forEach((b) => want(b, sup)); a.tears?.parts.forEach((b) => want(b, ids)); }
  for (const s of p.supplies!) { s.through.forEach((t) => want(t.part, ids)); want(s.made?.by, ids); want(s.vital?.part, ids); }
  say(p.parts.length === ids.size && !miss.length, `${name}: ${p.parts.length} parts, ${sup.size} supplies, every name leads to a part${miss.length ? `: not ${miss}` : ''}`);
}
// 2. flown hard but within reason nothing gives; too fast, too much and pushed too far, it does
for (const [name, make] of both) {
  const { w, m, run } = rig(make(0.6), 3000, 170, 1.1); let g = 0; run(12, (t) => unit([Math.cos(t), 0.2, Math.sin(t)]), () => { g = Math.max(g, m.load[1]); }, { pitch: 1, roll: 0, yaw: 0 });
  say(!m.gone.some((k) => k) && m.strong === 1 && !m.foils.some((f) => f.set), `${name}: full elevator at 600 km/h with the instructor on, up to ${g.toFixed(1)} g: nothing bends`); void w;
  const d = rig(make(0.6), 8000, 170, 1.1); let first = 0, what = ''; d.run(45, () => unit([0.5, -0.86, 0]), () => { for (const e of d.w.events) if (!first && (e.type === 'shed' || e.type === 'break')) { first = d.m.ias * 3.6; what = e.type === 'shed' ? e.on : e.part.id; } d.w.events.length = 0; });
  say(first > (make === a6m2 ? 640 : 770) && first < (make === fw190 ? 1000 : make === p47 ? 960 : make === a6m2 ? 740 : 920), // War Thunder has the 190 good for 912, the Zero for 660, the other two for less than 800
     `${name}: in a full power dive the ${what} go first, at ${first.toFixed(0)} km/h`);
}
{
  const { m, run, w } = rig(spitfire(), 1500, 142, 1); run(1, () => unit([1, 0, 0])); m.plan.actuators[0].holdQ = 1e9; let most = 0; m.inputs.pitch = 1; // a pull no pilot could hold, as fast as the wing can still take
  for (let i = 0; i < RATE * 2; i++) { w.step(); most = Math.max(most, m.load[1]); } const bent = Math.max(...m.foils.map((f) => f.set));
  say(!m.gone.some((g) => g) && bent > 0.02 && m.strong < 1, `Spitfire: snatched to ${most.toFixed(1)} g with full tanks the wing stays on but bends for good, down to ${(m.strong * 100).toFixed(0)}% of its strength`);
}
// 3. what each supply stops
{
  const s = up(spitfire()), b = up(bf109()); kill(s.w, s.m, 'air bottles'); s.m.pierce(s.m.index['air bottles'], 50); kill(b.w, b.m, 'battery', 'generator'); b.m.pierce(b.m.index.battery, 200);
  for (const x of [s, b]) { x.m.inputs.flaps = 1; x.m.inputs.guns = x.m.inputs.cannon = 1; for (let i = 0; i < RATE * 3; i++) x.w.step(); x.m.inputs.guns = x.m.inputs.cannon = 0; }
  let sf = 0, bf = 0; for (const x of [s, b]) { x.w.rounds.length = 0; x.m.inputs.guns = x.m.inputs.cannon = 1; x.w.step(); x.w.step(); if (x === s) sf = x.w.rounds.length; else bf = x.w.rounds.length; }
  say(!s.m.has('air') && sf === 0 && s.m.actuator('flaps') < 0.01 && s.m.motors[0].running, 'Spitfire without air: guns silent, flaps stay up, engine runs');
  const pitch = b.m.rotors[0].pitch; b.m.inputs.throttle = 0.3; for (let i = 0; i < RATE * 3; i++) b.w.step();
  say(!b.m.has('current') && bf === 0 && b.m.actuator('flaps') > 0.1 && b.m.rotors[0].pitch === pitch && b.m.motors[0].running, 'Bf 109 without current: guns silent and the airscrew stuck at one pitch, but the hand wound flaps still move and the engine runs');
  const high = (hit: boolean) => { const { w, m } = up(spitfire(), 7500, 150); if (hit) { kill(w, m, 'battery', 'generator'); m.pierce(m.index.battery, 5000); } m.inputs.throttle = 1.1; for (let i = 0; i < RATE * 8; i++) w.step(); return m.motors[0].power / 745.7; }, a = high(false), z = high(true);
  say(z < a * 0.8, `Spitfire at 7,500 m without current: the blower stays in low gear, ${z.toFixed(0)} hp instead of ${a.toFixed(0)}`);
  for (const [name, make] of both.slice(0, 2)) { const { w, m } = up(make(), 2000, 80); m.inputs.gear = 1; m.pierce(m.index['hydraulic pipes'], 60); for (let i = 0; i < RATE * 15; i++) w.step(); const out = m.actuator('gear'); m.inputs.gear = 0; for (let i = 0; i < RATE * 8; i++) w.step(); say(!m.has('hydraulics') && out > 0.95 && m.actuator('gear') > 0.95, `${name} without hydraulic oil: wheels come down and cannot be raised again`); }
}
{
  const { w, m } = up(fw190(), 2000, 80); m.inputs.gear = m.inputs.flaps = 1; for (let i = 0; i < RATE * 3; i++) w.step(); kill(w, m, 'battery', 'generator'); m.pierce(m.index.battery, 200); for (let i = 0; i < RATE * 2; i++) w.step(); const flaps = m.actuator('flaps'); m.inputs.guns = m.inputs.cannon = 1; for (let i = 0; i < RATE * 12; i++) w.step(); const out = m.actuator('gear'), shots = w.rounds.length; m.inputs.gear = m.inputs.flaps = 0; for (let i = 0; i < RATE * 8; i++) w.step();
  say(!m.has('current') && shots === 0 && out > 0.95 && m.actuator('gear') > 0.95 && flaps < 0.95 && m.actuator('flaps') > 0.2 && m.motors[0].running, 'Fw 190 without current, on which nearly everything runs: guns silent, flaps stuck part way, wheels fall down and stay down, engine runs');
}
// a generator does not need its battery, nor a battery its generator; without both, or with the engine stopped as well, the current is gone and stays gone
for (const [name, make] of both) { if (!make().supplies?.some((k) => k.id === 'current')) continue; // the Zero needs none to fly or fight
  const go = (off: boolean, ...hit: string[]) => { const { w, m } = up(make()); for (const id of hit) { kill(w, m, id); if (id === 'battery') m.pierce(m.index[id], 84); } if (off) m.inputs.ignition = 0; let on = 0, flips = 0, was = m.has('current'), fired = 0; const n = RATE * 13; for (let i = 0; i < n; i++) { if (i === RATE * 10) { m.inputs.guns = m.inputs.cannon = 1; was = m.has('current'); fired = m.launchers.reduce((a, l) => a + l.count, 0); } w.step(); w.rounds.length = 0; w.events.length = 0; if (i >= RATE * 10) { const o = m.has('current'); on += +o / RATE / 3; flips += +(o !== was); was = o; } } return { on, flips, shots: m.launchers.reduce((a, l) => a + l.count, 0) - fired, told: words(m, new Body(), undefined).map((k) => k.id) }; };
  const all = go(false), cell = go(false, 'battery'), gen = go(false, 'generator'), none = go(false, 'battery', 'generator'), still = go(true, 'battery'), steady = [all, cell, gen, none, still].every((k) => k.flips === 0), byAir = name === 'Spitfire';
  say(steady && all.on > 0.99 && cell.on > 0.99 && gen.on > 0.99 && none.on === 0 && still.on === 0 && cell.shots === all.shots && gen.shots === all.shots && (byAir ? none.shots === all.shots : none.shots === 0 && still.shots === 0) && !cell.told.includes('current gone') && cell.told.includes('battery gone') && !all.told.includes('battery gone') && none.told.includes('current gone') && !none.told.includes('battery gone'),
    `${name}: battery shot out with the engine running: current stays on, ${cell.shots} rounds in 3 s against ${all.shots} unhurt, and the player is told so; without the generator too, or with the engine stopped, it is gone (${none.shots} rounds)`);
}
// cylinders of an air cooled engine: no radiator to lose, and the rest run on
{
  const go = (hits: number) => { const { m, w, run } = rig(fw190(0.6), 1500, 140, 1); run(3, () => unit([1, 0, 0])); for (let k = 0; k < hits; k++) { m.pierce(m.index[`cylinder ${k + 1}`], 47); kill(w, m, `cylinder ${k + 1}`); } run(5, () => unit([1, 0, 0])); return m; }, all = go(0), some = go(3);
  say(Math.abs(some.motors[0].power / all.motors[0].power - 11 / 14) < 0.04 && some.motors[0].running && some.supply('oil')!.out > 0, `Fw 190 with three of 14 cylinders shot out: runs on at ${(some.motors[0].power / all.motors[0].power * 100).toFixed(0)}% power, losing oil; all of it is gone in ${(some.supply('oil')!.left / some.supply('oil')!.out / 60).toFixed(0)} minutes`);
}
// 4. coolant and oil
for (const [name, make] of both) {
  const time = (what: string, cut: boolean) => { const { w, m, run } = rig(make(0.6), 2000, 140, 1), t0 = m.motors[0]; void run; void t0; m.motors[0].temp = 95; m.inputs.cut = cut ? 1 : 0; m.pierce(m.index[what], 75); let dry = 0, dead = 0; for (let i = 0; i < RATE * 900 && !dead; i++) { m.vel = [140, 0, 0]; m.q = attitude(0, 0.02); m.omega = [0, 0, 0]; w.step(); if (!dry && !m.has(what === 'oil tank' ? 'oil' : 'coolant')) dry = i / RATE; if (m.dead[m.index.engine]) dead = i / RATE; } return { dry, dead }; };
  const o = time('oil tank', false), a = make === fw190 || make === p47 || make === a6m2 ? null : time('radiator R', false); if (a) say(a.dry > 30 && a.dead > a.dry && a.dead < 600, `${name}: one rifle bullet through a radiator: dry after ${a.dry.toFixed(0)} s, engine seized after ${a.dead.toFixed(0)} s (pilots remembered anything from one to fifteen minutes)`);
  say(o.dead > 60 && o.dead < 900, `${name}: one through the oil tank: dry after ${o.dry.toFixed(0)} s, seized after ${o.dead.toFixed(0)} s`);
  if (name === 'Bf 109') { const c = time('radiator R', true); say(!c.dry && !c.dead, 'Bf 109 with the valve of that radiator shut: still running after 15 minutes at 100% throttle'); }
}
// 5. armour
{
  const run = (make: () => Blueprint, kind: Round, v0: number, strip: string[]) => { let hurt = 0; for (let k = 0; k < 40; k++) { const p = make(); p.parts = p.parts.filter((q) => !strip.includes(q.id)); const { w, m } = up(p, 3000, 130, k + 1), z = p.parts.find((q) => q.id === 'pilot') as { zone: { at: V3 } }; shoot(w, m, kind, v0, [z.zone.at[0], z.zone.at[1] + (w.random() - 0.5) * 0.3, (w.random() - 0.5) * 0.25], [1, 0.02 * (w.random() - 0.5), 0]); if (m.health('pilot') < 1) hurt++; } return hurt / 40 * 100; };
  const plates = ['back armour', 'tank armour'], a = run(bf109, belt303[1], 744, []), b = run(bf109, belt303[1], 744, plates), c = run(bf109, belt303[0], 744, []), d = run(spitfire, belt131[0], 730, []), e = run(fw190, belt303[0], 744, []), f = run(fw190, beltHispano[1], 860, []);
  say(e <= 5 && f > 30, `from dead astern the pilot of the 190 is hit by ${e}% of .303 piercing rounds and ${f}% of 20 mm piercing`);
  say(a === 0 && c === 0 && d > 30, `from dead astern the pilot is hit by ${c}% of .303 piercing rounds in the 109 (fuel and two plates in the way; incendiary ${a}%, ${b}% without the plates), and by ${d}% of 13 mm piercing in the Spitfire`);
}
// 6. wounds
{
  const { w, m } = up(spitfire()), b = new Body(); m.pierce(m.index['pilot'], 47); let out = 0, dead = 0, t = 0; for (; t < 900 && !dead; t += 1 / RATE) { m.vel = [130, 0, 0]; m.q = attitude(0, 0.02); m.omega = [0, 0, 0]; w.step(); b.step(1 / RATE, 1, m.supply('blood')!.left / 5); if (!out && b.out) out = t; if (m.brainless) dead = t; }
  say(out > 40 && dead > out && dead < 600, `a rifle wound in the chest: faint after ${out.toFixed(0)} s, dead after ${dead.toFixed(0)} s`);
  const hard = (hit: boolean) => { const { m } = up(spitfire(), 3000, 200); if (hit) m.hurt(m.index["pilot's right arm"], 8, { events: [], shots: [], random: () => 0, wind: () => [0, 0, 0], ground: sky }); return m.holds(m.actIndex.elevator); };
  say(hard(true) < hard(false) * 0.6, `hit in the arm the pilot moves the elevator against ${(hard(true) / hard(false) * 100).toFixed(0)}% of the air load`);
}
// 7. hits to finish it: rounds spread over the middle of the aircraft. No wartime count for these types was found, so this is watched, not judged against a source
for (const [name, make, guns] of [['Bf 109', bf109, [['.303', belt303, 744], ['20 mm Hispano', beltHispano, 860]]], ['Fw 190', fw190, [['.303', belt303, 744], ['20 mm Hispano', beltHispano, 860]]], ['Spitfire', spitfire, [['13 mm', belt131, 730], ['20 mm MG 151', belt151, 760]]], ['P-47', p47, [['13 mm', belt131, 730], ['20 mm MG 151', belt151, 760]]], ['Zero', a6m2, [['.303', belt303, 744], ['.50', belt50, 885]]]] as const) for (const [gun, belt, v0] of guns) {
  const row: string[] = []; let middle = 0;
  for (const [from, way] of [['astern', [1, -0.08, 0.05]], ['the side', [0.1, -0.15, 1]]] as [string, V3][]) {
    const n: number[] = [], why = new Map<string, number>();
    for (let k = 0; k < 40; k++) { const { w, m } = up(make(), 3000, 130, k * 7 + 1); let hits = 0, end = '', j = 0; while (!end && hits < 300 && j < 3000) { const q = () => w.random() + w.random() - 1; shoot(w, m, belt[j++ % belt.length], v0, [-0.8 + 2.2 * q(), 1.1 * q(), 2.4 * q()], way); for (const e of w.events) if (e.type === 'hit') hits++; w.events.length = 0; m.q = attitude(0); m.vel = [130, 0, 0]; m.omega = [0, 0, 0]; end = ended(failing(m)); } n.push(hits); why.set(end, (why.get(end) ?? 0) + 1); }
    n.sort((a, b) => a - b); middle = n[20]; row.push(`from ${from} ${n[20]} (${n[4]} to ${n[36]}; ${[...why].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([a, b]) => `${a} ${b}`).join(', ')})`);
  }
  say(gun.startsWith('20') ? middle >= 2 && middle <= 12 : middle >= 10 && middle <= 120, `${name} hit by ${gun}: ${row.join('; ')}`);
}
// 8. the player is told
{
  const { w, m } = up(bf109()), b = new Body(); m.pierce(m.index['radiator R'], 200); m.pierce(m.index["pilot's right arm"], 40); m.hurt(m.index["pilot's right arm"], 5, w); kill(w, m, 'battery', 'generator', 'rudder cables'); m.pierce(m.index.battery, 4000); m.foils[2].top = 0.5; m.weaken(m.foils[2], 0.01, 0, 0, w); m.pierce(m.index['fuel tank'], 300); m.ignite(m.index['fuel tank']); for (let i = 0; i < RATE; i++) w.step();
  const all = words(m, b, bf109Book), ids = all.map((k) => k.id); for (const k of all) console.log(`      ${k.head}. ${k.why}`); console.log(`      list: ${damage(m).map((d) => `${d.what} ${d.state}`).join(', ')}`);
  say(['fire', 'wound', 'coolant leak', 'fuel leak', 'current gone', 'rudder cables'].every((k) => ids.includes(k)) && ids.some((k) => k.startsWith('weak')) && !all.some((k) => /undefined|NaN|—/.test(k.head + k.why)), 'the player is told about each of them');
}
// 9. no two alike: aircraft differ as built and hits differ, the averages stay put, and the same seed always gives the same
for (const [name, make, V] of [['Spitfire', spitfire, 160], ['Bf 109', bf109, 185], ['Fw 190', fw190, 225], ['P-47', p47, 200], ['Zero', a6m2, 160]] as const) {
  const pull = (n: number) => { const { m, run, w } = rig(make(1), 1500, V, 1); if (n) { m.vary(dice(n)); w.random = dice(n + 99); } run(1, () => unit([1, 0, 0])); m.plan.actuators[0].holdQ = 1e9; m.inputs.pitch = 1; let g = 0; for (let i = 0; i < 300 && !m.cuts.length; i++) { w.step(); g = Math.max(g, m.load[1]); } const c = m.cuts[0]; return { g, id: c ? m.plan.parts[c.i].id : 'nothing', out: c ? Math.abs(c.at[2]) : 0 }; };
  const all = Array.from({ length: 40 }, (_, i) => pull(i + 1)), gs = all.map((k) => k.g).sort((a, b) => a - b), mean = gs.reduce((a, b) => a + b) / 40, plan = pull(0).g, outs = all.filter((k) => k.out).map((k) => k.out), again = pull(7);
  say(Math.abs(mean / plan - 1) < 0.03 && gs[39] - gs[0] > 0.8 && Math.max(...outs) - Math.min(...outs) > 0.4 && again.g === all[6].g && again.out === all[6].out, `${name}: 40 of them pulled till they broke: ${mean.toFixed(1)} g on average (${plan.toFixed(1)} as planned), from ${gs[0].toFixed(1)} to ${gs[39].toFixed(1)}, ${Math.min(...outs).toFixed(1)} to ${Math.max(...outs).toFixed(1)} m out, ${['R', 'L'].map((s) => all.filter((k) => k.id.startsWith(`wing ${s}`)).length).join(' right and ')} left`);
  const fly = (n: number) => { const { m, run } = rig(make(0.6), 3000, 150, 1.1); if (n) m.vary(dice(n)); run(6, (t) => unit([Math.cos(t / 2), 0.1, Math.sin(t / 2)])); return [...m.pos, ...m.vel, ...m.q].join(); };
  say(fly(0) === fly(3), `${name}: how it was built changes nothing while it is whole`);
}
{
  const at: V3 = [-0.7, -0.4, 2.2], end = (n: number) => { const { w, m } = up(spitfire(), 3000, 130, n); m.vary(dice(n)); shoot(w, m, belt151[0], 760, at, [0.2, 1, 0]); const f = m.foils.find((k) => k.part.id === 'wing R4')!; return `${f.sheet.toFixed(2)} ${m.plan.parts.filter((p, i) => m.sound(i) < 1).length}`; };
  const kinds = new Set(Array.from({ length: 20 }, (_, i) => end(i + 1))); say(kinds.size > 12 && end(4) === end(4), `the same shell in the same place on 20 Spitfires: ${kinds.size} different results`);
  const { w, m } = up(bf109()); m.vary(dice(3)); const f = m.foils.find((k) => k.part.id === 'wing L4')!, hole: V3 = [f.part.at[0], f.part.at[1], f.part.at[2] - f.part.half[2] * 0.5]; m.weaken(f, 0.9, 0.9, 0.9, w, hole); say(m.cuts.length === 1 && Math.abs(m.cuts[0].at[2] - hole[2]) < 0.1, 'a wing shot through parts at the hole, not at a joint');
  // and what is drawn: whole numbers everywhere, less of it than before, and the piece that came off falls away
  const loose = new Loose(), model = new Model(m, loose); model.update([m.pos[0] + 5, m.pos[1], m.pos[2] + 9], 0, 0); m.lose(m.index['rear body'], w); m.foils[0].set = 0.15; m.foils[0].bent = 1; model.update([m.pos[0] + 5, m.pos[1], m.pos[2] + 9], 0, 0);
  let odd = 0, tris = 0, back = 0; for (const g of [model.root, loose.group]) g.traverse((o) => { const p = (o as { geometry?: { attributes: { position?: { array: ArrayLike<number> } } } }).geometry?.attributes.position?.array; if (p) { tris += p.length / 9; for (let i = 0; i < p.length; i++) if (!Number.isFinite(p[i])) odd++; } });
  model.root.traverse((o) => { if (o.type === 'Mesh' && o.visible && o.parent === model.root.children[0]) { const p = (o as unknown as { geometry: { attributes: { position: { array: ArrayLike<number> } } } }).geometry.attributes.position.array; for (let i = 0; i < p.length; i += 3) back = Math.min(back, p[i]); } });
  say(odd === 0 && loose.group.children.length >= 2 && back > -6, `torn and bent as drawn: ${tris.toFixed(0)} triangles, all sound, ${loose.group.children.length} pieces falling, the body ends ${(-back).toFixed(1)} m back`);
}
process.exit(bad ? 1 : 0);
