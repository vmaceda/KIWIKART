/**
 * Closed centripetal Catmull-Rom spline, arc-length resampling and per-sample geometry.
 */
import { wrapAngle } from '../core/mathx';

export type Pt = { x: number; z: number };

/** Evaluate one centripetal Catmull-Rom segment between p1 and p2 (Barry-Goldman form). */
function segmentPoints(p0: Pt, p1: Pt, p2: Pt, p3: Pt, steps: number, out: number[]): void {
  const alpha = 0.5;
  const dt = (a: Pt, b: Pt) => Math.max(1e-4, Math.pow(Math.hypot(b.x - a.x, b.z - a.z), alpha));
  const t0 = 0;
  const t1 = t0 + dt(p0, p1);
  const t2 = t1 + dt(p1, p2);
  const t3 = t2 + dt(p2, p3);
  for (let i = 0; i < steps; i++) {
    const t = t1 + ((t2 - t1) * i) / steps;
    const a1x = ((t1 - t) / (t1 - t0)) * p0.x + ((t - t0) / (t1 - t0)) * p1.x;
    const a1z = ((t1 - t) / (t1 - t0)) * p0.z + ((t - t0) / (t1 - t0)) * p1.z;
    const a2x = ((t2 - t) / (t2 - t1)) * p1.x + ((t - t1) / (t2 - t1)) * p2.x;
    const a2z = ((t2 - t) / (t2 - t1)) * p1.z + ((t - t1) / (t2 - t1)) * p2.z;
    const a3x = ((t3 - t) / (t3 - t2)) * p2.x + ((t - t2) / (t3 - t2)) * p3.x;
    const a3z = ((t3 - t) / (t3 - t2)) * p2.z + ((t - t2) / (t3 - t2)) * p3.z;
    const b1x = ((t2 - t) / (t2 - t0)) * a1x + ((t - t0) / (t2 - t0)) * a2x;
    const b1z = ((t2 - t) / (t2 - t0)) * a1z + ((t - t0) / (t2 - t0)) * a2z;
    const b2x = ((t3 - t) / (t3 - t1)) * a2x + ((t - t1) / (t3 - t1)) * a3x;
    const b2z = ((t3 - t) / (t3 - t1)) * a2z + ((t - t1) / (t3 - t1)) * a3z;
    out.push(((t2 - t) / (t2 - t1)) * b1x + ((t - t1) / (t2 - t1)) * b2x);
    out.push(((t2 - t) / (t2 - t1)) * b1z + ((t - t1) / (t2 - t1)) * b2z);
  }
}

/** Dense polyline (flat x,z pairs) through closed control points. */
export function densePolyline(ctrl: Pt[], stepsPerSegment = 24): number[] {
  const out: number[] = [];
  const n = ctrl.length;
  for (let i = 0; i < n; i++) {
    const p0 = ctrl[(i - 1 + n) % n];
    const p1 = ctrl[i];
    const p2 = ctrl[(i + 1) % n];
    const p3 = ctrl[(i + 2) % n];
    segmentPoints(p0, p1, p2, p3, stepsPerSegment, out);
  }
  return out;
}

export function polylineLength(poly: number[]): number {
  let len = 0;
  const m = poly.length / 2;
  for (let i = 0; i < m; i++) {
    const j = (i + 1) % m;
    len += Math.hypot(poly[j * 2] - poly[i * 2], poly[j * 2 + 1] - poly[i * 2 + 1]);
  }
  return len;
}

export function splineLength(ctrl: Pt[]): number {
  return polylineLength(densePolyline(ctrl, 16));
}

export interface Resampled {
  n: number;
  length: number;
  spacing: number;
  x: Float64Array;
  z: Float64Array;
}

/** Resample a closed polyline into n points evenly spaced by arc length (~spacing metres). */
export function resampleClosed(poly: number[], spacing = 1): Resampled {
  const m = poly.length / 2;
  const cum = new Float64Array(m + 1);
  for (let i = 0; i < m; i++) {
    const j = (i + 1) % m;
    cum[i + 1] = cum[i] + Math.hypot(poly[j * 2] - poly[i * 2], poly[j * 2 + 1] - poly[i * 2 + 1]);
  }
  const length = cum[m];
  const n = Math.max(8, Math.round(length / spacing));
  const ds = length / n;
  const x = new Float64Array(n);
  const z = new Float64Array(n);
  let seg = 0;
  for (let k = 0; k < n; k++) {
    const s = k * ds;
    while (seg < m - 1 && cum[seg + 1] < s) seg++;
    const segLen = cum[seg + 1] - cum[seg];
    const t = segLen > 1e-9 ? (s - cum[seg]) / segLen : 0;
    const j = (seg + 1) % m;
    x[k] = poly[seg * 2] + (poly[j * 2] - poly[seg * 2]) * t;
    z[k] = poly[seg * 2 + 1] + (poly[j * 2 + 1] - poly[seg * 2 + 1]) * t;
  }
  return { n, length, spacing: ds, x, z };
}

export interface Frames {
  tx: Float64Array;
  tz: Float64Array;
  /** Signed curvature, positive = left turn. */
  k: Float64Array;
}

/**
 * Tangents and curvature. Heading convention: forward = (sin h, cos h), so h = atan2(tx, tz) and a
 * positive change in h is a left turn.
 */
export function computeFrames(x: ArrayLike<number>, z: ArrayLike<number>, spacing: number, h = 3): Frames {
  const n = x.length;
  const tx = new Float64Array(n);
  const tz = new Float64Array(n);
  const head = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const a = (i - 1 + n) % n;
    const b = (i + 1) % n;
    const dx = x[b] - x[a];
    const dz = z[b] - z[a];
    const l = Math.hypot(dx, dz) || 1;
    tx[i] = dx / l;
    tz[i] = dz / l;
    head[i] = Math.atan2(tx[i], tz[i]);
  }
  const k = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const a = (i - h + n) % n;
    const b = (i + h) % n;
    k[i] = wrapAngle(head[b] - head[a]) / (2 * h * spacing);
  }
  return { tx, tz, k };
}

/** Circular box filter (repeated for a smoother kernel). */
export function smoothClosed(src: ArrayLike<number>, radius: number, passes = 1): Float64Array {
  const n = src.length;
  let a = Float64Array.from(src as ArrayLike<number>);
  const r = Math.max(0, Math.round(radius));
  if (r === 0) return a;
  for (let p = 0; p < passes; p++) {
    const b = new Float64Array(n);
    let sum = 0;
    for (let j = -r; j <= r; j++) sum += a[((j % n) + n) % n];
    for (let i = 0; i < n; i++) {
      b[i] = sum / (2 * r + 1);
      sum += a[(i + r + 1) % n] - a[(i - r + n) % n];
    }
    a = b;
  }
  return a;
}

/** Signed polygon area (shoelace) of closed x,z arrays. */
export function polygonArea(x: ArrayLike<number>, z: ArrayLike<number>): number {
  let a = 0;
  const n = x.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    a += x[i] * z[j] - x[j] * z[i];
  }
  return a / 2;
}

/** Cyclic distance between two sample indices. */
export function cyclicGap(i: number, j: number, n: number): number {
  const d = Math.abs(i - j) % n;
  return Math.min(d, n - d);
}
