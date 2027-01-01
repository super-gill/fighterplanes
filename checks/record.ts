/** The recorder: it must cost next to nothing, change nothing, and give back what happened. */
import { World, RATE } from '../src/sim/world';
import { Machine } from '../src/sim/machine';
import { Recorder, pack, unpack } from '../src/sim/recorder';
import { Replay } from '../src/sim/replay';
import { Track } from '../src/sim/track';
import { attitude, dice, type V3 } from '../src/sim/math';
import { spitfire } from '../src/vehicles/spitfire';
import { bf109 } from '../src/vehicles/bf109';
import { fw190 } from '../src/vehicles/fw190';
import { p47 } from '../src/vehicles/p47';
import { a6m2 } from '../src/vehicles/a6m2';
import { truck } from '../src/vehicles/truck';
import { Pilot } from '../src/pilot/pilot';
import { save, load } from '../src/game/keep';
import { rows, summary } from '../src/game/debrief';
import { tacview } from '../src/game/tacview';
import { land } from '../src/game/land';

let bad = 0; const say = (ok: boolean, t: string) => { console.log(`  ${ok ? 'ok ' : 'BAD'} ${t}`); if (!ok) bad++; };
const plans = (n: string) => [spitfire, bf109, fw190, p47, a6m2, truck].map((f) => f()).find((p) => p.name === n);
/** a fight between AI pilots, `n` in all */
function fight(n: number, record: boolean) {
  const w = new World(land, 11), ps: Pilot[] = [], rec = new Recorder(); if (record) w.watcher = rec;
  for (let i = 0; i < n; i++) { const red = i % 2, m = new Machine(red ? bf109() : spitfire(), [red ? 700 : -700, 2500 + (i % 7) * 60, (i >> 1) * 70], attitude(red ? Math.PI : 0), [red ? -120 : 120, 0, 0]); m.running(0.92, 85); w.machines.push(m); ps.push(new Pilot(m, red, 0.9)); if (record) rec.introduce(m, { side: red }, i ? undefined : 4); }
  return { w, ps, rec, tick: (i: number) => { if (i % 4 === 0) for (const p of ps) p.fly(4 / RATE, w, ps); w.step(); if (i % 4 === 3) w.events.length = 0; } };
}
const state = (w: World) => JSON.stringify(w.machines.map((m) => [m.pos, m.q, m.vel, m.stores, [...m.hp], [...m.holes]]));

