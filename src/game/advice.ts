/**
 * Says in plain words what is holding the player back or about to go wrong, why, and what to do about it.
 * In flight only one short line of it is shown, and nothing the player can already hear or see (`by`). All of it, with the reasons, is in the debrief.
 */
import type { Machine } from '../sim/machine';
import type { Body } from '../sim/body';
import type { Motor, Rating } from '../sim/parts';
import { diveLimit, flapLimit, safeLoad, type Book } from '../vehicles/book';

export interface Word {
  id: string; head: string; why: string; bad: boolean;
  /** what to do, for the line in flight */ now?: string;
  /** what the debrief calls it, where `head` counts down */ title?: string;
  /** how bad, on a scale of its own: the debrief tells the worst moment */ much?: number;
  /** noticed without reading: heard, or seen in the view itself */ by?: 'ear' | 'eye';
  /** news, not a warning: shown for a while when it happens and then left to the list of damage */ once?: boolean;
}
const mins = (s: number) => (s >= 60 ? `${Math.round(s / 60)} minutes` : `${Math.round(s)} seconds`);

/** a limit on time at full power, whether it is counted by the power or by the turns that go with it; the other kind is an engine driven past what it is built for */
export const fullPower = (e: Motor, r: Rating) => r.by === 'power' || r.above < e.rated;

