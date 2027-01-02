/** The page: menu, keys, the frame loop, and who is in the sky. The sim knows nothing about any of it. */
import { World, RATE } from './sim/world';
import { Machine } from './sim/machine';
import { attitude, clamp, type V3, cross, dot, sub, mul, add, len } from './sim/math';
import type { Blueprint } from './sim/parts';
import { spitfire } from './vehicles/spitfire';
import { bf109 } from './vehicles/bf109';
import { fw190 } from './vehicles/fw190';
import { p47 } from './vehicles/p47';
import { a6m2 } from './vehicles/a6m2';
import { a6m2Book, diveLimit } from './vehicles/book';
import { truck } from './vehicles/truck';
import { Instructor, nose, press } from './pilot/instructor';
import { Pilot } from './pilot/pilot';
import { View } from './render/view';
import { Pace } from './game/pace';
import { land, FIELDS } from './game/land';
import { Chase } from './game/chase';
import { Mouse } from './game/mouse';
import { Pad, HELP, recoil, shudder, told as padded } from './game/pad';
import { Sony } from './game/sony';
import { Thumbs } from './game/thumbs';
import { Lookout } from './game/lookout';
import { Head } from './game/head';
import { interior } from './render/cockpit';
import { Hud, type Tag } from './game/hud';
import { Sound } from './game/sound';
import { cues, rattling, QUIET } from './game/cues';
import { Advice, line, words, damage } from './game/advice';
import { finished } from './sim/fate';
import { ended } from './game/ends';
import { After } from './game/after';
import { Diary } from './game/diary';
import { limitText } from './game/limit';
import type { Flight } from './sim/recorder';
import { MIXES, skilled } from './game/ranks';
import { SCENES, place } from './game/scenes';
import { Range, HEIGHTS, speeds, type Best } from './game/range';
import { SEAS, sail, spot, astern } from './game/seas';
import { call, settled, type Call } from './game/batsman';
import { essex } from './vehicles/essex';
import { hooked, SEAFIRE } from './vehicles/hook';
import type { Platform } from './sim/platform';
import { spitfireBook, bf109Book, fw190Book, p47Book } from './vehicles/book';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const CRAFT = [
  { id: 'spitfire', name: 'Spitfire LF Mk IX', note: 'Turns tightly, climbs hard', make: spitfire, book: spitfireBook, side: 0, flaps: [0, 1], flapNames: ['up', 'landing'] },
  { id: 'bf109', name: 'Bf 109 G-6', note: 'Guns in the nose, flaps you can set part way', make: bf109, book: bf109Book, side: 1, flaps: [0, 0.25, 0.5, 1], flapNames: ['up', 'combat', 'take-off', 'landing'] },
  { id: 'fw190', name: 'Fw 190 A-5', note: 'Rolls fastest, four cannon, poor in a long turn', make: fw190, book: fw190Book, side: 1, flaps: [0, 0.22, 1], flapNames: ['up', 'take-off', 'landing'] },
  { id: 'p47', name: 'P-47D-10', note: 'Heavy, eight guns, at its best high up and in a dive', make: p47, book: p47Book, side: 0, flaps: [0, 0.3, 0.5, 1], flapNames: ['up', 'combat', 'half', 'landing'] },
  { id: 'a6m2', name: 'A6M2 Zero', note: 'Turns tightest when slow, stiff when fast, no armour', make: a6m2, book: a6m2Book, side: 1, flaps: [0, 0.25, 0.5, 1], flapNames: ['up', 'combat', 'take-off', 'landing'] },
  { id: 'truck', name: 'Light truck', note: 'Same sim engine, different parts', make: truck, book: undefined, side: 0, flaps: [0], flapNames: ['none'] },
] as const;
/** the same with a hook for the carrier, see vehicles/hook.ts */
const carrier = (c: (typeof CRAFT)[number]) => () => hooked(c.make(), c.id === 'spitfire' ? SEAFIRE : undefined);
/** m/s indicated to come in at, a fifth or so above where each stalls with everything down */
const INBOUND: Record<string, number> = { spitfire: 42, bf109: 47, fw190: 52, p47: 50, a6m2: 34 };
/** what the other side can send up: anything there that flies, so anything with flight limits */
const against = (side: number) => CRAFT.filter((c) => c.book && c.side !== side);
const PRESETS = [
  { name: 'W and S pitch', pitchUp: ['KeyS'], pitchDown: ['KeyW'], up: ['ShiftLeft', 'Equal', 'NumpadAdd'], down: ['ControlLeft', 'Minus', 'NumpadSubtract'] },
  { name: 'W and S throttle', pitchUp: ['ControlLeft'], pitchDown: ['ShiftLeft'], up: ['KeyW', 'Equal', 'NumpadAdd'], down: ['KeyS', 'Minus', 'NumpadSubtract'] },
];

