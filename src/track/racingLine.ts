/**
 * Minimum-curvature racing line by iterative smoothing of a lateral offset within the road bounds.
 * Target speeds are computed at runtime per kart class from lineRadius (see ai/speedProfile.ts).
 */
import { TRACK } from '../config/track';
import { clamp } from '../core/mathx';
import type { Draft } from './geometry';
import { computeFrames, smoothClosed } from './spline';

export function computeRacingLine(d: Draft): { offset: Float64Array; radius: Float64Array } {
  const n = d.n;
  const off = new Float64Array(n);
  const nx = new Float64Array(n);
  const nz = new Float64Array(n);
  const lo = new Float64Array(n);
  const hi = new Float64Array(n);
  const m = TRACK.racingLine.edgeMargin;
  for (let i = 0; i < n; i++) {
    nx[i] = d.tz[i];
    nz[i] = -d.tx[i];
    lo[i] = -(d.wR[i] - m);
    hi[i] = d.wL[i] - m;
  }
  const px = new Float64Array(n);
  const pz = new Float64Array(n);
  const iters = TRACK.racingLine.iterations;
  for (let it = 0; it < iters; it++) {
    const k = it < iters * 0.4 ? 14 : it < iters * 0.75 ? 7 : 3;
    for (let i = 0; i < n; i++) {
      px[i] = d.x[i] + nx[i] * off[i];
      pz[i] = d.z[i] + nz[i] * off[i];
    }
    for (let i = 0; i < n; i++) {
      const a = (i - k + n) % n;
      const b = (i + k) % n;
      const tx = (px[a] + px[b]) / 2 - d.x[i];
      const tz = (pz[a] + pz[b]) / 2 - d.z[i];
      const target = tx * nx[i] + tz * nz[i];
      off[i] = clamp(off[i] + (target - off[i]) * 0.6, lo[i], hi[i]);
    }
  }
  const offset = smoothClosed(off, 3, 1);
  for (let i = 0; i < n; i++) {
    offset[i] = clamp(offset[i], lo[i], hi[i]);
    px[i] = d.x[i] + nx[i] * offset[i];
    pz[i] = d.z[i] + nz[i] * offset[i];
  }
  const fr = computeFrames(px, pz, d.spacing, 4);
  const absK = smoothClosed(fr.k.map(Math.abs), 3, 2);
  const radius = new Float64Array(n);
  for (let i = 0; i < n; i++) radius[i] = Math.min(5000, 1 / Math.max(1e-6, absK[i]));
  return { offset, radius };
}
