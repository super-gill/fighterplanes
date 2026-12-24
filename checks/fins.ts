/**
 * Motors cooled by air on their own metal, and motors made of pieces: a big liquid cooled engine is taken off its liquid and given fins and 14 cylinders.
 * Figures here are round ones for the test, not those of any real engine.   node checks/go.mjs fins
 */
import { rig, sky, RATE } from './_lab';
import { World } from '../src/sim/world';
import { Machine } from '../src/sim/machine';
import { attitude, unit } from '../src/sim/math';
import { spitfire } from '../src/vehicles/spitfire';
import type { Blueprint, Fins, Lump, Motor } from '../src/sim/parts';
let bad = 0; const say = (ok: boolean, s: string) => { console.log(`  ${ok ? 'ok ' : 'BAD'} ${s}`); if (!ok) bad++; };

const names = Array.from({ length: 14 }, (_, i) => `cylinder ${i + 1}`), fins: Fins = { flow: 0.68, power: 0.64, gas: 620, fan: 80, usual: 180 };
/** little metal, so that it settles soon; no feeds: held in place it weighs nothing, and the fuel would float away */
function finned(more: Partial<Fins> = {}): Blueprint {
  const p = spitfire(1), pots: Lump[] = names.map((id, i) => ({ kind: 'lump', id, at: [1.5, 0.5 * Math.cos(i * 0.4488), 0.5 * Math.sin(i * 0.4488)], size: [0.2, 0.2, 0.2], hp: 10, stays: true }));
  return {
    ...p, supplies: p.supplies!.filter((k) => k.id !== 'coolant').map((k) => k.id === 'oil' ? { ...k, through: [...k.through, ...names.map((part) => ({ part, share: 0.05 }))] } : k),
    parts: [...p.parts.map((k) => k.kind !== 'motor' ? k : { ...k, pieces: names, feeds: [], heat: { cap: 40000, make: 0.4, lose: 300, wind: 25, limit: 230, fins: { ...fins, ...more } } } as Motor), ...pots],
  };
}
/** where its temperature settles, held at a speed and a lever */
function settles(plan: Blueprint, speed: number, lever: number, secs = 200) {
  const w = new World(sky), m = new Machine(plan, [0, 1500, 0], attitude(0), [speed, 0, 0]); w.machines.push(m); m.body = null; m.running(0.92, 85); m.inputs.throttle = lever; const start = m.motors[0].temp;
  for (let i = 0; i < secs * RATE; i++) { m.pos = [0, 1500, 0]; m.vel = [speed, 0, 0]; m.q = attitude(0); m.omega = [0, 0, 0]; m.stores.fuel = 200; w.step(); for (const r of m.motors[0].ratings) r.spent = 0; }
  return { start, temp: m.motors[0].temp, m };
}
{
  const fast = settles(finned(), 160, 1), slow = settles(finned(), 75, 1), easy = settles(finned(), 75, 0.6), still = settles(finned(), 1, 0.8), bare = settles(finned({ fan: 0 }), 1, 0.8);
  say(fast.start === 180, 'met already running it is as hot as it should be, not as hot as a liquid would be');
  say(slow.temp > fast.temp + 15 && slow.temp > easy.temp + 15, `settles by itself: ${fast.temp.toFixed(0)} C fast, ${slow.temp.toFixed(0)} C in a slow climb, ${easy.temp.toFixed(0)} C there with less power`);
  const cooked = !!bare.m.dead[bare.m.index.engine]; say(cooked && still.m.motors[0].running && still.temp < 230, `standing still at 80% throttle it holds ${still.temp.toFixed(0)} C with a fan, and without one it ${cooked ? 'overheats until it seizes' : 'lives'}`);
  say(!fast.m.starved(fast.m.motors[0], 'coolant'), 'nothing to run dry');
}
{
  const fly = (hit: number) => { const { m, run, w } = rig(finned(), 2000, 140, 1); run(4, () => unit([1, 0, 0])); for (const id of names.slice(0, hit)) { m.pierce(m.index[id], 60); m.hurt(m.index[id], 99, w); } run(4, () => unit([1, 0, 0])); return m; };
  const all = fly(0), some = fly(3), share = some.motors[0].power / all.motors[0].power;
  say(some.motors[0].running && Math.abs(share - 11 / 14) < 0.04, `three of 14 cylinders shot out: it runs on at ${(share * 100).toFixed(0)}% power`);
  say(some.supply('oil')!.out > 0 && all.supply('oil')!.out === 0, 'and loses oil through them');
  say(fly(14).motors[0].power === 0, 'with all of them gone it gives nothing');
}
process.exit(bad ? 1 : 0);