const view = new View($<HTMLCanvasElement>('gl')), hud = new Hud($<HTMLCanvasElement>('hud')), chase = new Chase(), sound = new Sound();
/** what the enemy flies: an id from the list, or nothing for one of each in turn */
let foe = '';
let craft: (typeof CRAFT)[number] = CRAFT[0], scene: (typeof SCENES)[number] = SCENES[0], preset = 0, playing = false, miles = false, full = false;
let w: World, me: Machine, hands: Instructor, pilots: Pilot[] = [], seat: Pilot, names = new Map<Machine, Tag>(), flap = 0, stick: [number, number] = [0, 0], notes: { t: number; s: string }[] = [], tick = 0, over = 0, banner: [string, string] | undefined, lastHit = new Map<Machine, Machine>(), /** who ran into whom last, and when */ crashed = new Map<Machine, { by: Machine; t: number }>(), downed = new Set<Machine>(), nearView = false, /** the near view that is meant: from the seat, for an aircraft that has a cockpit, or over the nose */ seated = true, fade = 0, cause = '', bump = 0, trail: V3 | null = null, stall = 0, probing = false;
/** the flights since the page was opened, newest first: one that went wrong is still there after starting again */
let diary: Diary, flights: Flight[] = [], marks = 0, shown = 0, remark = false;
/** the moment now, between ticks, on the clock of the sim */
const instant = () => w.time + Math.min(0.1, over + Math.max(0, performance.now() - shown) / 1000);
const after = new After(view, hud, (n, parts) => { const c = CRAFT.find((k) => k.make().name === n); return c && (parts.includes('arrester hook') ? carrier(c)() : c.make()); }, { miles: () => miles, closed: () => { remark = true; list(); } });
/** the test range: where it starts, what is being measured, and the best of each aircraft at each height since the page was opened */
const offered = () => speeds(high, craft.book ? diveLimit(craft.book, high) : undefined);
let high = 2000, brisk = 400, range: Range | null = null; const bests = new Map<number, Map<string, Best>>();
/** the ship, if there is one, the weather round it, and how long the chocks still hold at full throttle: they are pulled away after a second of it */
let ship: Platform | null = null, sea = 1, chocks = 0, told = '', toldFor = 0, toldAt = 9, spoken = '', inbound = false, lastCall: Call | null = null;
const advice = new Advice(), pace = new Pace(), rawKeys = { pitch: 0, roll: 0, yaw: 0 };
const held = new Set<string>();
/** the controller: its buttons go through the same list of actions as the keys, and its sticks are read in thumbs.ts */
const sony = new Sony(() => { if (!playing) list(); }); const pad = new Pad((code) => { if (playing) { diary.key(instant(), code, true); act[code]?.(); } else atRest[code]?.(); }, (code) => { if (playing) diary.key(instant(), code, false); }, sony);
const head = new Head(); let thumbs: Thumbs; const lookout = new Lookout(), gamepads = () => { try { return sony.amid(navigator.getGamepads?.() ?? []); } catch { return []; } };
try { const s = JSON.parse(localStorage.getItem('fighterplanes') ?? '{}'); preset = s.preset ? 1 : 0; miles = !!s.miles; pad.push = !!s.push; pad.shakes = s.shakes !== false; if (s.gain) $<HTMLInputElement>('gain').value = s.gain; if (s.skill) $<HTMLInputElement>('skill').value = s.skill; } catch { /* first visit, or storage is off */ }
const save = () => { try { localStorage.setItem('fighterplanes', JSON.stringify({ preset, miles, push: pad.push, shakes: pad.shakes, gain: $<HTMLInputElement>('gain').value, skill: $<HTMLInputElement>('skill').value })); } catch { /* not kept */ } };
const note = (s: string) => { notes.unshift({ t: 7, s }); notes.length = Math.min(notes.length, 7); };

function setUp() {
  const seed = (Math.random() * 1e9) | 0; w = new World(land, seed); marks = 0; pilots = []; names = new Map(); lastHit = new Map(); crashed = new Map(); downed = new Set(); notes = []; advice.reset(); cause = ''; over = 0; banner = undefined; tick = 0; flap = 0; stick = [0, 0]; trail = null; stall = 0; view.clear();
  const wheels = craft.id === 'truck', side = craft.side, skill = +$<HTMLInputElement>('skill').value;
  const put = (make: () => Blueprint, pos: V3, heading: number, speed: number, s: number, name: string, pitch = 0) => {
    const m = new Machine(make(), pos, attitude(heading, pitch), [Math.cos(heading) * speed, 0, Math.sin(heading) * speed]).vary(w.random);
    if (speed > 5) m.running(0.92, 85);
    w.machines.push(m); names.set(m, { m, friend: s === side, name }); return m;
  };
  const mine = scene.range ? { ...scene.mine, high, fast: (offered().find((k) => k.ias === brisk) ?? offered().pop()!).fast } : scene.mine;
  ship = scene.ship ? sail(w, essex, SEAS[sea], seed) : null; chocks = 0; told = spoken = ''; inbound = false; lastCall = null;
  if (ship) {
    const make = carrier(craft), on = scene.ship === 'deck' || wheels, s = on ? spot(ship, make(), 50) : null, c = astern(ship, 1100, 158, -60 /* to port, or the nose hides her */), fast = INBOUND[craft.id] ?? 45;
    me = s ? new Machine(make(), s.pos, s.q, s.vel) : new Machine(make(), c.pos, attitude(c.heading, 0), [fast + 1.27 * w.breeze[0], -3.5, 0]); me.vary(w.random); w.machines.push(me); names.set(me, { m: me, friend: true, name: 'You' });
    if (s) { chocks = wheels ? 0 : 1; if (!wheels) me.preset('gear', 1); if (craft.flaps.length > 2) { flap = 1; me.preset('flaps', craft.flaps[1]!); } chase.reset([Math.cos(c.heading), 0.06, Math.sin(c.heading)]); }
    else { me.running(0.85, 85); for (const k of ['gear', 'flaps', 'arrester']) me.preset(k, 1); flap = craft.flaps.length - 1; me.inputs.throttle = 0.45; chase.reset([Math.cos(c.heading), 0, Math.sin(c.heading)]); }
  } else if (scene.ground || wheels) {
    const f = FIELDS[side], c = Math.cos(f.heading), s = Math.sin(f.heading), back = f.length / 2 - 60, pos: V3 = [f.x - c * back, f.h + (wheels ? 0.75 : 0.05 - Math.min(...craft.make().parts.map((p) => (p.kind === 'contact' && p.out ? p.at[1] : 0)))), f.z - s * back];
    me = new Machine(craft.make(), pos, attitude(f.heading, wheels ? 0 : 0.21)).vary(w.random); if (!wheels) me.preset('gear', 1); w.machines.push(me); names.set(me, { m: me, friend: true, name: 'You' });
    chase.reset([c, 0.06, s]);
  } else { me = put(craft.make, place(mine, 0), mine.way, mine.fast, side, 'You', /* so fast that level would be a jolt */ scene.range ? new Machine(craft.make(), [0, mine.high, 0], [0, 0, 0, 1]).bearing(mine.fast) : 0); chase.reset([Math.cos(mine.way), 0, Math.sin(mine.way)]); me.inputs.throttle = 1; }
  range = null; if (scene.range && !wheels) { const all = bests.get(high) ?? new Map<string, Best>(); bests.set(high, all); range = new Range(me, craft.name, high, all); }
  lookout.reset(); hands = new Instructor(me); thumbs = new Thumbs(me, hands, chase); hands.gMost = 8; seat = new Pilot(me, side, 1); pilots.push(seat);
  if (!wheels && !ship) {
    const rivals = against(side), pick = rivals.filter((c) => c.id === foe), fly = pick.length ? pick : rivals, home = FIELDS[1 - side], theirs = scene.ground ? { ...scene.theirs, x: home.x } : scene.theirs;
    for (let i = 1; i <= scene.friends; i++) pilots.push(new Pilot(put(craft.make, place(mine, i), mine.way, mine.fast, side, `Friend ${i}`), side, skilled(0.45, i, scene.friends + 1, MIXES[side], w.random)));
    for (let i = 0; i < scene.foes; i++) { const c = fly[i % fly.length], p = new Pilot(put(c.make, place(theirs, i, scene.ground ? home.z : 0), theirs.way, theirs.fast, 1 - side, c.name.replace(/ (LF|G-|A-).*|(?<=P-47).*/, '')), 1 - side, skilled(skill, i, scene.foes, MIXES[1 - side], w.random)); p.sees = scene.sees ?? Infinity; pilots.push(p); }
  }
  diary = new Diary(w, me, { build: $('stamp').textContent, at: new Date().toISOString(), scene: scene.name, craft: craft.name, seed, keys: PRESETS[preset].name, mouse: +$<HTMLInputElement>('gain').value, skill, screen: [innerWidth, innerHeight], card: view.gpu });
  const theirs = (n: string) => [...names.values()].filter((t) => !t.friend && t.name === n); // several of one name are told apart by number here
  for (const m of w.machines) { const t = names.get(m)!; diary.rec.introduce(m, { name: t.friend || theirs(t.name).length < 2 ? t.name : `${t.name} no. ${theirs(t.name).indexOf(t) + 1}`, side: t.friend ? side : 1 - side, kind: m.foils.length ? 'air' : 'ground' }); }
}
/** Put the flight just started on the list, once it is really flown. */
function enlist() { if (flights[0] !== diary.rec.flight) flights = [diary.rec.flight, ...flights].slice(0, 4); }

