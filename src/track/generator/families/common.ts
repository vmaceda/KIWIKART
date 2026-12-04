import type { Rng } from '../../../core/rng';
import type { Pt } from '../../spline';

export interface FamilyResult {
  ctrl: Pt[];
  /** True when the layout crosses itself once and needs a bridge. */
  crossing: boolean;
}

export type FamilyFn = (rng: Rng) => FamilyResult | null;

/** Insert evenly spaced collinear points between a and b (exclusive) so the spline runs straight. */
export function straightRun(a: Pt, b: Pt, inner: number): Pt[] {
  const out: Pt[] = [];
  for (let i = 1; i <= inner; i++) {
    const t = i / (inner + 1);
    out.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });
  }
  return out;
}

export function rotate(pts: Pt[], ang: number): Pt[] {
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  return pts.map((p) => ({ x: p.x * c - p.z * s, z: p.x * s + p.z * c }));
}
