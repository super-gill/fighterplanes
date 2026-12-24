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
  for (const own of ['spitfire', 'bf109', 'fw190', 'p47']) {
    const met = await p.evaluate((own) => { game.pick(own, 'four'); return game.w.machines.map((m) => m.plan.name); }, own);
    say(met.length === 8 && !met.some((n) => /truck/i.test(n)), `four against four in the ${own}: ${[...new Set(met)].join(', ')}`);
  } await p.close();
}
await browser.close(); process.exit(bad ? 1 : 0);
