/** The fights behind duels.mjs, one share of them for each process. */
import { duel, zoomer, type Make } from '../checks/_duel';
import { Pilot } from '../src/pilot/pilot';
import { Pilot as Old } from 'rival';
import { spitfire } from '../src/vehicles/spitfire';
import { bf109 } from '../src/vehicles/bf109';
import { fw190 } from '../src/vehicles/fw190';
import { p47 } from '../src/vehicles/p47';
import { a6m2 } from '../src/vehicles/a6m2';
const Zoomer = zoomer(Old as never); // the same opponent for both
const [n, skills, tests, share, of, pairs] = process.argv.slice(2), now: Make = (m, s, k) => new Pilot(m, s, k), was: Make = (m, s, k) => new Old(m, s, k) as never, zoom: Make = (m, s, k) => new Zoomer(m, s, k) as never;
const CRAFT = { spitfire, bf109, fw190, p47, a6m2 } as const, how = tests.includes('cold') ? 'cold' : tests.includes('zoomed') ? 'zoomed' : tests.includes('above') ? 'above' : 'meet'; let i = 0;
for (const skill of skills.split(',').map(Number)) for (const pair of pairs.split(',')) for (let seed = 0; seed < +n; seed++) {
  const [a, b] = pair.split(':').map((k) => () => CRAFT[k as keyof typeof CRAFT]()), name = pair.replace(':', ' v ');
  const go = (key: string, x: Make, y: Make) => { if (i++ % +of === +share) console.log(JSON.stringify({ key: `skill ${skill}, ${name}: ${key}`, seed, ...duel(a, b, x, y, skill, seed, 240, how) })); };
  if (tests.includes('rival')) go('now against before', now, was);
  if (tests.includes('same')) { go('before against before', was, was); go('now against now', now, now); }
  if (tests.includes('ace')) { const green: Make = (m, side) => new Old(m, side, 0.3) as never; go('before against a beginner', was, green); go('now against a beginner', now, green); }
  if (tests.includes('zoomer')) { go('before against a zoomer', was, zoom); go('now against a zoomer', now, zoom); }
}
