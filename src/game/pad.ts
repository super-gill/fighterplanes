/**
 * A game controller, meant for the PS5's. It only reads the thing and says what the hands are doing; main.ts decides what that means to the aircraft.
 * The places of sticks and buttons are the browser's "standard" ones. Chrome and Edge map the DualSense on to them themselves, and add the
 * touchpad as button 17 (Chromium, device/gamepad/gamepad_standard_mappings_win.cc, MapperDualSense).
 */
import { clamp } from '../sim/math';
import { isSony, type Sony } from './sony';

/** Every button by its place. Those without a job are free: give one an entry in `act` in main.ts and a line in HELP. */
export const BUTTONS = ['PadCross', 'PadCircle', 'PadSquare', 'PadTriangle', 'PadL1', 'PadR1', 'PadL2', 'PadR2', 'PadCreate', 'PadOptions', 'PadL3', 'PadR3', 'PadUp', 'PadDown', 'PadLeft', 'PadRight', 'PadHome', 'PadTouch'] as const;
export const HELP = (push: boolean): [string, string][] => [
  ['Left stick', `roll, and pull ${push ? 'up' : 'back'} to turn. Most of the way is the hardest turn there is; the last bit goes past it into a stall`], ['Right stick', 'look around; it springs back'], ['Press right stick', 'TRACK TARGET: keeps the view on it, press again to look ahead'], ['Circle', 'next target'],
  ['L2, R2', 'rudder, left and right'], ['L1, R1', 'machine guns, cannons (either one fires everything if there is only one kind)'], ['Triangle, Cross', 'throttle up and down; Cross also brakes, once on the ground at idle'], ['Hold Square', 'zoom and aim: the left stick moves the circle, and the nose follows it'],
  ['D-pad right', 'INSTRUCTOR on or off'], ['D-pad up, down', 'flaps, wheels'], ['D-pad left', 'view'], ['Options', 'pause'], ['Create', 'after action'], ['Touchpad click', 'hook, on the carrier; go again, once it is over'], ['In this menu', 'Cross flies, Triangle starts again'],
];
/** The game's own words, for whoever holds the controller instead of the keys. */
export const told = (s: string) => s.replace('H lets go of the wire, R to go again', 'Touchpad lets go of the wire, Options then Triangle to go again').replace('Circle just above the horizon, straight ahead', 'Ease the left stick back a little at the end of the deck').replace('WHEELS are up (G)', 'WHEELS are up (D-pad down)').replace('FLAPS are up (F)', 'FLAPS are up (D-pad up)').replace('HOOK is up (H)', 'HOOK is up (Touchpad)').replace('R to go again', 'Touchpad to go again').replace('J for what happened', 'Create for what happened').replace('Esc for the menu', 'Options for the menu')
  .replace(/Throttle up with .*/, 'Hold Triangle for throttle. It keeps straight by itself; L2 and R2 steer').replace('Ease the circle up', 'Ease the left stick back').replace('G to raise', 'D-pad down to raise').replace(/^Hold (?:S|Left Ctrl) to lock/, 'Hold the left stick back to lock')
  .replace('W go   S brake   A and D steer', 'R2 go   L2 brake   left stick steers').replace('(T): the mouse is the stick', '(D-pad right): the stick is direct');

/** how far from the middle a stick may rest, and from where on it counts as all the way: worn sticks do neither exactly */
const DEAD = 0.09, FULL = 0.95;
/**
 * A stick that flies or looks. It moves in a circle, so held into a corner neither way gets further than 0.7: stretch the circle to a square, or pulling hard would
 * give less the moment any roll is added.
 */