/** Sixty times a second: hands on the controls. */
function control(dt: number) {
  const i = me.inputs, down = (l: readonly string[]) => l.some((k) => held.has(k)), p = PRESETS[preset], wheels = craft.id === 'truck';
  if (wheels && pad.on) { const n = pad.now; i.throttle = n.r2; i.brake = n.l2; i.yaw = n.x * clamp(1.2 - me.speed / 28, 0.25, 1); return; }
  if (wheels) {
    i.throttle = held.has('KeyW') ? 1 : 0; i.brake = held.has('KeyS') || held.has('Space') ? 1 : 0; i.yaw = (held.has('KeyD') ? 1 : 0) - (held.has('KeyA') ? 1 : 0); i.yaw *= clamp(1.2 - me.speed / 28, 0.25, 1); return;
  }
  const lift = pad.on ? pad.now.lever : 0, lever = i.throttle; let t = lever + ((down(p.up) ? 1 : 0) - (down(p.down) ? 1 : 0) + lift) * dt * 0.75;
  if (lever <= 1 && t > 1) { bump += dt; if (bump < 0.12) t = 1; } else if (!down(p.up) && lift <= 0) bump = 0;
  i.throttle = clamp(t, 0, 1.1);
  const keys = { pitch: (down(p.pitchUp) ? 1 : 0) - (down(p.pitchDown) ? 1 : 0), roll: (held.has('KeyD') || held.has('ArrowRight') ? 1 : 0) - (held.has('KeyA') || held.has('ArrowLeft') ? 1 : 0), yaw: (held.has('KeyE') ? 1 : 0) - (held.has('KeyQ') ? 1 : 0) };
  if (me.body?.out) { rawKeys.pitch = rawKeys.roll = rawKeys.yaw = 0; hands.hand.pitch = hands.hand.roll = hands.hand.yaw = 0; hands.reset(); chase.drag(nose(me)); for (const q of pilots) if (q !== seat) q.fly(dt, w, pilots); return; }
  if (!me.brainless) { if (pad.on) thumbs.fly(dt, pad.now, pad.held.has('PadSquare'), full); else if (full) { for (const k of ['pitch', 'roll', 'yaw'] as const) rawKeys[k] = press(rawKeys[k], keys[k], dt); i.pitch = clamp(rawKeys.pitch + stick[1], -1, 1); i.roll = clamp(rawKeys.roll + stick[0], -1, 1); i.yaw = rawKeys.yaw; } else { hands.fly(dt, chase.aim, keys); if (keys.pitch) chase.drag(hands.carry(chase.aim, dt, chase.still)); } }
  const all = held.has('Mouse0'), one = new Set(me.launchers.map((l) => l.part.trigger)).size < 2, L1 = pad.held.has('PadL1'), R1 = pad.held.has('PadR1'); i.guns = all || held.has('Digit1') || L1 || (one && R1) ? 1 : 0; i.cannon = all || held.has('Digit2') || R1 || (one && L1) ? 1 : 0; if (held.has('KeyB') || (pad.on && lift < 0 && me.touching && i.throttle <= 0)) i.brakeL = i.brakeR = 1; else if (full) i.brakeL = i.brakeR = 0; i.flaps = craft.flaps[flap];
  // whoever has come to a stop on deck with the throttle back is chocked by the crew, as they did at once: with the brakes off the wind over the deck rolls anything aft
  if (ship && !chocks && me.awake && me.touching && me.pos[1] > 12 && i.throttle < 0.2 && len(sub(me.vel, ship.motion(ship.local(me.pos)))) < 0.7 && me.contacts.some((c) => c.part.brake && c.force > 0)) { chocks = 1; note('Chocks in'); }
  if (chocks > 0) { i.brakeL = i.brakeR = 1; if (i.throttle > 0.95 && (chocks -= dt) <= 0) { chocks = 0; i.brakeL = i.brakeR = 0; note('Chocks away'); } }
  for (const q of pilots) if (q !== seat) q.fly(dt, w, pilots);
}
function events() {
  for (const e of w.events) {
    view.see(e);
    if (e.type === 'hit') { lastHit.set(e.who, e.by); crashed.delete(e.who); /* what brings it down from here on is the hit */ if (e.who === me) sound.bang(0.5, 900, 0.12); else if (e.by === me && e.blast) sound.bang(0.14, 2400, 0.05); }
    if (e.type === 'wreck') { const far = e.who === me ? 0 : Math.hypot(...sub(e.pos, me.pos)); if (far < 3000) sound.bang(0.9 / (1 + far / 250), 260 + 500 / (1 + far / 200), 1.4); }
    if (e.type === 'clash') { crashed.set(e.who, { by: e.by, t: w.time }); crashed.set(e.by, { by: e.who, t: w.time }); const mine = e.who === me || e.by === me, far = mine ? 0 : Math.hypot(...sub(e.pos, me.pos)); if (far < 2000) sound.bang(clamp(e.fast / 60, 0.15, 0.9) / (1 + far / 150), 700, 0.5); if (mine) { const o = names.get(e.who === me ? e.by : e.who); note(`Collided with ${o?.name ?? 'something'}`); } }
    if (e.type === 'nick' && e.who === me) sound.bang(Math.min(0.5, 0.12 + 3 * e.lost), 1900, 0.09);
    if (e.type === 'break' && e.who === me && !downed.has(me) && e.part.hp && !e.part.parent) note(`${e.part.id[0].toUpperCase()}${e.part.id.slice(1)} ${e.off ? 'gone' : 'knocked out'}`);
    if (e.type === 'catch' && e.who === me) { note(`Caught ${e.cable}`); sound.bang(0.4, 320, 0.5); } if (e.type === 'snap') note(`${e.cable} broke`);
    if (e.type === 'shed' && e.who === me && !downed.has(me)) sound.bang(0.4, 500, 0.2);
  }
  w.events.length = 0;
  for (const m of w.machines) { const q = pilots.find((k) => k.m === m), end = downed.has(m) || (!m.foils.length && !m.wrecked) ? '' : ended(q?.left || finished(m) || (m.brainless ? 'crew' : '')); if (!end) continue;
    diary.mark('down', { who: m, end: q?.left || finished(m) || 'crew', by: lastHit.get(m) }); downed.add(m); const ram = crashed.get(m), into = ram && w.time - ram.t < 5 ? ram.by : undefined, by = into ? undefined : lastHit.get(m), a = names.get(m)!, b = by && names.get(by); if (into) { if (m === me) cause = `Collided with ${names.get(into)?.name ?? 'something'}`; note(`${a.name} went down after colliding with ${into === me ? 'you' : names.get(into)?.name ?? 'something'}: ${end}`); if (q && q !== seat) m.abandon(); continue; } if (m === me) cause = `${end[0].toUpperCase()}${end.slice(1)}`; note(b ? `${b.name} shot down ${a.name}: ${end}` : `${a.name} went down: ${end}`); if (q && q !== seat) m.abandon();
  }
  if (banner?.[0] === 'Sky is clear' && downed.has(me) && cause.startsWith('Collided')) banner = undefined; // taking the last one along is no clear sky
  if (!banner && scene.foes && craft.id !== 'truck') {
    if (downed.has(me)) banner = [cause.startsWith('Collided') ? 'Collision' : lastHit.has(me) ? 'Shot down' : 'Crashed', `${cause ? cause + '. ' : ''}R to go again, J for what happened, Esc for the menu`]; else if (pilots.every((p) => p.side === seat.side || downed.has(p.m))) banner = ['Sky is clear', 'R to go again, J for what happened, Esc for the menu'];
  } else if (!banner && downed.has(me)) banner = ['Crashed', `${cause ? cause + '. ' : ''}R to go again, J for what happened, Esc for the menu`];
}

