/**
 * What load does to the person at the controls. The heart has to lift blood to the eyes and brain, and load makes that column heavier.
 * Sight goes when the pressure at the eye falls under that inside it, then the brain follows. Reflexes and tensing up win some of it back; tensing tires.
 *
 * Set to 1,000 people on a centrifuge, relaxed, load rising 1 g a second: edges dark at 4.1 g, blind at 4.7, unconscious at 5.4 (spread 0.7 to 0.9),
 * and 5 s at -3 g as the usual limit the other way (NASA compendium 19690003258, table 7-19a). How much a trained pilot gains by tensing and
 * by being ready for it, how fast that tires and how long somebody is out are estimates.
 */
import { clamp } from '../sim/math';

/** pressure at heart level, and what each g takes off it over the 30 cm up to the eye, mmHg */
const HEART = 118, COLUMN = 23.4, DIM = 35, BLIND = 20, FAINT = 20;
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
  private reflex = 0; private tense = 0; private mind = 1;
  constructor(readonly trained = true) {}
  get out() { return this.asleep > 0; }

  /** `blood` is the share still inside */
  step(dt: number, g: number, blood = 1) {
    const toward = (now: number, want: number, up: number, down: number) => now + (want - now) * (1 - Math.exp(-dt / (want > now ? up : down)));
    this.reflex = toward(this.reflex, clamp((g - 1) / 3, 0, 1), 6, 4);
    this.tense = toward(this.tense, this.trained && !this.out ? clamp((g - 2.5) / 1.5, 0, 1) : 0, 0.8, 0.8);
    this.fresh = clamp(this.fresh + (this.tense > 0.3 ? -dt * this.tense * Math.max(0, g - 3) / 120 : dt / 60), 0, 1);
    const eye = HEART * filled(blood) - COLUMN * g + 15 * this.reflex + 38 * this.tense * (0.25 + 0.75 * this.fresh);
    this.sight = toward(this.sight, clamp((eye - BLIND) / (DIM - BLIND), 0, 1), 0.8, this.trained ? 1.6 : 0.3);
    this.mind = clamp(this.mind + (eye < FAINT ? -dt * (0.5 + (FAINT - eye) / 150) / (this.trained ? 2.5 : 1) : dt / 3), 0, 1);
    this.red = toward(this.red, clamp((-g - 1.8) / 1.5, 0, 1), 2.5, 1);
    if (this.asleep > 0) { this.asleep = Math.max(0, this.asleep - dt); this.sight = Math.min(this.sight, this.asleep > 0 ? 0 : 0.2); } else if (this.mind <= 0) { this.asleep = 12; this.mind = 0.5; }
  }
}
