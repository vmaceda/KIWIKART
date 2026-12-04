// Playwright smoke test: boots the production build, walks the menus, starts a Quick Race, plays 15 s,
// and fails on any console error. Desktop, phone landscape and phone portrait. Audio muted.
// Usage: npm run build && npm run test:e2e   (starts `vite preview` itself)
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
const { chromium, devices } = createRequire(import.meta.url)('playwright');

const PORT = 4179;
const URL = `http://localhost:${PORT}/`;
const OUT = 'dev/shots';
mkdirSync(OUT, { recursive: true });

const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', detached: true });
const stop = () => {
  try {
    process.kill(-server.pid);
  } catch {
    /* already gone */
  }
};
server.stderr.on('data', (d) => process.stderr.write(d));
await new Promise((resolve, reject) => {
  const t = setTimeout(() => reject(new Error('preview server did not start')), 20000);
  server.stdout.on('data', (d) => {
    if (String(d).includes(String(PORT))) {
      clearTimeout(t);
      resolve();
    }
  });
});

const VIEWPORTS = [
  { name: 'desktop', opts: { viewport: { width: 1280, height: 720 } } },
  { name: 'phone-landscape', opts: { ...devices['iPhone 13 landscape'], defaultBrowserType: undefined } },
  { name: 'phone-portrait', opts: { ...devices['Pixel 7'], defaultBrowserType: undefined } },
];

const browser = await chromium.launch({
  args: ['--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
let failed = 0;
for (const vp of VIEWPORTS) {
  const ctx = await browser.newContext(vp.opts);
  const p = await ctx.newPage();
  const errors = [];
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  p.on('pageerror', (e) => errors.push(String(e)));
  const step = async (label, fn) => {
    try {
      await fn();
    } catch (e) {
      errors.push(`${label}: ${e.message}`);
    }
  };
  let tag = 'build';
  await step('boot', async () => {
    await p.goto(URL);
    await p.getByRole('button', { name: 'Quick Race' }).first().waitFor({ timeout: 15000 });
    tag = (await p.locator('.build-label').textContent()).trim().replace(/\s+/g, '-');
    await p.screenshot({ path: `${OUT}/${tag}-${vp.name}-title.png` });
  });
  const tap = (name) => p.getByRole('button', { name }).first().click({ timeout: 10000 });
  await step('driver', async () => {
    await tap('Quick Race');
    await p.screenshot({ path: `${OUT}/${tag}-${vp.name}-driver.png` });
  });
  await step('setup', async () => {
    await tap('Next');
    await p.screenshot({ path: `${OUT}/${tag}-${vp.name}-setup.png` });
  });
  await step('start', async () => {
    await tap('Start!');
    await p.waitForFunction(() => window.__kk?.session?.sim, null, { timeout: 30000 });
  });
  await step('play', async () => {
    // Wait for the intro and countdown, then hold accelerate for 15 s of race time.
    await p.waitForFunction(() => window.__kk.session.sim.phase === 'racing', null, {
      timeout: 30000,
      polling: 250,
    });
    await p.keyboard.down('ArrowUp');
    await p.waitForFunction(() => window.__kk.session.sim.time >= 15, null, {
      timeout: 120000,
      polling: 500,
    });
    await p.screenshot({ path: `${OUT}/${tag}-${vp.name}-race.png` });
    await p.keyboard.up('ArrowUp');
    const s = await p.evaluate(() => {
      const k = window.__kk.session.sim.player;
      return { dist: k.dist, nan: !Number.isFinite(k.st.x + k.st.z + k.st.speed) };
    });
    if (s.nan) errors.push('player state is NaN');
    if (s.dist < 50) errors.push(`player only moved ${s.dist.toFixed(1)} m in 15 s`);
  });
  await step('pause', async () => {
    await p.keyboard.press('Escape');
    await p
      .getByRole('button', { name: /Resume|Keep going/i })
      .first()
      .waitFor({ timeout: 5000 });
    await p.screenshot({ path: `${OUT}/${tag}-${vp.name}-pause.png` });
  });
  if (vp.name === 'desktop') {
    await step('service worker', async () => {
      const ok = await p.evaluate(() =>
        Promise.race([
          navigator.serviceWorker.ready.then(() => true),
          new Promise((r) => setTimeout(() => r(false), 8000)),
        ]),
      );
      if (!ok) errors.push('service worker did not become ready');
    });
  }
  console.log(
    `${vp.name}: ${errors.length ? 'FAIL' : 'ok'}${errors.length ? `\n  ${errors.slice(0, 8).join('\n  ')}` : ''}`,
  );
  if (errors.length) failed++;
  await ctx.close();
}
await browser.close();
stop();
process.exit(failed ? 1 : 0);
