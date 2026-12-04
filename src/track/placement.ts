/**
 * Placement (Section 4.6): hazards, chilly bin rows, kiwifruit lines, boost pads, landmarks, checkpoints
 * and the start grid. Every rule that keeps the racing surface fair lives here.
 */
import { TRACK } from '../config/track';
import type { Rng } from '../core/rng';
import type { Draft } from './geometry';
import { updateBarriers } from './geometry';
import { crests, straightRuns } from './features';
import { sampleGrid } from './validate';
import type { Feature, Landmark } from './types';

const P = TRACK.placement;

type Range = [number, number];

class Occupancy {
  ranges: Range[] = [];
  constructor(private n: number) {}
  free(s: number, half: number, margin = 0): boolean {
    for (const [a, b] of this.ranges) {
      for (const off of [0, this.n, -this.n]) {
        if (s + off + half + margin > a && s + off - half - margin < b) return false;
      }
    }
    return true;
  }
  take(s: number, half: number): void {
    this.ranges.push([s - half, s + half]);
  }
}

/** Smallest bend radius in the window [s + from, s + to] (metres ahead). */
export function minRadiusAhead(d: Draft, s: number, from: number, to: number): number {
  let m = Infinity;
  for (let ds = from; ds <= to; ds++) {
    const i = (((s + Math.round(ds / d.spacing)) % d.n) + d.n) % d.n;
    m = Math.min(m, 1 / Math.max(1e-6, Math.abs(d.k[i])));
  }
  return m;
}

const inStartZone = (d: Draft, s: number, before = 140, after = 60) =>
  s < after / d.spacing || s > d.n - before / d.spacing;

export function placeHazards(
  d: Draft,
  rng: Rng,
  hazards: string[],
  occ: Occupancy,
  jump: Feature | null,
): Feature[] {
  const out: Feature[] = [];
  const crestList = crests(d);
  const afterCrest = (s: number, metres: number) =>
    crestList.some((c) => {
      const ds = (((s - c) % d.n) + d.n) % d.n;
      return ds * d.spacing < metres;
    });
  if (jump) occ.take(jump.s + 30, 60);
  const runs = straightRuns(d, 150);
  const candidates = (minLen: number) =>
    runs.filter(([s, len]) => len * d.spacing >= minLen && !inStartZone(d, s) && !inStartZone(d, s + len));
  for (const h of hazards) {
    if (h === 'oneLaneBridge' && rng.chance(0.55)) {
      const c = rng.shuffle(candidates(95));
      for (const [s, len] of c) {
        const mid = s + Math.floor(len / 2);
        if (!occ.free(mid, 45, 20)) continue;
        const half = 15; // 30 m of narrow bridge plus 20 m tapers each side
        for (let ds = -half - 20; ds <= half + 20; ds++) {
          const i = (mid + ds + d.n) % d.n;
          const t = Math.abs(ds) <= half ? 1 : 1 - (Math.abs(ds) - half) / 20;
          const w = 5.5;
          d.wL[i] = d.wL[i] + (w - d.wL[i]) * t;
          d.wR[i] = d.wR[i] + (w - d.wR[i]) * t;
        }
        occ.take(mid, half + 40);
        out.push({ type: 'oneLaneBridge', s: mid, len: half * 2, lateral: 0, data: [] });
        break;
      }
    }
    if (h === 'sheepCrossing') {
      const c = rng.shuffle(candidates(70));
      for (const [s, len] of c) {
        const at = s + Math.min(len - 10, Math.round(45 / d.spacing));
        if (afterCrest(at, 90) || !occ.free(at, 12, 30)) continue;
        occ.take(at, 30);
        // data: [cycle seconds, crossing seconds, phase]
        out.push({ type: 'sheepCrossing', s: at, len: 10, lateral: 0, data: [9, 3.2, rng.range(0, 9)] });
        break;
      }
    }
    if (h === 'cattleStop') {
      const count = rng.int(1, 2);
      let placed = 0;
      for (const [s, len] of rng.shuffle(candidates(30))) {
        if (placed >= count) break;
        const at = s + Math.floor(len / 2);
        if (!occ.free(at, 4, 25)) continue;
        occ.take(at, 6);
        out.push({ type: 'cattleStop', s: at, len: 4, lateral: 0, data: [] });
        placed++;
      }
    }
    if (h === 'tractor') {
      const at = Math.round(d.n * rng.range(0.35, 0.65));
      out.push({ type: 'tractor', s: at, len: 5, lateral: 3.2, data: [7] });
    }
  }
  updateBarriers(d);
  return out;
}

