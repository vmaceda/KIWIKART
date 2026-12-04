/** Per-sample target speeds along the racing line for a given top speed and cornering grip. */
import type { TrackData } from '../track/types';

export function speedProfile(
  t: TrackData,
  topSpeed: number,
  lateralAccel: number,
  brakeDecel: number,
): Float32Array {
  const n = t.n;
  const v = new Float32Array(n);
  for (let i = 0; i < n; i++) v[i] = Math.min(topSpeed, Math.sqrt(lateralAccel * t.lineRadius[i]));
  // Backward passes (braking limit), twice around for the wrap.
  for (let pass = 0; pass < 2; pass++)
    for (let j = n - 1; j >= 0; j--) {
      const next = v[(j + 1) % n];
      const lim = Math.sqrt(next * next + 2 * brakeDecel * t.spacing);
      if (v[j] > lim) v[j] = lim;
    }
  return v;
}
