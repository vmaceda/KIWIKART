/**
 * Elongated: dog-bone and paperclip shapes built from pieces. A long top straight (the start straight),
 * a broad end, a pinched or kinked bottom side, and a tight end. Turns are scaled to close one loop.
 */
import type { FamilyFn } from './common';
import { piece, walkSegments, type Seg } from './pieceWalk';

export const elongated: FamilyFn = (rng) => {
  const deg = Math.PI / 180;
  const style = rng.pick(['dogbone', 'paperclip'] as const);
  const segs: Seg[] = [{ len: rng.range(240, 320), turn: 0 }];
  // Broad end: a big sweeper pair or a carousel-like arc.
  const R1 = rng.range(55, 85);
  if (rng.chance(0.5)) segs.push({ len: R1 * Math.PI, turn: Math.PI });
  else {
    const a = rng.range(80, 100) * deg;
    segs.push(
      { len: R1 * a, turn: a },
      { len: rng.range(20, 50), turn: 0 },
      { len: R1 * (Math.PI - a), turn: Math.PI - a },
    );
  }
  // Bottom side.
  segs.push({ len: rng.range(40, 80), turn: 0 });
  if (style === 'dogbone') {
    const R = rng.range(35, 55);
    const a = rng.range(28, 45) * deg;
    segs.push({ len: R * a, turn: -a }, { len: rng.range(30, 70), turn: 0 }, { len: R * a, turn: -a });
    segs.push(...piece(rng, 'medium', 1));
  } else {
    segs.push(...piece(rng, rng.pick(['sbend', 'chicane']), 1));
    segs.push({ len: rng.range(40, 80), turn: 0 });
    segs.push(...piece(rng, 'medium', 1));
  }
  segs.push({ len: rng.range(30, 60), turn: 0 });
  // Tight end.
  segs.push(...piece(rng, 'hairpin', 1));
  // Scale positive turns to make exactly one loop.
  let pos = 0;
  let neg = 0;
  for (const s of segs) {
    if (s.turn > 0) pos += s.turn;
    else neg += s.turn;
  }
  const f = (Math.PI * 2 - neg) / pos;
  if (!(f > 0.6 && f < 1.5)) return null;
  for (const s of segs)
    if (s.turn > 0) {
      s.turn *= f;
      s.len *= f;
    }
  const ctrl = walkSegments(segs);
  return ctrl ? { ctrl, crossing: false } : null;
};
