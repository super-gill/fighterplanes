/**
 * The flight as a Tacview file, text format 2.2 (https://raia-software-inc.gitbook.io/tacview/technical-documentation/acmi-telemetry-file-format).
 * Our ground is not on any map, so everything is put over open sea where the equator meets the prime meridian: there a metre is the same share of a degree both ways.
 */
import type { Flight } from '../sim/recorder';
import { nameOf } from './debrief';
import { ended } from './ends';
import { matFrom, type Quat } from '../sim/math';
import { airAt } from '../sim/air';

const DEG = 180 / Math.PI, METRES = 111320, SPEED = 0.2;
export function tacview(f: Flight, stamp = '') {
  const lines: { t: number; s: string }[] = [], put = (t: number, s: string) => lines.push({ t, s }), clean = (s: string) => s.replace(/\\/g, '\\\\').replace(/,/g, '\\,').replace(/[\r\n|]+/g, ' '), id = (i: number) => (0x100 + i).toString(16), R = new Float64Array(9), air = { rho: 0, p: 0, T: 0, a: 0 };
  const spot = (x: number, y: number, z: number) => `${+(z / METRES).toFixed(7)}|${+(x / METRES).toFixed(7)}|${+y.toFixed(2)}`;
  f.crafts.forEach((c, i) => {
    const k = c.track, col = (n: string) => k.column(n), step = Math.max(1, Math.round(SPEED * f.rate / k.every / 2)); let old: Record<string, string> = {}; const end = f.entries.find((e) => e.type === 'wreck' && e.who === i)?.t ?? Infinity; if (end < Infinity) put(end + 1, `-${id(i)}`); // nothing left of it
    for (let r = 0; r < k.rows; r += step) {
      const g = (n: string) => k.get(r, col(n)), t = k.when(r, f.rate); if (t > end) break; matFrom(['qx', 'qy', 'qz', 'qw'].map(g) as Quat, R); const yaw = (Math.atan2(R[6], R[0]) * DEG + 360) % 360, y = g('y'), v = Math.hypot(g('vx'), g('vy'), g('vz')); airAt(y, air as never);
      const now: Record<string, string> = { T: `${spot(g('x'), y, g('z'))}|${(Math.atan2(-R[5], R[4]) * DEG).toFixed(1)}|${(Math.asin(Math.max(-1, Math.min(1, R[3]))) * DEG).toFixed(1)}|${yaw.toFixed(1)}|${g('z').toFixed(1)}|${g('x').toFixed(1)}|${yaw.toFixed(1)}` };
      if (!r) Object.assign(now, { Type: c.about.kind === 'ground' ? 'Ground+Vehicle' : 'Air+FixedWing', Name: clean(c.plan), Pilot: clean(nameOf(c)), Color: c.about.side ? 'Red' : 'Blue', Coalition: c.about.side ? 'Axis' : 'Allies' });
      const more: [string, string, number, number][] = [['Throttle', 'in.throttle', 1, 2], ['RollControlInput', 'in.roll', 1, 2], ['PitchControlInput', 'in.pitch', 1, 2], ['YawControlInput', 'in.yaw', 1, 2], ['Flaps', 'act.flaps', 1, 2], ['LandingGear', 'act.gear', 1, 1], ['FuelWeight', 'store.fuel', 1, 0], ['VerticalGForce', 'gy', 1, 1], ['AOA', 'alpha', DEG, 1], ['AOS', 'beta', DEG, 1], ['IAS', 'ias', 1, 1]];
      for (const [n, from, by, digits] of more) if (col(from) >= 0) now[n] = String(+(g(from) * by).toFixed(digits)); now.TAS = v.toFixed(1); now.Mach = (v / air.a).toFixed(3);
      put(t, `${id(i)},${Object.entries(now).filter(([n, x]) => old[n] !== x).map(([n, x]) => `${n}=${x}`).join(',')}`); old = now;
    }
  });
  // rounds, twice in their flight at most: enough to see where they went
  const ends = new Map<number, number>(); for (let i = 0; i < f.ends.rows; i++) ends.set(f.ends.get(i, 1), f.ends.get(i, 0));
  for (let i = 0; i < f.shots.rows; i++) {
    const g = (c: number) => f.shots.get(i, c), t = g(0), c = f.crafts[g(1)], [name, bore] = c.launchers[g(2)]?.belt[g(3)] ?? ['round', 8], me = (0x10000 + i).toString(16), end = Math.min(ends.get(i) ?? t + 2, t + 2), v = [g(7), g(8), g(9)];
    put(t, `${me},T=${spot(g(4), g(5), g(6))},Type=Projectile+${bore >= 20 ? 'Shell' : 'Bullet'},Name=${clean(name)},Parent=${id(g(1))},Color=${c.about.side ? 'Red' : 'Blue'},Coalition=${c.about.side ? 'Axis' : 'Allies'}`);
    // the air takes speed off: near enough for a picture, a fifth of it a second
    for (const s of [0.5, 1]) { const d = (end - t) * s, k = d * (1 - 0.1 * d); put(t + d, `${me},T=${spot(g(4) + v[0] * k, g(5) + v[1] * k - 4.9 * d * d, g(6) + v[2] * k)}`); } put(end + 0.001, `-${me}`);
  }
  for (const e of f.entries) {
    if (e.type === 'down') put(e.t, `0,Event=Destroyed|${id(e.who!)}|${clean(ended(String(e.end)))}`);
    else if (e.type === 'clash') put(e.t, `0,Event=Message|${id(e.who!)}|${id(e.by!)}|${clean(`${nameOf(f.crafts[e.who!])} collided with ${nameOf(f.crafts[e.by!])}`)}`);
    else if (e.type === 'break' && e.off) put(e.t, `0,Event=Message|${id(e.who!)}|${clean(`${nameOf(f.crafts[e.who!])} lost ${e.part}`)}`);
    else if (e.type === 'bookmark') put(e.t, `0,Event=Bookmark|Mark ${e.n}`);
  }
  // in order of time, as they came where the time is the same
  const when = String(f.about.at ?? '2000-01-01T00:00:00Z'), out = ['FileType=text/acmi/tacview', 'FileVersion=2.2', `0,ReferenceTime=1943-06-01T10:00:00Z`, `0,RecordingTime=${when}`, '0,Title=Fighterplanes', `0,DataSource=Fighterplanes ${clean(stamp || String(f.about.build ?? ''))}`, '0,DataRecorder=Fighterplanes']; let last = '';
  lines.map((l, i) => ({ ...l, i })).sort((a, b) => a.t - b.t || a.i - b.i).forEach((l) => { const t = l.t.toFixed(2); if (t !== last) { out.push(`#${t}`); last = t; } out.push(l.s); });
  return '\ufeff' + out.join('\n') + '\n';
}