/** One picture. `real` seconds have gone by. */
function frame(real: number, budget = 4) {
  const dt = Math.min(real, 1 / 15); over += dt; let n = 0;
  const t0 = performance.now(); while (over >= 1 / RATE) { if (tick % 4 === 0) control(4 / RATE); w.step(); if (range && tick % 4 === 0) range.step(4 / RATE); tick++; over -= 1 / RATE; if (++n > 20) { over = 0; break; } }
  const t1 = performance.now(); events(); for (const k of notes) k.t -= dt; while (notes.length && notes[notes.length - 1].t < 0) notes.pop();
  const wheels = craft.id === 'truck'; const zoom = held.has('Mouse2') || held.has('KeyZ') || pad.held.has('PadSquare'); const room = nearView && seated && me.awake && !wheels ? interior(me) : null;
  chase.gaze = pad.on && !wheels && !thumbs.aiming ? lookout.look(pad.now.look, me, others(), chase.look, chase.aim, !!room) : null; chase.held = room ? head.face(me, chase.gaze, chase.look, dt, over) : null; chase.step(dt, zoom && !(pad.on && wheels)); fade = Math.max(0, fade - dt);
  if (full && !wheels && !pad.on) { chase.aim = nose(me); const [a, b] = stick; stick = [a * Math.exp(-dt * 0.6), b * Math.exp(-dt * 0.6)]; }
  const [look, level] = chase.eye(), at = add(me.pos, mul(me.vel, over)); let eye: V3, up = level; chase.tilt = 0;
  if (room) { ({ eye, up } = head.see(me, room.eye, look, dt, over)); chase.tilt = Math.atan2(dot(cross(level, up), look), dot(level, up)); } else if (nearView && !wheels) eye = me.place([2.2, 0.75, 0]); else { const back = (wheels ? 9 : 15.5), high = wheels ? 2.4 : 2.9; eye = add(sub(at, mul(look, back)), mul(up, high)); }
  eye[1] = Math.max(eye[1], w.under(eye) + 1.4); if (nearView && !room) eye = add(eye, mul(me.vel, over)); if (!room) head.reset();
  if (!nearView && !wheels) {
    // the aircraft leads the camera a little when it is thrown about, as if the camera had weight
    trail ??= [...me.vel]; const k = 1 - Math.exp(-dt / 0.35); trail = add(trail, mul(sub(me.vel, trail), k)); const lag = mul(sub(trail, me.vel), 0.05), l = Math.hypot(...lag); eye = add(eye, mul(lag, 1 / Math.max(1, l / 1.4)));
  }
  // close to the stall the airflow breaks up over the wing and beats on the tail: a shudder that grows with the angle, and the first sign that this is all there is
  const edge = wheels ? 0 : clamp((me.alpha / hands.touch.most - 0.86) / 0.2, 0, 1) * Math.min(1, me.q̄ / 2500); stall += (edge - stall) * (1 - Math.exp(-dt * 8));
  // and a surface about to tear itself off shakes the whole aircraft, faster and harder
  const loose = Math.max(0, ...me.foils.flatMap((f) => f.hinges.map((h) => h.shake))); if (loose > 0.02) { const t = w.time + over, a = (nearView ? 0.02 : 0.09) * Math.min(1, 0.3 + loose); eye = add(eye, [0, a * Math.sin(t * 113), a * Math.sin(t * 131 + 1)]); }
  // blades of different length pull the nose round with them: small and quick, and only the eye moves, so the aim stays where it is
  const rattle = rattling(me); if (rattle > 0) { const t = w.time + over, a = rattle * (nearView ? 0.012 : 0.045); eye = add(eye, [0, a * Math.sin(t * 127), a * Math.cos(t * 119)]); }
  if (stall > 0.01) { const t = w.time + over, a = stall * (nearView ? 0.012 : 0.05); eye = add(eye, [0.4 * a * Math.sin(t * 61), a * (Math.sin(t * 73) + 0.5 * Math.sin(t * 97 + 1)), 0.4 * a * Math.sin(t * 67 + 2)]); }
  view.draw(w, eye, look, up, chase.fov, at, dt, over, budget, room ? me : null); const t2 = performance.now();
  if (remark) { remark = false; for (const e of diary.rec.flight.entries) if (e.type === 'hit') view.mark({ ...e, who: w.machines[e.who!] } as never); } // a replay cleared the drawn aircraft away: put the holes back
  const firing = me.launchers.some((l) => me.inputs[l.part.trigger] > 0.5 && me.stores[l.part.store] >= 1 && l.part.belt[0].size > 1) ? 2 : me.launchers.some((l) => me.inputs[l.part.trigger] > 0.5 && me.stores[l.part.store] >= 1) ? 1 : 0; sound.update(me, firing, dt, !playing, downed.has(me) ? QUIET : cues(me, craft.book));
  const ground = me.pos[1] - w.under(me.pos); let status = '';
  if (wheels) status = 'W go   S brake   A and D steer'; else if (me.touching && me.speed > 8 && me.inputs.throttle < 0.5 && !downed.has(me) && me.contacts.some((c) => c.part.pinned && !c.held)) status = `Hold ${preset ? 'Left Ctrl' : 'S'} to lock the tail wheel straight`; else if (scene.ground && me.touching && !downed.has(me)) status = me.speed < 8 ? `Throttle up with ${preset ? 'W' : 'Left Shift'}, and keep the circle on the horizon ahead` : me.ias > 48 ? 'Ease the circle up' : ''; else if (!me.touching && me.actuator('gear') > 0.5 && ground > 25 && me.ias > 60) status = 'G to raise the wheels'; if (full && !wheels) status = 'Instructor off (T): the mouse is the stick, and nothing will stop a stall';
  const from = ship && !wheels && !downed.has(me) && !full ? aboard(dt) : ''; if (from) status = from;
  const limit = wheels || full ? '' : limitText(hands.limit, hands.gMost);
  // everything goes to the debrief; the screen gets one line, and nothing that can already be heard or seen. With the sound off, what would be heard is written
  const now = !me.body || downed.has(me) || me.brainless ? [] : words(me, me.body, craft.book, miles), up3 = advice.step(dt, now.filter((k) => k.by !== 'eye' && (k.by !== 'ear' || !sound.heard))); diary.warned(now); diary.said(up3);
  diary.frame({ t: w.time + over, dt: real, me, chase, eye, full, near: nearView, inside: room && up, zoom, stick, keys: full ? rawKeys : hands.hand, limit: hands.limit, flap, ms: t2 - t0 }); shown = performance.now(); if (pad.on) diary.pad(w.time + over, pad.now);
  rumble(firing, wheels || me.touching || me.q̄ < 300 ? 0 : me.alpha / hands.touch.most, loose);
  hud.draw({ me, eye, inside: !!room, aim: full || wheels || (pad.on && !thumbs.aiming) ? null : chase.aim, stick: full && !wheels && !pad.on ? stick : null, tags: [...names.values()].filter((t) => t.m !== me && !downed.has(t.m)), notes: notes.map((k) => k.s), flaps: craft.flapNames[flap], miles, banner: banner && pad.on ? [banner[0], padded(banner[1])] : banner, status: pad.on ? padded(status) : status, ship: ship && { name: 'Carrier', at: ship.place([0, 30, 0]) }, range: range && !downed.has(me) ? range.table(miles) : null, ground, ahead: over, limit, probe: probing ? probe() : null, harm: damage(me), feet: full && !me.body?.out ? (pad.on ? ['L2', 'R2'] : ['Q', 'E']) : null, line: up3 && { text: line(up3), bad: up3.bad }, dark: me.body && me.awake ? 1 - me.body.sight : 0, red: me.awake ? me.body?.red ?? 0 : 0 }, view);
  pace.note(t1 - t0, t2 - t1, performance.now() - t2);
}

