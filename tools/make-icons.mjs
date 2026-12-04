// Draws the app icons in code (headless Chromium canvas) and writes PNGs to public/icons/.
// A round brown kiwi in a green circle with a chequered strip. No external art.
import { createRequire } from 'node:module';
import { writeFileSync, mkdirSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const b = await chromium.launch();
const p = await b.newPage();
mkdirSync('public/icons', { recursive: true });
for (const [name, size, maskable] of [
  ['icon-192', 192, false],
  ['icon-512', 512, false],
  ['icon-maskable-512', 512, true],
]) {
  const data = await p.evaluate(
    ([size, maskable]) => {
      const c = document.createElement('canvas');
      c.width = c.height = size;
      const x = c.getContext('2d');
      x.scale(size / 512, size / 512);
      if (maskable) {
        x.fillStyle = '#2e7d32';
        x.fillRect(0, 0, 512, 512);
      }
      x.save();
      if (maskable) {
        x.translate(256, 256);
        x.scale(0.78, 0.78);
        x.translate(-256, -256);
      }
      x.fillStyle = '#9fd5f0';
      x.beginPath();
      x.arc(256, 256, 248, 0, Math.PI * 2);
      x.fill();
      x.fillStyle = '#5aa83b';
      x.beginPath();
      x.arc(256, 256, 248, 0.05 * Math.PI, 0.95 * Math.PI);
      x.fill();
      // Chequered strip.
      for (let i = 0; i < 12; i++)
        for (let j = 0; j < 2; j++) {
          x.fillStyle = (i + j) % 2 ? '#222' : '#fff';
          x.fillRect(64 + i * 32, 360 + j * 22, 32, 22);
        }
      // Kiwi: body, head, long beak, legs.
      x.fillStyle = '#8d6e4a';
      x.strokeStyle = '#2a2238';
      x.lineWidth = 12;
      x.beginPath();
      x.ellipse(236, 250, 120, 100, -0.15, 0, Math.PI * 2);
      x.fill();
      x.stroke();
      x.beginPath();
      x.arc(336, 190, 50, 0, Math.PI * 2);
      x.fill();
      x.stroke();
      x.fillStyle = '#e6c27a';
      x.beginPath();
      x.moveTo(372, 182);
      x.lineTo(448, 224);
      x.lineTo(368, 206);
      x.closePath();
      x.fill();
      x.stroke();
      x.fillStyle = '#2a2238';
      x.beginPath();
      x.arc(344, 180, 9, 0, Math.PI * 2);
      x.fill();
      x.strokeStyle = '#e6a23c';
      x.lineWidth = 14;
      for (const lx of [210, 262]) {
        x.beginPath();
        x.moveTo(lx, 340);
        x.lineTo(lx, 372);
        x.lineTo(lx + 22, 378);
        x.stroke();
      }
      x.restore();
      return c.toDataURL('image/png').split(',')[1];
    },
    [size, maskable],
  );
  writeFileSync(`public/icons/${name}.png`, Buffer.from(data, 'base64'));
}
await b.close();
console.log('icons written');
