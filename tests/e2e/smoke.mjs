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

const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], {
  stdio: 'pipe',
  detached: process.platform !== 'win32',
  shell: process.platform === 'win32',
});
const stop = () => {
  try {
    if (process.platform === 'win32') {
      spawn('taskkill', ['/PID', String(server.pid), '/T', '/F'], { stdio: 'ignore' });
    } else {
      process.kill(-server.pid);
    }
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
  { name: 'desktop', touch: false, opts: { viewport: { width: 1280, height: 720 } } },
  {
    name: 'tablet',
    touch: true,
    opts: { viewport: { width: 1024, height: 768 }, hasTouch: true, isMobile: true },
  },
  {
    name: 'phone-landscape',
    touch: true,
    opts: { ...devices['iPhone 13 landscape'], defaultBrowserType: undefined },
  },
  {
    name: 'phone-portrait',
    touch: true,
    opts: { ...devices['Pixel 7'], defaultBrowserType: undefined },
  },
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
    await p.evaluate(() => window.__kk.audio.menuMusic());
    const musicState = await p.evaluate(() => ({
      url: window.__kk.audio.music.currentUrl,
      overflow: document.documentElement.scrollWidth > window.innerWidth,
      btnHeight: document.querySelector('button')?.getBoundingClientRect().height ?? 0,
    }));
    if (musicState.url !== 'audio/Openning.mp3') errors.push(`expected Openning.mp3 on title, got ${musicState.url}`);
    if (musicState.overflow) errors.push('horizontal overflow on title screen');
    if (musicState.btnHeight < 36) errors.push(`tap target too small: ${musicState.btnHeight}px`);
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
      const touchVis = window.getComputedStyle(document.querySelector('.touch-controls')).display !== 'none';
      return {
        dist: k.dist,
        nan: !Number.isFinite(k.st.x + k.st.z + k.st.speed),
        raceTrack: window.__kk.audio.music.currentUrl,
        touchVis,
      };
    });
    if (s.nan) errors.push('player state is NaN');
    if (s.dist < 50) errors.push(`player only moved ${s.dist.toFixed(1)} m in 15 s`);
    if (s.raceTrack !== 'audio/Race_Track_1.mp3' && s.raceTrack !== 'audio/Race_Track_2.mp3') {
      errors.push(`expected random race track, got ${s.raceTrack}`);
    }
    if (vp.touch !== s.touchVis) {
      errors.push(`expected touch controls visible=${vp.touch}, got ${s.touchVis}`);
    }
    if (vp.name === 'desktop') {
      // Verify gamepad input polling works end-to-end on PC.
      const padRead = await p.evaluate(() => {
        const orig = navigator.getGamepads;
        navigator.getGamepads = () => [
          {
            connected: true,
            mapping: 'standard',
            axes: [-0.8, 0, 0, 0],
            buttons: Array.from({ length: 16 }, (_, i) => ({
              pressed: i === 0,
              touched: i === 0,
              value: i === 0 ? 1 : 0,
            })),
          },
        ];
        const inp = window.__kk.input.read();
        navigator.getGamepads = orig;
        return { throttle: inp.throttle, steer: inp.steer, analog: inp.analog };
      });
      if (padRead.throttle !== 1 || padRead.steer <= 0.5 || !padRead.analog) {
        errors.push(`gamepad input failed: ${JSON.stringify(padRead)}`);
      }
    }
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