export function flying(x: number, y: number): [number, number] {
  const r = Math.hypot(x, y); if (r <= DEAD) return [0, 0]; const k = clamp((r - DEAD) / (FULL - DEAD), 0, 1) / Math.max(Math.abs(x), Math.abs(y)); return [clamp(x * k, -1, 1), clamp(y * k, -1, 1)];
}
/**
 * How far the stick is hauled back or pushed forward, -1 to 1, without the stretch of `flying`: into a corner it is only 0.7. Going past the instructor hangs on this.
 * With the stretch, adding roll to a hard turn went past it unasked: a recorded flight reached 8.8 and 10.2 g that way, the thumb no further back than before.
 */
export function hauled(x: number, y: number): number { const r = Math.hypot(x, y); return r <= DEAD ? 0 : clamp((r - DEAD) / (FULL - DEAD), 0, 1) * y / r; }
/** A trigger as a pedal: a finger resting on it does nothing. */
export const pedal = (v: number) => clamp((v - 0.08) / 0.87, 0, 1);
/** Gentle round the middle, and still everything at the end. */
export const curve = (x: number, fine: number) => x * (fine + (1 - fine) * x * x);

export interface Hands { /** -1 to 1, right and back */ x: number; y: number; /** how far back it really is, see `hauled` */ haul: number; /** rudder, right */ yaw: number; /** throttle, up */ lever: number; /** the eyes: right and back, -1 to 1 */ look: [number, number]; /** -1 to 1, just as the browser gives them: left across and down, right across and down */ raw: [number, number, number, number]; l2: number; r2: number }
const REST: Hands = { x: 0, y: 0, haul: 0, yaw: 0, lever: 0, look: [0, 0], raw: [0, 0, 0, 0], l2: 0, r2: 0 };
type Shaker = { playEffect?: (kind: string, how: object) => Promise<unknown>; reset?: () => Promise<unknown> };

