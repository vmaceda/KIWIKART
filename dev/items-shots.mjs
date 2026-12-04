// Headless check of item visuals: autopilot the player, give items, screenshot. Audio muted.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const url = process.argv[2] ?? 'http://localhost:5173/';
const out = process.argv[3] ?? 'dev/shots';
const b = await chromium.launch({ args: ['--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
p.on('pageerror', (e) => errors.push(String(e)));
await p.goto(url);
await p.waitForTimeout(2000);
const build = await p.evaluate(() => document.querySelector('.build-label')?.textContent ?? 'build');
const tag = build.replace(/\s+/g, '-');
await p.evaluate(() => window.__kk.raceCode ? 0 : 0);
const tap = async (text) => { const el = p.getByRole('button', { name: text }).first(); const box = await el.boundingBox(); await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await p.mouse.down(); await p.mouse.up(); await p.waitForTimeout(300); };
await tap('Quick Race');
await tap('Next');
await tap('Start!');
await p.waitForTimeout(3000);
await p.waitForTimeout(9000); // intro + countdown
// Park the player 12 m before the first chilly-bin row and look.
await p.evaluate(() => { const s = window.__kk.session; const f = s.track.features.find((f) => f.type === 'itemRow'); s.debugPlace(f.s - 12, 0); });
await p.waitForTimeout(600);
await p.screenshot({ path: `${out}/${tag}-bins.png` });
await p.evaluate(() => { const s = window.__kk.session; const f = s.track.features.find((f) => f.type === 'kiwiLine'); s.debugPlace(f.s - 10, f.data[0]); });
await p.waitForTimeout(600);
await p.screenshot({ path: `${out}/${tag}-kiwifruit.png` });
for (const id of ['kereru', 'gumboot', 'pavSplat', 'no8Wire', 'flatWhite']) {
  await p.evaluate((id) => { const s = window.__kk.session; s.debugPlace(s.track.grid[0].s + 30, 0); s.extras.items.give(s.sim.player, id); }, id);
  await p.waitForTimeout(500);
  await p.screenshot({ path: `${out}/${tag}-item-${id}-held.png` });
  await p.evaluate(() => { const s = window.__kk.session; s.extras.items.fire(s.sim.player, 0); });
  await p.waitForTimeout(150);
  await p.screenshot({ path: `${out}/${tag}-item-${id}-used.png` });
}
const info = await p.evaluate(() => { const a = window.__kk; const s = a.session; return { calls: a.gfx.renderer.info.render.calls, tris: a.gfx.renderer.info.render.triangles, used: s.extras.items.used, hits: s.sim.karts.map((k) => k.hits), kiwi: s.sim.karts.map((k) => k.st.kiwifruit), t: s.sim.time }; });
console.log(JSON.stringify(info));
console.log('errors:', errors.slice(0, 10));
await b.close();
