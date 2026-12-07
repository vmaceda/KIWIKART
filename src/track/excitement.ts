/**
 * Procedural placement for vertical 360° loops, hillside tunnels, median-divided splits,
 * and true diverging fork-split branches.
 */
import { Rng } from '../core/rng';
import type { Draft } from './geometry';
import { Occupancy } from './placement';
import { cyclicGap } from './spline';
import { leftNormalX, leftNormalZ, type BranchPath, type Feature } from './types';

function isClear(d: Draft, s: number, len: number, occ: Occupancy): boolean {
  const n = d.n;
  for (let k = -4; k <= len + 4; k += 4) {
    const idx = (s + k + n) % n;
    if (!occ.free(idx, 6)) return false;
    for (const c of d.crossings) {
      if (cyclicGap(idx, c.upper, n) < 35 || cyclicGap(idx, c.lower, n) < 35) return false;
    }
  }
  return true;
}

function isFlatStraight(d: Draft, s: number, len: number, maxK = 1 / 220): boolean {
  const n = d.n;
  for (let k = 0; k <= len; k += 2) {
    const idx = (s + k) % n;
    if (Math.abs(d.k[idx]) > maxK) return false;
    const next = (idx + 1) % n;
    if (Math.abs(d.y[next] - d.y[idx]) / d.spacing > 0.06) return false;
  }
  return true;
}

function findSpan(
  d: Draft,
  rng: Rng,
  occ: Occupancy,
  len: number,
  maxK: number,
  checkGrade: boolean,
): number {
  const candidates: number[] = [];
  for (let s = 70; s < d.n - len - 50; s += 8) {
    if (!isClear(d, s, len, occ)) continue;
    if (checkGrade ? !isFlatStraight(d, s, len, maxK) : !hasMaxK(d, s, len, maxK)) continue;
    candidates.push(s);
  }
  if (!candidates.length) return -1;
  return candidates[rng.int(0, candidates.length - 1)];
}

function hasMaxK(d: Draft, s: number, len: number, maxK: number): boolean {
  const n = d.n;
  for (let k = 0; k <= len; k += 3) {
    if (Math.abs(d.k[(s + k) % n]) > maxK) return false;
  }
  return true;
}

function buildBranchPath(d: Draft, startS: number, endS: number, maxOffset: number): BranchPath | null {
  const span = endS - startS;
  if (span < 70) return null;
  // Check that the outward right-side offset doesn't come close to any non-adjacent track sample.
  for (let uIdx = 1; uIdx < span; uIdx += 3) {
    const u = uIdx / span;
    const sIdx = (startS + uIdx) % d.n;
    const off = maxOffset * 0.5 * (1 - Math.cos(Math.PI * 2 * u));
    // Right normal = -leftNormal
    const bx = d.x[sIdx] - leftNormalX(d.tx[sIdx], d.tz[sIdx]) * off;
    const bz = d.z[sIdx] - leftNormalZ(d.tx[sIdx], d.tz[sIdx]) * off;
    for (let j = 0; j < d.n; j += 5) {
      if (cyclicGap(sIdx, j, d.n) < 40) continue;
      const dist = Math.hypot(bx - d.x[j], bz - d.z[j]);
      if (dist < d.wL[j] + d.wR[j] + 12) return null;
    }
  }

  const m = span + 1;
  const px = new Float32Array(m);
  const py = new Float32Array(m);
  const pz = new Float32Array(m);
  const tx = new Float32Array(m);
  const tz = new Float32Array(m);
  const bank = new Float32Array(m);
  const wL = new Float32Array(m);
  const wR = new Float32Array(m);
  const bL = new Float32Array(m);
  const bR = new Float32Array(m);

  for (let i = 0; i < m; i++) {
    const u = i / (m - 1);
    const sIdx = (startS + i) % d.n;
    const off = maxOffset * 0.5 * (1 - Math.cos(Math.PI * 2 * u));
    const nx = leftNormalX(d.tx[sIdx], d.tz[sIdx]);
    const nz = leftNormalZ(d.tx[sIdx], d.tz[sIdx]);
    px[i] = d.x[sIdx] - nx * off;
    pz[i] = d.z[sIdx] - nz * off;
    // Slight banking / hill rise on the outer branch for excitement.
    py[i] = d.y[sIdx] + 1.2 * Math.sin(Math.PI * u);
    bank[i] = 0;
    wL[i] = 7.5;
    wR[i] = 7.5;
    bL[i] = 10.0;
    bR[i] = 10.0;
  }
  for (let i = 0; i < m; i++) {
    const prev = Math.max(0, i - 1);
    const next = Math.min(m - 1, i + 1);
    const dx = px[next] - px[prev];
    const dz = pz[next] - pz[prev];
    const l = Math.hypot(dx, dz) || 1;
    tx[i] = dx / l;
    tz[i] = dz / l;
  }

  return { startS, endS, n: m, px, py, pz, tx, tz, bank, wL, wR, bL, bR };
}

