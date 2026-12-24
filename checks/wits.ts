/** Do the AI pilots look after their energy? Each case is flown several times, because a pilot rolls dice. `tools/duels.mjs` has the long comparisons. */
import { World } from '../src/sim/world';
import { Machine } from '../src/sim/machine';
import { attitude, type V3 } from '../src/sim/math';
import { Pilot } from '../src/pilot/pilot';
import { know } from '../src/pilot/know';
import { foresee } from '../src/pilot/foresee';
import { land } from '../src/game/land';
import { spitfire } from '../src/vehicles/spitfire';
import { bf109 } from '../src/vehicles/bf109';
import { fw190 } from '../src/vehicles/fw190';
import { p47 } from '../src/vehicles/p47';
import { duel, zoomer } from './_duel';
import type { Blueprint } from '../src/sim/parts';

let bad = 0; const say = (ok: boolean, t: string) => { console.log(`  ${ok ? 'ok ' : 'BAD'} ${t}`); if (!ok) bad++; };
const put = (w: World, plan: Blueprint, pos: V3, way: number, climb: number, v: number) => { const m = new Machine(plan, pos, attitude(way, climb), [Math.cos(way) * Math.cos(climb) * v, Math.sin(climb) * v, Math.sin(way) * Math.cos(climb) * v]); m.running(0.95, 88); w.machines.push(m); return m; };
const Zoomer = zoomer(Pilot), mean = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length;

// A fast pass, and the other pulls up into a zoom: how Jason beat them on 24 December 2026, when they dived 600 to 800 m, pulled out at 6 g and had spent 500 to 600 m of energy 15 s later
for (const [name, a, b] of [['Spitfire', spitfire, bf109], ['Bf 109', bf109, spitfire], ['Fw 190', fw190, spitfire], ['P-47', p47, bf109]] as const) {
  const l = [1, 2, 3, 4, 5, 6, 7, 8].map((s) => duel(a, b, (m, s, k) => new Pilot(m, s, k), (m, s, k) => new Zoomer(m, s, k) as never, 0.9, s, 26, 'zoomed')), low = mean(l.map((r) => r.dive)), lost = mean(l.map((r) => r.spent ?? 0)), nose = l.filter((r) => r.met < 25).length;
  say(low < 350 && lost < 350, `${name}: the other zooms away after a fast pass. It drops ${low.toFixed(0)} m at most, has spent ${lost.toFixed(0)} m of energy after 15 s, and has its nose on him again within 25 s in ${nose} of ${l.length}`);
}
// what it costs to think
{
  const w = new World(land, 3), a = put(w, spitfire(), [0, 2500, 0], 0, 0, 130), b = put(w, bf109(), [900, 2700, 300], 2, 0.3, 120), k = know(a.plan), o = know(b.plan); for (let i = 0; i < 300; i++) foresee(a, k, b, o, 0, 7, 12, 0, null);
  const t = performance.now(), n = 2000; for (let i = 0; i < n; i++) foresee(a, k, b, o, 0, 7, 12, 0, null); const us = (performance.now() - t) / n * 1000; say(us < 400, `one look ahead takes ${us.toFixed(0)} millionths of a second; 64 good pilots at 4 a second take ${(us * 64 * 4 / 1e4).toFixed(1)}% of a core`);
}
process.exit(bad ? 1 : 0);
