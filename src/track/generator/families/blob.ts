/**
 * Blob: control points around a centre with jittered angle and radius, plus "pinch" operations that pull
 * points inward (hairpins) and "push" operations (long sweepers). One wide angular gap is reserved and
 * filled with collinear points to make the start straight.
 */
import type { FamilyFn } from './common';
import { rotate, straightRun } from './common';
import type { Pt } from '../../spline';

export const blob: FamilyFn = (rng) => {
  const n = rng.int(9, 13);
  const gap = rng.range(1.65, 2.0); // radians reserved for the start straight
  const rest = Math.PI * 2 - gap;
  const radii: number[] = [];
  const angles: number[] = [];
  for (let i = 0; i < n; i++) {
    const base = gap / 2 + (rest * i) / (n - 1);
    const jitter = i === 0 || i === n - 1 ? 0 : rng.range(-0.2, 0.2) * (rest / (n - 1));
    angles.push(base + jitter);
    radii.push(rng.range(0.86, 1.04));
  }
  // Pinches make tight bends and a direction change; never the two points that bound the straight.
  const pinches = rng.int(1, 2);
  const used = new Set<number>();
  for (let p = 0; p < pinches; p++) {
    const i = rng.int(2, n - 3);
    if (used.has(i) || used.has(i - 1) || used.has(i + 1)) continue;
    used.add(i);
    radii[i] *= rng.range(0.5, 0.66);
  }
  const pushes = rng.int(0, 2);
  for (let p = 0; p < pushes; p++) {
    const i = rng.int(1, n - 2);
    if (!used.has(i) && !used.has(i - 1) && !used.has(i + 1)) radii[i] *= rng.range(1.1, 1.22);
  }
  const aspect = rng.range(1.0, 1.5);
  const R = 200;
  const pts: Pt[] = angles.map((a, i) => ({
    x: Math.cos(a) * radii[i] * R * aspect,
    z: Math.sin(a) * radii[i] * R,
  }));
  const last = pts[pts.length - 1];
  const first = pts[0];
  const ctrl = [...pts, ...straightRun(last, first, 4)];
  return { ctrl: rotate(ctrl, rng.range(0, Math.PI * 2)), crossing: false };
};
