/** The fights behind duels.mjs, one share of them for each process. */
import { duel, zoomer, type Make } from '../checks/_duel';
import { Pilot } from '../src/pilot/pilot';
import { Pilot as Old } from 'rival';
import { spitfire } from '../src/vehicles/spitfire';
import { bf109 } from '../src/vehicles/bf109';
const Zoomer = zoomer(Old as never); // the same opponent for both
const [n, skills, tests, share, of] = process.argv.slice(2), now: Make = (m, s, k) => new Pilot(m, s, k), was: Make = (m, s, k) => new Old(m, s, k) as never, zoom: Make = (m, s, k) => new Zoomer(m, s, k) as never;
const S = () => spitfire(), M = () => bf109(), how = tests.includes('cold') ? 'cold' : tests.includes('zoomed') ? 'zoomed' : 'meet'; let i = 0;
for (const skill of skills.split(',').map(Number)) for (const [name, a, b] of [['Spitfire', S, M], ['Bf 109', M, S]] as const) for (let seed = 0; seed < +n; seed++) {
  const go = (key: string, x: Make, y: Make) => { if (i++ % +of === +share) console.log(JSON.stringify({ key: `skill ${skill}, ${name}: ${key}`, seed, ...duel(a, b, x, y, skill, seed, 240, how) })); };
  if (tests.includes('rival')) go('now against before', now, was);
  if (tests.includes('same')) { go('before against before', was, was); go('now against now', now, now); }
  if (tests.includes('zoomer')) { go('before against a zoomer', was, zoom); go('now against a zoomer', now, zoom); }
}
