/** Sound made on the spot: airscrew, wind, guns, the airframe creaking and shaking and the pilot breathing. */
import type { Machine } from '../sim/machine';
import { crack, creak } from './creak';
import { QUIET, type Cues } from './cues';
/** loudness, set so that both stand clear of the engine at full power */
const BREATH = 0.5, CREAK = 0.6;
export class Sound {
  private c?: BaseAudioContext; private creaks: AudioBuffer[] = []; private cracks: AudioBuffer[] = []; private breath!: GainNode; private breathTone!: BiquadFilterNode; private groan = 0; private rattle!: GainNode; private beat!: OscillatorNode; private beats!: GainNode; private osc: OscillatorNode[] = []; private engine!: GainNode; private tone!: BiquadFilterNode; private wind!: GainNode; private windTone!: BiquadFilterNode; private out!: GainNode; private noise!: AudioBuffer; private wait = 0; on = true;
  /** whether the player can hear it: if not, the screen has to say it */
  get heard() { return this.on && this.c?.state === 'running'; }
  /** silence while the game is paused. `start` goes on from there */
  stop() { this.hush(); if (this.c instanceof AudioContext) void this.c.suspend(); }
  /** `into`: something else to play into, for checks */
  start(into?: BaseAudioContext) {
    if (this.c) { if (this.c instanceof AudioContext) void this.c.resume(); return; } const c = this.c = into ?? new AudioContext(); this.out = c.createGain(); this.out.gain.value = 0.5; this.out.connect(c.destination);
    this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.engine = c.createGain(); this.engine.gain.value = 0; this.tone = c.createBiquadFilter(); this.tone.type = 'lowpass'; this.tone.connect(this.engine).connect(this.out);
    for (const [t, g] of [['sawtooth', 0.4], ['square', 0.16], ['sawtooth', 0.22]] as const) { const o = c.createOscillator(), a = c.createGain(); o.type = t; a.gain.value = g; o.connect(a).connect(this.tone); o.start(); this.osc.push(o); }
    const w = c.createBufferSource(); w.buffer = this.noise; w.loop = true; this.wind = c.createGain(); this.wind.gain.value = 0; this.windTone = c.createBiquadFilter(); this.windTone.type = 'bandpass'; w.connect(this.windTone).connect(this.wind).connect(this.out); w.start();
    const b = c.createBufferSource(); b.buffer = this.noise; b.loop = true; b.playbackRate.value = 0.83; this.breath = c.createGain(); this.breath.gain.value = 0; this.breathTone = c.createBiquadFilter(); this.breathTone.type = 'bandpass'; this.breathTone.Q.value = 1.1; b.connect(this.breathTone).connect(this.breath).connect(this.out); b.start();
    // a damaged airscrew: the frame drumming once for every turn of it
    const r = c.createBufferSource(), low = c.createBiquadFilter(); r.buffer = this.noise; r.loop = true; r.playbackRate.value = 0.7; low.type = 'bandpass'; low.frequency.value = 260; low.Q.value = 1.6; this.rattle = c.createGain(); this.rattle.gain.value = 0; this.beat = c.createOscillator(); this.beats = c.createGain(); this.beats.gain.value = 0; this.beat.connect(this.beats).connect(this.rattle.gain); r.connect(low).connect(this.rattle).connect(this.out); r.start(); this.beat.start();
    const keep = (x: Float32Array<ArrayBuffer>) => { const k = c.createBuffer(1, x.length, c.sampleRate); k.copyToChannel(x, 0); return k; }; for (let i = 0; i < 8; i++) { this.creaks.push(keep(creak(c.sampleRate, Math.random))); if (i < 4) this.cracks.push(keep(crack(c.sampleRate, Math.random))); }
  }
  update(m: Machine, firing: number, dt: number, quiet: boolean, cue: Cues = QUIET) {
    const c = this.c; if (!c) return; const t = c.currentTime, s = m.shafts[0], blades = m.rotors[0]?.part.blades ?? 2, hz = Math.max(8, s.omega / 6.283 * blades), on = this.on && !quiet ? 1 : 0, P = m.motors[0] ? m.motors[0].power / 1.2e6 : 0;
    [hz, hz * 1.503, hz * 0.5].forEach((f, i) => this.osc[i].frequency.setTargetAtTime(f, t, 0.05)); this.tone.frequency.setTargetAtTime(260 + 900 * P, t, 0.08); this.engine.gain.setTargetAtTime(on * (0.05 + 0.2 * Math.min(1, P)) * Math.min(1, s.omega / 20), t, 0.08);
    const q = Math.min(1.5, m.q̄ / 12000), shake = Math.max(0, m.alpha - 0.17) * 6; this.wind.gain.setTargetAtTime(on * (0.12 * q + Math.min(0.3, shake * q)), t, 0.06); this.windTone.frequency.setTargetAtTime(shake > 0.1 ? 170 : 500 + 900 * q, t, 0.1);
    if ((this.wait -= dt) <= 0 && firing && on) { this.wait = 0.055; this.bang(firing > 1 ? 0.3 : 0.16, firing > 1 ? 700 : 1500, 0.07); }
    this.rattle.gain.setTargetAtTime(on * 0.5 * cue.rattle, t, 0.05); this.beats.gain.setTargetAtTime(on * 0.5 * cue.rattle, t, 0.05); this.beat.frequency.setTargetAtTime(Math.max(2, s.omega / 6.283), t, 0.05);
    // breath: in is sharp and high, out is lower
    this.breath.gain.setTargetAtTime(on * BREATH * cue.breath, t, 0.03); this.breathTone.frequency.setTargetAtTime(cue.inward ? 2100 : 1300, t, 0.04);
    // the airframe: the first creak comes the moment the load passes what it was built for, then more often and louder as it nears breaking
    if (!cue.creak || !on) { this.groan = Math.max(0, this.groan - dt * 2.2); return; }
    if ((this.groan -= dt * (2.2 + 6 * cue.creak)) <= 0) { this.groan = 0.6 + 0.8 * Math.random(); this.play(this.creaks, CREAK * (0.65 + 0.7 * cue.creak)); if (Math.random() < cue.creak * 1.5 - 0.3) this.play(this.cracks, CREAK * (0.7 + 0.7 * cue.creak)); }
  }
  /** A word or two from somebody on the ground, in the browser's own voice; it cuts off what was being said before. */
  say(words: string) {
    if (!this.on || typeof speechSynthesis === 'undefined') return; const u = new SpeechSynthesisUtterance(words), all = speechSynthesis.getVoices().filter((v) => v.lang.startsWith('en') && v.localService);
    u.voice = all.find((v) => v.lang === 'en-GB') ?? all[0] ?? null; u.lang = 'en-GB'; u.rate = 1.25; u.volume = 1; speechSynthesis.cancel(); speechSynthesis.speak(u);
  }
  hush() { if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel(); }
  private play(from: AudioBuffer[], vol: number) { const c = this.c!, b = c.createBufferSource(), g = c.createGain(); b.buffer = from[Math.floor(Math.random() * from.length)]; b.playbackRate.value = 0.85 + 0.3 * Math.random(); g.gain.value = vol * (0.8 + 0.2 * Math.random()); b.connect(g).connect(this.out); b.start(); }
  bang(vol: number, tone: number, len: number) { const c = this.c; if (!c || !this.on) return; const b = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(), t = c.currentTime; b.buffer = this.noise; f.type = 'lowpass'; f.frequency.value = tone; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len); b.connect(f).connect(g).connect(this.out); b.start(t, Math.random() * 0.8, len + 0.02); }
}
