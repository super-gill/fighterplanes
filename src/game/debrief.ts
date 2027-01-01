/** What a recorded flight comes to: who shot at whom, with what, what it broke, and why each aircraft was lost. */
import type { Craft, Entry, Flight } from '../sim/recorder';
import { and, plainly } from './advice';
import { ended } from './ends';

export interface Gun { what: string; fired: number; hits: number; /** metres to the target when the rounds that hit were fired */ range: number }
export interface Row { i: number; name: string; plan: string; side: number; you: boolean; guns: Gun[]; fired: number; hits: number; taken: number; kills: number; end?: { t: number; how: string; by: number; met: number } }
export interface Line { t: number; text: string; /** who it is about */ of: number[]; kind: 'hit' | 'loss' | 'damage' | 'mark'; big: boolean }
const S = (e: Entry, k: string) => e[k] as string, N = (e: Entry, k: string) => (e[k] as number) ?? -1;
export const nameOf = (c: Craft | undefined) => (c ? String(c.about.name ?? c.plan) : 'nobody');
export const clock = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
export const place = (f: Flight, i: number, t: number) => { const k = f.crafts[i].track, r = Math.max(0, k.find(t, f.rate)); return [k.get(r, 0), k.get(r, 1), k.get(r, 2)]; };
const cap = (s: string) => s[0].toUpperCase() + s.slice(1), times = (n: number, s: string) => `${n} ${s}${n === 1 ? '' : 's'}`;
/** part names as they are said, each once, with strips of one wing as that wing */
const listed = (parts: string[]) => and([...new Set(parts.map(plainly))].slice(0, 6));

/** How an aircraft ended. A pilot who dies in the very moment the aircraft hits the ground was not killed by a bullet, and a collision is one whatever broke in it. */
function how(f: Flight, e: Entry): { text: string; met: number } {
  const last = f.entries.filter((k) => k.who === e.who && k.type === 'break' && k.t <= e.t && k.t > e.t - 5), ram = met(f, e);
  return { text: e.end === 'crew' && last.some((k) => k.touching && k.t > e.t - 0.2) ? 'flew into the ground' : ended(S(e, 'end')), met: ram };
}
/** Who it had run into in the last seconds before it was lost, or -1. A hit after that is what brought it down instead. */
function met(f: Flight, e: Entry) {
  for (const k of [...f.entries].reverse()) {
    if (k.t > e.t || (k.who !== e.who && k.by !== e.who)) continue; if (k.t < e.t - 5) return -1;
    if (k.type === 'hit' && k.who === e.who) return -1; if (k.type === 'clash') return N(k, k.who === e.who ? 'by' : 'who'); if (k.who === e.who && N(k, 'near') >= 0) return N(k, 'near');
  }
  return -1;
}
export function rows(f: Flight): Row[] {
  const out: Row[] = f.crafts.map((c, i) => ({ i, name: nameOf(c), plan: c.plan, side: Number(c.about.side ?? 0), you: !!c.about.you, guns: [], fired: 0, hits: 0, taken: 0, kills: 0 })), gun = (i: number, l: number) => { const what = f.crafts[i].launchers[l]?.what ?? 'gun'; let g = out[i].guns.find((k) => k.what === what); if (!g) out[i].guns.push(g = { what, fired: 0, hits: 0, range: 0 }); return g; };
  f.crafts.forEach((c, i) => c.launchers.forEach((_, l) => gun(i, l)));
  for (let k = 0; k < f.shots.rows; k++) { const i = f.shots.get(k, 1); out[i].fired++; gun(i, f.shots.get(k, 2)).fired++; }
  for (const e of f.entries) {
    if (e.type === 'hit') {
      const by = N(e, 'by'), who = N(e, 'who'), shot = N(e, 'shot'); out[by].hits++; out[who].taken++; if (shot < 0) continue;
      const g = gun(by, f.shots.get(shot, 2)), t = f.shots.get(shot, 0), a = place(f, by, t), b = place(f, who, t); g.range += (Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) - g.range) / ++g.hits;
    } else if (e.type === 'down') { const by = N(e, 'by'); out[N(e, 'who')].end = { t: e.t, how: how(f, e).text, by, met: how(f, e).met }; if (by >= 0 && how(f, e).met < 0 && out[by].side !== out[N(e, 'who')].side) out[by].kills++; }
  }
  return out;
}