export function placeItems(d: Draft, rng: Rng, occ: Occupancy, lineOffset: Float64Array): Feature[] {
  const out: Feature[] = [];
  const n = d.n;
  const sp = d.spacing;
  // Strict pass first; a relaxed pass fills in if a twisty lap leaves too few rows.
  let relaxed = false;
  const okRow = (s: number, clearBefore: number) => {
    if (Math.abs(d.k[s]) > (relaxed ? 1 / 45 : 1 / 80)) return false;
    if (minRadiusAhead(d, s, -10, 15) < (relaxed ? 40 : 80)) return false;
    if (minRadiusAhead(d, s, 0, clearBefore) < P.bendRadius) return false;
    return true;
  };
  const farFromRows = (s: number) =>
    out.every((f) => Math.min(Math.abs(f.s - s), n - Math.abs(f.s - s)) * sp > 70);
  // Chilly bin rows spread around the lap.
  const rows = rng.int(P.itemRowsMin, P.itemRowsMax);
  const first = Math.round(P.itemRowFirst / sp);
  const span = n - first - Math.round(60 / sp);
  const targets: number[] = [];
  for (let r = 0; r < rows; r++) targets.push(first + Math.round((span * (r + 0.3)) / rows));
  for (let pass = 0; pass < 2; pass++) {
    relaxed = pass === 1;
    if (relaxed && out.length >= P.itemRowsMin) break;
    for (const target of targets) {
      if (out.length >= rows) break;
      let best = -1;
      const reach = relaxed ? n : 160;
      for (let off = 0; off < reach; off++) {
        for (const sgn of [1, -1]) {
          const s = target + off * sgn;
          if (s < first || s > n - 40) continue;
          if (!farFromRows(s)) continue;
          if (okRow(s, P.itemRowClearBefore) && occ.free(s, 4, relaxed ? 12 : 25)) {
            best = s;
            break;
          }
        }
        if (best >= 0) break;
      }
      if (best < 0) continue;
      const width = d.wL[best] + d.wR[best] - 3;
      const count = width > 15 ? 5 : 4;
      const lat: number[] = [];
      for (let c = 0; c < count; c++) lat.push(-d.wR[best] + 1.5 + (width * c) / (count - 1));
      occ.take(best, 6);
      out.push({ type: 'itemRow', s: best, len: 2, lateral: 0, data: lat });
    }
  }
  out.sort((a, b) => a.s - b.s);
  // Boost pads: straights only, never just before a bend.
  const pads = rng.int(P.boostPadsMin, P.boostPadsMax);
  let placedPads = 0;
  for (let tries = 0; tries < 200 && placedPads < pads; tries++) {
    const s = rng.int(Math.round(80 / sp), n - Math.round(80 / sp));
    if (Math.abs(d.k[s]) > 1 / 150) continue;
    if (minRadiusAhead(d, s, 0, 60) < P.bendRadius) continue;
    if (!occ.free(s, 5, 30)) continue;
    const lat = Math.max(-d.wR[s] + 2.5, Math.min(d.wL[s] - 2.5, lineOffset[s] + rng.range(-2, 2)));
    occ.take(s, 5);
    out.push({ type: 'boostPad', s, len: 8, lateral: lat, data: [] });
    placedPads++;
  }
  // Kiwifruit lines: on the racing line, and some on riskier lines near the edge.
  const lines = rng.int(P.kiwiLinesMin, P.kiwiLinesMax);
  let placedLines = 0;
  for (let tries = 0; tries < 200 && placedLines < lines; tries++) {
    const s = rng.int(Math.round(40 / sp), n - Math.round(40 / sp));
    const count = rng.int(5, 8);
    const gap = 3.5;
    if (!occ.free(s + (count * gap) / 2, (count * gap) / 2, 4)) continue;
    const risky = rng.chance(0.35);
    const lat: number[] = [];
    for (let c = 0; c < count; c++) {
      const i = (s + Math.round((c * gap) / sp)) % n;
      const base = risky ? (lineOffset[i] > 0 ? -(d.wR[i] - 1.6) : d.wL[i] - 1.6) : lineOffset[i];
      lat.push(base);
    }
    occ.take(s + (count * gap) / 2, (count * gap) / 2);
    out.push({ type: 'kiwiLine', s, len: count * gap, lateral: gap, data: lat });
    placedLines++;
  }
  return out;
}

