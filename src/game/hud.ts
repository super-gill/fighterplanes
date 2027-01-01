/** Everything drawn flat on top: figures top left, aim circle, nose cross, name tags, damage. */
import type { Machine } from '../sim/machine';
import type { V3 } from '../sim/math';
import type { View } from '../render/view';
import { matFrom } from '../sim/math';
import { turned } from '../render/model';
import { fullPower } from './advice';
import type { Table } from './range';

export interface Tag { m: Machine; friend: boolean; name: string }
export interface Frame { me: Machine; eye: V3; /** in the cockpit, where the sight shows where the nose points */ inside?: boolean; aim: V3 | null; stick: [number, number] | null; tags: Tag[]; notes: string[]; flaps: string; miles: boolean; banner?: [string, string]; status: string; ground: number; ahead: number; limit: string; probe: string[] | null; /** the test range: what is measured now, and the best so far */ range?: Table | null; /** a ship, to find the way back to */ ship?: { name: string; at: V3 } | null; harm: { what: string; state: string; bad: boolean }[]; /** what to press for left and right rudder, when keeping straight is up to the player */ feet?: [string, string] | null; /** the one message in flight */ line: { text: string; bad: boolean } | null; /** how far sight has gone: 0 to 1 */ dark: number; red: number }
const amber = '#ffcf6b', white = '#f2f4ee', red = '#ff6a55';
export class Hud {
  private g: CanvasRenderingContext2D; private w = 0; private h = 0; private slow = document.createElement('canvas'); private sg = this.slow.getContext('2d')!; private at = -1; private R = new Float64Array(9);
  /** the energy arrow, evened out over about half a second so that it does not twitch */
  private gain = 0; private of: Machine | null = null;
  /** the slip bead, as far behind as the gauge in a cockpit; when it was last moved; whether it is asking for rudder */
  private bead = 0; private beadAt = 0; private asks = false; private rides: Machine | null = null;
  constructor(readonly canvas: HTMLCanvasElement) { this.g = canvas.getContext('2d')!; }
  size(w: number, h: number, ratio: number) { this.canvas.width = w * ratio; this.canvas.height = h * ratio; this.g.setTransform(ratio, 0, 0, ratio, 0, 0); this.w = w; this.h = h; this.slow.width = 330 * ratio; this.slow.height = h * ratio; this.sg.setTransform(ratio, 0, 0, ratio, 0, 0); this.at = -1; }
  clear() { this.g.clearRect(0, 0, this.w, this.h); }
  private text(s: string, x: number, y: number, c = white, size = 15, align: CanvasTextAlign = 'left', g = this.g) { g.font = `600 ${size}px "Segoe UI", system-ui, sans-serif`; g.textAlign = align; g.lineJoin = 'round'; g.lineWidth = 3; g.strokeStyle = 'rgba(12,18,24,.65)'; g.strokeText(s, x, y); g.fillStyle = c; g.fillText(s, x, y); }

