// node checks/page.mjs [page.html]   presses J for the debrief in the built page, in every state somebody may press it in, and sees who turns up to a fight. Needs Chrome.
import { chromium } from 'playwright-core';
import { resolve } from 'path';
import { pathToFileURL } from 'url';
const page = pathToFileURL(resolve(process.argv[2] ?? 'dist/fighterplanes.html')).href, path = process.env.CHROME;
const browser = await chromium.launch({ ...(path ? { executablePath: path } : { channel: 'chrome' }), args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); let bad = 0;
const say = (ok, t) => { console.log(`  ${ok ? 'ok ' : 'BAD'} ${t}`); if (!ok) bad++; }, look = (p) => p.evaluate(() => ['debrief', 'replay', 'menu'].filter((id) => !document.getElementById(id).hidden).join());
async function state(name, prepare, fly = true) {
  const p = await browser.newPage({ viewport: { width: 640, height: 360 } }), errors = []; p.on('pageerror', (e) => errors.push(e.message)); await p.goto(page); if (fly) { await p.click('#go'); await p.waitForTimeout(800); }
  await prepare(p); const press = async () => { await p.keyboard.press('KeyJ'); await p.waitForTimeout(250); return look(p); }, seen = [await press()];
  if (fly) { await p.click('text=Watch it again'); await p.waitForTimeout(250); seen.push(await look(p), await press()); } seen.push(await press());
  say(seen.join(' > ') === (fly ? 'debrief > replay > debrief > menu' : 'debrief > menu') && !errors.length, `${name}: ${seen.join(' > ')}${errors.length ? `, ${errors.join('; ')}` : ''}`); await p.close();
}
const wait = (ms) => (p) => p.waitForTimeout(ms);
await state('in flight', async () => {});
await state('shot down', async (p) => { await p.evaluate(() => { const m = game.me; m.lose(m.index.pilot, game.w); }); await wait(400)(p); });
await state('crashed', async (p) => { await p.evaluate(() => { const m = game.me; m.pos[1] = game.land.height(m.pos[0], m.pos[2]) + 20; m.vel[1] = -120; }); await wait(1500)(p); });
await state('passed out', (p) => p.evaluate(() => { game.me.body.asleep = 30; }));
await state('keys and trigger held', async (p) => { await p.keyboard.down('KeyS'); await p.keyboard.down('ControlLeft'); await p.mouse.down(); });
await state('paused with P', (p) => p.keyboard.press('KeyP'));
await state('paused with Esc', (p) => p.keyboard.press('Escape'));
await state('on the menu before any flight', async () => {}, false);
{ // only things that fly are met in the air, whichever aircraft is picked
  const p = await browser.newPage({ viewport: { width: 640, height: 360 } }); await p.goto(page);
  for (const own of ['spitfire', 'bf109', 'fw190', 'p47', 'a6m2']) {
    const met = await p.evaluate((own) => { game.pick(own, 'four'); return game.w.machines.map((m) => m.plan.name); }, own);
    say(met.length === 8 && !met.some((n) => /truck/i.test(n)), `four against four in the ${own}: ${[...new Set(met)].join(', ')}`);
  } await p.close();
}
{ // every situation starts and flies, in every aircraft, and the range offers its choices only where they mean something
  const p = await browser.newPage({ viewport: { width: 640, height: 360 } }), errors = []; p.on('pageerror', (e) => errors.push(e.message)); await p.goto(page);
  for (const s of ['duel', 'high', 'bounce', 'bounced', 'range', 'free', 'runway']) {
    const r = await p.evaluate((s) => ['spitfire', 'bf109', 'fw190', 'p47', 'a6m2', 'truck'].map((c) => { game.pick(c, s); for (let i = 0; i < 8; i++) game.frame(1 / 30); const l = game.w.machines.map((m) => `${m.pos[1].toFixed(0)}m`); game.pause(); return l.join('/') + (game.range ? '+range' : ''); }), s);
    say(!errors.length && r.every((k, i) => k.includes('+range') === (s === 'range' && i < 5)), `${s}: ${r.join(', ')}${errors.length ? ` ${errors.join('; ')}` : ''}`);
  }
  for (const s of ['deck', 'trap']) { // on the ship: standing on it, or flying towards it, and played back
    const r = await p.evaluate((s) => ['spitfire', 'bf109', 'fw190', 'p47', 'a6m2', 'truck'].map((c) => { game.pick(c, s); for (let i = 0; i < 30; i++) game.frame(1 / 30, 500); const h = game.ship.local(game.me.pos)[1] - 16.15; game.pause(); return `${game.w.machines.length} at ${h.toFixed(0)}m${game.me.hooks.length ? ' with a hook' : ''}`; }), s);
    say(!errors.length && r.every((k, i) => (s === 'deck' || i === 5) === / at [0-3]m/.test(k) && k.includes('hook') === (i < 5)), `${s}: ${r.join(', ')}${errors.length ? ` ${errors.join('; ')}` : ''}`);
  }
  await p.reload(); const shown = () => p.evaluate(() => !document.getElementById('from').hidden); const before = await shown(); await p.click('#scene button:has-text("Test range")'); const after = await shown();
  await p.selectOption('#fast', '700'); await p.selectOption('#high', '10000'); const got = await p.evaluate(() => [game.me.pos[1], game.me.mach, document.getElementById('fast').value]);
  say(!before && after && got[0] === 10000 && +got[2] < 700, `test range: choices shown, and 10,000 m starts at ${got[2]} km/h indicated`); await p.close();
}
{ // a made up controller: fly, take off, look, aim, fire, pause, and hand back to the keys
  const p = await browser.newPage({ viewport: { width: 640, height: 360 } }), errors = []; p.on('pageerror', (e) => errors.push(e.message));
  await p.addInitScript(() => { const pad = { id: 'DualSense (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 18 }, () => ({ pressed: false, value: 0 })), felt: 0, vibrationActuator: { playEffect: () => { pad.felt++; return Promise.resolve('complete'); }, reset: () => Promise.resolve('complete') } }; window.pad = pad; window.press = (i, on = true) => { pad.buttons[i] = { pressed: on, value: on ? 1 : 0 }; }; navigator.getGamepads = () => [pad]; });
  await p.goto(page + '#still'); const r = await p.evaluate(() => {
    const go = (secs) => { for (let i = 0; i < secs * 30; i++) { game.reach(); game.frame(1 / 30); } }, tap = (i) => { press(i); game.reach(); press(i, false); game.reach(); }, menu = () => !document.getElementById('menu').hidden, out = {}; game.view.draw = () => {}; // flying is what counts here, and drawing takes most of the time
    game.reach(); out.found = /Controller found/.test(document.getElementById('handed').textContent); tap(0); out.flies = !menu() && game.pad.on;
    pad.axes[1] = 0.85; go(1.5); out.pulls = game.me.load[1]; pad.axes[1] = 0; const fire = (n) => { const was = { ...game.me.stores }; press(n); go(0.3); press(n, false); go(0.1); return Object.keys(was).filter((k) => k !== 'fuel' && Math.floor(was[k]) - Math.floor(game.me.stores[k]) > 1); }; out.L1 = fire(4).join(); out.R1 = fire(5).join(); out.felt = pad.felt; 
    tap(11); go(1.5); const foe = game.w.machines[1], to = foe.pos.map((x, i) => x - game.me.pos[i]), l = Math.hypot(...to); out.watch = to.reduce((s, x, i) => s + x / l * game.chase.look[i], 0); press(2); go(0.5); out.zoom = game.chase.fov; press(2, false); go(0.5); out.still = !!game.chase.gaze; tap(11); go(0.1); out.ahead = !game.chase.gaze; pad.axes[2] = 0.95; go(1); const n = game.me.R; out.side = game.chase.look[0] * n[0] + game.chase.look[2] * n[6]; pad.axes[2] = 0; go(1.5); out.home = game.chase.look[0] * n[0] + game.chase.look[1] * n[3] + game.chase.look[2] * n[6];
    tap(14); go(0.5); pad.axes[2] = 0.6; go(1.2); { const n = game.me.R, l = game.chase.look; out.seat = [l[0] * n[0] + l[1] * n[3] + l[2] * n[6], l[0] * n[2] + l[1] * n[5] + l[2] * n[8]].map((v) => +v.toFixed(2)); } pad.axes[2] = 0; go(1.5); { const n = game.me.R, l = game.chase.look; out.seat.push(+(l[0] * n[0] + l[1] * n[3] + l[2] * n[6]).toFixed(2)); } tap(14); tap(14); go(0.5);
    press(7); go(0.4); out.rudder = game.me.inputs.yaw; press(7, false); tap(15); pad.axes[0] = 0.5; go(0.2); out.bare = game.me.inputs.roll; pad.axes[0] = 0; tap(15); go(0.3);
    tap(9); out.paused = menu(); out.list = document.getElementById('keys').textContent.includes('Right stick'); tap(9); out.on = !menu(); tap(8); out.debrief = !document.getElementById('debrief').hidden; tap(1); out.back = menu(); tap(9);
    pad.axes[1] = 1; go(0.1); dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyS' })); go(0.3); out.keys = !game.pad.on; dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyS' })); pad.axes[1] = 0; go(0.1);
    const track = game.diary.rec.flight.extra.pad; out.kept = track ? track.rows : 0;
    game.pick('p47', 'free'); out.p47 = [fire(4).join(), fire(5).join()];
    out.air = ['spitfire', 'bf109', 'fw190', 'p47', 'a6m2'].map((c) => { // throttle up, a little back when quick enough, wheels up; then a loop
      game.pick(c, 'runway'); const m = game.me, h0 = Math.atan2(m.R[6], m.R[0]); let way = 0, t = 0; press(3); for (; t < 70 && m.pos[1] - game.land.height(m.pos[0], m.pos[2]) < 40; t += 0.1) { pad.axes[1] = m.ias > 48 && m.R[3] < 0.15 ? 0.45 : 0; if (m.touching) way = Math.max(way, Math.abs(Math.atan2(m.R[6], m.R[0]) - h0) * 57.3); go(0.1); } press(3, false); press(0, false); pad.axes[1] = 0; const s = !m.gone.some((g) => g) && !game.downed(); tap(13); return [s, +t.toFixed(0), +way.toFixed(0), m.inputs.gear]; });
    out.ground = (() => { game.pick('spitfire', 'runway'); const m = game.me; press(3); go(5); const v = m.speed; press(3, false); press(0); pad.axes[1] = 1; go(9); press(3, false); press(0, false); pad.axes[1] = 0; return [v, m.speed, m.gone.some((g) => g)]; })(); out.deck = ['spitfire', 'bf109', 'fw190'].map((c) => { // off the carrier, and the hook worked from the touchpad
      game.pick(c, 'deck'); const m = game.me; press(3); let low = 99; for (let t = 0; t < 25; t += 0.1) { const past = game.ship.local(m.pos)[0] > 120; pad.axes[1] = past && m.R[3] < 0.14 ? 0.5 : 0; go(0.1); low = Math.min(low, m.pos[1]); } press(3, false); press(0, false); pad.axes[1] = 0; tap(17); return [!game.downed() && m.pos[1] > 25, +low.toFixed(0), m.inputs.arrester]; });
    game.pick('truck', 'free'); press(7); go(3); press(7, false); out.truck = game.me.speed; return out; });
  say(!errors.length && r.found && r.flies && r.list && r.pulls > 4 && r.L1 && r.R1 && r.L1 !== r.R1 && r.still && r.ahead && r.side < -0.4 && r.home > 0.97 && r.rudder > 0.3 && r.seat[1] > 0.7 && r.seat[2] > 0.9 && r.bare > 0.1 && r.p47[0] && r.p47[0] === r.p47[1] && r.felt > 0 && r.watch > 0.98 && r.zoom < 40 && r.paused && r.on && r.debrief && r.back && r.keys && r.kept > 90, `controller: ${JSON.stringify(r)}${errors.join('; ')}`);
  say(r.air.every(([whole, t, way, gear]) => whole && t < 69 && way < 12 && !gear) && r.ground[1] < r.ground[0] * 0.6 && !r.ground[2] && r.deck.every(([flies, , hook]) => flies && hook === 1) && r.truck > 3, `controller: takes off in all five (${r.air.map((a) => `${a[1]} s, ${a[2]} degrees off at most`).join('; ')}), and brakes from ${r.ground[0].toFixed(0)} to ${r.ground[1].toFixed(0)} m/s without damage; off the carrier: ${JSON.stringify(r.deck)}`); await p.close();
}
for (const radio of [false, true]) { // a made up PS5 controller that only shakes when spoken to directly, as in Chrome on Windows; by Bluetooth it then stops showing as an ordinary controller
  const p = await browser.newPage({ viewport: { width: 1280, height: 900 } }), errors = []; p.on('pageerror', (e) => errors.push(e.message));
  await p.addInitScript((radio) => {
    const pad = { id: 'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 18 }, () => ({ pressed: false, value: 0 })) }; navigator.getGamepads = () => [pad]; window.pad = pad; window.sent = [];
    const d = new EventTarget(); Object.assign(d, { opened: false, vendorId: 0x054c, productId: 0x0ce6, collections: [{ outputReports: [{ reportId: 2, items: [{ reportSize: 8, reportCount: 47 }] }, ...(radio ? [{ reportId: 0x31, items: [] }] : [])] }], open: async () => { d.opened = true; }, receiveFeatureReport: async () => { const v = new DataView(new ArrayBuffer(64)); v.setUint8(0, 0x20); v.setUint16(44, 0x0630, true); return v; }, sendReport: async (id, data) => { const at = id === 0x31 ? 2 : 0; sent.push([id, data.length, data[at + 3], data[at + 2]]); } });
    window.say31 = (...v) => { const e = new Event('inputreport'); Object.assign(e, { reportId: 0x31, data: new DataView(Uint8Array.from({ length: 77 }, (_, i) => v[i] ?? 0).buffer) }); d.dispatchEvent(e); };
    const hid = new EventTarget(); Object.assign(hid, { getDevices: async () => [], requestDevice: async () => [d] }); Object.defineProperty(navigator, 'hid', { value: hid });
  }, radio);
  await p.goto(page + '#still'); await p.evaluate(() => { game.reach(); game.view.draw = () => {}; }); const before = await p.textContent('#feel'); await p.click('#feel'); await p.waitForTimeout(6200); const after = await p.textContent('#feel');
  const r = await p.evaluate(async (radio) => { const wait = (ms) => new Promise((f) => setTimeout(f, ms)), test = sent.slice(), out = { ids: [...new Set(test.map((s) => s.slice(0, 2).join()))].join(' '), heavy: Math.max(...test.map((s) => s[2])), guns: test.filter((s) => !s[2] && s[3]).length, stops: test.at(-1).slice(2).join() };
    sent.length = 0; const go = async (secs, pull, full) => { for (let i = 0; i < secs * 30; i++) { if (radio) say31(1, 128, pull ? 255 : 128, 128, 128, 0, 0, 0, 8, 0, 0); else pad.axes[1] = pull ? 1 : 0; game.reach(); game.frame(1 / 30); await wait(5); } };
    if (radio) say31(1, 128, 128, 128, 128, 0, 0, 0, 8 | 32, 0, 0); else pad.buttons[0] = { pressed: true, value: 1 }; game.reach(); pad.buttons[0] = { pressed: false, value: 0 }; await go(0.5, false); out.on = game.pad.on; out.calm = sent.length; await go(1.5, true); out.stall = Math.max(0, ...sent.map((s) => s[2])); await wait(500); out.silent = sent.at(-1)?.slice(2).join(); return out; }, radio);
  say(!errors.length && before === 'Turn on vibration' && after === 'Test vibration' && r.ids === (radio ? '49,77' : '2,47') && r.heavy === 255 && r.guns > 0 && r.stops === '0,0' && r.on && !r.calm && r.stall > 150 && r.silent === '0,0', `vibration straight to a PS5 controller by ${radio ? 'Bluetooth' : 'cable'}: ${JSON.stringify(r)}${errors.join('; ')}`); await p.close();
}
await browser.close(); process.exit(bad ? 1 : 0);
