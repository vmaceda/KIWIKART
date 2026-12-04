/**
 * npm run tracks:gallery -- --biome farm --count 60 [--out dev/gallery/farm.html]
 * Writes an HTML contact sheet of top-down track maps with metrics.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { BIOMES, type BiomeId } from '../src/biomes/registry';
import { LENGTH_ORDER } from '../src/config/classes';
import { Rng } from '../src/core/rng';
import { generateTrack } from '../src/track/generator';
import { makeSeedCode } from '../src/track/seedCode';
import { SIGNATURE_NAMES } from '../src/track/features';
import type { TrackData } from '../src/track/types';

const args = process.argv.slice(2);
const arg = (name: string, def: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : def;
};
const biome = arg('biome', 'farm') as BiomeId;
const count = Number(arg('count', '60'));
const out = arg('out', `dev/gallery/${biome}.html`);
const rng = new Rng(arg('salt', 'gallery'));

const FEATURE_COLOURS: Record<string, string> = {
  itemRow: '#1e88e5',
  boostPad: '#ff9800',
  jump: '#e53935',
  sheepCrossing: '#ffffff',
  cattleStop: '#795548',
  oneLaneBridge: '#8e24aa',
  kiwiLine: '#7cb342',
  bridge: '#000000',
  tractor: '#f4511e',
};

function svg(t: TrackData): string {
  let minX = Infinity,
    maxX = -Infinity,
    minZ = Infinity,
    maxZ = -Infinity;
  for (let i = 0; i < t.n; i++) {
    minX = Math.min(minX, t.px[i]);
    maxX = Math.max(maxX, t.px[i]);
    minZ = Math.min(minZ, t.pz[i]);
    maxZ = Math.max(maxZ, t.pz[i]);
  }
  const pad = 20;
  const w = maxX - minX + pad * 2;
  const h = maxZ - minZ + pad * 2;
  const P = (i: number, lat: number) => {
    const nx = t.tz[i];
    const nz = -t.tx[i];
    return `${(t.px[i] + nx * lat - minX + pad).toFixed(1)},${(t.pz[i] + nz * lat - minZ + pad).toFixed(1)}`;
  };
  const path = (lat: (i: number) => number) => {
    const pts: string[] = [];
    for (let i = 0; i < t.n; i += 2) pts.push(P(i, lat(i)));
    return pts.join(' ');
  };
  const yMin = Math.min(...t.py);
  const yMax = Math.max(...t.py);
  let road = '';
  // Road coloured by elevation in segments.
  for (let i = 0; i < t.n; i += 6) {
    const j = Math.min(t.n, i + 7) % t.n;
    const e = (t.py[i] - yMin) / Math.max(1, yMax - yMin);
    const c = `hsl(${120 - e * 90},45%,${40 + e * 15}%)`;
    road += `<line x1="${P(i, 0).split(',')[0]}" y1="${P(i, 0).split(',')[1]}" x2="${P(j, 0).split(',')[0]}" y2="${P(j, 0).split(',')[1]}" stroke="${c}" stroke-width="${(t.wL[i] + t.wR[i]).toFixed(1)}" stroke-linecap="round"/>`;
  }
  let feats = '';
  for (const f of t.features) {
    const [x, y] = P(f.s % t.n, f.lateral).split(',');
    feats += `<circle cx="${x}" cy="${y}" r="5" fill="${FEATURE_COLOURS[f.type] ?? '#000'}" stroke="#000" stroke-width="1"><title>${f.type}</title></circle>`;
  }
  for (const l of t.landmarks)
    feats += `<rect x="${(l.x - minX + pad - l.radius).toFixed(1)}" y="${(l.z - minZ + pad - l.radius).toFixed(1)}" width="${(l.radius * 2).toFixed(1)}" height="${(l.radius * 2).toFixed(1)}" fill="#c62828" opacity="0.6"><title>${l.kind}</title></rect>`;
  const [sx, sy] = P(0, 0).split(',');
  return `<svg viewBox="0 0 ${w.toFixed(0)} ${h.toFixed(0)}" width="300" height="300">
  <polyline points="${path((i) => t.bL[i])}" fill="none" stroke="#8d6e63" stroke-width="1.5"/>
  <polyline points="${path((i) => -t.bR[i])}" fill="none" stroke="#8d6e63" stroke-width="1.5"/>
  ${road}
  <polyline points="${path((i) => t.lineOffset[i])}" fill="none" stroke="#fff" stroke-width="1" stroke-dasharray="3 3" opacity="0.8"/>
  ${feats}
  <circle cx="${sx}" cy="${sy}" r="7" fill="#ffeb3b" stroke="#000"/>
</svg>`;
}

const cards: string[] = [];
for (let i = 0; i < count; i++) {
  const code = makeSeedCode(biome, LENGTH_ORDER[i % 3], () => rng.next());
  const t0 = performance.now();
  const { track: t } = generateTrack(code);
  const ms = performance.now() - t0;
  const m = t.meta;
  cards.push(`<div class="card">${svg(t)}<div class="meta"><b>${m.name}</b><br>${t.seedCode} · ${m.family}${m.fallback ? ' (fallback)' : ''}<br>
  ${t.length.toFixed(0)} m · min R ${m.minRadius.toFixed(1)} m · IQ ${m.iq.toFixed(2)}<br>
  Signature: ${SIGNATURE_NAMES[m.signature]} · elev ${m.elevRange.toFixed(1)} m · diff ${m.difficulty} · ${ms.toFixed(0)} ms</div></div>`);
}
const html = `<!doctype html><meta charset="utf-8"><title>${BIOMES[biome].name} track gallery</title>
<style>body{font:13px system-ui;background:#eef3e8;margin:16px}.grid{display:flex;flex-wrap:wrap;gap:12px}.card{background:#fff;border-radius:10px;padding:8px;width:300px;box-shadow:0 1px 3px #0002}.meta{margin-top:4px;line-height:1.4}</style>
<h1>${BIOMES[biome].name}: ${count} generated tracks</h1>
<p>Road colour = elevation (green low, yellow high). Dashed white = racing line. Yellow dot = start line. Blue = chilly bin rows, orange = boost pads, red = jump, purple = one-lane bridge, white = sheep crossing, brown = cattle stop, green = kiwifruit, red squares = landmarks.</p>
<div class="grid">${cards.join('\n')}</div>`;
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, html);
console.log(`Wrote ${out}`);
