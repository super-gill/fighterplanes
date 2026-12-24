/**
 * What load does to the person at the controls. The heart has to lift blood to the eyes and brain, and load makes that column heavier.
 * Eyes and brain each live off a few seconds of oxygen already there, so a sharp pull is free at first; it is the holding that costs.
 * Reflexes and tensing up win some pressure back; tensing tires.
 *
 * Fitted to relaxed people on centrifuges, all at once:
 *   1,000 people, 1 g a second: edges dark at 4.1 g, blind at 4.7, unconscious at 5.4 (NASA compendium 19690003258, table 7-19a), taken as loads then held;
 *   from dark to unconscious: 2.8 s on average when load rises 2.5 g a second, down to 1.0 s at 7 (Stoll 1956, table 1);
 *   6 g put on quickly: symptoms in 2 to 3 s, unconscious in 5 to 8 (il2sturmovik.com dev blog 228, after Stoll).
 * Stores of 4 to 6 s and a reflex worth 1 g after 10 to 15 s, out for 12 s on average: US Air Force pamphlet 11-419.
 * Tensing: wartime trials gave 1 to 2 g for crouching (Stewart) and 3 for the full strain-and-grunt drill (Rushmer), both in DTIC ADA955241. 2 g is our choice between.
 * How fast tensing tires is an estimate.
 *
 * Breathing: 16 a minute of 0.5 l at rest, 40 of 2.5 l at hard work (Masaryk University, physiology reader, chapter 9; averages of ordinary people).
 * Against load the breath is held and let out slowly, with a gasp of less than a second about every 3 s (US Air Force safety centre on the straining drill; a modern drill, wartime ones were looser).
 * That breathing goes from the one to the other in step with strength spent is an estimate. It is there to be heard and seen: nothing else depends on it.
 */
import { clamp } from './math';

/** pressure at heart level, what each g takes off it on the way up to the eye, and what reflex and tensing can add, mmHg */
const HEART = 122, COLUMN = 22, REFLEX = 22, TENSE = 44;
/** pressure where flow stops, how much more gives full flow, and seconds the store lasts with none. The eye has pressure of its own to overcome */
const EYE = { none: 20, full: 23, lasts: 5.3 }, BRAIN = { none: 0, full: 47, lasts: 6.4 };
/** below no flow at all blood is drawn back out, which empties the store faster, up to this many times */
const DRAWN = 6.5;
/** how well the heart still fills with this share of the blood left: little changes for the first sixth, then pressure falls, and at 40% lost there is not enough for the head even at 1 g (textbook stages of blood loss) */
const filled = (blood: number) => clamp((blood - 0.47) / 0.38, 0, 1);
export class Body {
  /** 1 sees everything, 0 nothing */
  sight = 1;
  /** 0 to 1: blood forced into the head */
  red = 0;
  /** strength left for tensing against the load */
  fresh = 1;
  /** unconscious for this many more seconds */
  asleep = 0;
  /** air through the mouth now, litres a second: in is above 0, out below */
  breath = 0; private lung = 0;
  private reflex = 0; private tense = 0; private eye = 1; private mind = 1;
  constructor(readonly trained = true) {}
  get out() { return this.asleep > 0; }

  /** the load that could be held for as long as the strength lasts, with sight whole. Known by feel, so whoever flies can plan by it */
  holds = 5;
  /** `blood` is the share still inside */
  step(dt: number, g: number, blood = 1) {
    const toward = (now: number, want: number, up: number, down: number) => now + (want - now) * (1 - Math.exp(-dt / (want > now ? up : down)));
    this.reflex = toward(this.reflex, clamp((g - 1) / 3, 0, 1), 10, 4);
    this.tense = toward(this.tense, this.trained && !this.out ? clamp((g - 2.5) / 1.5, 0, 1) : 0, 0.8, 0.8);
    this.fresh = clamp(this.fresh + (this.tense > 0.3 ? -dt * this.tense * Math.max(0, g - 3) / 120 : dt / 60), 0, 1);
    const strain = TENSE * (0.25 + 0.75 * this.fresh), base = HEART * filled(blood) + REFLEX * this.reflex, head = base - COLUMN * g + strain * this.tense;
    this.holds = Math.max(1, (base + (this.trained ? strain : 0) - EYE.none - EYE.full) / COLUMN);
    const store = (now: number, of: typeof EYE, back: number) => { const short = 1 - (head - of.none) / of.full; return clamp(now + (short > 0 ? -Math.min(short, DRAWN) * dt / of.lasts : dt / back), 0, 1); };
    this.eye = store(this.eye, EYE, 1); this.mind = store(this.mind, BRAIN, 3); this.sight = Math.min(1, this.eye / 0.9);
    const spent = 1 - this.fresh, hold = this.tense, takes = 60 / (16 + 24 * spent) * (1 - hold) + 3 * hold, gasp = 0.4 - 0.2 * hold, deep = 0.5 + 2 * spent;
    this.lung = (this.lung + dt / takes) % 1; const inward = this.lung < gasp, part = inward ? gasp : 1 - gasp;
    this.breath = (inward ? 1 : -1) * deep * Math.PI / (2 * part * takes) * Math.sin(Math.PI * (inward ? this.lung : this.lung - gasp) / part);
    this.red = toward(this.red, clamp((-g - 1.8) / 1.5, 0, 1), 2.5, 1);
    if (this.asleep > 0) { this.asleep = Math.max(0, this.asleep - dt); this.eye = 0; this.sight = 0; } else if (this.mind <= 0) { this.asleep = 12; this.mind = 0.5; }
  }
}