/** whoever is on the other side and still flying */
const others = () => [...names.values()].filter((t) => !t.friend && !downed.has(t.m)).map((t) => t.m);
/** What the hands feel: the shudder before the stall, a surface about to go, the guns and being hit. All of it is there to be seen or heard as well. */
let wounds = 0;
function rumble(firing: number, near: number, loose: number) {
  if (!pad.on) return; const all = diary.rec.flight.entries, fresh = all.slice(wounds).some((e) => e.type === 'hit' && w.machines[e.who!] === me); wounds = all.length;
  const t = performance.now() / 1000, out = downed.has(me) || !!me.body?.out, [low, high] = recoil(firing); if (fresh) pad.shove(1, 0.16, t); pad.shake(gamepads(), out ? 0 : Math.max(low, shudder(near, t), loose > 0.02 ? 0.3 + 0.5 * Math.min(1, loose) : 0), out ? 0 : high, t);
}
/** From the menu: the shudder building up to a stall, then the guns, then a hit. */
let testing = 0;
async function feel() {
  if (pad.mute(gamepads()) && !(await sony.ask())) { $('felt').textContent = 'No controller was picked. Close anything else that uses it, such as Steam, and try again.'; return; }
  list(); clearInterval(testing); const t0 = performance.now() / 1000; let hit = false; $('felt').textContent = 'Close to a stall...';
  testing = setInterval(() => {
    const t = performance.now() / 1000, s = t - t0; if (s > 5.5 || playing) { clearInterval(testing); pad.quiet(gamepads()); if (!playing) $('felt').textContent = 'That was all three. If nothing shook, tell us: cable or Bluetooth, and which browser.'; return; }
    if (s > 4.8 && !hit) { hit = true; pad.shove(1, 0.16, t); $('felt').textContent = 'Hit'; } else if (s > 3.2 && s < 4.3) $('felt').textContent = 'Guns';
    const [low, high] = recoil(s > 3.2 && s < 4.3 ? 1 : 0); pad.shake(gamepads(), Math.max(low, s < 2.8 ? shudder(0.8 + 0.2 * s / 2.5, t) : 0), high, t, true);
  }, 30) as unknown as number;
}

