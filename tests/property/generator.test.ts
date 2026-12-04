import { describe, expect, it } from 'vitest';
import { LENGTHS, LENGTH_ORDER } from '../../src/config/classes';
import { TRACK } from '../../src/config/track';
import { Rng } from '../../src/core/rng';
import { generateTrack, transferables } from '../../src/track/generator';
import { makeSeedCode } from '../../src/track/seedCode';
import { sampleGrid } from '../../src/track/validate';
import { footprintClear } from '../../src/track/placement';

const COUNT = Number(process.env.PROP_SEEDS ?? 120);
const rng = new Rng('property');
const codes = Array.from({ length: COUNT }, (_, i) =>
  makeSeedCode('farm', LENGTH_ORDER[i % 3], () => rng.next()),
);

function bytes(t: ReturnType<typeof generateTrack>['track']): string {
  const arrays = transferables(t).map((b) => Array.from(new Uint8Array(b)).join(','));
  return (
    JSON.stringify({
      ...t,
      px: 0,
      py: 0,
      pz: 0,
      tx: 0,
      tz: 0,
      curvature: 0,
      bank: 0,
      wL: 0,
      wR: 0,
      bL: 0,
      bR: 0,
      surface: 0,
      lineOffset: 0,
      lineRadius: 0,
      minimap: 0,
    }) + arrays.join('|')
  );
}

describe(`generator over ${COUNT} Farm Country seeds`, () => {
  const tracks = codes.map((c) => ({ code: c, ...generateTrack(c) }));

  it('never fails and rarely falls back (target 99%+)', () => {
    const fallback = tracks.filter((t) => t.stats.fallback).length;
    expect(fallback / COUNT).toBeLessThanOrEqual(0.02);
  });

  it('respects length bands, radius, grade, bank and start straight', () => {
    for (const { track: t } of tracks) {
      const L = LENGTHS[t.lengthClass];
      const slack = t.meta.fallback ? 0.15 : 0;
      expect(t.length).toBeGreaterThanOrEqual(L.min * (1 - slack));
      expect(t.length).toBeLessThanOrEqual(L.max * (1 + slack));
      expect(t.meta.minRadius).toBeGreaterThanOrEqual(TRACK.minRadius);
      for (let i = 0; i < t.n; i++) {
        const j = (i + 2) % t.n;
        expect(Math.abs(t.py[j] - t.py[i]) / (2 * t.spacing)).toBeLessThanOrEqual(TRACK.maxGrade + 1e-3);
        expect(Math.abs(t.bank[i])).toBeLessThanOrEqual((TRACK.maxBankDeg * Math.PI) / 180 + 1e-4);
      }
      // Start zone flat.
      for (let k = -100; k <= 30; k++) expect(Math.abs(t.py[(k + t.n) % t.n] - t.py[0])).toBeLessThan(0.5);
    }
  });

  it('keeps items and pads off the approach to tight bends, first row at least 60 m in', () => {
    for (const { track: t } of tracks) {
      const rows = t.features.filter((f) => f.type === 'itemRow');
      expect(rows.length).toBeGreaterThanOrEqual(2);
      for (const f of t.features.filter((f) => f.type === 'itemRow' || f.type === 'boostPad')) {
        if (f.type === 'itemRow')
          expect(f.s * t.spacing).toBeGreaterThanOrEqual(TRACK.placement.itemRowFirst - 1);
        for (let ds = 0; ds <= 40; ds++) {
          const k = (f.s + ds) % t.n;
          expect(1 / Math.abs(t.curvature[k])).toBeGreaterThanOrEqual(TRACK.corner.tightMax);
        }
      }
    }
  });

  it('places every landmark clear of the road', () => {
    for (const { track: t } of tracks) {
      const grid = sampleGrid({ n: t.n, x: t.px, z: t.pz }, 16);
      for (const l of t.landmarks)
        expect(
          footprintClear({ n: t.n, x: t.px, z: t.pz, bL: t.bL, bR: t.bR }, grid, l.x, l.z, l.radius, 1),
        ).toBe(true);
    }
  });

  it('gives every track a signature corner and a name', () => {
    for (const { track: t } of tracks) {
      expect(t.meta.signature).toBeTruthy();
      expect(t.meta.name).toMatch(/^Farm Country: /);
    }
  });

  it('produces byte-identical TrackData for identical seed codes', () => {
    for (const c of codes.slice(0, 10))
      expect(bytes(generateTrack(c).track)).toBe(bytes(generateTrack(c).track));
  });

  it('produces visibly varied outlines (several families and shape quotients)', () => {
    const fams = new Set(tracks.map((t) => t.track.meta.family));
    expect(fams.size).toBeGreaterThanOrEqual(3);
    const iqs = tracks.map((t) => t.track.meta.iq);
    expect(Math.max(...iqs) - Math.min(...iqs)).toBeGreaterThan(0.25);
  });
});
