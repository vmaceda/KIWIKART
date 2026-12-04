/** Kora the kororā (little blue penguin): slate-blue tuxedo, white belly, surf wax on the kart. */
import { cheeks, eyes, MeshKit, type CharacterParts } from './common';

export function buildKora(): CharacterParts {
  const body = new MeshKit();
  const head = new MeshKit();
  const extra = new MeshKit();
  const blue = '#4a6fa5';
  body.sphere(0.5, blue, [0, 0.5, -0.05], [0.95, 1.1, 0.95], 16);
  body.sphere(0.4, '#f5f5f5', [0, 0.45, 0.16], [0.95, 1.1, 0.6], 14);
  for (const s of [1, -1]) body.box(0.14, 0.06, 0.2, '#f4a7b9', [0.18 * s, 0.03, 0.4]);
  for (const s of [1, -1]) extra.sphere(0.26, blue, [0.46 * s, 0, 0.05], [0.3, 1, 0.7], 10);
  head.sphere(0.41, blue, [0, 0, 0], [1, 0.95, 1], 16);
  head.sphere(0.26, '#f5f5f5', [0, -0.16, 0.2], [1.2, 0.7, 0.7], 12);
  head.cone(0.07, 0.22, '#2b2b2b', [0, -0.04, 0.47], [Math.PI / 2, 0, 0]);
  eyes(head, 0.16, 0.08, 0.32, 0.11);
  cheeks(head, 0.24, -0.08, 0.32, 0.06);
  return {
    body,
    head,
    extra,
    headPivot: [0, 1.0, 0.05],
    extraPivot: [0, 0.55, 0],
    scale: 0.92,
    extraMotion: 'flap',
  };
}