export function placeExcitementFeatures(
  d: Draft,
  rng: Rng,
  occ: Occupancy,
): { features: Feature[]; branches: BranchPath[] } {
  const features: Feature[] = [];
  const branches: BranchPath[] = [];

  // Guarantee an underground tunnel on every track (using a forked RNG so item/landmark streams stay untouched).
  {
    const tRng = new Rng(`tunnel|${d.n}|${Math.round(d.length)}`);
    const len = tRng.int(44, 60);
    let ts = findSpan(d, tRng, occ, len + 24, 1 / 30, false);
    if (ts < 0) ts = findSpan(d, tRng, occ, len + 24, 1 / 16, false);
    if (ts >= 0) {
      const s0 = (ts + 12) % d.n;
      occ.take(s0 + Math.floor(len / 2), Math.floor(len / 2) + 2);
      features.push({
        type: 'tunnel',
        s: s0,
        len,
        lateral: 0,
        data: [],
      });
      // Smoothly dip the road elevation underground (-2.4 m) while respecting maxGrade.
      const ramp = 32;
      const total = len + ramp * 2;
      const start = s0 - ramp;
      if (start >= 35 && start + total <= d.n - 105) {
        for (let k = 0; k <= total; k++) {
          const idx = start + k;
          let f = 1;
          if (k < ramp) {
            const u = k / ramp;
            f = u * u * (3 - 2 * u);
          } else if (k > total - ramp) {
            const u = (total - k) / ramp;
            f = u * u * (3 - 2 * u);
          }
          d.y[idx] -= 2.4 * f;
        }
        // Enforce maxGrade in both directions without touching endpoints start / start+total.
        const maxStep = 0.115 * d.spacing;
        for (let pass = 0; pass < 8; pass++) {
          for (let k = 1; k < total; k++) {
            const diff = d.y[start + k] - d.y[start + k - 1];
            if (Math.abs(diff) > maxStep) d.y[start + k] = d.y[start + k - 1] + Math.sign(diff) * maxStep;
          }
          for (let k = total - 1; k >= 1; k--) {
            const diff = d.y[start + k] - d.y[start + k + 1];
            if (Math.abs(diff) > maxStep) d.y[start + k] = d.y[start + k + 1] + Math.sign(diff) * maxStep;
          }
        }
      }
    }
  }

  // Plus 1-2 additional excitement features per track so every seed feels distinct.
  const order = rng.shuffle(['verticalLoop', 'skyDrop', 'medianSplit', 'forkSplit'] as const);
  const extraCount = rng.chance(0.65) ? 2 : 1;
  let added = 0;

  for (const kind of order) {
    if (added >= extraCount) break;

    if (kind === 'verticalLoop') {
      const double = rng.chance(0.35);
      const loops = double ? 2 : 1;
      const len = double ? 72 : 36;
      const s = findSpan(d, rng, occ, len, 1 / 240, true);
      if (s < 0) continue;
      occ.take(s + Math.floor(len / 2), Math.floor(len / 2) + 14);
      const halfW = Math.min(d.wL[s], d.wR[s], 6.2);
      features.push({
        type: 'verticalLoop',
        s,
        len,
        lateral: 0,
        data: [16, 14, halfW, loops],
      });
      added++;
    } else if (kind === 'skyDrop') {
      const len = 36;
      const s = findSpan(d, rng, occ, len + 42, 1 / 180, true);
      if (s < 0) continue;
      occ.take(s + Math.floor((len + 42) / 2), Math.floor((len + 42) / 2) + 6);
      features.push({
        type: 'skyDrop',
        s,
        len,
        lateral: 0,
        data: [11], // peak height in metres
      });
      features.push({
        type: 'boostPad',
        s: (s + 4) % d.n,
        len: 7,
        lateral: 0,
        data: [],
      });
      added++;
    } else if (kind === 'medianSplit') {
      const len = rng.int(68, 92);
      const s = findSpan(d, rng, occ, len, 1 / 180, false);
      if (s < 0) continue;
      occ.take(s + Math.floor(len / 2), Math.floor(len / 2) + 8);
      // Widen the road smoothly so both lanes around the central island are roomy.
      for (let k = 0; k <= len; k++) {
        const idx = (s + k) % d.n;
        const taper = Math.min(1, k / 8, (len - k) / 8);
        const add = 3.8 * taper;
        d.wL[idx] += add;
        d.wR[idx] += add;
        d.bL[idx] += add;
        d.bR[idx] += add;
      }
      features.push({
        type: 'medianSplit',
        s,
        len,
        lateral: 0,
        data: [1.6],
      });
      // Risk/reward: boost pad in the right lane, kiwifruit in the left lane.
      features.push({
        type: 'boostPad',
        s: (s + Math.floor(len * 0.45)) % d.n,
        len: 7,
        lateral: -4.2,
        data: [],
      });
      added++;
    } else if (kind === 'forkSplit') {
      const len = rng.int(88, 116);
      const s = findSpan(d, rng, occ, len, 1 / 220, false);
      if (s < 0) continue;
      const branch = buildBranchPath(d, s, s + len, rng.range(14, 18));
      if (!branch) continue;
      occ.take(s + Math.floor(len / 2), Math.floor(len / 2) + 8);
      branches.push(branch);
      features.push({
        type: 'forkSplit',
        s,
        len,
        lateral: 0,
        data: [branches.length - 1],
      });
      // Boost pad on the diverging branch side at entry to reward taking the split.
      features.push({
        type: 'boostPad',
        s: (s + 4) % d.n,
        len: 7,
        lateral: -3.2,
        data: [],
      });
      added++;
    }
  }

  return { features, branches };
}
