import { describe, expect, it } from 'vitest';
import { computeFrames, densePolyline, polylineLength, resampleClosed } from '../../src/track/spline';

describe('spline pipeline', () => {
  const circle = Array.from({ length: 16 }, (_, i) => ({
    x: Math.cos((i / 16) * Math.PI * 2) * 100,
    z: Math.sin((i / 16) * Math.PI * 2) * 100,
  }));
  it('closed Catmull-Rom through a circle has the right length', () => {
    const len = polylineLength(densePolyline(circle, 32));
    expect(len).toBeGreaterThan(2 * Math.PI * 100 * 0.995);
    expect(len).toBeLessThan(2 * Math.PI * 100 * 1.005);
  });
  it('resamples at ~1 m spacing', () => {
    const r = resampleClosed(densePolyline(circle, 32), 1);
    expect(Math.abs(r.spacing - 1)).toBeLessThan(0.01);
    for (let i = 1; i < r.n; i++) {
      const d = Math.hypot(r.x[i] - r.x[i - 1], r.z[i] - r.z[i - 1]);
      expect(Math.abs(d - r.spacing)).toBeLessThan(0.02);
    }
  });
  it('curvature of a circle is 1/R with a consistent sign', () => {
    const r = resampleClosed(densePolyline(circle, 32), 1);
    const f = computeFrames(r.x, r.z, r.spacing);
    for (let i = 0; i < r.n; i += 50) expect(Math.abs(Math.abs(f.k[i]) - 0.01)).toBeLessThan(0.0015);
    const s = Math.sign(f.k[0]);
    for (let i = 0; i < r.n; i++) expect(Math.sign(f.k[i])).toBe(s);
  });
});
