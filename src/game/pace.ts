/** Watches how evenly pictures come. Says what the time goes on, and when the picture should be drawn with fewer pixels. */
export class Pace {
  private gaps: number[] = []; private sim = 0; private draw = 0; private flat = 0; private sharp = 1; private wait = 0; private before = 0; private settled = false;
  reset() { this.gaps.length = 0; this.wait = 0; }
  /** seconds since the last picture */
  frame(dt: number) { this.gaps.push(dt * 1000); if (this.gaps.length > 240) this.gaps.shift(); this.wait++; }
  note(sim: number, draw: number, flat: number) { const k = 0.05; this.sim += (sim - this.sim) * k; this.draw += (draw - this.draw) * k; this.flat += (flat - this.flat) * k; }
  private middle() { const s = [...this.gaps].sort((a, b) => a - b); return s[s.length >> 1] ?? 0; }
  /** A new sharpness when the card cannot keep up, else 0. Steps down only while stepping down helps. */
  advice() {
    if (this.settled || this.wait < 240) return 0; this.wait = 0; const now = this.middle(), own = this.sim + this.draw + this.flat;
    if (this.before && now > this.before * 0.92) { this.settled = true; this.sharp = Math.min(1, this.sharp / 0.8); return this.sharp; } // no gain, so it was not the pixels: put it back
    if (now < 21 || own > now * 0.7 || this.sharp < 0.55) { this.before = 0; return 0; }
    this.before = now; this.sharp *= 0.8; this.gaps.length = 0; return this.sharp;
  }
  lines(gpu: string, craft: number) {
    const s = [...this.gaps].sort((a, b) => a - b), n = s.length || 1, mean = s.reduce((a, b) => a + b, 0) / n;
    return [gpu, `${(1000 / mean).toFixed(0)} pictures a second, slowest of the last ${n}: ${(s[n - 1] ?? 0).toFixed(0)} ms`, `sim ${this.sim.toFixed(1)} ms (${craft} aircraft)   scene ${this.draw.toFixed(1)}   text ${this.flat.toFixed(1)}   sharpness ${(this.sharp * 100).toFixed(0)}%`];
  }
}