/** What to do next on or near the ship. A call stays up for a second at least, so that it can be read. */
function aboard(dt: number) {
  const s = ship!, up = pad.on ? 'Triangle' : preset ? 'W' : 'Left Shift', down = pad.on ? 'Cross' : preset ? 'S' : 'Left Ctrl', v = Math.hypot(me.vel[0] - s.vel[0], me.vel[2] - s.vel[2]), h = me.hooks[0], on = me.touching && me.pos[1] > 12;
  if (h?.held) return v > 1.5 ? 'In the wire' : 'Stopped. H lets go of the wire, R to go again';
  if (on && chocks > 0) return craft.id === 'p47' ? `Too heavy to take off in this much deck: the real ones were catapulted. ${up} to try` : `Hold ${up}: the chocks come away at full throttle`;
  if (on && v > 1 && me.inputs.throttle > 0.5) return 'Circle just above the horizon, straight ahead';
  const c = lastCall = settled(lastCall, call(me, s, hands.touch.most, 1.9, down)), q = s.local(me.pos), past = q[0] > s.cables[s.cables.length - 1].plan.a[0] && q[0] < 400 && inbound;
  let text = c?.text ?? '', word = c?.word ?? '', bad = !!c?.bad; if (c) inbound = true; else if (q[0] > 400 || q[0] < -1700) inbound = false;
  if (!c && past) { text = 'Missed the wires. Full throttle and go round'; word = 'Missed. Go round!'; bad = true; }
  toldFor -= dt; toldAt += dt; const cut = word === 'Cut!';
  if (text !== told && (toldFor <= 0 || bad || cut)) { told = text; toldFor = 1; if (text) diary.called(text); }
  // spoken when it changes, and again every few seconds while something is wrong. Not chattering: a second and a half between two words, unless it is urgent
  if (word && text === told && (word !== spoken ? toldAt > (bad || cut ? 0.7 : 1.5) : toldAt > (bad ? 2.5 : word === 'Good' || cut ? Infinity : 4))) { sound.say(word); spoken = word; toldAt = 0; }
  if (!text) spoken = ''; return told;
}

/** F3: what to read out when something feels wrong. */
function probe() {
  const i = me.inputs, n = nose(me), off = Math.acos(clamp(dot(n, chase.aim), -1, 1)) * 57.3;
  return [...pace.lines(view.gpu, w.machines.length), `nose off aim ${off.toFixed(2)}°   slip ${(me.beta * 57.3).toFixed(1)}°`, `stick ${i.pitch.toFixed(2)} pull   ${i.roll.toFixed(2)} right   rudder ${i.yaw.toFixed(2)}`, `limit: ${hands.limit || 'none'}`];
}

// --- keys and mouse ---
const act: Record<string, () => void> = {
  KeyH: () => { if (!me.hooks.length) { note('No hook on this aircraft'); return; } me.inputs.arrester = me.inputs.arrester > 0.5 ? 0 : 1; note(me.inputs.arrester ? 'Hook down' : 'Hook up'); }, KeyF: () => { flap = (flap + 1) % craft.flaps.length; }, KeyG: () => { me.inputs.gear = me.inputs.gear > 0.5 ? 0 : 1; }, KeyI: () => { me.inputs.ignition = me.inputs.ignition > 0.5 ? 0 : 1; note(me.inputs.ignition ? 'Engine on' : 'Engine off'); },
  KeyJ: () => { pause(); after.open(flights); }, F8: () => { diary.mark('bookmark', { n: ++marks }); note(`Marked this moment (${marks}). J shows it afterwards`); },
  F3: () => { probing = !probing; }, KeyX: () => { me.inputs.cut = me.inputs.cut > 0.5 ? 0 : 1; if (!me.supplies.some((k) => k.through.some((t) => t.valve))) note('No radiator valves on this aircraft'); else note(me.inputs.cut ? 'Valves of leaking radiators shut' : 'Radiator valves open'); }, /* outside, in the seat, over the nose */ KeyV: () => { if (!nearView) { nearView = seated = true; if (interior(me)) return; seated = false; } else if (seated && interior(me)) seated = false; else nearView = false; }, KeyU: () => { miles = !miles; save(); }, KeyR: () => { setUp(); enlist(); }, KeyT: () => { full = !full; stick = [0, 0]; hands.reset(); if (!full) chase.reset(nose(me)); },
  KeyK: () => { preset = 1 - preset; save(); list(); note(`Keys: ${PRESETS[preset].name}`); }, KeyM: () => { sound.on = !sound.on; if (!sound.on) sound.hush(); },
};
// the controller's buttons, in the air and on the menu; those that are held down (guns, zoom, looking) are read where they are used
Object.assign(act, { PadUp: act.KeyF, PadDown: act.KeyG, PadLeft: act.KeyV, PadRight: () => { if (craft.id === 'truck') return; act.KeyT(); note(full ? 'Instructor off' : 'Instructor on'); }, PadOptions: () => pause(), PadCreate: act.KeyJ, PadCircle: () => { lookout.next(me, others()); watching(); },
  PadR3: () => { if (craft.id === 'truck') return; lookout.on = !lookout.on; if (lookout.on) { lookout.look(pad.now.look, me, others(), chase.look, chase.aim); watching(); } }, PadTouch: () => { if (banner) act.KeyR(); else if (me.hooks.length) act.KeyH(); } /* not a stick button: a hard push on the stick would lift the hook on the way in */ });
