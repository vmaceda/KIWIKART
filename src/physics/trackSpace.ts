/**
 * Track-space queries: project world (x, z) onto the centreline as (sample, t, lateral), and evaluate
 * road height, bank and widths at any (s, lateral). Projection uses a per-kart hint so a kart on a
 * bridge never snaps to the road underneath.
 */
import { TRACK } from '../config/track';
import type { BranchPath, TrackData } from '../track/types';

export interface VerticalLoopInfo {
  s: number;
  len: number;
  radius: number;
  cork: number;
  halfW: number;
  loops: number;
  arcLen: number;
}

export interface MedianSplitInfo {
  s: number;
  len: number;
  halfGap: number;
}

export interface LoopPose {
  x: number;
  y: number;
  z: number;
  heading: number;
  pitch: number;
  upX: number;
  upY: number;
  upZ: number;
}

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
  readonly verticalLoops: VerticalLoopInfo[] = [];
  readonly medianSplits: MedianSplitInfo[] = [];
  readonly branches: BranchPath[];

  constructor(readonly t: TrackData) {
    this.n = t.n;
    this.length = t.length;
    this.sp = t.spacing;
    this.branches = t.branches ?? [];
    this.ramp = new Float32Array(t.n);
    for (const f of t.features) {
      if (f.type === 'jump') {
        const len = Math.round(TRACK.jump.rampLength / t.spacing);
        for (let k = 0; k <= len; k++)
          this.ramp[(f.s + k) % t.n] = (k / len) * TRACK.jump.rampLength * TRACK.jump.launchSlope;
      } else if (f.type === 'skyDrop') {
        const len = Math.round(f.len / t.spacing);
        const peak = f.data[0] ?? 11;
        for (let k = 0; k <= len; k++) {
          const u = k / len;
          this.ramp[(f.s + k) % t.n] = u * u * peak;
        }
      } else if (f.type === 'verticalLoop') {
        const radius = f.data[0] ?? 16;
        const cork = f.data[1] ?? 14;
        const halfW = f.data[2] ?? 6.2;
        const loops = f.data[3] ?? 1;
        this.verticalLoops.push({
          s: f.s,
          len: f.len,
          radius,
          cork,
          halfW,
          loops,
          arcLen: Math.max(f.len, 2 * Math.PI * radius * loops),
        });
      } else if (f.type === 'medianSplit') {
        this.medianSplits.push({
          s: f.s,
          len: f.len,
          halfGap: f.data[0] ?? 1.6,
        });
      }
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
    const r = Math.max(this.ramp[i], this.ramp[this.wrap(i + 1)]);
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

  /** Evaluates the 3D world pose and up vector along a vertical 360° (or double) stunt loop at u in [0, 1]. */
  loopPose(loopIdx: number, u: number, lateral: number): LoopPose {
    const vl = this.verticalLoops[loopIdx];
    const s0 = this.wrap(vl.s);
    const s1 = this.wrap(vl.s + Math.round(vl.len));
    const t = this.t;
    const dx = t.px[s1] - t.px[s0];
    const dz = t.pz[s1] - t.pz[s0];
    const chord = Math.hypot(dx, dz) || vl.len;
    const tx = dx / chord;
    const tz = dz / chord;
    const nx = tz;
    const nz = -tx;
    const y0 = t.py[s0] + (t.py[s1] - t.py[s0]) * u;

    const loops = vl.loops;
    const rawPhase = u * loops;
    const localU = u >= 1 ? 1 : rawPhase - Math.floor(rawPhase);
    const theta = localU * Math.PI * 2;
    const R = vl.radius;
    const fwd = u * chord + R * 0.95 * Math.sin(theta);
    const height = R * (1 - Math.cos(theta));
    const latShift = vl.cork * Math.sin(Math.PI * localU);

    const dFwd = chord + R * 0.95 * Math.PI * 2 * loops * Math.cos(theta);
    const dY = R * Math.PI * 2 * loops * Math.sin(theta);
    const dLen = Math.hypot(dFwd, dY) || 1;
    const tFwd = dFwd / dLen;
    const tY = dY / dLen;
    // Normal pointing into the loop center (kart's local +Y up).
    const upFwd = -tY;
    const upY = tFwd;

    return {
      x: t.px[s0] + tx * fwd + nx * (latShift + lateral),
      y: y0 + height,
      z: t.pz[s0] + tz * fwd + nz * (latShift + lateral),
      heading: Math.atan2(tx, tz),
      pitch: theta,
      upX: upFwd * tx,
      upY,
      upZ: upFwd * tz,
    };
  }

  /** Half-width of the central median island at sample s, or 0 if not in a median split. */
  medianAt(s: number): number {
    for (const m of this.medianSplits) {
      const d = this.delta(m.s, s);
      if (d >= 0 && d <= m.len) {
        // Smoothly taper in/out over the first/last 4 m.
        const ramp = Math.min(1, d / 4, (m.len - d) / 4);
        return m.halfGap * ramp;
      }
    }
    return 0;
  }

  /** Project (x, z) onto a diverging branch path, mapping progress back to main track s. */
  projectBranch(branchIdx: number, x: number, z: number, hintI: number, out: Projection): number {
    const b = this.branches[branchIdx];
    let best = Math.max(0, Math.min(b.n - 1, hintI));
    let bestD = Infinity;
    const lo = Math.max(0, best - 20);
    const hi = Math.min(b.n - 1, best + 20);
    for (let k = lo; k <= hi; k++) {
      const d = (x - b.px[k]) ** 2 + (z - b.pz[k]) ** 2;
      if (d < bestD) {
        bestD = d;
        best = k;
      }
    }
    let i = Math.min(b.n - 2, best);
    const ex = b.px[i + 1] - b.px[i];
    const ez = b.pz[i + 1] - b.pz[i];
    const l2 = ex * ex + ez * ez || 1;
    let tt = ((x - b.px[i]) * ex + (z - b.pz[i]) * ez) / l2;
    if (tt < 0 && i > 0) {
      i--;
      const ex2 = b.px[i + 1] - b.px[i];
      const ez2 = b.pz[i + 1] - b.pz[i];
      tt = ((x - b.px[i]) * ex2 + (z - b.pz[i]) * ez2) / (ex2 * ex2 + ez2 * ez2 || 1);
    }
    tt = Math.min(1, Math.max(0, tt));
    const cx = b.px[i] + (b.px[i + 1] - b.px[i]) * tt;
    const cz = b.pz[i] + (b.pz[i + 1] - b.pz[i]) * tt;
    const nx = b.tz[i] + (b.tz[i + 1] - b.tz[i]) * tt;
    const nz = -(b.tx[i] + (b.tx[i + 1] - b.tx[i]) * tt);
    const nl = Math.hypot(nx, nz) || 1;
    const u = (i + tt) / Math.max(1, b.n - 1);
    const mainSpan = this.delta(b.startS, b.endS);
    out.i = this.wrap(Math.floor(b.startS + u * mainSpan));
    out.t = tt;
    out.s = this.wrap(b.startS) + u * mainSpan;
    out.lateral = ((x - cx) * nx + (z - cz) * nz) / nl;
    return i + tt;
  }

  branchHeight(branchIdx: number, bi: number, lateral: number): number {
    const b = this.branches[branchIdx];
    const i = Math.max(0, Math.min(b.n - 2, Math.floor(bi)));
    const tt = bi - i;
    const y = b.py[i] + (b.py[i + 1] - b.py[i]) * tt;
    const bank = b.bank[i] + (b.bank[i + 1] - b.bank[i]) * tt;
    return y - lateral * Math.tan(bank);
  }
}
