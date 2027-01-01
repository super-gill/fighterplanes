/**
 * Flies the sim through real wartime trials at the same weight, boost and speeds. To add an aircraft, write its trials in checks/trials/ and list it here.
 *   node checks/go.mjs trials        TRIALS_JSON=file also saves every point
 */
import { writeFileSync } from 'fs';
import { fly } from './_trials';
import { spitfire9 } from './trials/spitfire9';
import { bf109g6 } from './trials/bf109g6';
import { fw190a5 } from './trials/fw190a5';
import { p47d } from './trials/p47d';
import { a6m2set } from './trials/a6m2';

let bad = 0; const all = [];
for (const set of [spitfire9, bf109g6, fw190a5, p47d, a6m2set].filter((s) => !process.env.WHAT || s.what.includes(process.env.WHAT))) {
  console.log(set.what);
  for (const t of set.trials.filter((t) => !process.env.ONLY || t.kind === process.env.ONLY)) {
    const r = fly(set.plan, t), judged = t.allow !== undefined, ok = !judged || r.miss <= t.allow!; if (!ok) bad++;
    all.push({ what: set.what, name: t.name, role: t.role, standing: t.standing, source: t.source, differs: t.differs, unit: r.unit, rows: r.rows, miss: r.miss, lean: r.lean });
    console.log(`  ${judged ? (ok ? 'ok ' : 'OFF') : '   '} ${t.name}   [${t.standing}, ${t.role === 'kept' ? 'kept back' : 'used for tuning'}]  typical miss ${r.miss.toFixed(1)}%, on average ${r.lean > 0 ? '+' : ''}${r.lean.toFixed(1)}%`);
    console.log('        ' + r.rows.map((x) => `${x.at} ${+x.trial.toPrecision(4)}>${+x.sim.toPrecision(4)}`).join('  '));
    if (t.differs) console.log(`        differs: ${t.differs}`);
  }
}
if (process.env.TRIALS_JSON) writeFileSync(process.env.TRIALS_JSON, JSON.stringify(all));
console.log(bad ? `${bad} further off than allowed` : 'all within what is allowed'); process.exit(bad ? 1 : 0);