/** Everything worth saying now, most urgent first. */
export function words(m: Machine, body: Body, book: Book | undefined, miles = false): Word[] {
  const out: Word[] = [], say = (id: string, bad: boolean, head: string, why: string, more: Partial<Word> = {}) => { out.push({ id, bad, head, why, ...more }); };
  const g = m.load[1], ias = m.ias * 3.6, fast = (kmh: number) => (miles ? `${Math.round(kmh / 1.609)} mph` : `${Math.round(kmh)} km/h`);
  if (body.out) say('out', true, 'You have passed out', 'Too much G for too long left your brain without blood. It takes about 12 seconds to come round, and nobody is flying until then.', { now: `You come round in ${Math.ceil(body.asleep)} s` });
  else if (body.sight < 0.85) say('sight', body.sight < 0.35, body.sight < 0.35 ? 'Blacking out' : 'Sight going dark', `G was draining blood from your head faster than your heart could lift it back, which is the dark closing in from the edges. ${body.sight < 0.35 ? 'Your eyes had almost none left, and the brain goes next: hold it a little longer and you pass out. ' : ''}Ease the pull and sight comes back in a second or so.`, { by: 'eye', much: 1 - body.sight });
  if (body.red > 0.3) say('red', body.red > 0.8, 'Red out', 'Pushing forces blood into your head, which is the red closing in from the edges. It goes when you stop pushing.', { by: 'eye', much: body.red });
  if (body.fresh < 0.4) say('tired', false, 'Worn out from pulling G', `Tensing against G is hard work, and your strength was down to ${Math.round(body.fresh * 100)}%. The more tired you are, the less G it takes to darken your sight. The heavy breathing is how tired you are. Staying below about 3 g brings your strength back, all of it in a minute.`, { by: 'ear', much: 1 - body.fresh, now: 'Fly gently to recover' });
  for (const e of m.motors) {
    if (m.gone[m.index[e.part.id]]) continue;
    const dry = (what: string) => e.feeds.find((f) => f.dry && f.part.what === what), fuel = dry('fuel'), oil = dry('oil');
    if (fuel) say('fuel', true, 'Engine cut: no fuel getting through', `Without G to hold it down, the fuel has floated away from the ${fuel.part.id}. Pull back to positive G and it will pick up.`, { now: 'Pull back to positive G' });
    if (oil) say('oil', true, 'No oil pressure', `The oil has floated away from its pump. The engine is wearing out and will not get that power back${m.rotors.some((r) => r.part.oil?.motor === e.part.id) ? ', and the airscrew has lost the oil that holds its pitch' : ''}. Get back to positive G.`, { now: 'Pull back to positive G' });
    if (dry('coolant')) say('coolant', true, 'Coolant has stopped flowing', 'It has floated away from its pump, so the engine is heating up fast. Get back to positive G.', { now: 'Pull back to positive G' });
    if (g < 0.1) {
      const next = e.feeds.filter((f) => !f.dry && f.part.lasts > 2 && f.left < 0.75).sort((a, b) => a.left * a.part.lasts - b.left * b.part.lasts)[0];
      if (next) say('soon', false, `${{ fuel: 'Fuel', oil: 'Oil', coolant: 'Coolant' }[next.part.what]} runs out in ${Math.ceil(next.left * next.part.lasts)} s`, 'The engine is not built to run upside down. What is in the pipes is all it has until you return to positive G.', { title: 'Engine about to run dry upside down' });
    }
    const j = e.part.inject, t = e.part.turbo?.part;
    if (j && e.running && !e.wet && (m.inputs[e.part.throttle] ?? 0) > j.from) say('injection', false, `No ${j.store} left`, `Full power needs ${j.store} sprayed into the engine. Without it you get no more than 100% throttle gives.`);
    if (t && m.dead[m.index[t]]) say('turbo', true, 'Turbo knocked out', 'The engine now breathes the air as it comes. It still pulls well low down, and gets weaker the higher you are. Stay low.', { now: 'Stay low' });
    const h = e.part.heat;
    if (e.temp > h.limit) say('heat', true, 'Engine overheating', `It is losing power for good. Throttle back and fly faster, so more air goes through the ${h.fins ? 'cowling' : 'radiators'}.`, { now: 'Throttle back', much: e.temp }); else if (e.temp > h.limit - 4) say('heat', false, 'Engine nearly too hot', 'Throttle back a little, or level off and let the speed build.', { much: e.temp });
    for (const r of e.ratings) {
      const left = r.part.for - r.spent; if (!r.over) continue;
      if (fullPower(e.part, r.part)) {
        if (left <= 0) say('boost', true, 'Full power held too long', `This engine is cleared for ${mins(r.part.for)} at a time. It is now wearing and losing power for good. Bring the throttle back to 100%.`, { now: 'Throttle back to 100%' });
        else if (left < 30) say('boost', false, `Full power: ${Math.ceil(left)} s left`, `This engine is cleared for ${mins(r.part.for)} at a time. Bring the throttle back to 100% to rest it.`, { title: 'Full power nearly used up' });
      } else if (r.part.by === 'turbo') { if (left <= 0) say('turbo', true, 'Turbo spinning too fast for too long', `In air this thin it has to race, which it may for ${mins(r.part.for)}. Throttle back or come down to rest it.`, { now: 'Throttle back' }); }
      else if (left <= 0) say('speed', true, 'Engine turning too fast', 'The airscrew is driving the engine past its limit and wearing it out. Throttle back and slow down.', { now: 'Throttle back' });
    }
  }
  if (book && !m.touching) {
    const most = diveLimit(book, m.pos[1]), safe = safeLoad(book, g, m.mass), slow = flapLimit(book, m.inputs.flaps);
    if (ias > most) say('dive', true, 'Past the safe diving speed', `The limit at this height is ${fast(most)}. The controls are very stiff here and the airframe is at risk. Throttle back and ease out gently.`, { now: 'Ease out gently', much: ias / most });
    else if (ias > most * 0.96) say('dive', false, 'Near the safe diving speed', `The limit at this height is ${fast(most)}. Throttle back and ease out gently.`, { much: ias / most });
    if (Math.abs(g) > safe) say('load', true, 'More G than the aircraft was built for', `It was designed to carry about ${g < 0 ? '-' : ''}${safe.toFixed(1)} g at this weight, and you took it to ${g.toFixed(1)}. That is when the airframe creaks: the louder and closer together, the nearer it is to breaking.`, { by: 'ear', much: Math.abs(g) / safe, now: 'Ease off' });
    if (m.inputs.flaps > 0.05 && ias > slow) say('flaps', false, 'Too fast for flaps', `This setting is for less than ${fast(slow)}. Above that the air pushes them back up. F to raise them.`, { now: 'F raises them' });
    if (m.actuator('gear') > 0.05 && ias > book.wheels.kmh) say('wheels', false, 'Too fast for wheels down', `They are for less than ${fast(book.wheels.kmh)}. G to raise them.`, { now: 'G raises them' });
  }
  for (const e of m.motors) if (e.wear > 0.04) say('worn', false, `Engine worn: ${Math.round(e.wear * 100)}% of its power is gone`, 'Running it without oil, too hot, too fast or too long did this. It will not come back this flight.', { once: true, much: e.wear, title: 'Engine worn' });
  out.push(...harm(m, book, body));
  return out.sort((a, b) => +b.bad - +a.bad);
}

