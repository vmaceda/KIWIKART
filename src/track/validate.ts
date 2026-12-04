/**
 * Hard constraints for a generated track (Section 4.4). Any failure rejects the candidate.
 */
import { TRACK } from '../config/track';
import type { Draft } from './geometry';
import { longestStraight, maxGrade } from './geometry';
import { cyclicGap } from './spline';
import type { Corner } from './types';

export interface ValidationResult {
  ok: boolean;
  reasons: string[];
}

export interface ValidateOptions {
  lengthMin: number;
  lengthMax: number;
  /** Templates skip the soft variety rule but keep every safety rule. */
  requireVariety: boolean;
}

export function minRadius(d: Draft): number {
  let m = Infinity;
  for (let i = 0; i < d.n; i++) m = Math.min(m, 1 / Math.max(1e-9, Math.abs(d.k[i])));
  return m;
}

/** Spatial hash of sample indices. */
export function sampleGrid(d: { n: number; x: ArrayLike<number>; z: ArrayLike<number> }, cell: number) {
  const map = new Map<number, number[]>();
  const key = (gx: number, gz: number) => gx * 73856093 + gz * 19349663;
  for (let i = 0; i < d.n; i++) {
    const k = key(Math.floor(d.x[i] / cell), Math.floor(d.z[i] / cell));
    let a = map.get(k);
    if (!a) map.set(k, (a = []));
    a.push(i);
  }
  return {
    near(x: number, z: number, radius: number, fn: (i: number) => void) {
      const r = Math.ceil(radius / cell);
      const cx = Math.floor(x / cell);
      const cz = Math.floor(z / cell);
      for (let gx = cx - r; gx <= cx + r; gx++)
        for (let gz = cz - r; gz <= cz + r; gz++) {
          const a = map.get(key(gx, gz));
          if (a) for (const i of a) fn(i);
        }
    },
  };
}

/** Pairs of far-apart samples closer than the clearance rule, ignoring bridge crossings. */
export function clearanceViolations(d: Draft, limit = 1): number {
  const grid = sampleGrid(d, 16);
  let bad = 0;
  for (let i = 0; i < d.n && bad < limit; i++) {
    const reqI = d.wL[i] + d.wR[i];
    grid.near(d.x[i], d.z[i], 40, (j) => {
      if (j <= i || bad >= limit) return;
      const req = (reqI + d.wL[j] + d.wR[j]) / 2 + TRACK.clearanceExtra;
      // Pairs close along the road are "adjacent", not a clearance problem.
      if (cyclicGap(i, j, d.n) * d.spacing < req * 1.75) return;
      const dist = Math.hypot(d.x[i] - d.x[j], d.z[i] - d.z[j]);
      if (dist >= req) return;
      if (Math.abs(d.y[i] - d.y[j]) >= TRACK.bridgeSeparation) return;
      bad++;
    });
  }
  return bad;
}

function segIntersect(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  cx: number,
  cz: number,
  dx: number,
  dz: number,
) {
  const d1 = (dx - cx) * (az - cz) - (dz - cz) * (ax - cx);
  const d2 = (dx - cx) * (bz - cz) - (dz - cz) * (bx - cx);
  const d3 = (bx - ax) * (cz - az) - (bz - az) * (cx - ax);
  const d4 = (bx - ax) * (dz - az) - (bz - az) * (dx - ax);
  return d1 * d2 < 0 && d3 * d4 < 0;
}

/** Self-intersections of the centreline that are not bridge crossings. */
export function selfIntersections(d: Draft): number {
  const grid = sampleGrid(d, 8);
  let count = 0;
  for (let i = 0; i < d.n; i++) {
    const i2 = (i + 1) % d.n;
    grid.near(d.x[i], d.z[i], 8, (j) => {
      if (j <= i + 2 || cyclicGap(i, j, d.n) < 3) return;
      const j2 = (j + 1) % d.n;
      if (segIntersect(d.x[i], d.z[i], d.x[i2], d.z[i2], d.x[j], d.z[j], d.x[j2], d.z[j2])) {
        if (Math.abs(d.y[i] - d.y[j]) < TRACK.bridgeSeparation) count++;
      }
    });
  }
  return count;
}

/** Corner classification for the variety rule. */
export function cornerVariety(corners: Corner[], n: number, spacing: number) {
  const C = TRACK.corner;
  const deg = Math.PI / 180;
  let sweeper = false;
  let medium = false;
  let tight = false;
  let dirChanges = 0;
  for (const c of corners) {
    const a = Math.abs(c.turn);
    if (c.radius > C.sweeperMin && a > 25 * deg) sweeper = true;
    else if (c.radius >= C.tightMax && c.radius <= C.sweeperMin && a > 20 * deg) medium = true;
    else if (c.radius < C.tightMax && a > 20 * deg) tight = true;
  }
  for (let i = 0; i < corners.length; i++) {
    const a = corners[i];
    const b = corners[(i + 1) % corners.length];
    if (corners.length < 2) break;
    const gap = (((b.start - a.end) % n) + n) % n;
    if (Math.sign(a.turn) !== Math.sign(b.turn) && gap * spacing < C.dirChangeGap) {
      if (Math.abs(a.turn) > 15 * deg && Math.abs(b.turn) > 15 * deg) dirChanges++;
    }
  }
  return { sweeper, medium, tight, dirChanges };
}

export function validateDraft(d: Draft, corners: Corner[], opts: ValidateOptions): ValidationResult {
  const reasons: string[] = [];
  if (d.length < opts.lengthMin || d.length > opts.lengthMax) reasons.push('length');
  const mr = minRadius(d);
  if (mr < TRACK.minRadius) reasons.push('minRadius');
  for (let i = 0; i < d.n; i++) {
    const R = 1 / Math.max(1e-9, Math.abs(d.k[i]));
    const inner = d.k[i] > 0 ? d.bL[i] : d.bR[i];
    if (R - inner < 0.5) {
      reasons.push('innerBarrier');
      break;
    }
  }
  if (clearanceViolations(d) > 0) reasons.push('clearance');
  if (selfIntersections(d) > 0) reasons.push('selfIntersection');
  // Start straight: the run that contains index 0 must be long enough on both sides of the line.
  const lim = 1 / TRACK.straightRadius;
  let back = 0;
  while (back < d.n && Math.abs(d.k[(d.n - back) % d.n]) < lim) back++;
  let fwd = 0;
  while (fwd < d.n && Math.abs(d.k[fwd]) < lim) fwd++;
  if ((back + fwd) * d.spacing < TRACK.startStraight || back * d.spacing < 70) reasons.push('startStraight');
  if (maxGrade(d) > TRACK.maxGrade + 1e-6) reasons.push('grade');
  const maxB = (TRACK.maxBankDeg * Math.PI) / 180 + 1e-6;
  for (let i = 0; i < d.n; i++)
    if (Math.abs(d.bank[i]) > maxB) {
      reasons.push('bank');
      break;
    }
  if (opts.requireVariety) {
    const v = cornerVariety(corners, d.n, d.spacing);
    if (!v.sweeper) reasons.push('noSweeper');
    if (!v.medium) reasons.push('noMedium');
    if (!v.tight) reasons.push('noTight');
    if (v.dirChanges < 1) reasons.push('noDirectionChange');
  }
  return { ok: reasons.length === 0, reasons };
}

export { longestStraight };
