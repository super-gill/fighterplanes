/** Everything drawn flat on top: figures top left, aim circle, nose cross, name tags, damage. */
import type { Machine } from '../sim/machine';
import type { V3 } from '../sim/math';
import type { View } from '../render/view';
import { nose } from '../pilot/instructor';

export interface Tag { m: Machine; friend: boolean; name: string }
export interface Frame { me: Machine; eye: V3; aim: V3 | null; stick: [number, number] | null; tags: Tag[]; notes: string[]; flaps: string; miles: boolean; banner?: [string, string]; status: string; ground: number }
const amber = '#ffcf6b', white = '#f2f4ee', red = '#ff6a55';
export class Hud {
  private g: CanvasRenderingContext2D; private w = 0; private h = 0;
  constructor(readonly canvas: HTMLCanvasElement) { this.g = canvas.getContext('2d')!; }
  size(w: number, h: number, ratio: number) { this.canvas.width = w * ratio; this.canvas.height = h * ratio; this.g.setTransform(ratio, 0, 0, ratio, 0, 0); this.w = w; this.h = h; }
  clear() { this.g.clearRect(0, 0, this.w, this.h); }
  private text(s: string, x: number, y: number, c = white, size = 15, align: CanvasTextAlign = 'left') { const g = this.g; g.font = `600 ${size}px "Segoe UI", system-ui, sans-serif`; g.textAlign = align; g.lineJoin = 'round'; g.lineWidth = 3; g.strokeStyle = 'rgba(12,18,24,.65)'; g.strokeText(s, x, y); g.fillStyle = c; g.fillText(s, x, y); }