  draw(f: Frame, v: View) {
    const g = this.g, m = f.me, W = this.w, H = this.h; this.clear(); const flyer = m.foils.length > 0;
    // figures that change sixty times a second cannot be read, and text is slow to draw: do them ten times a second
    const now = performance.now(); if (this.at < 0 || now - this.at > 100) { const dt = this.at < 0 ? 0 : (now - this.at) / 1000; if (this.of !== m) { this.of = m; this.gain = m.gain; } this.gain += (m.gain - this.gain) * (1 - Math.exp(-dt / 0.5)); this.at = now; this.panel(f, flyer); }
    this.veil(f.red, '150,8,8', 0.75); this.veil(f.dark, '0,0,0', 1);
    g.drawImage(this.slow, 0, 0, 330, H);
    if (f.line) this.text(f.line.text, W / 2, H * 0.82, f.line.bad ? amber : white, 15, 'center');
    if (f.probe) f.probe.forEach((t, i) => this.text(t, W - 24, H - 230 - (f.probe!.length - i) * 18, amber, 13, 'right'));
    if (f.range) this.range(f.range, W - 24, 214);
    if (f.status) this.text(f.status, W / 2, f.inside ? 76 : H - 28, amber, 15, 'center'); // from the seat the dials are down there
    if (flyer && m.awake && !m.brainless && !m.touching && m.speed > 20) this.slip(m, f.feet ?? null, W / 2, 34);
    f.notes.forEach((n, i) => this.text(n, W - 24, 34 + i * 22, white, 14, 'right'));
    // tags: everything here is placed for the moment that is drawn, a little after the last tick
    const on = f.ahead, me = [m.pos[0] + m.vel[0] * on, m.pos[1] + m.vel[1] * on, m.pos[2] + m.vel[2] * on];
    for (const t of f.tags) {
      const d = Math.hypot(t.m.pos[0] - m.pos[0], t.m.pos[1] - m.pos[1], t.m.pos[2] - m.pos[2]); if (d > 12000) continue; const p = v.project([t.m.pos[0] + t.m.vel[0] * on, t.m.pos[1] + t.m.vel[1] * on + 4, t.m.pos[2] + t.m.vel[2] * on], f.eye, W, H), c = t.friend ? '#9cc8ff' : red;
      if (p && p[0] > 0 && p[0] < W && p[1] > 0 && p[1] < H) { g.globalAlpha = d > 6000 ? 0.6 : 1; this.text(d < 4000 ? `${t.name}  ${(d / 1000).toFixed(2)}` : (d / 1000).toFixed(1), p[0], p[1] - 14, c, 12, 'center'); g.fillStyle = c; g.beginPath(); g.moveTo(p[0] - 5, p[1] - 10); g.lineTo(p[0] + 5, p[1] - 10); g.lineTo(p[0], p[1] - 4); g.fill(); g.globalAlpha = 1; }
      else if (!t.friend && d < 3000) { // off screen: a small arrow at the edge
        const q = v.camera.matrixWorldInverse.elements, a = t.m.pos[0] - f.eye[0], b = t.m.pos[1] - f.eye[1], e = t.m.pos[2] - f.eye[2], sx = q[0] * a + q[4] * b + q[8] * e, sy = q[1] * a + q[5] * b + q[9] * e, an = Math.atan2(-sy, sx), r = Math.min(W, H) * 0.42; g.save(); g.translate(W / 2 + Math.cos(an) * r, H / 2 + Math.sin(an) * r); g.rotate(an); g.fillStyle = red; g.globalAlpha = 0.8; g.beginPath(); g.moveTo(10, 0); g.lineTo(-5, 6); g.lineTo(-5, -6); g.fill(); g.restore();
      }
    }
    if (f.ship) { const p = v.project(f.ship.at, f.eye, W, H), d = Math.hypot(f.ship.at[0] - m.pos[0], f.ship.at[2] - m.pos[2]); if (p && d > 400 && p[0] > 0 && p[0] < W && p[1] > 0 && p[1] < H) this.text(`${f.ship.name}  ${(d / 1000).toFixed(1)}`, p[0], p[1] - 8, '#9cc8ff', 12, 'center'); }
    if (flyer && !m.brainless && !f.inside) {
      // nose cross
      const R = this.R; matFrom(turned(m, on), R); const p = v.project([me[0] + R[0] * 900, me[1] + R[3] * 900, me[2] + R[6] * 900], f.eye, W, H);
      if (p) { g.lineWidth = 4; for (const c of ['rgba(12,18,24,.5)', white]) { g.strokeStyle = c; g.beginPath(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { g.moveTo(p[0] + a * 4, p[1] + b * 4); g.lineTo(p[0] + a * 13, p[1] + b * 13); } g.stroke(); g.lineWidth = 2; } }
    }
    if (f.aim) { const p = v.project([f.eye[0] + f.aim[0] * 900, f.eye[1] + f.aim[1] * 900, f.eye[2] + f.aim[2] * 900], f.eye, W, H); if (p) { g.lineWidth = 4; for (const c of ['rgba(12,18,24,.5)', white]) { g.strokeStyle = c; g.beginPath(); g.arc(p[0], p[1], 15, 0, 7); g.stroke(); g.lineWidth = 2; } } }
    if (f.stick) { const cx = W / 2, cy = H - 110; g.strokeStyle = 'rgba(242,244,238,.6)'; g.lineWidth = 1.5; g.strokeRect(cx - 40, cy - 40, 80, 80); g.fillStyle = amber; g.beginPath(); g.arc(cx + f.stick[0] * 40, cy + f.stick[1] * 40, 5, 0, 7); g.fill(); }
    if (flyer && m.awake) this.damage(m, W - 104, H - 100);
    if (f.banner) { this.text(f.banner[0], W / 2, H * 0.24, white, 32, 'center'); this.text(f.banner[1], W / 2, H * 0.24 + 32, amber, 17, 'center'); }
  }
  /** Heads and rows, set from the right edge; under them what was just flown, and what counts. */
  private range(t: Table, x: number, y: number) {
    const cols = [x - 330, x - 235, x - 150, x], row = (r: string[], c: string, size = 14) => { r.forEach((s, i) => this.text(s, cols[i], y, i ? c : '#c4cfd2', size, 'right')); y += 21; };
    row(['', ...t.heads], '#c4cfd2', 13); row(['Now', ...t.now], white, 16); y += 4; t.best.forEach((b) => row(b.row, b.mine ? amber : white)); y += 4;
    if (t.last) { this.text(t.last, x, y, amber, 13, 'right'); y += 19; } for (const s of t.rules) { this.text(s, x, y, '#c4cfd2', 12, 'right'); y += 16; }
  }
  /** The edges close in as it rises, until nothing is left. */
  private veil(much: number, ink: string, most: number) {
    if (much < 0.01) return; const g = this.g, cx = this.w / 2, cy = this.h / 2, r = Math.hypot(cx, cy), open = r * 0.95 * (1 - much);
    const v = g.createRadialGradient(cx, cy, open * 0.75, cx, cy, open + r * 0.35 * (1 - much * 0.6)), edge = Math.min(1, much * 2.5) * most;
    v.addColorStop(0, `rgba(${ink},${Math.max(0, much - 0.7) / 0.3 * most})`); v.addColorStop(1, `rgba(${ink},${edge})`); g.fillStyle = v; g.fillRect(0, 0, this.w, this.h);
  }
  private panel(f: Frame, flyer: boolean) {
    const m = f.me, g = this.sg; g.clearRect(0, 0, 330, this.h);
    const kmh = m.ias * 3.6, spd = f.miles ? `${(kmh / 1.609).toFixed(0)} mph` : `${kmh.toFixed(0)} km/h`, alt = f.miles ? `${(m.pos[1] * 3.281).toFixed(0)} ft` : `${m.pos[1].toFixed(0)} m`, climb = f.miles ? `${(m.vel[1] * 196.85).toFixed(0)} ft/min` : `${m.vel[1].toFixed(1)} m/s`;
    const thr = m.inputs.throttle, motor = m.motors[0], hot = motor && motor.temp > motor.part.heat.limit - 3; let y = 34; const x = 24, col = 104;
    const row = (a: string, b: string, c = white) => { this.text(a, x, y, '#c4cfd2', 14, 'left', g); this.text(b, x + col, y, c, 16, 'left', g); y += 22; };
    row('THROTTLE', thr > 1.005 ? 'WEP' : `${Math.round(thr * 100)}%`, thr > 1.005 ? amber : white); row('SPEED', spd, flyer && m.ias < 45 && !m.touching ? red : white); if (flyer && !m.touching) this.energy(x + col + 92, y - 27);
    if (flyer) {
      row('ALTITUDE', alt); row('CLIMB', climb); row('G', m.load[1].toFixed(1), Math.abs(m.load[1]) > 7 ? red : white); if (m.speed > 12) row('AOA', `${(m.alpha * 57.3).toFixed(0)}°`, m.alpha > 0.2 ? red : white);
      row('FLAPS', f.flaps); const gear = m.actuator('gear'); if (gear > 0.01) row('GEAR', gear > 0.98 ? 'down' : 'moving', amber); if (m.inputs.arrester > 0.5) row('HOOK', m.hooks.some((h) => h.held) ? 'in a wire' : m.hooks.some((h) => !m.gone[m.index[h.part.id]]) ? 'down' : 'torn out', amber);
    }
    if (motor) { const r = motor.ratings.find((k) => fullPower(motor.part, k.part)), left = r ? Math.max(0, r.part.for - r.spent) : 0; if (r && r.spent > 1) row('WEP LEFT', `${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}`, left < 30 ? red : white); row('ENGINE', `${motor.temp.toFixed(0)}°C  ${(m.shafts[0].omega * motor.part.gear * 9.549).toFixed(0)} rpm`, hot ? red : white); row('POWER', `${(motor.power / 745.7).toFixed(0)} hp`); }
    row('FUEL', `${m.stores.fuel?.toFixed(0)} kg`, m.stores.fuel < 25 ? red : white); y += 6;
    const kinds = new Map<string, number>(); for (const s of m.plan.stores) if (s.id !== 'fuel') kinds.set(s.label ?? s.id, (kinds.get(s.label ?? s.id) ?? 0) + m.stores[s.id]);
    for (const [k, n] of kinds) row(k.toUpperCase(), String(Math.floor(n)), n < 1 ? red : white);
    if (f.harm.length) { y += 6; for (const d of f.harm) row(d.what, d.state, d.bad ? red : amber); }
    if (f.limit) { y += 6; row('LIMIT', f.limit, amber); }
  }
  /** A quiet arrow beside the speed: up while energy is being won, down while it is bled away, longer the faster. Full length is 45 m of height a second, a hard turn. */
  private energy(x: number, y: number) {
    const e = this.gain, size = Math.min(1, Math.abs(e) / 45); if (Math.abs(e) < 1.5) return; const g = this.sg, way = e > 0 ? -1 : 1, long = 5 + 13 * size, tail = y - way * long / 2, tip = y + way * long / 2;
    g.lineCap = 'round'; g.lineJoin = 'round'; for (const [ink, wide] of [['rgba(12,18,24,.6)', 5], [e > 0 ? '#a9d6b0' : amber, 2]] as const) { g.strokeStyle = ink; g.lineWidth = wide; g.beginPath(); g.moveTo(x, tail); g.lineTo(x, tip); g.moveTo(x - 4, tip - way * 4); g.lineTo(x, tip); g.lineTo(x + 4, tip - way * 4); g.stroke(); }
  }
  /**
   * A bead on a short line: it rolls to the side the aircraft is sliding towards, as the ball of a slip gauge does, and that is the foot to press. While that is worth doing it turns amber and says which.
   * From one end to the other is 6 degrees of lean each way. Asking starts at 1.25 degrees and stops at 0.75: a Spitfire at full throttle with nobody on the rudder leans 1.5 to 2.
   */
  private slip(m: Machine, feet: [string, string] | null, x: number, y: number) {
    const g = this.g, now = performance.now(), dt = (now - this.beadAt) / 1000; this.beadAt = now; if (this.rides !== m || dt > 0.5) { this.rides = m; this.bead = m.lean; } else this.bead += (m.lean - this.bead) * (1 - Math.exp(-dt / 0.25));
    const lean = this.bead * 57.3, loose = Math.abs(m.load[1]) < 0.5, half = 48, at = x + Math.max(-1, Math.min(1, lean / 6)) * half; this.asks = !loose && Math.abs(lean) > (this.asks ? 0.75 : 1.25);
    const ask = this.asks && !!feet; g.lineCap = 'round'; g.globalAlpha = loose ? 0.45 : ask ? 1 : 0.8; // next to no weight on it: it says little
    for (const [ink, wide] of [['rgba(12,18,24,.6)', 5], [white, 1.5]] as const) { g.strokeStyle = ink; g.lineWidth = wide; g.beginPath(); g.moveTo(x - half, y); g.lineTo(x + half, y); for (const s of [-1, 1]) { g.moveTo(x + s * 8, y - 7); g.lineTo(x + s * 8, y + 7); } g.stroke(); }
    g.fillStyle = ask ? amber : white; g.strokeStyle = 'rgba(12,18,24,.75)'; g.lineWidth = 2; g.beginPath(); g.arc(at, y, 5.5, 0, 7); g.fill(); g.stroke();
    if (ask) this.text(feet![lean > 0 ? 1 : 0], x + Math.sign(lean) * (half + 22), y + 6, amber, 17, 'center'); g.globalAlpha = 1;
  }
  /** Plan view of the machine, straight from its parts: the frame first, then what is inside it. */
  private damage(m: Machine, cx: number, cy: number) {
    const g = this.g, s = 13, ink = (i: number, whole: string) => { const h = m.sound(i); return m.gone[i] ? 'rgba(20,24,28,.35)' : m.fires[i] > 0 ? '#ff3b1f' : h > 0.95 ? whole : h > 0.6 ? '#ffe08a' : h > 0.3 ? '#ff9f55' : red; };
    m.plan.parts.forEach((p, i) => {
      if (p.kind === 'foil' && Math.abs(p.up[2]) < 0.7) { g.fillStyle = ink(i, 'rgba(242,244,238,.55)'); g.fillRect(cx + (p.at[2] - Math.abs(p.half[2])) * s, cy - (p.at[0] + p.chord * 0.25) * s, Math.abs(p.half[2]) * 2 * s - 1, p.chord * s); }
    });
    m.plan.parts.forEach((p, i) => {
      if (p.kind === 'foil' || p.kind === 'contact' || p.kind === 'launcher' || !p.hp) return; const z = p.zone ?? p, [a, , c] = z.size ?? [0, 0, 0]; if (a * c < 0.03 || (m.sound(i) > 0.95 && !(p.kind === 'motor' || p.kind === 'rotor' || a * c > 0.4))) return;
      g.fillStyle = ink(i, 'rgba(200,208,205,.8)'); g.fillRect(cx + (z.at[2] - c / 2) * s, cy - (z.at[0] + a / 2) * s, Math.max(2, c * s), Math.max(2, a * s - 1));
    });
  }
}
