/** What the player hears and reads: creaking and breathing follow the sim, one line stays put, and the debrief leaves nothing out. */
import { RATE } from '../src/sim/world';
import { Body } from '../src/sim/body';
import { unit } from '../src/sim/math';
import { cues } from '../src/game/cues';
import { Advice, words, type Word } from '../src/game/advice';
import { Diary } from '../src/game/diary';
import { warnings } from '../src/game/debrief';
import { spitfireBook, bf109Book, fw190Book, p47Book, a6m2Book, safeLoad } from '../src/vehicles/book';
import { spitfire } from '../src/vehicles/spitfire';
import { bf109 } from '../src/vehicles/bf109';
import { fw190 } from '../src/vehicles/fw190';
import { p47 } from '../src/vehicles/p47';
import { a6m2 } from '../src/vehicles/a6m2';
import { rig } from './_lab';

let bad = 0; const say = (ok: boolean, t: string) => { console.log(`  ${ok ? 'ok ' : 'BAD'} ${t}`); if (!ok) bad++; };
// 1. breathing
{
  const count = (b: Body, g: number, secs: number, hold?: number) => { let n = 0, litres = 0, was = b.breath > 0; for (let t = 0; t < secs; t += 1 / 60) { if (hold !== undefined) b.fresh = hold; b.step(1 / 60, g); if (b.breath > 0) { litres += b.breath / 60; if (!was) n++; } was = b.breath > 0; } return { rate: n / secs * 60, deep: litres / Math.max(1, n) }; };
  const calm = count(new Body(), 1, 120), spent = count(new Body(), 1, 120, 0), pull = count(new Body(), 5, 60, 0.8);
  say(Math.abs(calm.rate - 16) < 1.5 && Math.abs(calm.deep - 0.5) < 0.1 && Math.abs(spent.rate - 40) < 2 && Math.abs(spent.deep - 2.5) < 0.2, `rested ${calm.rate.toFixed(0)} breaths a minute of ${calm.deep.toFixed(1)} l, worn out ${spent.rate.toFixed(0)} of ${spent.deep.toFixed(1)} l (16 of 0.5 and 40 of 2.5)`);
  say(Math.abs(60 / pull.rate - 3) < 0.3, `tensed at 5 g: a gasp every ${(60 / pull.rate).toFixed(1)} s`);
}
// 2. creaking begins at the design load and not before
for (const [name, make, book] of [['Spitfire', spitfire, spitfireBook], ['Bf 109', bf109, bf109Book], ['Fw 190', fw190, fw190Book], ['P-47', p47, p47Book], ['Zero', a6m2, a6m2Book]] as const) {
  const calm = rig(make(0.6), 2000, 125, 1.1); let most = 0; calm.run(30, (t) => unit([Math.cos(t * 0.2), 0.05, Math.sin(t * 0.2)]), () => { most = Math.max(most, cues(calm.m, book).creak); });
  const { m, w, run } = rig(make(0.6), 2500, 165, 1.1); run(2, () => unit([1, 0, 0])); let first = 0, loud = 0, top = 0, wrong = 0; const safe = safeLoad(book, 1, m.mass);
  for (let i = 0; i < RATE * 4; i++) { m.inputs.pitch = Math.min(1, i / RATE); w.step(); const c = cues(m, book).creak, g = m.load[1]; if (c && !first) first = g; if (g > safe && !c) wrong++; loud = Math.max(loud, c); top = Math.max(top, g); }
  say(!most && Math.abs(first - safe) < 0.4 && !wrong && loud > 0, `${name}: silent in 30 s of ordinary turning, creaks from ${first.toFixed(1)} g (built for ${safe.toFixed(1)}), ${(loud * 100).toFixed(0)}% of the way to breaking at ${top.toFixed(1)} g`);
}
// 3. one line, that stays put
{
  const word = (id: string, bad: boolean, once = false): Word => ({ id, bad, head: id, why: '', once }), a = new Advice(), run = (secs: number, now: Word[]) => { const seen: string[] = []; for (let t = 0; t < secs; t += 1 / 60) { const id = a.step(1 / 60, now)?.id ?? '-'; if (seen[seen.length - 1] !== id) seen.push(id); } return seen.join(' > '); };
  const got = [run(5, [word('hot', false)]), run(3, [word('fire', true), word('hot', false)]), run(5, [word('hot', false)]), run(5, [])]; say(got.join(' | ') === 'hot | fire | fire > hot | hot > -', `one warning at a time, the urgent one first: ${got.join(' | ')}`);
  run(1, []); say(a.step(1 / 60, [word('flaps', false)])?.id === 'flaps', 'after a quiet spell a warning shows at once');
  a.reset(); const two = run(24, [word('fire', true), word('boiling', true)]); say(two.split(' > ').length <= 4 && /fire > boiling > fire/.test(two), `two as bad as each other take turns: ${two}`);
  a.reset(); const news = run(40, [word('oil leak', true, true), word('gun out', false, true), word('air lost', true, true)]); say(news === 'oil leak > air lost > gun out > -', `news is told once each: ${news}`);
}
// 4. in a hard fight nothing about G is on the screen, and all of it is in the debrief
{
  const { m, w, run, pilot } = rig(spitfire(0.6), 5000, 165, 1.1), d = new Diary(w, m, {}), a = new Advice(), shown = new Set<string>(); run(1, () => unit([1, 0, 0])); m.body = new Body();
  // the player's way: the key held back for 4 s in every 6, in a spiral dive that keeps the speed up
  pilot.gMost = 8; let i = 0; const each = () => { if (i++ % 4) return; const now = words(m, m.body!, spitfireBook), up = a.step(4 / RATE, now.filter((k) => !k.by)); d.warned(now); d.said(up); if (up) shown.add(up.id); };
  for (let k = 0; k < 7; k++) { run(4, (t) => unit([Math.cos(t + k), -0.6, Math.sin(t + k)]), each, { pitch: 1, roll: 0, yaw: 0 }); run(2, (t) => unit([Math.cos(t + k), -0.8, Math.sin(t + k)]), each); }
  const all = warnings(d.rec.flight), ids = d.rec.flight.entries.filter((e) => e.type === 'warning').map((e) => e.id), load = all.find((k) => /More G/.test(k.head));
  say(!['load', 'sight', 'tired', 'strain'].some((k) => shown.has(k)) && ids.includes('load') && ids.includes('sight') && !!load && /creaks/.test(load.why), `42 s of hard pulling: on screen ${[...shown].join(', ') || 'nothing'}; in the debrief ${all.map((k) => `${k.head} (${k.times.length})`).join(', ')}`);
}
// 5. an aircraft that has blown up makes no sound of its own
{ const { m, w } = rig(spitfire(0.6), 2500, 165, 1.1); m.body = new Body(); m.body.fresh = 0; let loud = 0; for (let i = 0; i < RATE * 2; i++) { w.step(); loud = Math.max(loud, cues(m, spitfireBook).breath); } (m as any).wreck(w, m.pos); const c = cues(m, spitfireBook); say(loud > 0.3 && !c.breath && !c.creak, `worn out the pilot is heard (${loud.toFixed(1)}), and falls silent when the aircraft is destroyed`); }
process.exit(bad ? 1 : 0);
