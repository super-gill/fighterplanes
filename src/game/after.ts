/** After the fight: the debrief, and the flight again in 3D. Reads recordings, and touches nothing of a flight still going on. */
import type { Flight, Craft } from '../sim/recorder';
import { Replay } from '../sim/replay';
import type { Blueprint } from '../sim/parts';
import { type V3, add, mul, sub, unit, clamp, cross } from '../sim/math';
import type { View } from '../render/view';
import { Paths } from '../render/paths';
import { Hud, type Tag } from './hud';
import { damage } from './advice';
import { LIMITS } from './diary';
import { limitText } from './limit';
import { clock, headline, howLong, lines, nameOf, rows, summary, warnings, why, type Line, type Row } from './debrief';
import { load, save } from './keep';
import { tacview } from './tacview';
import { land } from './land';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T, BLUE = '#9cc8ff', RED = '#ff6a55', ONE = '#3987e5', TWO = '#d95926';
/** an element, with its text and what is in it. Names come from files, so nothing here is ever read as HTML */
function el<K extends keyof HTMLElementTagNameMap>(tag: K, has: Record<string, unknown> = {}, ...inside: (Node | string)[]) { const e = document.createElement(tag); for (const [k, v] of Object.entries(has)) if (k.startsWith('aria-')) e.setAttribute(k, String(v)); else (e as any)[k] = v; e.append(...inside); return e; }
const KEYS: Record<string, string> = { ShiftLeft: 'Left Shift', ControlLeft: 'Left Ctrl', Mouse0: 'left button', Mouse2: 'right button', Mouse1: 'middle button', Space: 'Space' }, keyName = (c: string) => KEYS[c] ?? c.replace(/^(Key|Digit|Arrow|Pad)/, '');
/** the four things drawn against time: what they are called, and how to work them out from a row of the track */
const GRAPHS: { name: (miles: boolean) => string; of: (g: (id: string) => number, miles: boolean) => number }[] = [
  { name: (m) => `Speed, ${m ? 'mph' : 'km/h'}`, of: (g, m) => g('ias') * (m ? 2.237 : 3.6) }, { name: (m) => `Height, ${m ? 'ft' : 'm'}`, of: (g, m) => g('y') * (m ? 3.281 : 1) },
  { name: () => 'G', of: (g) => g('gy') }, { name: (m) => `Energy height, ${m ? 'ft' : 'm'}`, of: (g, m) => Replay.energy(g('y'), Math.hypot(g('vx'), g('vy'), g('vz'))) * (m ? 3.281 : 1) },
];

export class After {
  /** showing anything at all, and showing the replay */
  on = false; replaying = false;
  private flights: Flight[] = []; private f!: Flight; private all: Row[] = []; private story: Line[] = []; private everyone = false;
  private replay?: Replay; private t = 0; private going = true; private speed = 1; private focus = 0; private other = -1; private seen = false; private trail = 20; private yaw = 0.6; private pitch = 0.25; private far = 45;
  private paths = new Paths(); private fresh = false; private tags: Tag[] = []; private slow = 0; private figures = true; private series = new Map<number, { t: Float64Array; v: Float64Array[] }>(); private over: { x: number; y: number } | null = null; private g: CanvasRenderingContext2D;

