/**
 * Corner detection, signature corners and jumps.
 */
import { TRACK } from '../config/track';
import type { Rng } from '../core/rng';
import type { Draft } from './geometry';
import type { Corner, Feature, SignatureId } from './types';
import { smoothClosed } from './spline';

/**
 * Corners: contiguous same-sign runs of curvature above the detection threshold, split at clear dips in
 * curvature so a long run with several bends counts as several corners (each with its own apex radius).
 */
export function detectCorners(d: Draft): Corner[] {
  const lim = 1 / TRACK.corner.detectRadius;
  const n = d.n;
  const ks = smoothClosed(d.k, 4, 2);
  let s0 = 0;
  for (let i = 0; i < n; i++)
    if (Math.abs(ks[i]) < lim) {
      s0 = i;
      break;
    }
  // 1. Same-sign runs, as lists of sample indices.
  const runs: number[][] = [];
  let cur: number[] | null = null;
  let sign = 0;
  for (let j = 0; j < n; j++) {
    const i = (s0 + j) % n;
    const k = ks[i];
    const inCorner = Math.abs(k) >= lim;
    if (cur && (!inCorner || Math.sign(k) !== sign)) {
      runs.push(cur);
      cur = null;
    }
    if (inCorner && !cur) {
      cur = [];
      sign = Math.sign(k);
    }
    if (cur) cur.push(i);
  }
  if (cur) runs.push(cur);
  // 2. Split each run at dips between peaks.
  const pieces: number[][] = [];
  for (const run of runs) {
    const a = run.map((i) => Math.abs(ks[i]));
    const peaks: number[] = [];
    const w = 8;
    for (let p = 0; p < a.length; p++) {
      let isPeak = true;
      for (let q = Math.max(0, p - w); q <= Math.min(a.length - 1, p + w); q++)
        if (a[q] > a[p]) isPeak = false;
      if (isPeak && (!peaks.length || p - peaks[peaks.length - 1] > w)) peaks.push(p);
    }
    let from = 0;
    for (let pk = 0; pk + 1 < peaks.length; pk++) {
      let mi = peaks[pk];
      for (let q = peaks[pk]; q <= peaks[pk + 1]; q++) if (a[q] < a[mi]) mi = q;
      if (a[mi] < 0.55 * Math.min(a[peaks[pk]], a[peaks[pk + 1]])) {
        pieces.push(run.slice(from, mi));
        from = mi;
      }
    }
    pieces.push(run.slice(from));
  }
  const corners: Corner[] = [];
  for (const piece of pieces) {
    if (!piece.length) continue;
    let turn = 0;
    let peak = 0;
    let apex = piece[0];
    for (const i of piece) {
      turn += d.k[i] * d.spacing;
      if (Math.abs(ks[i]) > peak) {
        peak = Math.abs(ks[i]);
        apex = i;
      }
    }
    if (Math.abs(turn) > (8 * Math.PI) / 180)
      corners.push({ start: piece[0], end: piece[piece.length - 1], apex, radius: 1 / peak, turn });
  }
  corners.sort((a, b) => a.start - b.start);
  return corners;
}

const gapAfter = (a: Corner, b: Corner, n: number) => (((b.start - a.end) % n) + n) % n;

/** All signature corners present, most memorable first, with their location. */
export function detectSignatures(
  d: Draft,
  corners: Corner[],
  features: Feature[],
): { id: SignatureId; s: number }[] {
  const deg = Math.PI / 180;
  const n = d.n;
  const sp = d.spacing;
  const found: { id: SignatureId; s: number }[] = [];
  if (d.crossings.length) found.push({ id: 'bridgeCrossover', s: d.crossings[0].upper });
  for (const c of corners) {
    if (Math.abs(c.turn) > 200 * deg && c.radius >= 22 && c.radius <= 75)
      found.push({ id: 'carousel', s: c.apex });
  }
  const jump = features.find((f) => f.type === 'jump');
  if (jump) found.push({ id: 'jump', s: jump.s });
  const m = corners.length;
  for (let i = 0; i < m && m >= 3; i++) {
    const a = corners[i];
    const b = corners[(i + 1) % m];
    const c = corners[(i + 2) % m];
    if (
      Math.sign(a.turn) !== Math.sign(b.turn) &&
      Math.sign(b.turn) !== Math.sign(c.turn) &&
      gapAfter(a, b, n) * sp < 50 &&
      gapAfter(b, c, n) * sp < 50 &&
      Math.abs(a.turn) > 18 * deg &&
      Math.abs(b.turn) > 18 * deg &&
      Math.abs(c.turn) > 18 * deg
    )
      found.push({ id: 'esses', s: b.apex });
  }
  for (let i = 0; i < m && m >= 2; i++) {
    const a = corners[i];
    const b = corners[(i + 1) % m];
    const gap = gapAfter(a, b, n) * sp;
    if (
      Math.sign(a.turn) === Math.sign(b.turn) &&
      gap < 45 &&
      Math.abs(a.turn) > 35 * deg &&
      Math.abs(b.turn) > 35 * deg
    )
      found.push({ id: 'doubleApex', s: a.end });
    if (
      Math.sign(a.turn) !== Math.sign(b.turn) &&
      gap < 30 &&
      a.radius < 45 &&
      b.radius < 45 &&
      Math.abs(a.turn) > 18 * deg
    )
      found.push({ id: 'chicane', s: a.end });
  }
  for (const c of corners) {
    if (c.radius < 24 && Math.abs(c.turn) > 135 * deg) found.push({ id: 'hairpin', s: c.apex });
  }
  for (let i = 0; i < m; i++) {
    const c = corners[i];
    const prev = corners[(i - 1 + m) % m];
    const next = corners[(i + 1) % m];
    if (
      Math.abs(c.turn) < 35 * deg &&
      c.radius < 50 &&
      gapAfter(prev, c, n) * sp > 70 &&
      gapAfter(c, next, n) * sp > 70
    )
      found.push({ id: 'kink', s: c.apex });
  }
  return found;
}