export class Pad {
  /** the last thing touched was the controller, not the keys or the mouse */
  on = false; /** there is one, and its buttons are where they should be */ found = false; /** there is one the browser does not know */ strange = false;
  /** the stick works the other way up: push it up to pull */
  push = false; shakes = true; now: Hands = REST;
  readonly held = new Set<string>();
  private index = -1; private next = 0; private strength = 0; private shoved = 0; private shoveEnds = 0;
  constructor(private press: (code: string) => void, private release: (code: string) => void, private sony?: Sony) {}
  /** Has somebody got hold of it? More than a resting or worn stick gives. */
  private static busy(p: Gamepad) { return p.buttons.some((b) => b.pressed || b.value > 0.3) || p.axes.slice(0, 4).some((a) => Math.abs(a) > 0.4); }
  /** The keys or the mouse took over. Whatever is still held on the controller then does not take it straight back. */
  leave() { this.on = false; this.resting = false; }
  private resting = true;
  /** Look at it once a picture. True when the player has just picked it up. */
  poll(all: readonly (Gamepad | null)[]): boolean {
    const pads = all.filter((p): p is Gamepad => !!p && p.connected), good = pads.filter((p) => p.mapping === 'standard'); this.found = good.length > 0; this.strange = !this.found && pads.length > 0;
    // some programs show one controller to the browser twice: stay with the one in use until another is used
    let p = good.find((k) => k.index === this.index); if (!p || !Pad.busy(p)) p = good.find(Pad.busy) ?? p ?? good[0];
    if (!p) { for (const k of this.held) { this.held.delete(k); this.release(k); } this.now = REST; this.on = false; return false; }
    this.index = p.index; if (!Pad.busy(p)) this.resting = true; const taken = !this.on && this.resting && Pad.busy(p); if (taken) this.on = true;
    const a = [0, 1, 2, 3].map((i) => p!.axes[i] ?? 0) as Hands['raw'], [x, y] = flying(a[0], a[1]), look = flying(a[2], a[3]).map((v) => curve(v, 0.6)) as [number, number], l2 = p.buttons[6]?.value ?? 0, r2 = p.buttons[7]?.value ?? 0, down = (i: number) => (p!.buttons[i]?.pressed ? 1 : 0);
    this.now = { x, y: this.push ? -y : y, haul: hauled(a[0], a[1]) * (this.push ? -1 : 1), yaw: pedal(r2) - pedal(l2), lever: down(3) - down(0), look, raw: a, l2, r2 };
    BUTTONS.forEach((code, i) => {
      const b = p!.buttons[i], had = this.held.has(code), is = !!b && (i === 6 || i === 7 ? b.value > (had ? 0.15 : 0.25) : b.pressed);
      if (is && !had) { this.held.add(code); this.press(code); } else if (!is && had) { this.held.delete(code); this.release(code); }
    });
    return taken;
  }
  /** The way to its motors, if there is one: straight to a PS5 controller, otherwise through the browser. */
  private motor(all: readonly (Gamepad | null)[]): ((low: number, high: number) => void) | undefined {
    const p = all.find((k) => k?.index === this.index) ?? all.find((k) => k); if (p && this.sony?.linked && isSony(p.id)) return (low, high) => this.sony!.play(low, high);
    const m = (p as { vibrationActuator?: Shaker } | null | undefined)?.vibrationActuator; if (!m?.playEffect) return;
    return (low, high) => void (low || high ? m.playEffect!('dual-rumble', { startDelay: 0, duration: 140, strongMagnitude: low, weakMagnitude: high }) : m.reset?.())?.catch?.(() => 0);
  }
  /** A PS5 controller that nothing can shake until the player lets the game at it. */
  mute(all: readonly (Gamepad | null)[]) { return !!this.sony?.can && !this.sony.linked && (!all.some((p) => p) || all.some((p) => p && isSony(p.id) && !(p as { vibrationActuator?: Shaker }).vibrationActuator)); }
  /** One knock, such as a hit. */
  shove(much: number, secs: number, t: number) { if (much >= this.shoved || t > this.shoveEnds) { this.shoved = much; this.shoveEnds = t + secs; this.next = 0; } }
  /** What goes on all the while, 0 to 1: `low` is the heavy motor, `high` the light one. `t` in seconds. `test`: from the menu, whoever flies. */
  shake(all: readonly (Gamepad | null)[], low: number, high: number, t: number, test = false) {
    const m = this.motor(all); if (!m) return; const knock = t < this.shoveEnds ? this.shoved : 0, on = test || (this.on && this.shakes) ? 1 : 0; low = clamp(Math.max(low, knock), 0, 1) * on; high = clamp(Math.max(high, knock * 0.6), 0, 1) * on; const most = Math.max(low, high);
    if (most < 0.02) { if (this.strength) { this.strength = 0; m(0, 0); } return; }
    if (t < this.next) return; this.next = t + 0.03; this.strength = most; m(low, high);
  }
  /** Stop at once. */
  quiet(all: readonly (Gamepad | null)[]) { this.shoveEnds = 0; this.strength = 0; this.motor(all)?.(0, 0); }
}
/**
 * The shudder of a wing close to its stall, for the heavy motor. `near`: its angle as a share of the one where it stalls. It starts at four fifths and is
 * everything at the stall, quicker and harder all the way, and uneven, so that it is never taken for the steady guns. It copies the kind of warning
 * NACA's pilots had from a real Spitfire, a violent shaking; where it starts and how it beats are chosen for the hand, not measured.
 */
export function shudder(near: number, t: number): number {
  const a = clamp((near - 0.8) / 0.2, 0, 1); if (!a) return 0; const beat = Math.sin(t * 52) + 0.6 * Math.sin(t * 33 + 1); return (0.2 + 0.8 * a * a) * (beat > 0 ? 1 : 0.35 * a);
}
/** The guns: a light steady buzz, and heavier with cannon. `firing`: 0 none, 1 machine guns, 2 cannon too. Heavy motor, light motor. */
export const recoil = (firing: number): [number, number] => (firing > 1 ? [0.18, 0.6] : firing ? [0, 0.4] : [0, 0]);
