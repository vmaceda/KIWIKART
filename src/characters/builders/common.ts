import { MeshKit, type V3 } from '../../render/meshKit';

/** A character split into rigid parts for simple bone-free animation. */
export interface CharacterParts {
  body: MeshKit;
  head: MeshKit;
  /** Optional animated extra (tail, ears, wings), pivoting at extraPivot. */
  extra?: MeshKit;
  headPivot: V3;
  extraPivot?: V3;
  /** Overall size multiplier (Boomer is big, Flick is tiny). */
  scale: number;
  /** How the extra part animates. */
  extraMotion?: 'flick' | 'flap' | 'wag' | 'bounce';
}

/** Big friendly eyes: white, iris, pupil and a highlight. Positions are relative to the head kit. */
export function eyes(
  head: MeshKit,
  x: number,
  y: number,
  z: number,
  r: number,
  iris = '#3b2a1a',
  tilt = 0,
): void {
  for (const s of [1, -1]) {
    head.sphere(r, '#ffffff', [x * s, y, z], [1, 1.12, 0.7], 12);
    head.sphere(r * 0.62, iris, [x * s, y - r * 0.05, z + r * 0.42], [1, 1.15, 0.6], 10);
    head.sphere(r * 0.36, '#111111', [x * s, y - r * 0.05, z + r * 0.62], [1, 1.1, 0.6], 8);
    head.sphere(r * 0.16, '#ffffff', [x * s + r * 0.18, y + r * 0.25, z + r * 0.78], [1, 1, 0.6], 6);
    if (tilt)
      head.box(r * 1.4, r * 0.18, r * 0.2, '#2a2238', [x * s, y + r * 1.15, z + r * 0.2], [0, 0, tilt * s]);
  }
}

export function cheeks(head: MeshKit, x: number, y: number, z: number, r: number, color = '#ff9aa2'): void {
  for (const s of [1, -1]) head.sphere(r, color, [x * s, y, z], [1, 0.6, 0.4], 8);
}

/** Simple driving arms reaching to the steering wheel. */
export function arms(body: MeshKit, color: string, y: number, spread: number): void {
  for (const s of [1, -1]) body.capsule(0.09, 0.32, color, [spread * s, y, 0.28], [1.1, 0, 0.35 * s]);
}

/** Chibi open-face racing helmet with centre stripe and chunky aviator goggles (Image 1 & 2 style). */
export function helmetAndGoggles(
  head: MeshKit,
  helmetCol: string,
  stripeCol = '#ffffff',
  goggleStrap = '#263238',
): void {
  // Open-face dome sitting cleanly on the top/back of the head
  head.sphere(0.47, helmetCol, [0, 0.12, -0.05], [1.04, 0.94, 1.06], 16);
  head.box(0.14, 0.28, 0.52, stripeCol, [0, 0.44, -0.04], [-0.25, 0, 0]);
  // Helmet ear guards
  for (const s of [1, -1]) head.sphere(0.14, helmetCol, [0.43 * s, 0.04, -0.02], [0.45, 0.9, 0.85], 10);
  // Goggle strap wrapping the helmet
  head.torus(0.46, 0.045, goggleStrap, [0, 0.24, -0.02], [Math.PI / 2 - 0.28, 0, 0]);
  // Chunky dual aviator goggles with sky-blue reflective lenses
  for (const s of [1, -1]) {
    head.torus(0.125, 0.036, '#cfd8dc', [0.155 * s, 0.27, 0.35], [-0.35, 0.14 * s, 0]);
    head.sphere(0.105, '#7dd3fc', [0.155 * s, 0.27, 0.34], [1, 0.88, 0.45], 10);
  }
  head.box(0.1, 0.04, 0.04, goggleStrap, [0, 0.27, 0.37]);
}

export { MeshKit };
