/** Candidate scoring (Section 4.5). Higher is better. */
import { TRACK } from '../config/track';
import type { Draft } from './geometry';
import { polygonArea } from './spline';
import { cornerVariety } from './validate';
import { SIGNATURE_RANK } from './features';
import type { Corner, SignatureId } from './types';

/** Isoperimetric quotient 4*pi*A/P^2: 1 for a circle, near 0 for a noodle. */
export function isoperimetricQuotient(d: Draft): number {
  // A figure-eight's signed lobes cancel; use the sum of absolute triangle-fan lobes via a split.
  const area = d.crossings.length ? lobeArea(d) : Math.abs(polygonArea(d.x, d.z));
  return (4 * Math.PI * area) / (d.length * d.length);
}

function lobeArea(d: Draft): number {
  const c = d.crossings[0];
  const a = Math.min(c.upper, c.lower);
  const b = Math.max(c.upper, c.lower);
  const lobe = (from: number, to: number) => {
    const xs: number[] = [];
    const zs: number[] = [];
    for (let i = from; i !== to; i = (i + 1) % d.n) {
      xs.push(d.x[i]);
      zs.push(d.z[i]);
    }
    return Math.abs(polygonArea(xs, zs));
  };
  return lobe(a, b) + lobe(b, a);
}

export function scoreDraft(
  d: Draft,
  corners: Corner[],
  signatures: { id: SignatureId }[],
  familyWeight: number,
): { score: number; iq: number } {
  const iq = isoperimetricQuotient(d);
  let score = 0;
  if (iq < TRACK.iqMin || iq > TRACK.iqMax) score -= 2;
  else score += 1 - Math.abs(iq - 0.38) / 0.4;
  const v = cornerVariety(corners, d.n, d.spacing);
  score += ((v.sweeper ? 1 : 0) + (v.medium ? 1 : 0) + (v.tight ? 1 : 0)) / 3;
  score += Math.min(corners.length, 12) / 12;
  score += Math.min(v.dirChanges, 4) / 4;
  const best = signatures.reduce((m, s) => Math.max(m, SIGNATURE_RANK[s.id]), 0);
  score += best * 1.2;
  score += Math.min(new Set(signatures.map((s) => s.id)).size, 4) * 0.1;
  score += familyWeight * 0.5;
  return { score, iq };
}
