/**
 * Track-space queries: project world (x, z) onto the centreline as (sample, t, lateral), and evaluate
 * road height, bank and widths at any (s, lateral). Projection uses a per-kart hint so a kart on a
 * bridge never snaps to the road underneath.
 */
import { TRACK } from '../config/track';
import type { TrackData } from '../track/types';

export interface Projection {
  /** Sample index (segment start). */
  i: number;
  /** Fraction along the segment i -> i+1. */
  t: number;
  /** Continuous arc position in samples (i + t). */
  s: number;
  /** Signed lateral offset, positive = left of travel direction. */
  lateral: number;
}

export class TrackSpace {
  readonly n: number;
  readonly length: number;
  readonly sp: number;
  /** Ramp profile for jumps: sample -> ramp height (m). */
  private ramp: Float32Array;
  private grid = new Map<number, number[]>();
  private readonly cell = 16;

  constructor(readonly t: TrackData) {
    this.n = t.n;
    this.length = t.length;
    this.sp = t.spacing;
    this.ramp = new Float32Array(t.n);
    for (const f of t.features) {
      if (f.type !== 'jump') continue;
      const len = Math.round(TRACK.jump.rampLength / t.spacing);
      for (let k = 0; k <= len; k++)
        this.ramp[(f.s + k) % t.n] = (k / len) * TRACK.jump.rampLength * TRACK.jump.launchSlope;
    }
    for (let i = 0; i < t.n; i++) {
      const key = this.key(Math.floor(t.px[i] / this.cell), Math.floor(t.pz[i] / this.cell));
      let a = this.grid.get(key);
      if (!a) this.grid.set(key, (a = []));
      a.push(i);
    }
  }

  private key(gx: number, gz: number): number {
    return gx * 73856093 + gz * 19349663;
  }

  wrap(i: number): number {
    return ((i % this.n) + this.n) % this.n;
  }

  /** Signed difference b - a in samples along the loop, in (-n/2, n/2]. */
  delta(a: number, b: number): number {
    let d = b - a;
    if (d > this.n / 2) d -= this.n;
    if (d <= -this.n / 2) d += this.n;
    return d;
  }

  /** Nearest sample to (x, z) with y close to `y` (for crossings), by global search. */
  nearestGlobal(x: number, z: number, y?: number): number {
    let best = 0;
    let bestD = Infinity;
    const cx = Math.floor(x / this.cell);
    const cz = Math.floor(z / this.cell);
    for (let r = 1; r <= 8 && bestD === Infinity; r++) {
      for (let gx = cx - r; gx <= cx + r; gx++)
        for (let gz = cz - r; gz <= cz + r; gz++) {
          const a = this.grid.get(this.key(gx, gz));
          if (!a) continue;
          for (const i of a) {
            const dx = x - this.t.px[i];
            const dz = z - this.t.pz[i];
            let d = dx * dx + dz * dz;
            if (y !== undefined) d += (y - this.t.py[i]) ** 2 * 4;
            if (d < bestD) {
              bestD = d;
              best = i;
            }
          }
        }
    }
    if (bestD === Infinity) {
      for (let i = 0; i < this.n; i++) {
        const d = (x - this.t.px[i]) ** 2 + (z - this.t.pz[i]) ** 2;
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      }
    }
    return best;
  }

  /** Project (x, z) near hint sample. Searches a window around the hint (never across a crossing). */
  project(x: number, z: number, hint: number, out: Projection, window = 24): Projection {
    const t = this.t;
    let best = hint;
    let bestD = Infinity;
    for (let k = -window; k <= window; k++) {
      const i = this.wrap(hint + k);
      const dx = x - t.px[i];
      const dz = z - t.pz[i];
      const d = dx * dx + dz * dz;
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    // Choose the segment (best-1 -> best or best -> best+1) and the fraction along it.
    let i = best;
    let tt = this.segT(i, x, z);
    if (tt < 0) {
      i = this.wrap(best - 1);
      tt = this.segT(i, x, z);
    }
    tt = Math.min(1, Math.max(0, tt));
    const j = this.wrap(i + 1);
    const cx = t.px[i] + (t.px[j] - t.px[i]) * tt;
    const cz = t.pz[i] + (t.pz[j] - t.pz[i]) * tt;
    const nx = t.tz[i] + (t.tz[j] - t.tz[i]) * tt;
    const nz = -(t.tx[i] + (t.tx[j] - t.tx[i]) * tt);
    const nl = Math.hypot(nx, nz) || 1;
    out.i = i;
    out.t = tt;
    out.s = i + tt;
    out.lateral = ((x - cx) * nx + (z - cz) * nz) / nl;
    return out;
  }

  private segT(i: number, x: number, z: number): number {
    const t = this.t;
    const j = this.wrap(i + 1);
    const ex = t.px[j] - t.px[i];
    const ez = t.pz[j] - t.pz[i];
    const l2 = ex * ex + ez * ez || 1;
    return ((x - t.px[i]) * ex + (z - t.pz[i]) * ez) / l2;
  }

  private lerpArr(a: ArrayLike<number>, i: number, tt: number): number {
    return a[i] + (a[this.wrap(i + 1)] - a[i]) * tt;
  }

  /** Ground height at (sample i, fraction t, lateral). Includes bank and jump ramps on the road. */
  height(i: number, tt: number, lateral: number): number {
    const y = this.lerpArr(this.t.py, i, tt);
    const bank = this.lerpArr(this.t.bank, i, tt);
    // Bank: positive = left side lower.
    let h = y - lateral * Math.tan(bank);
    const r = this.ramp[i];
    if (r > 0 && lateral < this.t.wL[i] && lateral > -this.t.wR[i]) h += this.lerpArr(this.ramp, i, tt);
    return h;
  }

  /** True on the jump ramp's last sample (the lip). */
  isLip(i: number): boolean {
    return this.ramp[i] > 0 && this.ramp[this.wrap(i + 1)] === 0;
  }

  halfWidthLeft(i: number, tt: number): number {
    return this.lerpArr(this.t.wL, i, tt);
  }
  halfWidthRight(i: number, tt: number): number {
    return this.lerpArr(this.t.wR, i, tt);
  }
  barrierLeft(i: number, tt: number): number {
    return this.lerpArr(this.t.bL, i, tt);
  }
  barrierRight(i: number, tt: number): number {
    return this.lerpArr(this.t.bR, i, tt);
  }

  /** World position of (s, lateral) and the travel heading there. */
  pointAt(s: number, lateral: number): { x: number; y: number; z: number; heading: number } {
    const i = this.wrap(Math.floor(s));
    const tt = s - Math.floor(s);
    const t = this.t;
    const j = this.wrap(i + 1);
    const cx = t.px[i] + (t.px[j] - t.px[i]) * tt;
    const cz = t.pz[i] + (t.pz[j] - t.pz[i]) * tt;
    const tx = t.tx[i] + (t.tx[j] - t.tx[i]) * tt;
    const tz = t.tz[i] + (t.tz[j] - t.tz[i]) * tt;
    return {
      x: cx + tz * lateral,
      z: cz - tx * lateral,
      y: this.height(i, tt, lateral),
      heading: Math.atan2(tx, tz),
    };
  }

  headingAt(i: number): number {
    return Math.atan2(this.t.tx[i], this.t.tz[i]);
  }
}
