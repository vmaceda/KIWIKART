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

export { MeshKit };
