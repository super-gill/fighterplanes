/** Says in plain words what is holding the player back or about to go wrong, why, and what to do about it. */
import type { Machine } from '../sim/machine';
import type { Body } from '../pilot/body';
import { diveLimit, flapLimit, type Book } from '../vehicles/book';

export interface Word { id: string; head: string; why: string; bad: boolean }
const mins = (s: number) => (s >= 60 ? `${Math.round(s / 60)} minutes` : `${Math.round(s)} seconds`);

/** Everything worth saying now, most urgent first. */
export function words(m: Machine, body: Body, book: Book | undefined, miles = false): Word[] {
  const out: Word[] = [], say = (id: string, bad: boolean, head: string, why: string) => { out.push({ id, bad, head, why }); };
  const g = m.load[1], ias = m.ias * 3.6, fast = (kmh: number) => (miles ? `${Math.round(kmh / 1.609)} mph` : `${Math.round(kmh)} km/h`);
  if (body.out) say('out', true, 'You have passed out', `Too much G for too long left your brain without blood. You come round in ${Math.ceil(body.asleep)} s, and nobody is flying until then.`);
  else if (body.sight < 0.35) say('sight', true, 'Blacking out', `At ${g.toFixed(1)} g your heart cannot lift blood to your eyes. Ease the pull now, or you will pass out.`);
  else if (body.sight < 0.85) say('sight', false, 'Sight going dark', body.fresh < 0.4 ? 'You are tired from pulling G, so you can take less of it. Fly gently for a while to recover.' : `${g.toFixed(1)} g is draining blood from your head. Ease the pull to see again.`);
  if (body.red > 0.3) say('red', body.red > 0.8, 'Red out', 'Negative G is forcing blood into your head. Stop pushing.');
  for (const e of m.motors) {
    if (m.gone[m.index[e.part.id]]) continue;
    const dry = (what: string) => e.feeds.find((f) => f.dry && f.part.what === what), fuel = dry('fuel'), oil = dry('oil');
    if (fuel) say('fuel', true, 'Engine cut: no fuel getting through', `Without G to hold it down, the fuel has floated away from the ${fuel.part.id}. Pull back to positive G and it will pick up.`);
    if (oil) say('oil', true, 'No oil pressure', `The oil has floated away from its pump. The engine is wearing out and will not get that power back${m.rotors.some((r) => r.part.oil?.motor === e.part.id) ? ', and the airscrew has lost the oil that holds its pitch' : ''}. Get back to positive G.`);
    if (dry('coolant')) say('coolant', true, 'Coolant has stopped flowing', 'It has floated away from its pump, so the engine is heating up fast. Get back to positive G.');
    if (g < 0.1) {
      const next = e.feeds.filter((f) => !f.dry && f.part.lasts > 2 && f.left < 0.75).sort((a, b) => a.left * a.part.lasts - b.left * b.part.lasts)[0];
      if (next) say('soon', false, `${{ fuel: 'Fuel', oil: 'Oil', coolant: 'Coolant' }[next.part.what]} runs out in ${Math.ceil(next.left * next.part.lasts)} s`, 'The engine is not built to run upside down. What is in the pipes is all it has until you return to positive G.');
    }
    const h = e.part.heat;
    if (e.temp > h.limit) say('heat', true, 'Engine overheating', 'It is losing power for good. Throttle back and fly faster, so more air goes through the radiators.'); else if (e.temp > h.limit - 4) say('heat', false, 'Engine nearly too hot', 'Throttle back a little, or level off and let the speed build.');
    for (const r of e.ratings) {
      const left = r.part.for - r.spent; if (!r.over) continue;
      if (r.part.by === 'power') {
        if (left <= 0) say('boost', true, 'Full power held too long', `This engine is cleared for ${mins(r.part.for)} at a time. It is now wearing and losing power for good. Bring the throttle back to 100%.`);
        else if (left < 30) say('boost', false, `Full power: ${Math.ceil(left)} s left`, `This engine is cleared for ${mins(r.part.for)} at a time. Bring the throttle back to 100% to rest it.`);
      } else if (left <= 0) say('speed', true, 'Engine turning too fast', 'The airscrew is driving the engine past its limit and wearing it out. Throttle back and slow down.');
    }
  }
  if (book && !m.touching) {
    const most = diveLimit(book, m.pos[1]), safe = g < 0 ? book.failsDown.g / 1.5 * book.failsDown.kg / m.mass : book.safe.g * book.safe.kg / m.mass, slow = flapLimit(book, m.inputs.flaps);
    if (ias > most) say('dive', true, 'Past the safe diving speed', `The limit at this height is ${fast(most)}. The controls are very stiff here and the airframe is at risk. Throttle back and ease out gently.`);
    else if (ias > most * 0.96) say('dive', false, 'Near the safe diving speed', `The limit at this height is ${fast(most)}. Throttle back and ease out gently.`);
    if (Math.abs(g) > safe) say('load', true, 'More G than the aircraft was built for', `It was designed to carry about ${g < 0 ? '-' : ''}${safe.toFixed(1)} g at this weight. Ease off.`);
    if (m.inputs.flaps > 0.05 && ias > slow) say('flaps', false, 'Too fast for flaps', `This setting is for less than ${fast(slow)}. Above that the air pushes them back up. F to raise them.`);
    if (m.actuator('gear') > 0.05 && ias > book.wheels.kmh) say('wheels', false, 'Too fast for wheels down', `They are for less than ${fast(book.wheels.kmh)}. G to raise them.`);
  }
  for (const e of m.motors) if (e.wear > 0.04) say('worn', false, `Engine worn: ${Math.round(e.wear * 100)}% of its power is gone`, 'Running it without oil, too hot, too fast or too long did this. It will not come back this flight.');
  return out.sort((a, b) => +b.bad - +a.bad);
}

/** Keeps a message up long enough to be read, and shows two at most. */
export class Advice {
  private up: { word: Word; for: number }[] = [];
  reset() { this.up = []; }
  step(dt: number, now: Word[]): Word[] {
    for (const u of this.up) { u.for -= dt; const w = now.find((k) => k.id === u.word.id); if (w) { u.word = w; u.for = Math.max(u.for, 1.2); } }
    this.up = this.up.filter((u) => u.for > 0);
    for (const w of now) if (!this.up.some((u) => u.word.id === w.id)) this.up.push({ word: w, for: 3 });
    const rank = (w: Word) => (now.some((k) => k.id === w.id) ? 0 : 2) + (w.bad ? 0 : 1);
    this.up.sort((a, b) => rank(a.word) - rank(b.word));
    return this.up.slice(0, 2).map((u) => u.word);
  }
}