function watching() { const t = lookout.target && names.get(lookout.target); note(t ? `${lookout.on ? 'Watching' : 'Target:'} ${t.name}` : 'Nobody near enough to watch'); }
const back = () => { if (after.on) after.leave(); }, atRest: Record<string, () => void> = {
  PadCross: () => { if (!after.on) $('go').click(); }, PadOptions: () => { if (after.on) after.leave(); else $('go').click(); }, PadTriangle: () => { if (!after.on) { dirty = true; $('go').click(); } }, PadCircle: back, PadCreate: () => { if (after.on) after.leave(); else after.open(flights); },
};
// J works everywhere: after a fight people are as likely to be paused or on the menu as in the air. Pressed again it goes back a step
addEventListener('keydown', (e) => { if (playing || e.code !== 'KeyJ' || e.repeat || e.target instanceof HTMLSelectElement) return; e.preventDefault(); if (after.on) after.leave(); else after.open(flights); });
addEventListener('keydown', (e) => { if (!playing) return; if (e.code !== 'Escape' && e.code !== 'F11' && e.code !== 'F12') e.preventDefault(); if (e.repeat) return; diary.key(instant(), e.code, true); held.add(e.code); if (e.code === 'KeyC') chase.free = true; act[e.code]?.(); if (e.code === 'KeyP' || e.code === 'Escape') pause(); });
addEventListener('keyup', (e) => { if (playing && held.has(e.code)) diary.key(instant(), e.code, false); held.delete(e.code); if (e.code === 'KeyC') chase.free = false; });
addEventListener('mousedown', (e) => { if (!playing) return; if (document.pointerLockElement === null) lock(); diary.key(instant(), 'Mouse' + e.button, true); held.add('Mouse' + e.button); }); addEventListener('mouseup', (e) => { if (playing && held.has('Mouse' + e.button)) diary.key(instant(), 'Mouse' + e.button, false); held.delete('Mouse' + e.button); }); addEventListener('contextmenu', (e) => e.preventDefault()); addEventListener('blur', () => { if (playing) diary.mark('pause', { why: 'window lost focus' }); held.clear(); chase.free = false; });
const mouse = new Mouse();
/** Back to keys and mouse as soon as they are used to fly. A knock against the mouse does not count: it has to be moved on purpose. */
const KEYS = new Set([...PRESETS.flatMap((p) => [...p.pitchUp, ...p.pitchDown, ...p.up, ...p.down]), 'KeyA', 'KeyD', 'KeyQ', 'KeyE', 'KeyC', 'ArrowLeft', 'ArrowRight']); let nudge = 0, nudged = 0;
const down = () => { if (!pad.on) return; pad.quiet(gamepads()); pad.leave(); document.body.classList.remove('pad'); stick = [0, 0]; };
addEventListener('keydown', (e) => { if (playing && KEYS.has(e.code)) down(); }); addEventListener('mousedown', () => { if (playing) down(); });
addEventListener('mousemove', (e) => { if (!playing || !pad.on) return; if (e.timeStamp - nudged > 300) { nudge = 0; nudged = e.timeStamp; } nudge += Math.hypot(e.movementX, e.movementY); if (nudge > 80) down(); });
addEventListener('mousemove', (e) => { if (!playing || pad.on || !document.pointerLockElement) return; const real = mouse.real(e.timeStamp / 1000, e.movementX, e.movementY, innerWidth, innerHeight); diary.moved(instant(), e.movementX, e.movementY, real); if (!real) return; const g = +$<HTMLInputElement>('gain').value; if (full && !chase.free && craft.id !== 'truck') { stick = [clamp(stick[0] + e.movementX * 0.0025 * g, -1, 1), clamp(stick[1] + e.movementY * 0.0025 * g, -1, 1)]; } else chase.mouse(e.movementX, e.movementY, g); });
addEventListener('wheel', (e) => { if (!playing || craft.id === 'truck') return; me.inputs.throttle = clamp(me.inputs.throttle - Math.sign(e.deltaY) * 0.05, 0, 1.1); diary.wheel(instant(), e.deltaY, me.inputs.throttle); }, { passive: true });
// Ctrl is a flying key and Ctrl+W shuts a tab, so ask first
addEventListener('beforeunload', (e) => { if (playing) { e.preventDefault(); e.returnValue = ''; } });
const lock = () => { try { const p = $('gl').requestPointerLock() as unknown as Promise<void> | undefined; p?.catch?.(() => 0); } catch { /* needs a click */ } };
document.addEventListener('pointerlockchange', () => { mouse.reset(); if (!document.pointerLockElement && playing) pause(); });
function pause() { if (!playing) return; playing = false; sound.stop(); diary.mark('pause', { why: 'menu' }); held.clear(); chase.free = false; document.exitPointerLock?.(); $('menu').hidden = false; $('felt').textContent = ''; pad.quiet(gamepads()); list(); $('go').textContent = 'Carry on'; }
async function play(fresh: boolean) {
  save(); if (fresh) setUp(); enlist(); $('menu').hidden = true; playing = true; sound.start(); last = performance.now(); pace.reset();
  try { await document.documentElement.requestFullscreen(); await (navigator as any).keyboard?.lock?.(['KeyW', 'KeyS', 'KeyA', 'KeyD', 'KeyQ', 'KeyE', 'KeyF', 'KeyG', 'KeyH', 'KeyR', 'KeyT', 'KeyB', 'KeyJ', 'ControlLeft', 'ShiftLeft']); } catch { /* fine in a window */ } lock();
}