// 1. a track gives back what went in, to within its own step, from any row
{
  const r = dice(4), t = new Track([{ id: 't', step: 0.001, runs: true }, { id: 'a', step: 0.01 }, { id: 'b', step: 0.5, runs: true }, { id: 'c', step: 1 }]), rows: number[][] = []; let a = 0, b = 0;
  for (let i = 0; i < 3000; i++) { a += (r() - 0.5) * (r() < 0.01 ? 1e6 : 2); b += 40; const row = [i * 0.016 + r() * 0.004, a, b, i % 500 === 0 ? -7e6 : 0]; rows.push(row); t.add(row); }
  let worst = 0; for (let k = 0; k < 9000; k++) { const i = Math.floor(r() * 3000), c = k % 4; worst = Math.max(worst, Math.abs(t.get(i, c) - rows[i][c]) / t.channels[c].step); }
  const found = [0, 1, 127, 128, 129, 1500, 2999].every((i) => t.find(rows[i][0] + 0.001, RATE) === i) && t.find(-1, RATE) === -1; say(worst < 0.501 && found, `a track gives back 3000 rows to within ${worst.toFixed(2)} of a step, read in any order, and finds the row for a time`);
}
// 2. it changes nothing
const long = 150, A = fight(8, false); for (let i = 0; i < RATE * long; i++) A.tick(i); // one after the other: worlds in the same process share a scratch value
const B = fight(8, true), seen: { t: number; pos: V3[]; q: number[][]; rounds: number; at: V3[]; gone: string }[] = []; let hits = 0, breaks = 0, shots = 0;
{
  const fired = B.rec.fired.bind(B.rec); B.rec.fired = (r, l) => { shots++; fired(r, l); };
  for (let i = 0; i < RATE * long; i++) {
    if (i % 4 === 0) for (const p of B.ps) p.fly(4 / RATE, B.w, B.ps); B.w.step(); if (i % 4 === 3) { for (const e of B.w.events) { if (e.type === 'hit') hits++; if (e.type === 'break') breaks++; } B.w.events.length = 0; }
    if (i % 997 === 996) seen.push({ t: (i + 1) / RATE, pos: B.w.machines.map((m) => [...m.pos]), q: B.w.machines.map((m) => [...m.q]), rounds: B.w.rounds.length, at: B.w.rounds.map((r) => [...r.pos]), gone: B.w.machines.map((m) => m.gone.join('')).join() });
  }
  say(state(A.w) === state(B.w), '8 aircraft fight for 150 s and end up exactly the same with and without it');
}
const f = unpack(pack(B.rec.flight));
// 3. nothing is missed
{
  const h = f.entries.filter((e) => e.type === 'hit'), linked = h.every((e) => (e.shot as number) >= 0 && f.shots.get(e.shot as number, 1) === e.by), ends = Array.from({ length: f.ends.rows }, (_, i) => f.ends.get(i, 2)).filter((k) => k === 1).length;
  say(hits > 5 && h.length === hits && f.entries.filter((e) => e.type === 'break').length === breaks && f.shots.rows === shots && linked && ends === hits, `${shots} rounds, ${hits} hits and ${breaks} broken parts, all there, every hit tied to the round that made it`);
}
// 4. and it can be run again
{
  // in the tenth of a second before it smashes into the ground, the curve between two looks already bends towards where it lies still
  const ending = (i: number, t: number) => f.entries.some((e) => e.type === 'wreck' && e.who === i && e.t >= t && e.t < t + 24 / RATE);
  const r = new Replay(f, land, plans); let far = 0, turn = 0, rounds = 0, wide = 0, other = 0;
  for (const s of [...seen].reverse()) {
    r.go(s.t); r.world.machines.forEach((m, i) => { if (m.touching || ending(i, s.t) || B.w.machines[i].gone.some((g) => g)) return; far = Math.max(far, Math.hypot(...[0, 1, 2].map((k) => m.pos[k] - s.pos[i][k]))); turn = Math.max(turn, 2 * Math.acos(Math.min(1, Math.abs(m.q.reduce((n, x, k) => n + x * s.q[i][k], 0)))) * 57.3); });
    rounds = Math.max(rounds, Math.abs(r.world.rounds.length - s.rounds)); if (r.world.rounds.length === s.rounds) r.world.rounds.forEach((k, i) => { wide = Math.max(wide, Math.hypot(...[0, 1, 2].map((j) => k.pos[j] - s.at[i][j]))); });
    if (r.world.machines.map((m) => m.gone.join('')).join() !== s.gone) other++;
  }
  say(far < 0.6 && turn < 3 && rounds === 0 && wide < 1 && other <= 1, `played back to front: undamaged aircraft within ${far.toFixed(2)} m and ${turn.toFixed(1)} degrees, rounds in the air within ${rounds} and ${wide.toFixed(1)} m, missing parts differ at ${other} of ${seen.length} moments`);
  let again = 0; r.go(0); for (let t = 0; t <= f.length; t += 1 / 30) { r.go(t); again += r.world.events.filter((e) => e.type === 'hit').length; } say(again === hits, `played forwards, all ${again} hits come round again`);
}
{ // what works on current goes on working in the replay too: battery gone, throttle shut, then the generator gone as well
  const w = new World(land, 3), m = new Machine(bf109(), [0, 3000, 0], attitude(0), [130, 0, 0]), rec = new Recorder(); w.watcher = rec; w.machines.push(m); m.running(0.92, 85); m.inputs.throttle = 0; rec.introduce(m, {}, 4); const lose = (id: string) => m.hurt(m.index[id], 1e4, w);
  for (let i = 0; i < RATE * 9; i++) { if (i === RATE) { lose('battery'); m.pierce(m.index.battery, 84); } if (i === RATE * 6) lose('generator'); w.step(); w.events.length = 0; }
  const r = new Replay(rec.flight, land, plans), on = [8, 5, 0.5].map((t) => { r.go(t); return r.world.machines[0].has('current'); }); say(!on[0] && on[1] && on[2] && !m.has('current'), 'played back, current is there with the battery gone and the throttle shut, and not without the generator');
}
// 5. a saved file is the same flight, and it reads as one
{
  B.rec.mark('down', 100, { who: B.w.machines[1], end: 'fire', by: B.w.machines[0] }); f.entries.push(B.rec.flight.entries[B.rec.flight.entries.length - 1]); const said = summary(f), text = await save(f, said), back = await load(text), same = JSON.stringify(summary(back)) === JSON.stringify(said) && back.crafts.every((c, i) => [0, 700, c.track.rows - 1].every((r) => c.track.channels.every((_, k) => c.track.get(r, k) === f.crafts[i].track.get(r, k))));
  let turned = ''; try { await load(text.slice(0, 5000)); } catch (e) { turned = (e as Error).message; } say(same && !!turned, `saved, ${(text.length / 1000).toFixed(0)} KB, and opened again the same; half a file is turned away: "${turned}"`);
  const fired = rows(f).reduce((n, r) => n + r.fired, 0), hit = rows(f).reduce((n, r) => n + r.hits, 0); say(fired === shots && hit === hits, `the debrief counts ${fired} fired and ${hit} hits, and tells it in ${said.length} lines`);
  const lost = f.entries.filter((e) => e.type === 'wreck').length, t = tacview(back).split('\n'), alive = new Set<string>(); let time = -1, wrong = 0; for (const l of t.slice(2)) { if (l[0] === '#') { const n = +l.slice(1); if (n < time) wrong++; time = n; } else if (l[0] === '-') { if (!alive.delete(l.slice(1))) wrong++; } else if (l && l[0] !== '0') { const [id, first] = l.split(','); if (!alive.has(id) && !first.startsWith('T=')) wrong++; alive.add(id); } }
  say(t[0].endsWith('FileType=text/acmi/tacview') && t[1] === 'FileVersion=2.2' && !wrong && alive.size === 8 - lost, `as a Tacview file: ${t.length} lines, in order, rounds come and go, ${alive.size} aircraft left at the end`);
}
// 6. what it costs
{
  // timed inside the recorder: the difference between two whole runs is mostly whatever else the computer is doing
  const secs = 12, k = fight(64, true); for (let i = 0; i < RATE * 2; i++) k.tick(i); const b = k.rec.bytes, tick = k.rec.tick.bind(k.rec), fired = k.rec.fired.bind(k.rec); let own = 0;
  k.rec.tick = (w) => { const t = performance.now(); tick(w); own += performance.now() - t; }; k.rec.fired = (r, l) => { const t = performance.now(); fired(r, l); own += performance.now() - t; };
  const t = performance.now(); for (let i = 0; i < RATE * secs; i++) k.tick(i); const all = (performance.now() - t) / secs / 60, ms = own / secs / 60, size = (k.rec.bytes - b) / secs;
  say(ms < 1.5 && size < 80e3, `64 aircraft: ${ms.toFixed(2)} ms of the ${all.toFixed(2)} ms the sim takes for a picture, ${(size / 1000).toFixed(0)} KB a second, ${(size * 1.8 / 1000).toFixed(0)} MB for half an hour`);
  say(true, `8 aircraft for 150 s, one followed closely: ${(B.rec.bytes / 1000).toFixed(0)} KB`);
}
process.exit(bad ? 1 : 0);
