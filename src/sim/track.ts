/**
 * Rows of figures kept small: the core of a recording. Each channel is rounded to its own step and stored as the change from what was expected,
 * and a channel that did just as expected costs one bit. Every so many rows it starts afresh, so any moment can be reached without reading from the beginning.
 */
export interface Channel {
  id: string;
  /** what one count is worth: nothing finer is kept */
  step: number;
  /** expected to keep changing as it last did; otherwise expected to stay the same */
  runs?: boolean;
}
/** A track as plain data, to be kept anywhere. */
export interface Strip { channels: Channel[]; /** ticks between rows, or 0 if the first channel is the time in seconds */ every: number; /** tick of the first row */ from: number; rows: number; /** where each block of rows starts */ blocks: number[]; bytes: Uint8Array }
export const BLOCK = 128;

export class Track {
  rows = 0; blocks: number[] = []; private buffer: Uint8Array; private end = 0;
  private last: Float64Array; private pace: Float64Array; private counts: Float64Array; private readonly mask: number;
  private cache = new Map<number, { rows: number; v: Float64Array }>(); private names = new Map<string, number>();
  constructor(readonly channels: Channel[], readonly every = 0, readonly from = 0) {
    const n = channels.length; this.buffer = new Uint8Array(256); this.last = new Float64Array(n); this.pace = new Float64Array(n); this.counts = new Float64Array(n); this.mask = Math.ceil(n / 8); channels.forEach((c, i) => this.names.set(c.id, i));
  }
  get size() { return this.end; }
  column(id: string) { return this.names.get(id) ?? -1; }

  add(row: ArrayLike<number>) {
    const n = this.channels.length, last = this.last, pace = this.pace, most = this.end + this.mask + n * 5;
    if (most > this.buffer.length) { const b = new Uint8Array(Math.max(most, this.buffer.length * 1.6 | 0)); b.set(this.buffer); this.buffer = b; }
    if (this.rows % BLOCK === 0) { this.blocks.push(this.end); last.fill(0); pace.fill(0); }
    const b = this.buffer, at = this.end; let p = at + this.mask; for (let i = at; i < p; i++) b[i] = 0;
    for (let i = 0; i < n; i++) {
      const c = this.channels[i], x = row[i], v = Number.isFinite(x) ? Math.max(-1e9, Math.min(1e9, Math.round(x / c.step))) : 0, d = v - last[i] - (c.runs ? pace[i] : 0);
      if (d) { b[at + (i >> 3)] |= 1 << (i & 7); let z = d < 0 ? -2 * d - 1 : 2 * d; while (z > 127) { b[p++] = (z % 128) | 128; z = Math.floor(z / 128); } b[p++] = z; }
      // the first row of a block has nothing to go by, so it says nothing of how things are changing
      pace[i] = this.rows % BLOCK ? v - last[i] : 0; last[i] = v;
    }
    this.end = p; this.rows++;
  }

  private block(k: number) {
    const rows = Math.min(BLOCK, this.rows - k * BLOCK), had = this.cache.get(k); if (had && had.rows === rows) return had.v;
    const n = this.channels.length, v = new Float64Array(rows * n), last = new Float64Array(n), pace = new Float64Array(n), b = this.buffer; let p = this.blocks[k];
    for (let r = 0; r < rows; r++) {
      const at = p; p += this.mask;
      for (let i = 0; i < n; i++) {
        let d = 0; if (b[at + (i >> 3)] & (1 << (i & 7))) { let z = 0, k = 1, c; do { c = b[p++]; z += (c & 127) * k; k *= 128; } while (c & 128); d = z % 2 ? -(z + 1) / 2 : z / 2; }
        const c = this.channels[i], x = last[i] + (c.runs ? pace[i] : 0) + d; pace[i] = r ? x - last[i] : 0; last[i] = x; v[r * n + i] = x * c.step;
      }
    }
    if (this.cache.size > 24) this.cache.delete(this.cache.keys().next().value!); this.cache.set(k, { rows, v }); return v;
  }
  /** One figure. */
  get(row: number, column: number) { return column < 0 || !this.rows ? 0 : this.block(Math.floor(row / BLOCK))[(row % BLOCK) * this.channels.length + column]; }
  /** Seconds at which a row was taken, given ticks a second. */
  when(row: number, rate: number) { return this.every ? (this.from + row * this.every) / rate : this.get(row, 0); }
  /** The last row at or before a time; -1 if there is none yet. */
  find(t: number, rate: number) {
    if (this.every) return Math.max(-1, Math.min(this.rows - 1, Math.floor((t * rate - this.from) / this.every + 1e-6)));
    let a = 0, b = this.blocks.length; while (a < b) { const m = (a + b) >> 1; if (this.get(m * BLOCK, 0) <= t) a = m + 1; else b = m; }
    if (!a) return -1; let lo = (a - 1) * BLOCK, hi = Math.min(this.rows, a * BLOCK); while (lo < hi) { const m = (lo + hi) >> 1; if (this.get(m, 0) <= t) lo = m + 1; else hi = m; } return lo - 1;
  }

  strip(): Strip { return { channels: this.channels, every: this.every, from: this.from, rows: this.rows, blocks: [...this.blocks], bytes: this.buffer.slice(0, this.end) }; }
  static of(s: Strip) { const t = new Track(s.channels, s.every, s.from); t.rows = s.rows; t.blocks = [...s.blocks]; t.buffer = s.bytes; t.end = s.bytes.length; return t; }
}
