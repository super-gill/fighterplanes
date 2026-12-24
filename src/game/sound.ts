/** Sound made on the spot: airscrew, wind, guns. */
import type { Machine } from '../sim/machine';
export class Sound {
  private c?: AudioContext; private osc: OscillatorNode[] = []; private engine!: GainNode; private tone!: BiquadFilterNode; private wind!: GainNode; private windTone!: BiquadFilterNode; private out!: GainNode; private noise!: AudioBuffer; private wait = 0; on = true;
  start() {
    if (this.c) { void this.c.resume(); return; } const c = this.c = new AudioContext(); this.out = c.createGain(); this.out.gain.value = 0.5; this.out.connect(c.destination);
    this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.engine = c.createGain(); this.engine.gain.value = 0; this.tone = c.createBiquadFilter(); this.tone.type = 'lowpass'; this.tone.connect(this.engine).connect(this.out);
    for (const [t, g] of [['sawtooth', 0.4], ['square', 0.16], ['sawtooth', 0.22]] as const) { const o = c.createOscillator(), a = c.createGain(); o.type = t; a.gain.value = g; o.connect(a).connect(this.tone); o.start(); this.osc.push(o); }
    const w = c.createBufferSource(); w.buffer = this.noise; w.loop = true; this.wind = c.createGain(); this.wind.gain.value = 0; this.windTone = c.createBiquadFilter(); this.windTone.type = 'bandpass'; w.connect(this.windTone).connect(this.wind).connect(this.out); w.start();
  }
  update(m: Machine, firing: number, dt: number, quiet: boolean) {
    const c = this.c; if (!c) return; const t = c.currentTime, s = m.shafts[0], blades = m.rotors[0]?.part.blades ?? 2, hz = Math.max(8, s.omega / 6.283 * blades), on = this.on && !quiet ? 1 : 0, P = m.motors[0] ? m.motors[0].power / 1.2e6 : 0;
    [hz, hz * 1.503, hz * 0.5].forEach((f, i) => this.osc[i].frequency.setTargetAtTime(f, t, 0.05)); this.tone.frequency.setTargetAtTime(260 + 900 * P, t, 0.08); this.engine.gain.setTargetAtTime(on * (0.05 + 0.2 * Math.min(1, P)) * Math.min(1, s.omega / 20), t, 0.08);
    const q = Math.min(1.5, m.q̄ / 12000), shake = Math.max(0, m.alpha - 0.17) * 6; this.wind.gain.setTargetAtTime(on * (0.12 * q + Math.min(0.3, shake * q)), t, 0.06); this.windTone.frequency.setTargetAtTime(shake > 0.1 ? 170 : 500 + 900 * q, t, 0.1);
    if ((this.wait -= dt) <= 0 && firing && on) { this.wait = 0.055; this.bang(firing > 1 ? 0.3 : 0.16, firing > 1 ? 700 : 1500, 0.07); }
  }
  bang(vol: number, tone: number, len: number) { const c = this.c; if (!c || !this.on) return; const b = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(), t = c.currentTime; b.buffer = this.noise; f.type = 'lowpass'; f.frequency.value = tone; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len); b.connect(f).connect(g).connect(this.out); b.start(t, Math.random() * 0.8, len + 0.02); }
}