/** How rare/memorable each signature is (used for picking and scoring). */
export const SIGNATURE_RANK: Record<SignatureId, number> = {
  bridgeCrossover: 1.0,
  verticalLoop: 1.0,
  spiralLoop: 0.95,
  carousel: 0.9,
  splitRoad: 0.88,
  jump: 0.85,
  esses: 0.8,
  doubleApex: 0.75,
  tunnelBend: 0.75,
  hairpin: 0.65,
  chicane: 0.6,
  kink: 0.5,
};

export const SIGNATURE_NAMES: Record<SignatureId, string> = {
  hairpin: 'Hairpin',
  carousel: 'Carousel',
  doubleApex: 'Double Apex',
  chicane: 'Chicane',
  esses: 'Esses',
  kink: 'Kink',
  bridgeCrossover: 'Bridge Crossover',
  jump: 'Jump',
  tunnelBend: 'Tunnel Bend',
  spiralLoop: 'Spiral Loop',
  verticalLoop: '360° Stunt Loop',
  splitRoad: 'Split Road',
};

/** Straight runs (cyclic) as [start, length in samples], excluding the start zone. */
export function straightRuns(d: Draft, radius: number = TRACK.straightRadius): [number, number][] {
  const lim = 1 / radius;
  const runs: [number, number][] = [];
  const n = d.n;
  let s0 = -1;
  for (let i = 0; i < n; i++)
    if (Math.abs(d.k[i]) >= lim) {
      s0 = i;
      break;
    }
  if (s0 < 0) return [[0, n]];
  let run = 0;
  let start = 0;
  for (let j = 1; j <= n; j++) {
    const i = (s0 + j) % n;
    if (Math.abs(d.k[i]) < lim && j < n) {
      if (run === 0) start = i;
      run++;
    } else if (run > 0) {
      runs.push([start, run]);
      run = 0;
    }
  }
  return runs;
}

/** Air time and distance of a launch at speed v off the kicker (flat landing). */
export function jumpFlight(v: number): { airtime: number; distance: number } {
  const vy = v * TRACK.jump.launchSlope;
  const airtime = (2 * vy) / 30; // conservative gravity used by the validator (game gravity is lower)
  return { airtime: airtime * 1.3, distance: v * airtime * 1.3 };
}

/**
 * Maybe place a jump on a straight away from the start zone and crossings, with a landing straight of
 * at least 40 m beyond the computed landing point.
 */
export function placeJump(d: Draft, rng: Rng, chance: number): Feature | null {
  if (!rng.chance(chance)) return null;
  const J = TRACK.jump;
  const flight = jumpFlight(J.maxLaunchSpeed);
  const need = 25 + J.rampLength + flight.distance + J.landingStraight;
  const runs = straightRuns(d).filter(([s, len]) => {
    if (len * d.spacing < need) return false;
    if (s < 60 || s + len > d.n - 140) return false; // not on the start straight
    for (const c of d.crossings) if (Math.abs(c.upper - s) < 200 || Math.abs(c.lower - s) < 200) return false;
    // Flat enough.
    for (let i = s; i < s + len; i++)
      if (Math.abs(d.y[(i + 2) % d.n] - d.y[i % d.n]) / 2 > 0.05) return false;
    return true;
  });
  if (!runs.length) return null;
  const [s] = rng.pick(runs);
  const lip = s + Math.round(25 / d.spacing);
  return { type: 'jump', s: lip, len: J.rampLength, lateral: 0, data: [flight.distance] };
}

/** Indices of blind crests (convex elevation changes). */
export function crests(d: Draft): number[] {
  const out: number[] = [];
  const h = 15;
  for (let i = 0; i < d.n; i++) {
    const a = d.y[(i - h + d.n) % d.n];
    const b = d.y[i];
    const c = d.y[(i + h) % d.n];
    const curv = (a - 2 * b + c) / (h * h);
    if (curv < -0.0028) out.push(i);
  }
  return out;
}
