/** What a crowd costs: every machine on the full sim, every one flown by the AI pilot through ordinary inputs. */
import { World, RATE } from '../src/sim/world';
import { Machine } from '../src/sim/machine';
import { attitude } from '../src/sim/math';
import { spitfire } from '../src/vehicles/spitfire';
import { bf109 } from '../src/vehicles/bf109';
import { Pilot } from '../src/pilot/pilot';
import { land } from '../src/game/land';
for (const n of [2, 8, 16, 32, 64, 100]) {
  const w = new World(land, 3), ps: Pilot[] = [];
  for (let i = 0; i < n; i++) {
    const red = i % 2, m = new Machine(red ? bf109() : spitfire(), [red ? 1500 : -1500, 2500 + (i % 7) * 90, (i >> 1) * 70], attitude(red ? Math.PI : 0), [red ? -120 : 120, 0, 0]);
    m.shafts[0].omega = 140; w.machines.push(m); ps.push(new Pilot(m, red));
  }
  const secs = 8; for (let i = 0; i < RATE * 2; i++) w.step();
  const t0 = performance.now(); let worst = 0, last = t0;
  for (let i = 0; i < RATE * secs; i++) {
    if (i % 4 === 0) for (const p of ps) p.fly(4 / RATE, w, ps);
    w.step(); if (i % 4 === 3) { const t = performance.now(); worst = Math.max(worst, t - last); last = t; } w.events.length = 0;
  }
  const ms = (performance.now() - t0) / secs / 60;
  console.log(`  ${String(n).padStart(3)} machines: ${ms.toFixed(2)} ms per 60 Hz frame (${(ms / 16.67 * 100).toFixed(0)}% of one core), worst frame ${worst.toFixed(1)} ms, ${w.machines.filter((m) => !m.brainless).length} pilots alive after ${secs} s`);
}
// and is it any good: two of each, watched to the end
{
  const w = new World(land, 5), ps: Pilot[] = [], n = 8;
  for (let i = 0; i < n; i++) { const red = i % 2, m = new Machine(red ? bf109() : spitfire(), [red ? 1500 : -1500, 2200, (i >> 1) * 90], attitude(red ? Math.PI : 0), [red ? -120 : 120, 0, 0]); m.shafts[0].omega = 140; w.machines.push(m); ps.push(new Pilot(m, red)); }
  let shots = 0, hits = 0; const lost = new Map<string, number>();
  for (let i = 0; i < RATE * 240; i++) {
    if (i % 4 === 0) for (const p of ps) p.fly(4 / RATE, w, ps);
    shots -= w.rounds.length; w.step(); shots += 0;
    for (const e of w.events) { if (e.type === 'hit') hits++; if (e.type === 'break' && !lost.has(e.part.id)) lost.set(`${e.who.plan.name.slice(0, 4)} ${ps.findIndex((p) => p.m === e.who)} ${e.part.id}`, w.time); } w.events.length = 0;
    if (process.env.V && i % (RATE * 10) === 0) console.log('   ', w.time.toFixed(0), ps.map((p) => `${p.side ? 'M' : 'S'}${p.alive ? p.mood[0] : 'x'}${p.m.pos[1].toFixed(0)}/${(p.m.ias * 3.6).toFixed(0)}`).join(' '));
  }
  console.log(`  4 v 4 for 4 minutes: ${hits} hits, still flying ${ps.filter((p) => p.alive && p.m.speed > 40).map((p) => p.m.plan.name).join(', ')}`);
  if (process.env.V) console.log([...lost].map(([k, t]) => `${t.toFixed(0)}s ${k}`).join('; '));
}
