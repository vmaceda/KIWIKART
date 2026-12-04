/**
 * Figure-eight: two lobes turning opposite ways, joined by two straight diagonals that cross once. The
 * generator raises one diagonal over the other (bridge, at least 7 m separation). Built from pieces; the
 * total turn is zero and the loop is closed by solving the diagonal lengths.
 */
import type { FamilyFn } from './common';
import { piece, walkSegments, type Seg } from './pieceWalk';
import type { Rng } from '../../../core/rng';

function lobe(rng: Rng, dir: number, total: number): Seg[] | null {
  const kinds = rng.shuffle(['sweeper', 'medium', rng.pick(['hairpin', 'chicane', 'sbend', 'doubleApex'])]);
  const segs: Seg[] = [];
  for (const k of kinds) {
    segs.push(...piece(rng, k, dir));
    segs.push({ len: rng.range(15, 45), turn: 0 });
  }
  let pos = 0;
  let neg = 0;
  for (const s of segs) {
    if (s.turn * dir > 0) pos += Math.abs(s.turn);
    else neg += Math.abs(s.turn);
  }
  const f = (total + neg) / pos;
  if (!(f > 0.5 && f < 1.8)) return null;
  for (const s of segs)
    if (s.turn * dir > 0) {
      s.turn *= f;
      s.len *= Math.min(f, 1.4);
    }
  return segs;
}

export const figureEight: FamilyFn = (rng) => {
  const alpha = rng.range(28, 40) * (Math.PI / 180);
  const total = Math.PI + 2 * alpha;
  const diag = rng.range(230, 300);
  const right = lobe(rng, -1, total);
  const left = lobe(rng, 1, total);
  if (!right || !left) return null;
  const segs: Seg[] = [{ len: diag, turn: 0 }, ...right, { len: diag, turn: 0 }, ...left];
  // The two diagonals must be the closure pair: mark other straights as not adjustable by making them
  // shorter than the solver's threshold is not possible, so solve directly here.
  const ctrl = walkSegments(segs);
  return ctrl ? { ctrl, crossing: true } : null;
};
