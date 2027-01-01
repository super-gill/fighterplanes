/** Lowering and raising the nose from level flight should be one clean movement: no rocking, no hunting, no speed thrown away. */
import { rig } from './_lab';
import { unit, type V3 } from '../src/sim/math';
import { spitfire } from '../src/vehicles/spitfire';
import { bf109 } from '../src/vehicles/bf109';
import { fw190 } from '../src/vehicles/fw190';
import { p47 } from '../src/vehicles/p47';
import { a6m2 } from '../src/vehicles/a6m2';
let bad = 0; const deg = 57.2958;
for (const make of [spitfire, bf109, fw190, p47, a6m2]) for (const V of [95, 130]) for (const [drop, side] of [[-2, 0], [-5, 0.5], [-10, 1], [-20, 1], [-24, 4], [8, 0.5]]) {
  const { m, run } = rig(make(), 2500, V, 1); run(3, () => unit([1, 0.02, 0])); const E0 = m.pos[1] + m.speed ** 2 / 19.61, p0 = Math.asin(m.R[3]) * deg;
  const a = (p0 + drop) / deg, h = side / deg, aim: V3 = [Math.cos(a) * Math.cos(h), Math.sin(a), Math.cos(a) * Math.sin(h)]; let bank = 0, turns = 0, qturns = 0, way = 0, qway = 0, there = 0, low = 9, high = -9;
  run(5, () => aim, (t) => {
    bank = Math.max(bank, Math.abs(Math.atan2(-m.R[5], m.R[4])) * deg); const p = Math.asin(m.R[3]) * deg; low = Math.min(low, m.load[1]); high = Math.max(high, m.load[1]);
    if (Math.abs(m.omega[0]) > 0.09 && Math.sign(m.omega[0]) !== way) { if (way) turns++; way = Math.sign(m.omega[0]); } if (Math.abs(m.omega[2]) > 0.02 && Math.sign(m.omega[2]) !== qway) { if (qway) qturns++; qway = Math.sign(m.omega[2]); }
    if (Math.acos(Math.min(1, m.R[0] * aim[0] + m.R[3] * aim[1] + m.R[6] * aim[2])) * deg > 0.4) there = t; if (process.env.T && Math.round(t * 240) % 48 === 0) console.log(t.toFixed(1), 'p', (p - p0).toFixed(1), 'bank', (Math.atan2(-m.R[5], m.R[4]) * deg).toFixed(0), 'g', m.load[1].toFixed(1), 'b', (m.beta * deg).toFixed(1));
  });
  const fine = turns <= (Math.abs(drop) > 20 ? 2 : 1) && bank < (Math.abs(drop) > 20 ? 60 : 12); if (!fine) bad++;
  console.log(`  ${fine ? 'ok ' : 'BAD'} ${make().name.slice(0, 8)} ${(V * 3.6).toFixed(0)} km/h, nose ${drop}, ${side} across: there in ${there.toFixed(2)} s, banks ${bank.toFixed(0)}, rolls back and forth ${turns}, pitches ${qturns}, g ${low.toFixed(1)} to ${high.toFixed(1)}, energy height ${(m.pos[1] + m.speed ** 2 / 19.61 - E0).toFixed(0)} m`);
}
process.exit(bad ? 1 : 0);