  draw(f: Frame, v: View) {
    const g = this.g, m = f.me, W = this.w, H = this.h; this.clear(); const flyer = m.foils.length > 0;
    const kmh = m.ias * 3.6, spd = f.miles ? `${(kmh / 1.609).toFixed(0)} mph` : `${kmh.toFixed(0)} km/h`, alt = f.miles ? `${(m.pos[1] * 3.281).toFixed(0)} ft` : `${m.pos[1].toFixed(0)} m`, climb = f.miles ? `${(m.vel[1] * 196.85).toFixed(0)} ft/min` : `${m.vel[1].toFixed(1)} m/s`;
    const thr = m.inputs.throttle, motor = m.motors[0], hot = motor && motor.temp > motor.part.heat.limit - 3; let y = 34; const x = 24, col = 92;
    const row = (a: string, b: string, c = white) => { this.text(a, x, y, '#c4cfd2', 14); this.text(b, x + col, y, c, 16); y += 22; };
    row('THROTTLE', thr > 1.005 ? 'WEP' : `${Math.round(thr * 100)}%`, thr > 1.005 ? amber : white); row('SPEED', spd, flyer && m.ias < 45 && !m.touching ? red : white);
    if (flyer) {
      row('ALTITUDE', alt); row('CLIMB', climb); row('G', m.load[1].toFixed(1), Math.abs(m.load[1]) > 7 ? red : white); if (m.speed > 12) row('AOA', `${(m.alpha * 57.3).toFixed(0)}°`, m.alpha > 0.2 ? red : white);
      row('FLAPS', f.flaps); const gear = m.actuator('gear'); if (gear > 0.01) row('GEAR', gear > 0.98 ? 'down' : 'moving', amber);
    }
    if (motor) { row('ENGINE', `${motor.temp.toFixed(0)}°C  ${(m.shafts[0].omega * motor.part.gear * 9.549).toFixed(0)} rpm`, hot ? red : white); row('POWER', `${(motor.power / 745.7).toFixed(0)} hp`); }
    row('FUEL', `${m.stores.fuel?.toFixed(0)} kg`, m.stores.fuel < 25 ? red : white); y += 6;
    for (const s of m.plan.stores) if (s.id !== 'fuel') { row(s.id.toUpperCase(), String(Math.floor(m.stores[s.id])), m.stores[s.id] < 1 ? red : white); }
    if (f.status) this.text(f.status, W / 2, H - 28, amber, 15, 'center');
    f.notes.forEach((n, i) => this.text(n, W - 24, 34 + i * 22, white, 14, 'right'));
    // tags
    for (const t of f.tags) {
      const d = Math.hypot(t.m.pos[0] - m.pos[0], t.m.pos[1] - m.pos[1], t.m.pos[2] - m.pos[2]); if (d > 12000) continue; const p = v.project([t.m.pos[0], t.m.pos[1] + 4, t.m.pos[2]], f.eye, W, H), c = t.friend ? '#9cc8ff' : red;
      if (p && p[0] > 0 && p[0] < W && p[1] > 0 && p[1] < H) { g.globalAlpha = d > 6000 ? 0.6 : 1; this.text(d < 4000 ? `${t.name}  ${(d / 1000).toFixed(2)}` : (d / 1000).toFixed(1), p[0], p[1] - 14, c, 12, 'center'); g.fillStyle = c; g.beginPath(); g.moveTo(p[0] - 5, p[1] - 10); g.lineTo(p[0] + 5, p[1] - 10); g.lineTo(p[0], p[1] - 4); g.fill(); g.globalAlpha = 1; }
      else if (!t.friend && d < 3000) { // off screen: a small arrow at the edge
        const q = v.camera.matrixWorldInverse.elements, a = t.m.pos[0] - f.eye[0], b = t.m.pos[1] - f.eye[1], e = t.m.pos[2] - f.eye[2], sx = q[0] * a + q[4] * b + q[8] * e, sy = q[1] * a + q[5] * b + q[9] * e, an = Math.atan2(-sy, sx), r = Math.min(W, H) * 0.42; g.save(); g.translate(W / 2 + Math.cos(an) * r, H / 2 + Math.sin(an) * r); g.rotate(an); g.fillStyle = red; g.globalAlpha = 0.8; g.beginPath(); g.moveTo(10, 0); g.lineTo(-5, 6); g.lineTo(-5, -6); g.fill(); g.restore();
      }
    }
    if (flyer && !m.brainless) {
      // nose cross
      const n = nose(m), p = v.project([m.pos[0] + n[0] * 900, m.pos[1] + n[1] * 900, m.pos[2] + n[2] * 900], f.eye, W, H);
      if (p) { g.lineWidth = 4; for (const c of ['rgba(12,18,24,.5)', white]) { g.strokeStyle = c; g.beginPath(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { g.moveTo(p[0] + a * 4, p[1] + b * 4); g.lineTo(p[0] + a * 13, p[1] + b * 13); } g.stroke(); g.lineWidth = 2; } }
    }
    if (f.aim) { const p = v.project([f.eye[0] + f.aim[0] * 900, f.eye[1] + f.aim[1] * 900, f.eye[2] + f.aim[2] * 900], f.eye, W, H); if (p) { g.lineWidth = 4; for (const c of ['rgba(12,18,24,.5)', white]) { g.strokeStyle = c; g.beginPath(); g.arc(p[0], p[1], 15, 0, 7); g.stroke(); g.lineWidth = 2; } } }
    if (f.stick) { const cx = W / 2, cy = H - 110; g.strokeStyle = 'rgba(242,244,238,.6)'; g.lineWidth = 1.5; g.strokeRect(cx - 40, cy - 40, 80, 80); g.fillStyle = amber; g.beginPath(); g.arc(cx + f.stick[0] * 40, cy + f.stick[1] * 40, 5, 0, 7); g.fill(); }
    if (flyer) this.damage(m, W - 104, H - 100);
    if (f.banner) { this.text(f.banner[0], W / 2, H * 0.24, white, 32, 'center'); this.text(f.banner[1], W / 2, H * 0.24 + 32, amber, 17, 'center'); }
  }
  /** Plan view of the machine, straight from its parts. */
  private damage(m: Machine, cx: number, cy: number) {
    const g = this.g, s = 13, ink = (i: number) => { const h = m.gone[i] ? 0 : m.plan.parts[i].hp ? m.hp[i] / m.plan.parts[i].hp! : 1; return h <= 0 ? 'rgba(20,24,28,.35)' : h > 0.95 ? 'rgba(242,244,238,.55)' : h > 0.6 ? '#ffe08a' : h > 0.3 ? '#ff9f55' : red; };
    m.plan.parts.forEach((p, i) => {
      g.fillStyle = ink(i);
      if (p.kind === 'foil' && Math.abs(p.up[2]) < 0.7) g.fillRect(cx + (p.at[2] - Math.abs(p.half[2])) * s, cy - (p.at[0] + p.chord * 0.25) * s, Math.abs(p.half[2]) * 2 * s - 1, p.chord * s);
      else if ((p.kind === 'lump' || p.kind === 'motor' || p.kind === 'rotor') && p.hp && p.size && p.id !== 'radiators') g.fillRect(cx - p.size[2] / 2 * s, cy - (p.at[0] + p.size[0] / 2) * s, p.size[2] * s, p.size[0] * s - 1);
    });
  }
}
