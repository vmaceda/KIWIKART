/**
 * Hand-authored fallback layouts (3 per biome; Farm Country shares these generic ones for now). Used only
 * when no generated candidate passes validation. The seed then only affects decoration and hazards.
 */
import type { Pt } from '../spline';
import { walkSegments, type Seg } from './families/pieceWalk';

const d = Math.PI / 180;
const arc = (R: number, deg: number): Seg => ({ len: R * Math.abs(deg) * d, turn: deg * d });
const st = (len: number): Seg => ({ len, turn: 0 });

const TEMPLATES: Seg[][] = [
  // "Paddock Loop": long straight, sweeper, hairpin, esses, medium.
  [
    st(230),
    arc(85, 75),
    st(60),
    arc(40, 80),
    st(40),
    arc(22, 165),
    st(50),
    arc(45, -40),
    st(12),
    arc(45, 55),
    st(60),
    arc(70, 70),
    st(40),
    arc(38, -35),
    st(10),
    arc(38, 65),
  ],
  // "Woolshed Kidney": two sweepers and a double apex with an S-bend.
  [
    st(220),
    arc(95, 70),
    st(50),
    arc(35, 60),
    st(20),
    arc(35, 60),
    st(60),
    arc(48, -45),
    st(14),
    arc(48, 70),
    st(40),
    arc(20, 140),
    st(60),
    arc(75, 40),
  ],
  // "Shelter Belt Dogleg": chicane, hairpin and a fast sweeper.
  [
    st(240),
    arc(19, 120),
    st(70),
    arc(30, -38),
    st(8),
    arc(30, 38),
    st(80),
    arc(90, 80),
    st(50),
    arc(42, 90),
    st(40),
    arc(60, -30),
    st(20),
    arc(55, 90),
  ],
];

export function templateCtrl(index: number): Pt[] {
  const segs = TEMPLATES[index % TEMPLATES.length].map((s) => ({ ...s }));
  // Rescale positive turns so the loop closes exactly one turn.
  let pos = 0;
  let neg = 0;
  for (const s of segs) {
    if (s.turn > 0) pos += s.turn;
    else neg += s.turn;
  }
  const f = (Math.PI * 2 - neg) / pos;
  for (const s of segs) if (s.turn > 0) s.turn *= f;
  const ctrl = walkSegments(segs);
  if (!ctrl) throw new Error('template does not close');
  return ctrl;
}

export const TEMPLATE_COUNT = TEMPLATES.length;
