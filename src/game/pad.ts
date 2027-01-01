/**
 * A game controller, meant for the PS5's. It only reads the thing and says what the hands are doing; main.ts decides what that means to the aircraft.
 * The places of sticks and buttons are the browser's "standard" ones. Chrome and Edge map the DualSense on to them themselves, and add the
 * touchpad as button 17 (Chromium, device/gamepad/gamepad_standard_mappings_win.cc, MapperDualSense).
 */
import { clamp } from '../sim/math';

/** Every button by its place. Those without a job are free: give one an entry in `act` in main.ts and a line in HELP. */
export const BUTTONS = ['PadCross', 'PadCircle', 'PadSquare', 'PadTriangle', 'PadL1', 'PadR1', 'PadL2', 'PadR2', 'PadCreate', 'PadOptions', 'PadL3', 'PadR3', 'PadUp', 'PadDown', 'PadLeft', 'PadRight', 'PadHome', 'PadTouch'] as const;
export const HELP = (push: boolean): [string, string][] => [
  ['R2', 'TRACK TARGET: press to keep the view on it, press again to look ahead. Or hold it for a glance'], ['Cross', 'next target'], ['L1, R1', 'machine guns, cannons (either one fires everything if there is only one kind)'], ['Hold L2', 'zoom and aim: the left stick moves the circle, and the nose follows it'],
  ['Left stick', `roll, and pull ${push ? 'up' : 'back'} to turn hard: all the way is all the aircraft has`], ['Right stick', 'up and down throttle, sideways rudder'], ['D-pad', 'look left, right, behind, up'], ['Square, Circle', 'flaps, wheels'], ['Triangle', 'view'], ['Throttle down', 'brakes, once on the ground at idle'], ['Options', 'pause'], ['Create', 'after action'], ['Touchpad click', 'hook, on the carrier; go again, once it is over'], ['In this menu', 'Cross flies, Triangle starts again'],
];
/** The game's own words, for whoever holds the controller instead of the keys. */
export const told = (s: string) => s.replace('H lets go of the wire, R to go again', 'Touchpad lets go of the wire, Options then Triangle to go again').replace('Circle just above the horizon, straight ahead', 'Ease the left stick back a little at the end of the deck').replace('WHEELS are up (G)', 'WHEELS are up (Circle)').replace('HOOK is up (H)', 'HOOK is up (Touchpad)').replace('R to go again', 'Touchpad to go again').replace('J for what happened', 'Create for what happened').replace('Esc for the menu', 'Options for the menu')
  .replace(/Throttle up with .*/, 'Throttle up with the right stick. It keeps straight by itself; the right stick sideways steers').replace('Ease the circle up', 'Ease the left stick back').replace('G to raise', 'Circle to raise').replace(/^Hold (?:S|Left Ctrl) to lock/, 'Hold the left stick back to lock')
  .replace('W go   S brake   A and D steer', 'R2 go   L2 brake   left stick steers').replace('(T): the mouse is the stick', '(T on the keyboard): the stick is direct');

/** how far from the middle a stick may rest, and from where on it counts as all the way: worn sticks do neither exactly */
const DEAD = 0.09, FULL = 0.95;
/**
 * The left stick, which flies. It moves in a circle, so held into a corner neither way gets further than 0.7: stretch the circle to a square, or pulling hard would
 * give less the moment any roll is added.
 */
export function flying(x: number, y: number): [number, number] {
  const r = Math.hypot(x, y); if (r <= DEAD) return [0, 0]; const k = clamp((r - DEAD) / (FULL - DEAD), 0, 1) / Math.max(Math.abs(x), Math.abs(y)); return [clamp(x * k, -1, 1), clamp(y * k, -1, 1)];
}
/** The right stick does two things that must not leak into each other: the further it is one way, the more it takes to count the other way. */
export function apart(x: number, y: number): [number, number] {
  const one = (a: number, b: number) => { const d = 0.15 + 0.25 * Math.min(1, Math.abs(b)); return Math.sign(a) * clamp((Math.abs(a) - d) / (FULL - d), 0, 1); }; return [one(x, y), one(y, x)];
}
/** Gentle round the middle, and still everything at the end. */
export const curve = (x: number, fine: number) => x * (fine + (1 - fine) * x * x);

export interface Hands { /** -1 to 1, right and back */ x: number; y: number; /** rudder, right */ yaw: number; /** throttle, up */ lever: number; /** -1 to 1, just as the browser gives them: left across and down, right across and down */ raw: [number, number, number, number]; l2: number; r2: number }
const REST: Hands = { x: 0, y: 0, yaw: 0, lever: 0, raw: [0, 0, 0, 0], l2: 0, r2: 0 };
type Shaker = { playEffect?: (kind: string, how: object) => Promise<unknown>; reset?: () => Promise<unknown> };

export class Pad {
  /** the last thing touched was the controller, not the keys or the mouse */
  on = false; /** there is one, and its buttons are where they should be */ found = false; /** there is one the browser does not know */ strange = false;
  /** the stick works the other way up: push it up to pull */
  push = false; shakes = true; now: Hands = REST;
  readonly held = new Set<string>();
  private index = -1; private next = 0; private strength = 0; private shoved = 0; private shoveEnds = 0;
  constructor(private press: (code: string) => void, private release: (code: string) => void) {}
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
    const a = [0, 1, 2, 3].map((i) => p!.axes[i] ?? 0) as Hands['raw'], [x, y] = flying(a[0], a[1]), [yaw, down] = apart(a[2], a[3]); this.now = { x, y: this.push ? -y : y, yaw, lever: -down, raw: a, l2: p.buttons[6]?.value ?? 0, r2: p.buttons[7]?.value ?? 0 };
    BUTTONS.forEach((code, i) => {
      const b = p!.buttons[i], had = this.held.has(code), is = !!b && (i === 6 || i === 7 ? b.value > (had ? 0.15 : 0.25) : b.pressed);
      if (is && !had) { this.held.add(code); this.press(code); } else if (!is && had) { this.held.delete(code); this.release(code); }
    });
    return taken;
  }
  private motor(all: readonly (Gamepad | null)[]) { return (all[this.index] as { vibrationActuator?: Shaker } | null | undefined)?.vibrationActuator; }
  /** One knock, such as a hit. */
  shove(much: number, secs: number, t: number) { if (much >= this.shoved || t > this.shoveEnds) { this.shoved = much; this.shoveEnds = t + secs; this.next = 0; } }
  /** What goes on all the while, 0 to 1: `low` is the heavy motor, `high` the light one. `t` in seconds. */
  shake(all: readonly (Gamepad | null)[], low: number, high: number, t: number) {
    const m = this.motor(all); if (!m?.playEffect) return; const knock = t < this.shoveEnds ? this.shoved : 0, on = this.on && this.shakes ? 1 : 0; low = clamp(Math.max(low, knock), 0, 1) * on; high = clamp(Math.max(high, knock * 0.6), 0, 1) * on; const most = Math.max(low, high);
    if (most < 0.02) { if (this.strength) { this.strength = 0; void m.reset?.()?.catch?.(() => 0); } return; }
    if (t < this.next) return; this.next = t + 0.08; this.strength = most; void m.playEffect('dual-rumble', { startDelay: 0, duration: 140, strongMagnitude: low, weakMagnitude: high })?.catch?.(() => 0);
  }
}