/** True if a footprint of radius r at (x, z) is clear of every road sample's barrier plus a margin. */
export function footprintClear(
  t: { n: number; x: ArrayLike<number>; z: ArrayLike<number>; bL: ArrayLike<number>; bR: ArrayLike<number> },
  grid: ReturnType<typeof sampleGrid>,
  x: number,
  z: number,
  r: number,
  margin: number,
): boolean {
  let ok = true;
  grid.near(x, z, r + margin + 16, (i) => {
    if (!ok) return;
    const need = Math.max(t.bL[i], t.bR[i]) + r + margin;
    const dx = x - t.x[i];
    const dz = z - t.z[i];
    if (dx * dx + dz * dz < need * need) ok = false;
  });
  return ok;
}

export const FARM_LANDMARKS: { kind: string; radius: number; weight: number }[] = [
  { kind: 'woolshed', radius: 11, weight: 2 },
  { kind: 'windmill', radius: 3.5, weight: 2 },
  { kind: 'cornerDairy', radius: 7, weight: 1.2 },
  { kind: 'hayBarn', radius: 9, weight: 1.5 },
  { kind: 'waterTank', radius: 3, weight: 1 },
];

export function placeLandmarks(d: Draft, rng: Rng, features: Feature[]): Landmark[] {
  const grid = sampleGrid(d, 16);
  const out: Landmark[] = [];
  const count = rng.int(5, 7);
  const t = { n: d.n, x: d.x, z: d.z, bL: d.bL, bR: d.bR };
  const weights = Object.fromEntries(FARM_LANDMARKS.map((l) => [l.kind, l.weight]));
  for (let tries = 0; tries < 120 && out.length < count; tries++) {
    const kind = rng.weighted(weights);
    const def = FARM_LANDMARKS.find((l) => l.kind === kind)!;
    // Prefer the outside of corners where the chase camera sees them.
    const s = rng.int(0, d.n - 1);
    const side = d.k[s] > 0.004 ? -1 : d.k[s] < -0.004 ? 1 : rng.sign();
    const b = side > 0 ? d.bL[s] : d.bR[s];
    const dist = b + P.landmarkClearance + def.radius + rng.range(2, 12);
    const nx = d.tz[s];
    const nz = -d.tx[s];
    const x = d.x[s] + nx * dist * side;
    const z = d.z[s] + nz * dist * side;
    if (!footprintClear(t, grid, x, z, def.radius, P.landmarkClearance)) continue;
    if (out.some((o) => Math.hypot(o.x - x, o.z - z) < o.radius + def.radius + 10)) continue;
    // Not on top of the one-lane bridge creek.
    if (features.some((f) => f.type === 'oneLaneBridge' && Math.abs(f.s - s) < 50)) continue;
    const rot = Math.atan2(-nx * side, -nz * side);
    out.push({ kind, x, z, y: d.y[s], rot, radius: def.radius });
  }
  return out;
}

export function checkpoints(n: number, spacing: number): number[] {
  const out: number[] = [];
  const step = Math.round(TRACK.checkpointSpacing / spacing);
  for (let i = 0; i < n - step / 2; i += step) out.push(i);
  return out;
}

export function startGrid(d: Draft): { s: number; lateral: number }[] {
  const out: { s: number; lateral: number }[] = [];
  for (let k = 0; k < TRACK.gridSlots; k++) {
    const metres = TRACK.gridFirstGap + TRACK.gridRowGap * k;
    out.push({
      s: d.n - Math.round(metres / d.spacing),
      lateral: (k % 2 === 0 ? 1 : -1) * TRACK.gridLateral,
    });
  }
  return out;
}

export { Occupancy };
