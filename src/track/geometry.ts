/**
 * Mutable working geometry used while generating a track (Float64 for stability), plus the steps that
 * build it: scale to length, resample, widths, start line, elevation, banking.
 */
import { TRACK } from '../config/track';
import { clamp } from '../core/mathx';
import type { Rng } from '../core/rng';
import {
  computeFrames,
  cyclicGap,
  densePolyline,
  polylineLength,
  resampleClosed,
  smoothClosed,
  type Pt,
} from './spline';

export interface Draft {
  n: number;
  length: number;
  spacing: number;
  x: Float64Array;
  z: Float64Array;
  y: Float64Array;
  tx: Float64Array;
  tz: Float64Array;
  /** Signed curvature, positive = left, lightly smoothed. */
  k: Float64Array;
  bank: Float64Array;
  wL: Float64Array;
  wR: Float64Array;
  bL: Float64Array;
  bR: Float64Array;
  crossings: { upper: number; lower: number }[];
}

/** Scale control points so the spline has the target length, then resample at ~1 m. */
export function buildDraft(ctrl: Pt[], targetLength: number): Draft {
  const len0 = polylineLength(densePolyline(ctrl, 16));
  const f = targetLength / len0;
  const scaled = ctrl.map((p) => ({ x: p.x * f, z: p.z * f }));
  const poly = densePolyline(scaled, 28);
  const r = resampleClosed(poly, TRACK.spacing);
  const fr = computeFrames(r.x, r.z, r.spacing, 3);
  const n = r.n;
  return {
    n,
    length: r.length,
    spacing: r.spacing,
    x: r.x,
    z: r.z,
    y: new Float64Array(n),
    tx: fr.tx,
    tz: fr.tz,
    k: smoothClosed(fr.k, 2, 2),
    bank: new Float64Array(n),
    wL: new Float64Array(n),
    wR: new Float64Array(n),
    bL: new Float64Array(n),
    bR: new Float64Array(n),
    crossings: [],
  };
}

/** Rotate all per-sample arrays so that sample `start` becomes index 0. */
export function rotateDraft(d: Draft, start: number): void {
  const rot = (a: Float64Array) => {
    const b = new Float64Array(d.n);
    for (let i = 0; i < d.n; i++) b[i] = a[(i + start) % d.n];
    return b;
  };
  d.x = rot(d.x);
  d.z = rot(d.z);
  d.y = rot(d.y);
  d.tx = rot(d.tx);
  d.tz = rot(d.tz);
  d.k = rot(d.k);
  d.bank = rot(d.bank);
  d.wL = rot(d.wL);
  d.wR = rot(d.wR);
  d.bL = rot(d.bL);
  d.bR = rot(d.bR);
  d.crossings = d.crossings.map((c) => ({
    upper: (c.upper - start + d.n) % d.n,
    lower: (c.lower - start + d.n) % d.n,
  }));
}

/** Longest run of near-straight samples: returns [startIndex, runLength] (cyclic). */
export function longestStraight(d: Draft): [number, number] {
  const lim = 1 / TRACK.straightRadius;
  const n = d.n;
  let best = 0;
  let bestStart = 0;
  let run = 0;
  for (let j = 0; j < n * 2; j++) {
    const i = j % n;
    if (Math.abs(d.k[i]) < lim) {
      run++;
      if (run > best && run <= n) {
        best = run;
        bestStart = (j - run + 1) % n;
      }
    } else run = 0;
  }
  return [bestStart, best * d.spacing];
}

/** Place the start line in the longest straight. Returns the straight's length, or 0 if too short. */
export function placeStart(d: Draft): number {
  const [s0, len] = longestStraight(d);
  if (len < TRACK.startStraight) return len;
  const into = Math.min(TRACK.startLineInto, len - 15);
  rotateDraft(d, (s0 + Math.round(into / d.spacing)) % d.n);
  return len;
}

/** Road widths and barrier offsets. Inner side capped by bend radius so it never folds over. */
export function applyWidths(d: Draft, rng: Rng, halfWidth: [number, number]): void {
  const base = rng.range(halfWidth[0], halfWidth[1]);
  const absK = smoothClosed(d.k.map(Math.abs), 6, 2);
  const widen = new Float64Array(d.n);
  for (let i = 0; i < d.n; i++) {
    const R = 1 / Math.max(1e-6, absK[i]);
    widen[i] = clamp((45 - R) / 30, 0, 1) * TRACK.wideningMax;
  }
  const widenS = smoothClosed(widen, 10, 2);
  for (let i = 0; i < d.n; i++) {
    const R = 1 / Math.max(1e-6, Math.abs(d.k[i]));
    const left = d.k[i] > 0; // inside of the bend is the left side
    const innerCap = Math.max(TRACK.minHalfWidth, Math.min(base, R * TRACK.innerWidthShare));
    const outer = base + widenS[i];
    const inner = Math.min(base, innerCap);
    d.wL[i] = left ? inner : outer;
    d.wR[i] = left ? outer : inner;
  }
  // Smooth so widths never jump, then re-apply the inner caps (smoothing must not violate them).
  const sL = smoothClosed(d.wL, 8, 2);
  const sR = smoothClosed(d.wR, 8, 2);
  for (let i = 0; i < d.n; i++) {
    const R = 1 / Math.max(1e-6, Math.abs(d.k[i]));
    const cap = Math.max(TRACK.minHalfWidth, R * TRACK.innerWidthShare);
    d.wL[i] = d.k[i] > 0 ? Math.min(sL[i], cap) : sL[i];
    d.wR[i] = d.k[i] < 0 ? Math.min(sR[i], cap) : sR[i];
  }
  updateBarriers(d);
}

