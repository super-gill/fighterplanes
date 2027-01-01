/**
 * What the player did and saw, kept beside the engine's recording of the flight: every key, button and turn of the wheel, every movement of the mouse,
 * where the aim and the camera were in every picture, and what was on the screen. With it a report like "the view got stuck" can be gone through step by step.
 */
import { Recorder, type Entry, type Plain } from '../sim/recorder';
import type { Track } from '../sim/track';
import type { Machine } from '../sim/machine';
import type { World } from '../sim/world';
import type { V3 } from '../sim/math';
import type { Chase } from './chase';
import { line, type Word } from './advice';
import type { Hands } from './pad';

/** what holds the nose back, by number */
export const LIMITS = ['', 'lift', 'g', 'heavy'];
export interface Picture { t: number; dt: number; me: Machine; chase: Chase; eye: V3; full: boolean; near: boolean; /** in the cockpit, and which way is up there */ inside?: V3 | null; zoom: boolean; stick: [number, number]; keys: { pitch: number; roll: number; yaw: number }; limit: string; flap: number; ms: number }
export class Diary {
  readonly rec: Recorder; private picture: Track; private mouse: Track; private words = ''; private last = 0;
  constructor(readonly w: World, me: Machine, about: Record<string, Plain>) {
    this.rec = new Recorder(about); w.watcher = this.rec; this.rec.introduce(me, { you: true }, 4); // sixty times a second, as often as the controls move
    const c = (id: string, step: number, runs = false) => ({ id, step, runs });
    this.picture = this.rec.keep('picture', [c('t', 5e-4, true), c('dt', 1e-4), ...['aimx', 'aimy', 'aimz', 'lookx', 'looky', 'lookz', 'upx', 'upy', 'upz'].map((k) => c(k, 1e-4, true)), ...['eyex', 'eyey', 'eyez'].map((k) => c(k, 0.01)), c('fov', 0.1), c('flags', 1), c('still', 0.05), c('level', 0.01), c('limit', 1), c('keypitch', 0.01), c('keyroll', 0.01), c('keyyaw', 0.01), c('stickx', 0.005), c('sticky', 0.005), c('flap', 1), c('ms', 0.1)]);
    this.mouse = this.rec.keep('mouse', [c('t', 5e-4), c('dx', 1), c('dy', 1), c('false', 1)]);
  }
  /** Time never runs back, however late the browser hands something over. */
  private at(t: number) { return this.last = Math.max(this.last, t); }
  key(t: number, code: string, down: boolean) { this.rec.mark('key', this.at(t), { key: code, down }); }
  wheel(t: number, dy: number, throttle: number) { this.rec.mark('wheel', this.at(t), { dy, throttle }); }
  /** the controller, in every picture while it is the one in use: sticks as the browser gives them, -1 to 1, right and down, and the triggers */
  pad(t: number, h: Hands) { if (!this.rec.flight.cut) (this.sticks ??= this.rec.keep('pad', [{ id: 't', step: 5e-4, runs: true }, ...['leftx', 'lefty', 'rightx', 'righty', 'l2', 'r2'].map((id) => ({ id, step: 0.005, runs: true }))])).add([this.at(t), ...h.raw, h.l2, h.r2]); }
  private sticks?: Track;
  /** everything the browser reports, with what the game did not believe marked as false (see mouse.ts) */
  moved(t: number, dx: number, dy: number, real = true) { if (!this.rec.flight.cut) this.mouse.add([this.at(t), dx, dy, real ? 0 : 1]); }
  mark(type: string, what: Record<string, Plain | Machine> = {}) { this.rec.mark(type, this.w.time, what); }
  /** the line on the screen, when it changes. Lists, because there were once two lines with reasons */
  said(up: Word | null) { const s = up ? line(up) : ''; if (s === this.words) return; this.words = s; this.mark('screen', { heads: up ? [s] : [], whys: up ? [''] : [], bad: up ? [up.bad] : [] }); }
  /** what somebody called out to the player */
  called(text: string) { this.mark('call', { text }); }
  /** Everything that was going on, shown or not, for the debrief: from when to when, and the words for its worst moment. */
  warned(now: Word[]) {
    const t = this.w.time; if (this.rec.flight.cut) return;
    for (const k of now) {
      const had = this.going.get(k.id); if (had && t - (had.to as number) < 1.2) { had.to = t; if ((k.much ?? 0) > (had.much as number)) Object.assign(had, this.told(k)); continue; }
      this.mark('warning', { id: k.id, to: t, ...this.told(k) }); this.going.set(k.id, this.rec.flight.entries[this.rec.flight.entries.length - 1]);
    }
  }
  private told(k: Word) { return { head: k.title ?? k.head, why: k.why, bad: k.bad, much: k.much ?? 0 }; }
  private going = new Map<string, Entry>();
  frame(p: Picture) {
    if (this.rec.flight.cut) return; const c = p.chase, s = c.state(), o = p.me.pos;
    this.picture.add([p.t, p.dt, ...c.aim, ...c.look, ...(p.inside ?? c.up), p.eye[0] - o[0], p.eye[1] - o[1], p.eye[2] - o[2], c.fov, (c.free ? 1 : 0) + (p.near ? 2 : 0) + (p.full ? 4 : 0) + (p.zoom ? 8 : 0) + (s.back ? 16 : 0) + (s.through ? 32 : 0) + (s.aloft ? 64 : 0) + (p.inside ? 128 : 0), Math.min(9, c.still), s.loose, LIMITS.indexOf(p.limit), p.keys.pitch, p.keys.roll, p.keys.yaw, ...p.stick, p.flap, p.ms]);
  }
}