/** The story, in order. Rounds that struck close together are told as one burst. */
export function lines(f: Flight): Line[] {
  const out: Line[] = [], who = (i: number) => (f.crafts[i]?.about.you ? 'you' : nameOf(f.crafts[i])), You = (i: number) => cap(who(i));
  const bursts: { t: number; last: number; by: number; who: number; n: Map<string, number>; range: number; broke: string[]; off: string[] }[] = [], of = new Map<number, (typeof bursts)[number]>();
  const down = new Map<number, number>(), grounded = new Set<number>(); for (const e of f.entries) if (e.type === 'down') down.set(N(e, 'who'), e.t);
  f.entries.forEach((e, k) => {
    if (e.type === 'hit') {
      const by = N(e, 'by'), to = N(e, 'who'), shot = N(e, 'shot'), what = shot < 0 ? 'round' : f.crafts[by].launchers[f.shots.get(shot, 2)]?.what ?? 'round';
      let b = [...bursts].reverse().find((b) => b.by === by && b.who === to && e.t - b.last < 1.5); if (!b) { const p = place(f, by, e.t), q = place(f, to, e.t); bursts.push(b = { t: e.t, last: e.t, by, who: to, n: new Map(), range: Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]), broke: [], off: [] }); }
      b.last = e.t; b.n.set(what, (b.n.get(what) ?? 0) + 1); of.set(k, b);
    } else if (e.type === 'wreck') { const i = N(e, 'who'); if (e.t > (down.get(i) ?? Infinity) && !grounded.has(i)) { grounded.add(i); out.push({ t: e.t, of: [i], kind: 'damage', big: false, text: N(e, 'near') >= 0 ? `${You(i)} ran into ${who(N(e, 'near'))} and broke up` : `${You(i)} hit the ground and blew up` }); } }
    else if (e.type === 'clash') { const i = N(e, 'who'), by = N(e, 'by'), [a, b] = f.crafts[by]?.about.you ? [by, i] : [i, by]; out.push({ t: e.t, of: [a, b], kind: 'damage', big: true, text: `${You(a)} collided with ${who(b)}, closing at ${Math.round(N(e, 'fast') * 3.6)} km/h` }); }
    else if (e.type === 'nick') { const i = N(e, 'who'), by = N(e, 'by'); if (e.t <= (down.get(i) ?? Infinity)) out.push({ t: e.t, of: by >= 0 ? [i, by] : [i], kind: 'damage', big: false, text: `${You(i)} damaged the airscrew ${by >= 0 ? `by cutting into ${who(by)}` : 'on the ground'}` }); }
    else if (e.type === 'break' || e.type === 'shed') {
      const b = of.get(N(e, 'hit')), part = e.type === 'shed' ? `${S(e, 'on')} on the ${plainly(S(e, 'part'))}` : S(e, 'part');
      if (b) { (e.type === 'shed' || e.off ? b.off : b.broke).push(part); return; }
      const i = N(e, 'who'), near = N(e, 'near');
      if (e.t > (down.get(i) ?? Infinity)) { if (e.touching && !grounded.has(i)) { grounded.add(i); out.push({ t: e.t, of: [i], kind: 'damage', big: false, text: `${You(i)} hit the ground` }); } return; } // what a wreck sheds on its way is no news
      const why = near >= 0 ? `in a collision with ${who(near)}` : e.touching ? 'on hitting the ground' : e.burning ? 'while burning' : `at ${N(e, 'load').toFixed(1)} g and ${Math.round(N(e, 'ias') * 3.6)} km/h`, lost = e.type === 'shed' || !!e.off;
      // everything that goes in the same moment for the same reason is one line
      const key = `${i} ${why.replace(/ -?[\d.]+ g.*/, '')} ${lost}`; const had = out.slice(-6).find((l) => (l as any).key === key && e.t - l.t < 1); if (had) { (had as any).parts.push(part); had.text = said(i, (had as any).parts, lost, (had as any).why); return; }
      const l = { t: e.t, of: [i], kind: 'damage' as const, big: lost, text: said(i, [part], lost, why) }; Object.assign(l, { key, parts: [part], why }); out.push(l);
    } else if (e.type === 'down') { const i = N(e, 'who'), { text: end, met: hit } = how(f, e); if (hit >= 0) { out.push({ t: e.t, of: [i, hit], kind: 'loss', big: true, text: `${You(i)} collided with ${who(hit)} and went down: ${end}` }); return; } const by = N(e, 'by'); out.push({ t: e.t, of: by >= 0 ? [i, by] : [i], kind: 'loss', big: true, text: by >= 0 ? `${You(by)} shot ${f.crafts[i].about.you ? 'you down' : `down ${who(i)}`}: ${end}` : `${You(i)} went down: ${end}` }); }
    else if (e.type === 'catch') out.push({ t: e.t, of: [N(e, 'who')], kind: 'mark', big: true, text: `${You(N(e, 'who'))} caught ${S(e, 'cable')} at ${Math.round(N(e, 'fast') * 3.6)} km/h over the deck` });
    else if (e.type === 'snap') out.push({ t: e.t, of: [N(e, 'who')], kind: 'damage', big: true, text: `${S(e, 'cable')} broke` });
    else if (e.type === 'bookmark') out.push({ t: e.t, of: f.crafts.map((_, i) => i), kind: 'mark', big: true, text: `You marked this moment (F8), mark ${e.n}` });
  });
  function said(i: number, parts: string[], lost: boolean, why: string) { return `${You(i)} lost the ${lost ? '' : 'use of the '}${listed(parts)} ${why}`; }
  for (const b of bursts) {
    const what = and([...b.n].map(([k, n]) => `${n} x ${k}`)), broke = b.broke.filter((p) => !b.off.includes(p));
    out.push({ t: b.t, of: [b.by, b.who], kind: 'hit', big: b.off.length + broke.length > 0, text: `${You(b.by)} hit ${who(b.who)} with ${what} from ${Math.round(b.range / 10) * 10} m${broke.length ? `, knocking out ${listed(broke)}` : ''}${b.off.length ? `${broke.length ? ' and' : ','} shooting off ${listed(b.off)}` : ''}` });
  }
  return out.sort((a, b) => a.t - b.t);
}