  constructor(private view: View, private hud: Hud, private plans: (name: string, parts: string[]) => Blueprint | undefined, private opts: { miles: () => boolean; closed: () => void }) {
    view.scene.add(this.paths.group); this.g = hud.canvas.getContext('2d')!; let drag: number | null = null; const gl = $('gl');
    gl.addEventListener('pointerdown', (e) => { if (this.replaying) { drag = e.pointerId; gl.setPointerCapture(drag); } }); gl.addEventListener('pointerup', () => { drag = null; });
    gl.addEventListener('pointermove', (e) => { if (drag === null || !this.replaying) return; this.yaw += e.movementX * 0.006; this.pitch = clamp(this.pitch + e.movementY * 0.006, -1.5, 1.5); if (this.seen && this.f.extra.picture) { this.seen = false; this.bar(); } });
    addEventListener('wheel', (e) => { if (this.replaying && e.target === gl) this.far = clamp(this.far * Math.exp(e.deltaY * 0.001), 9, 40000); }, { passive: true });
    addEventListener('keydown', (e) => { if (this.on) this.key(e); });
    $('file').onchange = async () => { const i = $<HTMLInputElement>('file'), file = i.files?.[0]; i.value = ''; if (!file) return; try { const f = await load(await file.text()); f.crafts.forEach((c) => { if (!this.plans(c.plan, c.parts)) throw new Error(`This version of the game has no ${c.plan}.`); }); this.open([f, ...this.flights.filter((k) => k !== f)]); } catch (x) { if (!this.on) this.open(this.flights); this.say((x as Error).message); } };
  }
  /** Show the debrief of the first of these; the others can be picked. */
  open(flights: Flight[], which = 0) {
    this.on = true; this.flights = flights; $('menu').hidden = true; $('debrief').hidden = false; const f = flights[which]; if (f) this.pick(f); else $('debrief').replaceChildren(el('div', { className: 'card' }, el('h1', {}, 'After action'), el('p', {}, 'No flight has been recorded yet.'), el('p', { className: 'say', id: 'say' }), el('div', { className: 'bar' }, this.button('Open a saved flight', () => $('file').click()), this.button('Back to the menu', () => this.close()))));
  }
  private pick(f: Flight) { this.f = f; this.all = rows(f); this.story = lines(f); this.everyone = !this.story.some((l) => l.of.includes(this.you)); this.page(); }
  private get you() { return Math.max(0, this.all.findIndex((r) => r.you)); }
  private say(s: string) { const e = $('say'); if (e) e.textContent = s; }
  private button(text: string, go: () => void, main = false) { return el('button', { className: main ? 'plain main' : 'plain', onclick: go }, text); }
  /** One step back: from the replay to the debrief, from there to the menu. */
  leave() { if (this.replaying) this.back(); else this.close(); }
  close() { this.stop(); this.on = false; $('debrief').hidden = true; $('menu').hidden = false; this.opts.closed(); }

