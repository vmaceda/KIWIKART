/**
 * Piece walk: a sequence of authored pieces (straight, sweeper, medium bend, hairpin, S-bend, chicane,
 * double apex) joined with turtle geometry. Turns are rescaled so the total is exactly one loop, and the
 * small closing gap is spread along the path. Produces the most "designed" feel.
 */
import type { FamilyFn } from './common';
import type { Pt } from '../../spline';
import type { Rng } from '../../../core/rng';

type Seg = { len: number; turn: number }; // turn in radians over len (0 = straight); positive = clockwise here

export function piece(rng: Rng, kind: string, dir: number): Seg[] {
  const deg = Math.PI / 180;
  switch (kind) {
    case 'straight':
      return [{ len: rng.range(50, 120), turn: 0 }];
    case 'sweeper': {
      const R = rng.range(85, 130);
      const a = rng.range(35, 80) * deg;
      return [{ len: R * a, turn: a * dir }];
    }
    case 'medium': {
      const R = rng.range(30, 52);
      const a = rng.range(55, 110) * deg;
      return [{ len: R * a, turn: a * dir }];
    }
    case 'hairpin': {
      const R = rng.range(17, 22);
      const a = rng.range(150, 180) * deg;
      return [
        { len: 30, turn: 0 },
        { len: R * a, turn: a * dir },
        { len: 30, turn: 0 },
      ];
    }
    case 'sbend': {
      const R = rng.range(35, 55);
      const a = rng.range(30, 50) * deg;
      return [
        { len: R * a, turn: -a * dir },
        { len: rng.range(5, 20), turn: 0 },
        { len: R * a * 1.15, turn: a * 1.15 * dir },
      ];
    }
    case 'chicane': {
      const R = rng.range(24, 34);
      const a = rng.range(28, 42) * deg;
      return [
        { len: 20, turn: 0 },
        { len: R * a, turn: -a * dir },
        { len: rng.range(4, 12), turn: 0 },
        { len: R * a, turn: a * dir },
        { len: 20, turn: 0 },
      ];
    }
    case 'doubleApex': {
      const R = rng.range(28, 42);
      const a = rng.range(45, 70) * deg;
      return [
        { len: R * a, turn: a * dir },
        { len: rng.range(15, 28), turn: 0 },
        { len: R * a, turn: a * dir },
      ];
    }
    default:
      return [{ len: 60, turn: 0 }];
  }
}

export const pieceWalk: FamilyFn = (rng) => {
  const dir = 1;
  // Mandatory variety (sweeper, medium, tight, direction change) plus random extras, shuffled.
  const bag = [
    'sweeper',
    'medium',
    rng.pick(['hairpin', 'hairpin', 'chicane']),
    rng.pick(['sbend', 'chicane', 'sbend']),
  ];
  const extras = ['sweeper', 'medium', 'doubleApex', 'straight', 'sbend', 'medium', 'hairpin'];
  const extraCount = rng.int(2, 5);
  for (let i = 0; i < extraCount; i++) bag.push(rng.pick(extras));
  rng.shuffle(bag);
  const segs: Seg[] = [{ len: rng.range(190, 240), turn: 0 }]; // start straight
  for (const k of bag) {
    segs.push(...piece(rng, k, dir));
    if (rng.chance(0.5)) segs.push({ len: rng.range(20, 70), turn: 0 });
  }
  // Scale positive turns so the total is exactly one full loop.
  let pos = 0;
  let neg = 0;
  for (const s of segs) {
    if (s.turn > 0) pos += s.turn;
    else neg += s.turn;
  }
  const f = (Math.PI * 2 - neg) / pos;
  if (!(f > 0.55 && f < 1.6)) return null;
  for (const s of segs) if (s.turn > 0) s.turn *= f;
  const ctrl = walkSegments(segs);
  if (!ctrl) return null;
  return { ctrl, crossing: false };
};

function walk(segs: Seg[], step: number): { path: Pt[]; x: number; z: number; heads: number[] } {
  const path: Pt[] = [];
  const heads: number[] = [];
  let x = 0;
  let z = 0;
  let h = 0;
  for (const s of segs) {
    heads.push(h);
    const steps = Math.max(1, Math.round(s.len / step));
    const dh = s.turn / steps;
    const dl = s.len / steps;
    for (let i = 0; i < steps; i++) {
      path.push({ x, z });
      h += dh / 2;
      x += Math.sin(h) * dl;
      z += Math.cos(h) * dl;
      h += dh / 2;
    }
  }
  return { path, x, z, heads };
}

/**
 * Close the loop by solving for new lengths of two straight segments with well-separated directions
 * (the "solve the final two pieces" step). Returns false if no pair can absorb the gap.
 */
function solveClosure(segs: Seg[]): boolean {
  const { x, z, heads } = walk(segs, 1);
  const straights = segs.map((_, i) => i).filter((i) => segs[i].turn === 0 && segs[i].len >= 15);
  let best: { a: number; b: number; da: number; db: number; cost: number } | null = null;
  for (let p = 0; p < straights.length; p++)
    for (let q = p + 1; q < straights.length; q++) {
      const a = straights[p];
      const b = straights[q];
      const ua = { x: Math.sin(heads[a]), z: Math.cos(heads[a]) };
      const ub = { x: Math.sin(heads[b]), z: Math.cos(heads[b]) };
      const det = ua.x * ub.z - ua.z * ub.x;
      if (Math.abs(det) < 0.35) continue;
      // da*ua + db*ub = -(x, z)
      const da = (-x * ub.z + z * ub.x) / det;
      const db = (-z * ua.x + x * ua.z) / det;
      const la = segs[a].len + da;
      const lb = segs[b].len + db;
      if (la < 12 || lb < 12) continue;
      if ((a === 0 && la < 160) || (b === 0 && lb < 160)) continue;
      const cost = Math.abs(da) + Math.abs(db);
      if (!best || cost < best.cost) best = { a, b, da, db, cost };
    }
  if (!best) return false;
  segs[best.a].len += best.da;
  segs[best.b].len += best.db;
  return true;
}

/** Turtle-walk segments at 2 m steps, close the loop, and return control points every ~26 m. */
export function walkSegments(segsIn: Seg[]): Pt[] | null {
  const segs = segsIn.map((s) => ({ ...s }));
  let perim = 0;
  for (const s of segs) perim += s.len;
  const solved = solveClosure(segs);
  const { path, x, z } = walk(segs, 2);
  const total = path.length;
  if (!solved && Math.hypot(x, z) > perim * 0.22) return null;
  for (let i = 0; i < total; i++) {
    const t = i / total;
    path[i] = { x: path[i].x - x * t, z: path[i].z - z * t };
  }
  const every = 6;
  const ctrl: Pt[] = [];
  for (let i = 0; i < total; i += every) ctrl.push(path[i]);
  return ctrl;
}

export type { Seg };