export const and = (l: string[]) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}`), sideOf = (id: string) => (/\bR\d?$/.test(id) ? 'right' : /\bL\d?$/.test(id) ? 'left' : ''), plainly = (id: string) => { const s = sideOf(id); return s ? `${s} ${id.replace(/ [RL]\d?$/, '')}` : id; };
/** what a supply works on this aircraft, read off its plan */
function users(m: Machine, id: string) {
  const out = m.plan.actuators.filter((a) => a.by?.includes(id)).map((a) => ({ vents: m.motors.some((e) => e.part.heat.fins) ? 'cooling flaps' : 'radiator flaps', gear: 'raising the wheels', 'brake R': 'brakes', 'brake L': '' }[a.id] ?? a.id)).filter(Boolean);
  if (m.launchers.some((l) => l.part.by?.includes(id))) out.unshift('guns');
  if (m.motors.some((e) => e.part.changeBy?.includes(id))) out.push('the high gear of the supercharger');
  if (m.rotors.some((r) => r.part.by === id)) out.push('changing the airscrew pitch');
  return out;
}
const spell = (s: number) => (s < 90 ? `${Math.max(5, Math.round(s / 5) * 5)} seconds` : `${Math.round(s / 60)} minutes`);
/** What has been damaged, what that stops, and what can still be done about it. */
function harm(m: Machine, book: Book | undefined, body: Body): Word[] {
  const out: Word[] = [], say = (id: string, bad: boolean, head: string, why: string, once = true, more: Partial<Word> = {}) => { out.push({ id, bad, head, why, once, ...more }); }, dead = (id: string) => { const i = m.index[id]; return i !== undefined && !!m.dead[i]; };
  const fire = m.fires.reduce((a, f, i) => (f > m.fires[a] ? i : a), 0);
  if (m.fires[fire] > 0) say('fire', true, `Fire in the ${m.plan.parts[fire].id}`, 'It burns on what is leaking there and eats into everything near it. A fast dive may blow it out.', false, { now: 'A fast dive may blow it out' });
  const shaking = m.foils.some((f) => f.hinges.some((h) => h.shake > 0.03));
  if (shaking) say('flutter', true, 'Controls shaking: slow down now', 'At this speed the air makes the control surfaces beat back and forth until they tear off. Throttle back and ease out gently.', false);
  else if (m.strain > 0.8) say('strain', true, 'The airframe is bending', 'This is close to what breaks it. Metal bent this far does not spring back, and it is weaker afterwards. It creaks loudest here.', false, { by: 'ear', much: m.strain, now: 'Ease off' });
  // the person flying
  const blood = m.supply('blood');
  if (blood && blood.left < blood.part.full) {
    const where = ["pilot's head", 'pilot', "pilot's right arm", "pilot's left arm", "pilot's legs"].filter((id) => m.holes[m.index[id]] > 0).map((id) => (id === 'pilot' ? 'chest' : id.replace("pilot's ", ''))), lost = 1 - blood.left / blood.part.full;
    say('wound', true, `You are hit in the ${and(where)}`, `${m.health("pilot's right arm") < 0.9 ? 'The stick is harder to move. ' : m.health("pilot's legs") < 0.9 ? 'The rudder is harder to push. ' : ''}You are losing blood, so you will stand less and less G. Get down before you faint.`, true, { much: where.length });
    if (lost > 0.25 && !body.out) say('blood', true, 'You are close to fainting', `You have lost ${Math.round(lost * 100)}% of your blood. At about 40% you pass out for good. Fly gently and land.`, false, { now: 'Fly gently and land', much: lost });
  }
  // what runs in pipes and wires
  for (const k of m.supplies) {
    const id = k.part.id, name = { air: 'Compressed air', hydraulics: 'Hydraulic oil', current: 'Electricity', oil: 'Oil', coolant: 'Coolant', fuel: 'Fuel' }[id]; if (!name) continue;
    const from = [...new Set(k.through.filter((t) => t.i >= 0 && !t.shut && m.holes[t.i] > 0).map((t) => plainly(m.plan.parts[t.i].id).replace(/^cylinder \d+$/, 'cylinders')))], rest = k.out > 0 ? (k.left - k.part.least * k.part.full) / k.out : Infinity;
    if (['oil', 'coolant', 'fuel'].includes(id)) {
      const end = { fuel: 'Then the engine stops.', oil: 'Without oil the engine grinds itself to pieces in a few minutes.', coolant: 'Without coolant the engine boils and seizes. Low power and high speed make it last longer.' }[id]!;
      if (k.on && k.out > k.part.full * 2e-5) { const valve = k.through.some((t) => t.valve && !t.shut && m.holes[t.i] > 0); say(`${id} leak`, true, `${name} leaking${from.length ? ` from the ${and(from)}` : ''}`, `${rest < 1500 ? `It is gone in about ${spell(rest)}. ` : 'It is a slow leak. '}${valve ? 'Press X to shut the valve and cool with the other radiator. ' : ''}${end}`, true, { much: k.out, ...(valve ? { now: 'X shuts it off' } : {}) }); }
      else if (!k.on && k.left < k.part.full * 0.2 && !m.motors.every((e) => m.dead[m.index[e.part.id]])) say(`${id} gone`, true, `${name} is gone`, end);
      if (id === 'coolant' && k.through.some((t) => t.shut)) say('valve', false, 'Radiator shut off', 'The leak has stopped, but the engine now has less to cool it. Throttle back if it gets hot. X opens it again.');
    } else if (!k.on) { const u = users(m, id); if (u.length) say(`${id} gone`, true, `${name} lost`, `On this aircraft it works the ${and(u).replace(/^the /, '')}. ${id === 'hydraulics' ? 'The wheels will still come down once.' : 'The engine does not need it.'}`); }
    else if (id === 'current' && k.left <= k.part.least * k.part.full) { const u = users(m, id); if (u.length) say('battery gone', false, 'Battery lost', `The generator still makes all the current it takes to work the ${and(u).replace(/^the /, '')}, for as long as the engine turns it. If the engine or the generator stops too, they stop with it.`); }
  }
  // the frame
  const weak = m.foils.filter((f) => f.part.strength && f.part.group !== 'tailplane' && !m.gone[m.index[f.part.id]]).sort((a, b) => Math.min(a.top, a.low, a.sheet) - (a.set) * 0.5 - Math.min(b.top, b.low, b.sheet) + b.set * 0.5)[0];
  if (weak && (m.strong < 0.85 || weak.set > 0.03) && book) { const bent = weak.set > 0.03 && Math.min(weak.top, weak.low) > 0.9, g = book.fails.g * book.fails.kg / m.mass * m.strong; say(`weak ${Math.round(m.strong * 4)}`, true, bent ? `Your ${sideOf(weak.part.id)} wing is bent` : `Your ${sideOf(weak.part.id)} wing is badly weakened`, `${bent ? 'Too much G has stretched the spar for good.' : 'The spar and skin that carry the load are damaged.'} It may break at about ${g.toFixed(0)} g now, so pull gently.`); }
  if (m.health('rear body') < 0.5 && !dead('rear body')) say('rear', true, 'The rear body is badly holed', 'It is a thin shell and carries the tail. Hard turns, or full rudder at speed, may break it off.');
  for (const [act, name, why] of [['ailerons', 'aileron', 'It rolls slowly and unevenly now.'], ['elevator', 'elevator', 'Pitch control is weaker.'], ['rudder', 'rudder', 'Yaw control is weaker.'], ['flaps', 'flap', '']]) { const gone = m.foils.filter((f) => !m.gone[m.index[f.part.id]] && f.hinges.some((h) => h.off && h.hinge.on === act)); if (gone.length) say(`off ${act}`, true, `${act === 'rudder' ? 'Rudder' : `Part of your ${sideOf(gone[0].part.id)} ${name}`} torn off`, why); }
  const cut = m.plan.parts.filter((p) => /cables|rods/.test(p.id) && dead(p.id) && !m.gone[m.index[p.id]]).map((p) => p.id);
  for (const id of cut) { const what = id.replace(/ (cables|rods).*/, ''); say(id, true, `${sideOf(id) ? `${sideOf(id) === 'left' ? 'Left' : 'Right'} ` : ''}${sideOf(id) ? what : what[0].toUpperCase() + what.slice(1)} control cut`, { elevator: 'You cannot pull or push any more. Only throttle and flaps still move the nose a little.', rudder: 'The rudder swings free. Turn with bank alone.', aileron: 'It trails in the wind. You still have the other one, so rolling is at half strength.' }[what] ?? ''); }
  const mute = m.launchers.filter((l) => !m.gone[m.index[l.part.id]] && (dead(l.part.id) || (l.part.box && dead(l.part.box)))); if (mute.length) say(`guns ${mute.length}`, false, `${mute.length === 1 ? 'A gun is' : `${mute.length} guns are`} out`, `Hit in the gun or in its ammunition box: ${and([...new Set(mute.map((l) => plainly(l.part.id)))])}.`);
  for (const e of m.motors) if (dead(e.part.id) && !m.gone[m.index[e.part.id]]) say('engine dead', true, 'Engine dead', 'It has seized or been shot through. Lower the nose to keep about 200 km/h and glide to a landing.');
  for (const e of m.motors) { const lost = e.part.pieces?.filter(dead).length ?? 0; if (lost && !dead(e.part.id)) say(`cylinders ${lost}`, true, lost > 1 ? `${lost} cylinders shot out` : 'A cylinder shot out', `The engine runs on with the other ${e.part.pieces!.length - lost}, but it has that much less power and loses oil where they were.`); }
  for (const r of m.rotors) { const worst = Math.max(...r.short); if (worst > 0.01 && !dead(r.part.id)) say('blades', true, `Airscrew damaged: ${worst < 0.1 ? 'blade tips bent' : 'blades broken short'}`, `Blades of different length no longer balance each other, so the airscrew shakes the aircraft ${m.shake > 0.03 ? 'and wears its engine out' : 'a little'}, and it pulls less. The shaking grows with the square of the engine speed: throttle back and it eases.`, true, { now: 'Throttle back to ease the shaking', much: worst }); }
  if (dead('airscrew')) say('airscrew gone', true, 'Airscrew gone', 'Lower the nose to keep about 200 km/h and glide to a landing.');
  return out;
}
/** The standing list: what is damaged now, shortest form, and how bad. */
export function damage(m: Machine): { what: string; state: string; bad: boolean }[] {
  const out: { what: string; state: string; bad: boolean }[] = [], add = (what: string, state: string, bad: boolean) => out.push({ what, state, bad });
  if (m.fires.some((f) => f > 0)) add('FIRE', 'burning', true);
  for (const k of m.supplies) {
    const left = k.left / k.part.full, id = k.part.id, name = { blood: 'BLOOD', coolant: 'COOLANT', oil: 'OIL', fuel: '', air: 'AIR', hydraulics: 'HYDRAULICS', current: 'CURRENT' }[id]; if (!name) { if (id === 'fuel' && k.out > 0.005) add('FUEL', 'leaking', true); continue; }
    if (['air', 'hydraulics', 'current'].includes(id)) { if (!k.on) add(name, 'lost', true); else if (id === 'current' && k.left <= k.part.least * k.part.full) add('BATTERY', 'lost', false); } else if (left < 0.99) add(name, `${Math.round(left * 100)}%${k.out > k.part.full * 2e-5 ? ' leaking' : ''}`, left < 0.6);
    if (k.through.some((t) => t.shut)) add('RADIATOR', 'one shut', false);
  }
  if (m.strong < 0.97) add('WINGS', `${Math.round(m.strong * 100)}% strength`, m.strong < 0.7);
  const engine = m.motors[0] && m.health(m.motors[0].part.id); if (engine !== undefined && engine < 0.97) add('ENGINE', engine > 0 ? `${Math.round(engine * 100)}%` : 'dead', engine < 0.5);
  for (const e of m.motors) { const lost = e.part.pieces?.filter((id) => m.dead[m.index[id]]).length ?? 0; if (lost && engine) add('CYLINDERS', `${lost} out`, lost > 3); }
  const rear = m.index['rear body']; if (rear !== undefined && m.sound(rear) < 0.9) add('REAR BODY', `${Math.round(m.sound(rear) * 100)}%`, m.sound(rear) < 0.5);
  return out;
}

/** Keeps a message up long enough to be read, and shows two at most. */
/** Picks the one line to show in flight. It stays put: only something more urgent cuts in, and equals take turns. */
export class Advice {
  private up: Word | null = null; private age = 0; private left = 0; private clock = 0; private told = new Set<string>(); private last = new Map<string, number>();
  reset() { this.up = null; this.told.clear(); this.last.clear(); this.clock = 0; }
  /** `now` is everything worth a line, most urgent first */
  step(dt: number, now: Word[]): Word | null {
    this.clock += dt; const same = this.up && now.find((k) => k.id === this.up!.id); if (same) this.up = same;
    this.age += dt; this.left -= dt; if (same && !same.once) this.left = Math.max(this.left, 1.2); // a warning stays while it holds, and a moment longer so that it does not flicker
    if (this.up) this.last.set(this.up.id, this.clock);
    const waiting = now.filter((k) => k.id !== this.up?.id && !(k.once && this.told.has(k.id))).sort((a, b) => +b.bad - +a.bad || (this.last.get(a.id) ?? -1) - (this.last.get(b.id) ?? -1)), next = waiting[0];
    const over = !this.up || this.left <= 0, turn = next && this.age > 6 && next.bad === this.up?.bad, urgent = next?.bad && !this.up?.bad;
    if (over || turn || urgent) { this.up = next ?? null; this.age = 0; this.left = next?.once ? 6 : 3; } else if (this.up?.once && this.age > 2) this.told.add(this.up.id); // news that was cut short comes back
    return this.up;
  }
}
/** The line as it is shown. */
export const line = (w: Word) => `${w.head}${w.now ? `. ${w.now}` : ''}`;