  // --- the debrief ---
  private title(f: Flight) { const d = new Date(String(f.about.at)); return `${isNaN(+d) ? 'Flight' : d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}, ${f.about.scene ?? 'saved flight'}, ${clock(f.length)}`; }
  private page() {
    const f = this.f, all = this.all, me = all[this.you], cell = (s: string | number, n = false) => el('td', { className: n ? 'n' : '' }, String(s)), head = (...h: [string, boolean?][]) => el('tr', {}, ...h.map(([s, n]) => el('th', { className: n ? 'n' : '' }, s)));
    const card = el('div', { className: 'card' }, el('h1', {}, 'After action'), el('p', {}, headline(f, all)));
    const bar = el('div', { className: 'bar' }, this.button('Watch it again', () => this.watch(0), true), this.button('Save this flight', () => void this.keep()), this.button('Save for Tacview', () => this.give(tacview(f), 'txt.acmi')), this.button('Open a saved flight', () => $('file').click()), this.button('Back to the menu', () => this.close()));
    if (this.flights.length > 1) { const s = el('select', { ariaLabel: 'Flight', onchange: () => this.pick(this.flights[+s.value]) }, ...this.flights.map((k, i) => el('option', { value: String(i), selected: k === f }, this.title(k)))); bar.append(s); }
    card.append(bar, el('p', { className: 'say', id: 'say' }, f.cut ? 'This flight was so long that the end of it was not recorded.' : 'Saved flights stay on your computer. Send one to Claude with a problem and it can see exactly what happened.'));
    if (me.guns.length) card.append(el('h2', {}, 'Your guns'), el('div', { className: 'wide' }, el('table', {}, head(['Gun'], ['Fired', true], ['Hit', true], ['Accuracy', true], ['Average range of the hits', true]), ...me.guns.map((g) => el('tr', {}, cell(g.what), cell(g.fired, true), cell(g.hits, true), cell(g.fired ? `${(g.hits / g.fired * 100).toFixed(1)}%` : '', true), cell(g.hits ? `${Math.round(g.range)} m` : '', true))))));
    const side = [...all].sort((a, b) => +b.you - +a.you || +(a.side !== me.side) - +(b.side !== me.side) || b.kills - a.kills || a.i - b.i);
    card.append(el('h2', {}, 'Everyone'), el('div', { className: 'wide' }, el('table', {}, head(['Aircraft'], ['Shot down', true], ['Fired', true], ['Hit', true], ['Hits taken', true], ['What became of it']), ...side.map((r) => { const chip = el('span', { className: 'chip' }); chip.style.background = r.side === me.side ? '#4f86bd' : '#c9492f'; return el('tr', {}, el('td', {}, chip, `${r.you ? 'You' : r.name}${r.you || !r.name.startsWith('Bf') && !r.name.startsWith('Spit') ? `, ${r.plan}` : ''}`), cell(r.kills, true), cell(r.fired, true), cell(r.hits, true), cell(r.taken, true), cell(r.end ? `${clock(r.end.t)}  ${why(f, r, all)}` : 'Still flying')); }))));
    const list = this.story.filter((l) => this.everyone || l.of.includes(me.i)), flip = this.button(this.everyone ? 'Only what concerns you' : 'Everyone', () => { this.everyone = !this.everyone; const y = card.scrollTop; this.page(); $('debrief').firstElementChild!.scrollTop = y; });
    card.append(el('div', { className: 'bar' }, el('h2', {}, 'What happened'), ...(all.length > 1 ? [flip] : [])), el('div', { className: 'story' }, ...(list.length ? list.map((l) => el('button', { className: l.kind === 'loss' ? 'loss' : '', title: 'Watch this', onclick: () => { this.focus = l.of[0]; this.other = l.of[1] ?? -1; this.watch(Math.max(0, l.t - 4), true); } }, el('time', {}, clock(l.t)), l.text)) : ['Nothing was hit or broken.'])));
    const told = warnings(f); if (told.length) card.append(el('h2', {}, 'What the aircraft and your body were telling you'), el('div', { className: 'told' }, ...told.map((w) => el('div', { className: w.bad ? 'bad' : '' }, el('b', {}, w.head), el('span', {}, howLong(w)), el('p', {}, w.why), el('div', { className: 'bar' }, ...w.times.map((k) => el('button', { className: 'plain', title: 'Watch this', onclick: () => { this.focus = me.i; this.other = -1; this.watch(Math.max(0, k.from - 3), true); } }, clock(k.from))))))));
    $('debrief').replaceChildren(card);
  }
  private give(text: string, ending: string) { const d = new Date(String(this.f.about.at)), two = (n: number) => String(n).padStart(2, '0'), a = el('a', { href: URL.createObjectURL(new Blob([text], { type: 'application/octet-stream' })), download: `flight ${isNaN(+d) ? '' : `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}${two(d.getMinutes())}${two(d.getSeconds())}`}.${ending}` }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); this.say(`Saved as "${a.download}" in your downloads, ${(text.length / 1e6).toFixed(1)} MB.`); }
  private async keep() { this.say('Packing it up...'); try { this.give(await save(this.f, summary(this.f)), 'json'); } catch (x) { this.say(`It could not be saved: ${(x as Error).message}`); } }

  // --- the replay ---
  private watch(t: number, chosen = false) {
    if (this.replay?.flight !== this.f) { try { this.replay = new Replay(this.f, land, this.plans); } catch (x) { this.say((x as Error).message); return; } this.series.clear(); if (!chosen) { this.focus = this.you; this.other = -1; } }
    const mine = this.all[this.you].side, colour = (i: number) => (this.all[i].side === mine ? BLUE : RED); this.paths.set(this.f, colour); if (this.other < 0) this.other = this.rival(this.focus);
    this.tags = this.replay.puppets.map((p, i) => ({ m: p.m, friend: this.all[i].side === mine, name: this.all[i].you ? 'You' : nameOf(p.craft) }));
    this.replaying = true; this.going = true; this.view.clear(); this.fresh = true; this.t = t; $('debrief').hidden = true; $('replay').hidden = false; $('figures').hidden = !this.figures; if (!this.f.extra.picture) this.seen = false; this.bar();
  }
  /** who to compare an aircraft with: whoever it traded hits with first, or else the first on the other side */
  private rival(i: number) { const s = this.all[i].side; return this.story.find((l) => l.kind === 'hit' && l.of.includes(i) && l.of.some((k) => this.all[k].side !== s))?.of.find((k) => k !== i) ?? this.all.find((r) => r.side !== s)?.i ?? -1; }
  private stop() { if (!this.replaying) return; this.replaying = false; this.paths.set(null, () => ''); this.view.clear(); this.hud.clear(); $('replay').hidden = $('figures').hidden = true; }
  private back() { this.stop(); $('debrief').hidden = false; this.page(); }
  /** where the replay is, for checks */
  get at() { return this.t; }
  jump(t: number) { this.t = clamp(t, 0, this.f.length); this.fresh = true; }
  private turnTo(i: number) { this.focus = i; if (this.other === i || this.other < 0) this.other = this.rival(i); this.fresh = true; if (this.focus !== this.you) this.seen = false; this.bar(); }
  private key(e: KeyboardEvent) {
    if (e.code === 'Escape') { e.preventDefault(); this.leave(); return; } if (!this.replaying || e.target instanceof HTMLSelectElement) return;
    const go: Record<string, () => void> = { Space: () => { this.toggle(); }, ArrowLeft: () => this.jump(this.t - 5), ArrowRight: () => this.jump(this.t + 5), Comma: () => { this.going = false; this.jump(this.t - 1 / 30); this.bar(); }, Period: () => { this.going = false; this.jump(this.t + 1 / 30); this.bar(); }, Tab: () => this.turnTo((this.focus + (e.shiftKey ? this.all.length - 1 : 1)) % this.all.length), KeyV: () => this.look() };
    if (go[e.code]) { e.preventDefault(); go[e.code](); }
  }
  private toggle() { this.going = !this.going; if (this.going && this.t >= this.f.length) this.jump(0); this.bar(); }
  private look() { if (!this.f.extra.picture) return; this.seen = !this.seen; if (this.seen && this.focus !== this.you) { this.turnTo(this.you); this.seen = true; } this.bar(); }
  private bar() {
    const press = (text: string, on: boolean, go: () => void, title = '') => el('button', { onclick: (e: Event) => { go(); (e.target as HTMLElement).blur(); }, 'aria-pressed': on, title }, text), pick = (label: string, now: number, set: (i: number) => void, none = false) => { const s = el('select', { ariaLabel: label, onchange: () => { set(+s.value); s.blur(); } }, ...(none ? [el('option', { value: '-1', selected: now < 0 }, 'nobody')] : []), ...this.all.map((r) => el('option', { value: String(r.i), selected: r.i === now }, r.you ? 'You' : r.name))); return s; };
    const line = el('canvas', { id: 'line' }), note = el('span', { id: 'near' });
    $('replay').replaceChildren(el('div', { className: 'bar' }, press(this.going ? 'Pause' : 'Play', false, () => this.toggle(), 'Space'), press('-5 s', false, () => this.jump(this.t - 5), 'Left arrow'), press('+5 s', false, () => this.jump(this.t + 5), 'Right arrow'), el('span', { className: 'now', id: 'now' }), ...[0.25, 1, 4].map((s) => press(s === 0.25 ? 'Slow' : `${s}x`, this.speed === s, () => { this.speed = s; this.bar(); })),
      'Watch', pick('Watch', this.focus, (i) => this.turnTo(i)), 'against', pick('Against', this.other, (i) => { this.other = i; }, true), ...(this.f.extra.picture ? [press('What you saw', this.seen, () => this.look(), 'V')] : []), press('Whole path', this.trail > 1e6, () => { this.trail = this.trail > 1e6 ? 20 : 1e9; this.bar(); }), press('Figures', this.figures, () => { this.figures = !this.figures; $('figures').hidden = !this.figures; this.bar(); }), press('Close', false, () => this.back(), 'Esc')), line, note);
    let down = false; const to = (e: PointerEvent) => { const r = line.getBoundingClientRect(); return clamp((e.clientX - r.left) / r.width, 0, 1) * this.f.length; };
    line.onpointerdown = (e) => { down = true; line.setPointerCapture(e.pointerId); this.jump(to(e)); }; line.onpointerup = () => { down = false; };
    line.onpointermove = (e) => { const t = to(e); if (down) this.jump(t); const near = this.story.reduce<Line | null>((a, l) => (Math.abs(l.t - t) < Math.abs((a?.t ?? 1e9) - t) ? l : a), null); note.textContent = near && Math.abs(near.t - t) < this.f.length * 0.01 + 0.3 ? `${clock(near.t)}  ${near.text}` : ''; }; line.onpointerleave = () => { note.textContent = ''; };
    const graph = el('canvas', { id: 'graph' }); graph.onpointermove = (e) => { const r = graph.getBoundingClientRect(); this.over = { x: e.clientX - r.left, y: e.clientY - r.top }; this.slow = 0; }; graph.onpointerleave = () => { this.over = null; this.slow = 0; }; graph.onclick = (e) => { const r = graph.getBoundingClientRect(); this.jump(clamp((e.clientX - r.left) / r.width, 0, 1) * this.f.length); };
    $('figures').replaceChildren(el('table', { id: 'table' }), graph, el('div', { className: 'hands', id: 'hands' })); this.slow = 0;
  }

  /** One picture; `real` seconds have gone by. */
  step(real: number, budget = 4) {
    const r = this.replay!, dt = this.going ? Math.min(real, 0.1) * this.speed : 0; this.t += dt; if (this.t >= this.f.length) { this.t = this.f.length; if (this.going) { this.going = false; this.bar(); } }
    if (r.go(this.t) || this.fresh) { this.view.clear(); this.fresh = true; }
    const m = r.world.machines[this.focus]; let eye: V3, look: V3, up: V3 = [0, 1, 0], fov = 60; const pic = this.seen ? this.picture() : null;
    if (pic) { ({ look, up, fov } = pic); eye = add(m.pos, pic.eye); }
    else { const c = Math.cos(this.pitch); look = [Math.cos(this.yaw) * c, -Math.sin(this.pitch), Math.sin(this.yaw) * c]; eye = sub(m.pos, mul(look, this.far)); eye[1] = Math.max(eye[1], r.world.under(eye) + 2); look = unit(sub(m.pos, eye)); }
    if (Math.abs(look[1]) > 0.999) up = [1, 0, 0];
    this.paths.group.visible = !pic; this.paths.update(eye, this.t, this.trail);
    for (const e of r.world.events) this.view.see(e);
    this.view.draw(r.world, eye, look, up, fov, m.pos, dt, 0, budget, pic && pic.flags & 128 && this.focus === 0 ? m : null); if (this.fresh) { for (const e of r.hits()) this.view.mark(e); this.fresh = false; }
    const gone = (i: number) => (this.all[i].end?.t ?? Infinity) <= this.t;
    if (pic) this.hud.draw({ me: m, eye, inside: !!(pic.flags & 128), aim: pic.flags & 4 ? null : pic.aim, stick: pic.flags & 4 ? pic.stick : null, tags: this.tags.filter((k, i) => k.m !== m && !gone(i)), notes: [], flaps: `${Math.round(m.actuator('flaps') * 100)}%`, miles: this.opts.miles(), status: '', ground: 0, ahead: 0, limit: limitText(LIMITS[pic.limit] ?? '', 8), probe: null, harm: damage(m), line: this.line(), dark: m.body && m.awake ? 1 - m.body.sight : 0, red: m.awake ? m.body?.red ?? 0 : 0 }, this.view);
    else this.names(eye, gone);
    if ((this.slow -= real) <= 0) { this.slow = 0.1; this.panel(); }
  }
  private picture() {
    const p = this.f.extra.picture; if (!p?.rows) return null; const a = Math.max(0, p.find(this.t, this.f.rate)), b = Math.min(p.rows - 1, a + 1), ta = p.get(a, 0), h = p.get(b, 0) - ta, f = h > 0 && h < 0.2 ? clamp((this.t - ta) / h, 0, 1) : 0, at = (id: string, r = a) => p.get(r, p.column(id)), v = (k: string): V3 => ['x', 'y', 'z'].map((c) => at(k + c) + (at(k + c, b) - at(k + c)) * f) as V3;
    const look = unit(v('look')), side = unit(cross(look, v('up'))); return { look, up: cross(side, look), aim: unit(v('aim')), eye: v('eye'), fov: at('fov'), flags: at('flags'), limit: at('limit'), stick: [at('stickx'), at('sticky')] as [number, number] };
  }
  private line() { let last; for (const e of this.f.entries) { if (e.t > this.t) break; if (e.type === 'screen') last = e; } const text = (last?.heads as string[] | undefined)?.[0]; return text ? { text, bad: (last!.bad as boolean[])[0] } : null; }
  /** Names in the sky, the two being compared in the colours of the graphs. */
  private names(eye: V3, gone: (i: number) => boolean) {
    const g = this.g, W = innerWidth, H = innerHeight; this.hud.clear(); g.textAlign = 'center'; g.lineJoin = 'round';
    this.tags.forEach((k, i) => { const p = this.view.project([k.m.pos[0], k.m.pos[1], k.m.pos[2]], eye, W, H); if (!p || !k.m.awake) return; const main = i === this.focus || i === this.other; g.globalAlpha = gone(i) ? 0.45 : 1; g.font = `600 ${main ? 14 : 12}px "Segoe UI", system-ui, sans-serif`; g.lineWidth = 3; g.strokeStyle = 'rgba(12,18,24,.65)'; const s = gone(i) ? `${k.name}, down` : k.name; g.strokeText(s, p[0], p[1] - 24); g.fillStyle = k.friend ? BLUE : RED; g.fillText(s, p[0], p[1] - 24); g.beginPath(); g.moveTo(p[0] - 4, p[1] - 19); g.lineTo(p[0] + 4, p[1] - 19); g.lineTo(p[0], p[1] - 14); g.fill(); }); g.globalAlpha = 1;
  }

  // --- figures ---
  private look1(c: Craft, t: number) { const k = c.track, r = Math.max(0, k.find(t, this.f.rate)); return (id: string) => k.get(r, k.column(id)); }
  private panel() {
    const now = $('now'); if (!now) return; now.textContent = `${clock(this.t)} of ${clock(this.f.length)}`;
    const miles = this.opts.miles(), two = [this.focus, this.other].filter((i) => i >= 0), hover = this.over, W = $('graph').clientWidth, t = hover && W ? hover.x / W * this.f.length : this.t, g = two.map((i) => this.look1(this.f.crafts[i], t)), name = (i: number) => (this.all[i].you ? 'You' : this.all[i].name);
    const rows: [string, (g: (id: string) => number) => string][] = [...GRAPHS.map((k): [string, (g: (id: string) => number) => string] => [k.name(miles), (q) => k.of(q, miles).toFixed(k.name(miles) === 'G' ? 1 : 0)]), [`Climb, ${miles ? 'ft/min' : 'm/s'}`, (q) => (q('vy') * (miles ? 196.85 : 1)).toFixed(0)], ['Throttle', (q) => `${Math.round(q('in.throttle') * 100)}%`], ['Angle to the air', (q) => `${Math.round(q('alpha') * 57.3) + 0}°`]];
    const key = (c: string) => { const s = el('span', { className: 'key' }); s.style.background = c; return s; }, body = [el('tr', {}, el('th', {}, hover ? `At ${clock(t)}` : ''), ...two.map((i, n) => el('th', {}, key(n ? TWO : ONE), name(i)))), ...rows.map(([n, f]) => el('tr', {}, el('td', {}, n), ...g.map((q) => el('td', {}, f(q)))))];
    if (two.length > 1) { const d = Math.hypot(...['x', 'y', 'z'].map((c) => g[0](c) - g[1](c))); body.push(el('tr', {}, el('td', {}, 'Distance apart'), el('td', { colSpan: 2 }, miles ? `${Math.round(d * 1.0936)} yd` : `${Math.round(d)} m`))); }
    $('table').replaceChildren(...body); if (this.figures) this.graph(two, t); this.timeline(); $('hands').textContent = this.focus === this.you && this.f.extra.picture ? this.hands() : '';
  }
  /** What the player's hands were doing. */
  private hands() {
    const held = new Set<string>(); for (const e of this.f.entries) { if (e.t > this.t) break; if (e.type === 'key') e.down ? held.add(String(e.key)) : held.delete(String(e.key)); if (e.type === 'pause') held.clear(); }
    const m = this.f.extra.mouse; let dx = 0, dy = 0; if (m) for (let r = m.find(this.t, this.f.rate); r >= 0 && m.get(r, 0) > this.t - 0.1; r--) if (!m.get(r, m.column('false'))) { dx += m.get(r, 1); dy += m.get(r, 2); }
    const g = this.look1(this.f.crafts[this.you], this.t), way = (v: number, a: string, b: string) => `${Math.round(Math.abs(v) * 100)}% ${v < 0 ? b : a}`; return `Keys: ${[...held].map(keyName).join(', ') || 'none'}\nMouse: ${dx || dy ? `${Math.abs(dx)} ${dx < 0 ? 'left' : 'right'}, ${Math.abs(dy)} ${dy < 0 ? 'up' : 'down'}` : 'still'}\nStick: ${way(g('in.pitch'), 'back', 'forward')}, ${way(g('in.roll'), 'right', 'left')}\nRudder: ${way(g('in.yaw'), 'right', 'left')}`;
  }
  private data(i: number) {
    let s = this.series.get(i); if (s) return s; const k = this.f.crafts[i].track, miles = this.opts.miles(), n = Math.min(900, k.rows), t = new Float64Array(n), v = GRAPHS.map(() => new Float64Array(n)), col = new Map(k.channels.map((c, j) => [c.id, j]));
    // each point stands for a stretch of the flight: the hardest pull in it for G, or a short sharp one would be lost
    for (let p = 0; p < n; p++) { const a = Math.floor(p * k.rows / n), b = Math.max(a + 1, Math.floor((p + 1) * k.rows / n)); t[p] = k.when(a, this.f.rate); GRAPHS.forEach((q, j) => { let x = q.of((id) => k.get(a, col.get(id) ?? -1), miles); if (j === 2) for (let r = a; r < b; r++) { const y = k.get(r, col.get('gy')!); if (Math.abs(y) > Math.abs(x)) x = y; } v[j][p] = x; }); }
    this.series.set(i, s = { t, v }); return s;
  }
  private sized(id: string) { const c = $<HTMLCanvasElement>(id), k = Math.min(devicePixelRatio || 1, 2), W = c.clientWidth, H = c.clientHeight; if (c.width !== Math.round(W * k) || c.height !== Math.round(H * k)) { c.width = Math.round(W * k); c.height = Math.round(H * k); } const g = c.getContext('2d')!; g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, W, H); return { g, W, H }; }
  private graph(two: number[], t: number) {
    const { g, W, H } = this.sized('graph'), h = H / GRAPHS.length, X = (x: number) => x / this.f.length * W; g.font = '11px "Segoe UI", system-ui, sans-serif';
    GRAPHS.forEach((q, j) => {
      const top = j * h + 16, bottom = (j + 1) * h - 6, all = two.map((i) => this.data(i)); let lo = Infinity, hi = -Infinity; for (const s of all) for (const x of s.v[j]) { lo = Math.min(lo, x); hi = Math.max(hi, x); } const least = [100, 300, 2, 300][j]; if (hi - lo < least) { const mid = (hi + lo) / 2; lo = mid - least / 2; hi = mid + least / 2; } const Y = (y: number) => bottom - (y - lo) / (hi - lo) * (bottom - top);
      g.strokeStyle = '#3a494f'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, bottom + 0.5); g.lineTo(W, bottom + 0.5); g.stroke(); g.fillStyle = '#b8c3c2'; g.textAlign = 'left'; g.fillText(q.name(this.opts.miles()), 0, top - 5); g.textAlign = 'right'; g.fillText(`${lo.toFixed(0)} to ${hi.toFixed(0)}`, W, top - 5);
      all.map((s, n) => [s, n] as const).reverse().forEach(([s, n]) => { g.strokeStyle = n ? TWO : ONE; g.lineWidth = 2; g.lineJoin = 'round'; g.beginPath(); s.t.forEach((x, p) => { const y = Y(s.v[j][p]); p ? g.lineTo(X(x), y) : g.moveTo(X(x), y); }); g.stroke(); });
    });
    g.fillStyle = '#e9ede6'; g.fillRect(X(t) - 0.5, 0, 1, H);
  }
  private timeline() {
    const { g, W, H } = this.sized('line'), X = (t: number) => t / this.f.length * W, mid = H - 8; g.fillStyle = '#35444a'; g.fillRect(0, mid, W, 4); g.fillStyle = '#8b999b'; g.fillRect(0, mid, X(this.t), 4);
    const mine = this.all[this.you].side;
    for (const l of this.story) { // hits are ticks, losses are triangles, marks are flags: told apart by shape as well as by colour
      const x = X(l.t), friend = this.all[l.of[0]].side === mine; if (l.kind === 'hit') { g.fillStyle = friend ? BLUE : RED; g.globalAlpha = l.of.includes(this.focus) ? 1 : 0.35; g.fillRect(x - 1, mid - 9, 2, 8); g.globalAlpha = 1; }
      else if (l.kind === 'loss') { g.fillStyle = friend ? BLUE : RED; g.beginPath(); g.moveTo(x - 6, 4); g.lineTo(x + 6, 4); g.lineTo(x, 14); g.fill(); } else if (l.kind === 'mark') { g.fillStyle = '#ffcf6b'; g.fillRect(x - 1, 2, 2, mid - 2); g.fillRect(x, 2, 10, 7); }
    }
    g.fillStyle = '#fff'; g.fillRect(X(this.t) - 1.5, 0, 3, H);
  }
}