// --- menu ---
let dirty = true;
function list() {
  const fill = (id: string, all: readonly { id: string; name: string; note: string }[], now: () => { id: string }, set: (x: any) => void) => { $(id).replaceChildren(...all.map((x) => { const b = document.createElement('button'), s = document.createElement('small'); b.textContent = x.name; s.textContent = x.note; b.append(s); b.setAttribute('aria-pressed', String(now().id === x.id)); b.onclick = () => { set(x); dirty = true; list(); setUp(); }; return b; })); };
  fill('craft', CRAFT, () => craft, (x) => { craft = x; }); fill('scene', SCENES, () => scene, (x) => { scene = x; }); if (dirty) $('go').textContent = 'Fly';
  const rivals = against(craft.side); if (!rivals.some((c) => c.id === foe)) foe = ''; $('foe').replaceChildren(...[...rivals, ...(rivals.length > 1 ? [{ id: '', name: 'One of each in turn' }] : [])].map((c) => new Option(c.name, c.id, false, c.id === foe))); $<HTMLButtonElement>('after').disabled = !flights.length;
  $('seas').hidden = !scene.ship; $('sea').replaceChildren(...SEAS.map((s, i) => new Option(`${s.name}: wind ${miles ? `${(s.wind * 2.237).toFixed(0)} mph` : `${(s.wind * 3.6).toFixed(0)} km/h`}, swell ${miles ? `${(s.swell[0] * 3.281).toFixed(0)} ft` : `${s.swell[0]} m`}`, String(i), false, i === sea)));
  $('from').hidden = !scene.range; const quick = offered(); if (!quick.some((k) => k.ias === brisk)) brisk = quick[quick.length - 1].ias;
  $('high').replaceChildren(...HEIGHTS.map((h) => new Option(miles ? `${(h * 3.281 / 100).toFixed(0)}00 ft` : `${h.toLocaleString('en-GB')} m`, String(h), false, h === high))); $('fast').replaceChildren(...quick.map((k) => new Option(miles ? `${(k.ias / 1.609).toFixed(0)} mph` : `${k.ias} km/h`, String(k.ias), false, k.ias === brisk)));
  const a = preset ? 'W / S' : 'Left Shift / Left Ctrl', b = preset ? 'Left Ctrl / Left Shift' : 'S / W';
  $('handed').textContent = pad.strange ? 'Controller found, but this browser does not know its buttons. Use Chrome or Edge.' : pad.found ? pad.on ? 'For the controller. Use the keys or the mouse in flight to change back.' : 'Controller found. Move a stick or press a button to fly with it.' : 'To fly with a controller, plug it in or pair it and press a button.'; $('padset').hidden = !pad.found; $('feel').hidden = !pad.found && !pad.mute([]); $('feel').textContent = pad.mute(gamepads()) ? pad.found ? 'Turn on vibration' : 'Connect a PS5 controller' : 'Test vibration'; $<HTMLSelectElement>('push').value = pad.push ? '1' : ''; $<HTMLInputElement>('shakes').checked = pad.shakes;
  $('keys').replaceChildren(...(pad.on ? HELP(pad.push) : [['Mouse', 'point where to fly'], ['Left button', 'all guns (1 machine guns, 2 cannon)'], ['Right button or Z', 'zoom'], ['Hold C', 'look around'], [a, 'throttle up and down, or the wheel'], [b, 'pull and push'], ['A / D', 'roll'], ['Q / E', 'rudder'], ['F, G, B', 'flaps, wheels, brakes'], ['H', 'hook, on the carrier'], ['X', 'shut off a leaking radiator (109)'], ['T', 'instructor on or off'], ['K', `swap keys (now: ${PRESETS[preset].name})`], ['V, U, M, I', 'view, units, sound, engine'], ['R, P', 'start again, pause'], ['J, F8', 'after action, mark a moment for it'], ['F3', 'frame rate and what limits you']]).flatMap(([k, v]) => { const t = document.createElement('dt'), d = document.createElement('dd'); t.textContent = k; d.textContent = v; return [t, d]; }));
}
$('after').onclick = () => after.open(flights); $('open').onclick = () => $('file').click();
$('foe').onchange = () => { foe = $<HTMLSelectElement>('foe').value; dirty = true; list(); setUp(); };
$('sea').onchange = () => { sea = +$<HTMLSelectElement>('sea').value; dirty = true; list(); setUp(); };
for (const id of ['high', 'fast']) $(id).onchange = () => { high = +$<HTMLSelectElement>('high').value; brisk = +$<HTMLSelectElement>('fast').value; dirty = true; list(); setUp(); };
$('go').onclick = () => { const f = dirty; dirty = false; void play(f); };
for (const id of ['gain', 'skill']) $(id).onchange = save;
$('push').onchange = () => { pad.push = !!$<HTMLSelectElement>('push').value; save(); list(); }; $('shakes').onchange = () => { pad.shakes = $<HTMLInputElement>('shakes').checked; save(); }; $('feel').onclick = () => void feel(); void sony.find();

let sharp = 1;
function size() { const r = Math.min(devicePixelRatio || 1, 2) * sharp; view.size(innerWidth, innerHeight, r); hud.size(innerWidth, innerHeight, Math.min(devicePixelRatio || 1, 2)); }
addEventListener('resize', size); size(); list(); setUp();
let last = performance.now(), idle = 0;
const still = location.hash === '#still';
/** Once a picture, whatever is on the screen. */
let knew = '';
function reach() { const was = pad.on; pad.poll(gamepads()); if (was && !pad.found && playing) pause(); /* unplugged or flat */ if (pad.on !== was) document.body.classList.toggle('pad', pad.on); const now = [pad.on, pad.found, pad.strange].join(); if (now !== knew) { knew = now; if (!playing) list(); } }
function loop(t: number) {
  reach();
  const dt = Math.max(0, (t - last) / 1000); last = t;
  if (playing) { pace.frame(dt); frame(dt); const r = pace.advice(); if (r) { sharp = r; size(); } } else if (after.on) { if (after.replaying) after.step(dt); } else { idle += dt; const a = 0.5 + idle * 0.05, look: V3 = [Math.cos(a) * 0.97, -0.12, Math.sin(a) * 0.97]; const l = Math.hypot(...look), d: V3 = [look[0] / l, look[1] / l, look[2] / l]; if (dirty) { view.draw(w, sub(me.pos, mul(d, 14)), d, [0, 1, 0], 50, me.pos, 0, 0, 8); hud.clear(); } }
  requestAnimationFrame(loop);
}
if (!still) requestAnimationFrame(loop);
// for checks: drive it by hand with #still
Object.assign(window as any, { game: { frame, setUp, held, pad, reach, chase, view, land, pick: (c: string, s: string) => { craft = CRAFT.find((x) => x.id === c)!; scene = SCENES.find((x) => x.id === s)!; setUp(); enlist(); $('menu').hidden = true; playing = true; }, after, get diary() { return diary; }, get range() { return range; }, get flights() { return flights; }, pause, get w() { return w; }, get me() { return me; }, get pilots() { return pilots; }, get seat() { return seat; }, get ship() { return ship; }, aim: (a: V3) => { chase.aim = a; }, downed: () => [...downed].length, dot } });