/** Why one aircraft was lost, or nothing if it was not. */
export function why(f: Flight, r: Row, all: Row[]) {
  if (!r.end) return ''; const before = f.entries.filter((e) => e.type === 'hit' && e.who === r.i && e.t <= r.end!.t), from = new Map<number, number>(); for (const e of before) from.set(N(e, 'by'), (from.get(N(e, 'by')) ?? 0) + 1);
  return `${cap(r.end.how)}${r.end.met >= 0 ? ` in a collision with ${all[r.end.met].you ? 'you' : all[r.end.met].name}` : ''}${before.length ? `, after ${times(before.length, 'hit')} from ${and([...from].sort((a, b) => b[1] - a[1]).map(([i, n]) => `${all[i].you ? 'you' : all[i].name}${from.size > 1 ? ` (${n})` : ''}`))}` : r.end.met >= 0 ? '' : ', with no hits on it'}`;
}
/** One sentence on how it went. */
export function headline(f: Flight, all = rows(f)) {
  const me = all.find((r) => r.you) ?? all[0], down = all.filter((r) => r.side !== me.side && r.end).length, foes = all.filter((r) => r.side !== me.side).length, gone = all.filter((r) => r.side === me.side && !r.you && r.end).length;
  return `${me.end ? `You went down after ${clock(me.end.t)}: ${me.end.how}.` : `You were still flying after ${clock(f.length)}.`}${foes ? ` You shot down ${me.kills} of ${foes}.` : ''}${foes > 1 && down !== me.kills ? ` Your side got ${down} in all.` : ''}${gone ? ` ${times(gone, 'friend')} lost.` : ''}`;
}
export interface Warning { head: string; why: string; bad: boolean; /** when it was so, in seconds */ times: { from: number; to: number }[] }
/** Everything that was held against the player or going wrong, each once, told as it was at its worst. */
export function warnings(f: Flight): Warning[] {
  const out = new Map<string, Warning & { much: number }>();
  for (const e of f.entries) {
    if (e.type !== 'warning') continue; const id = S(e, 'id'), much = e.much as number, at = { from: e.t, to: Math.max(e.t, N(e, 'to')) }, had = out.get(id), is = { head: S(e, 'head'), why: S(e, 'why'), bad: !!e.bad, much };
    if (!had) out.set(id, { ...is, times: [at] }); else { had.times.push(at); if (much > had.much) Object.assign(had, is); }
  }
  return [...out.values()];
}
/** how often and how long, such as "3 times, 12 s in all" */
export const howLong = (w: Warning) => { const s = Math.max(1, Math.round(w.times.reduce((n, k) => n + k.to - k.from, 0))), long = s < 90 ? `${s} s` : `${clock(s)} min`; return w.times.length > 1 ? `${w.times.length} times, ${long} in all` : `for ${long}`; };
/** All of it as text, for the top of a saved file and for the tool that reads one. */
export function summary(f: Flight): string[] {
  const all = rows(f), out = [headline(f, all), ''];
  for (const r of all) out.push(`${r.i} ${r.you ? 'You' : r.name} (${r.plan}, side ${r.side}): ${r.end ? `down at ${clock(r.end.t)}. ${why(f, r, all)}` : 'still flying'}. ${r.guns.filter((g) => g.fired).map((g) => `${g.what}: ${g.fired} fired, ${g.hits} hit${g.hits ? `, from ${Math.round(g.range)} m on average` : ''}`).join('; ') || 'Fired nothing'}. Hit ${times(r.taken, 'time')}.`);
  const told = warnings(f); if (told.length) out.push('', ...told.map((w) => `${w.head}, ${howLong(w)} (${w.times.map((k) => clock(k.from)).join(', ')}): ${w.why}`));
  out.push('', ...lines(f).map((l) => `${clock(l.t)} (${l.t.toFixed(1)} s) ${l.text}`)); return out;
}
