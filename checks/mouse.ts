/**
 * The browser's false mouse movements are thrown away, and nothing the player does is. checks/mouse/recorded.json is a real mouse, from a flight
 * Jason saved on 2026-12-24 (Windows, window 1738 by 831): stretches of seconds, across, down, each starting as the cursor is put back in the middle.
 */
import { readFileSync } from 'fs';
import { Mouse } from '../src/game/mouse';
import { Chase } from '../src/game/chase';
import { dot, clamp } from '../src/sim/math';
type Moves = [number, number, number][]; const W = 1738, H = 831, deg = 57.2958; let bad = 0; const say = (ok: boolean, t: string) => { console.log(`  ${ok ? 'ok ' : 'BAD'} ${t}`); if (!ok) bad++; };
const recorded: Moves[] = JSON.parse(readFileSync(process.env.MOUSE ?? 'checks/mouse/recorded.json', 'utf8')), sift = (m: Moves, w = W, h = H) => { const mouse = new Mouse(); return m.filter(([t, x, y]) => mouse.real(t, x, y, w, h)); };
const total = recorded.flat().length, left = recorded.map((m) => sift(m)), gone = recorded.flatMap((m, i) => m.filter((e) => !left[i].includes(e))), leaps = recorded.flat().filter((e) => Math.hypot(e[1], e[2]) > 300);
say(gone.length === leaps.length && leaps.length === 10 && leaps.every((e) => gone.includes(e)), `Jason's mouse: ${gone.length} of ${total} movements thrown away, and they are the ${leaps.length} false ones; fastest real one kept ${Math.max(...left.flat().map((e) => Math.hypot(e[1], e[2]))).toFixed(0)}`);
/** the most the view turns in one picture, sixty a second */
const swing = (moves: Moves[]) => Math.max(...moves.map((m) => { const c = new Chase(); c.reset([1, 0, 0]); let i = 0, most = 0; for (let t = m[0][0]; t < m[m.length - 1][0]; t += 1 / 60) { while (i < m.length && m[i][0] <= t) { c.mouse(m[i][1], m[i][2], 1); i++; } const l = c.look; c.step(1 / 60, false); most = Math.max(most, Math.acos(clamp(dot(l, c.look), -1, 1)) * deg); } return most; }));
const was = swing(recorded), is = swing(left); say(is < 15 && is < was / 2, `the view turns by ${is.toFixed(0)} degrees in a picture at most, ${was.toFixed(0)} with the false ones let through`);
// a made up mouse in windows of several sizes, put back as the browser does it: every false one goes. This hand is far wilder than a real one,
// flicking 13,000 pixels a second through late frames, where two real movements in a row can be alike by chance, so one in five thousand may be lost
let seed = 5; const any = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
for (const [w, h] of [[1738, 831], [3840, 2160], [1100, 700]]) {
  let missed = 0, lost = 0, made = 0, n = 0, most = 0; const mouse = new Mouse(); let t = 0, x = 0, y = 0, vx = 0, vy = 0, to = [0, 0];
  for (let i = 0; i < 60000; i++) {
    if (any() < 0.03) { const s = any() < 0.3 ? 220 : 40; to = any() < 0.3 ? [0, 0] : [(any() - 0.5) * 2 * s, (any() - 0.5) * 2 * s]; }
    const late = any() < 0.01 ? 2 + Math.floor(any() * 6) : 1; let dx = 0, dy = 0; for (let k = 0; k < late; k++) { vx += (to[0] - vx) * 0.35; vy += (to[1] - vy) * 0.35; dx += Math.round(vx); dy += Math.round(vy); } t += late / 60; if (!dx && !dy) continue;
    n++; most = Math.max(most, Math.hypot(dx, dy)); if (!mouse.real(t, dx, dy, w, h)) lost++; x += dx; y += dy;
    if (Math.abs(x) > w * 0.388 || Math.abs(y) > h * 0.457) { const wrong = any() < 0.2, twice = any() < 0.5, before = any() < 0.5; if (wrong && before) { made++; if (mouse.real(t, x, y, w, h)) missed++; } mouse.real(t, 0, 0, w, h); if (wrong && (!before || twice)) { made++; if (mouse.real(t, x, y, w, h)) missed++; mouse.real(t, 0, 0, w, h); } x = y = 0; }
  }
  say(!missed && lost < n * 2e-4, `window ${w} by ${h}: ${missed} of ${made} false ones let through, ${lost} of ${n} real ones lost, the biggest real one ${most.toFixed(0)}`);
}
process.exit(bad ? 1 : 0);