/** Barrier offsets: road edge + verge, shrinking the inner verge on tight bends. */
export function updateBarriers(d: Draft): void {
  for (let i = 0; i < d.n; i++) {
    const R = 1 / Math.max(1e-6, Math.abs(d.k[i]));
    const left = d.k[i] > 0;
    const innerRoom = Math.max(0.6, R - (left ? d.wL[i] : d.wR[i]) - 1.5);
    const vergeIn = Math.min(TRACK.verge, innerRoom);
    d.bL[i] = d.wL[i] + (left ? vergeIn : TRACK.verge);
    d.bR[i] = d.wR[i] + (left ? TRACK.verge : vergeIn);
  }
}

/** Find where the road crosses itself (figure-eight): closest pair of far-apart samples. */
export function findCrossings(d: Draft): { a: number; b: number; dist: number }[] {
  const n = d.n;
  const cell = 12;
  const grid = new Map<string, number[]>();
  for (let i = 0; i < n; i++) {
    const key = `${Math.floor(d.x[i] / cell)},${Math.floor(d.z[i] / cell)}`;
    let arr = grid.get(key);
    if (!arr) grid.set(key, (arr = []));
    arr.push(i);
  }
  let best = { a: -1, b: -1, dist: Infinity };
  for (let i = 0; i < n; i++) {
    const cx = Math.floor(d.x[i] / cell);
    const cz = Math.floor(d.z[i] / cell);
    for (let gx = cx - 1; gx <= cx + 1; gx++)
      for (let gz = cz - 1; gz <= cz + 1; gz++) {
        const arr = grid.get(`${gx},${gz}`);
        if (!arr) continue;
        for (const j of arr) {
          if (j <= i || cyclicGap(i, j, n) < 80) continue;
          const dist = Math.hypot(d.x[i] - d.x[j], d.z[i] - d.z[j]);
          if (dist < best.dist) best = { a: i, b: j, dist };
        }
      }
  }
  return best.a >= 0 && best.dist < 4 ? [best] : [];
}

/**
 * Elevation: smooth periodic noise along arc length, flattened around the start (grid + line) and around
 * crossings, plus a raised-cosine bridge bump on the upper road of each crossing. Grade is limited.
 * Returns false if the grade limit cannot be met.
 */
export function applyElevation(d: Draft, rng: Rng, amp: number): boolean {
  const n = d.n;
  const L = d.length;
  const noise = new Float64Array(n);
  const terms = 5;
  for (let k = 1; k <= terms; k++) {
    const a = (amp * rng.range(0.4, 1.0)) / Math.pow(k, 1.1);
    const ph = rng.range(0, Math.PI * 2);
    const freq = k + (k > 2 ? 0 : 0);
    for (let i = 0; i < n; i++) noise[i] += a * Math.sin((Math.PI * 2 * freq * i * d.spacing) / L + ph);
  }
  // Flat window: start zone [-130 m, +40 m] and +-150 m around crossings.
  const win = new Float64Array(n).fill(1);
  const flatten = (centre: number, before: number, after: number, ramp: number) => {
    for (let i = 0; i < n; i++) {
      let ds = (i - centre) * d.spacing;
      if (ds > L / 2) ds -= L;
      if (ds < -L / 2) ds += L;
      let w = 1;
      if (ds >= -before && ds <= after) w = 0;
      else if (ds < -before && ds > -before - ramp) w = (-before - ds) / ramp;
      else if (ds > after && ds < after + ramp) w = (ds - after) / ramp;
      w = w * w * (3 - 2 * w);
      win[i] = Math.min(win[i], w);
    }
  };
  flatten(0, 130, 40, 70);
  for (const c of d.crossings) {
    flatten(c.upper, 150, 150, 60);
    flatten(c.lower, 60, 60, 60);
  }
  const bump = new Float64Array(n);
  const hw = 135;
  for (const c of d.crossings) {
    for (let i = 0; i < n; i++) {
      let ds = (i - c.upper) * d.spacing;
      if (ds > L / 2) ds -= L;
      if (ds < -L / 2) ds += L;
      if (Math.abs(ds) < hw) bump[i] += TRACK.bridgeHeight * 0.5 * (1 + Math.cos((Math.PI * ds) / hw));
    }
  }
  let scale = 1;
  for (let attempt = 0; attempt < 6; attempt++) {
    for (let i = 0; i < n; i++) d.y[i] = noise[i] * win[i] * scale + bump[i];
    const g = maxGrade(d);
    if (g <= TRACK.maxGrade) return true;
    scale *= Math.min(0.9, (TRACK.maxGrade / g) * 0.95);
  }
  return false;
}

export function maxGrade(d: Draft): number {
  let g = 0;
  for (let i = 0; i < d.n; i++) {
    const j = (i + 2) % d.n;
    g = Math.max(g, Math.abs(d.y[j] - d.y[i]) / (2 * d.spacing));
  }
  return g;
}

/** Bank from curvature on medium and fast bends, eased over at least TRACK.bankEase metres. */
export function applyBanking(d: Draft): void {
  const maxB = (TRACK.maxBankDeg * Math.PI) / 180;
  const raw = new Float64Array(d.n);
  for (let i = 0; i < d.n; i++) {
    const R = 1 / Math.max(1e-6, Math.abs(d.k[i]));
    if (R < 25 || R > 400) continue;
    raw[i] = Math.sign(d.k[i]) * Math.min(maxB, maxB * (45 / R));
  }
  const r = Math.round(TRACK.bankEase / 2 / d.spacing);
  const s = smoothClosed(raw, r, 2);
  for (let i = 0; i < d.n; i++) d.bank[i] = clamp(s[i], -maxB, maxB);
}
