/** Mo the Ruru (Morepork owl): plump speckled brown body, huge golden eyes, ear tufts, flapping wings. */
import { cheeks, eyes, MeshKit, type CharacterParts } from './common';

export function buildMo(): CharacterParts {
  const body = new MeshKit();
  const head = new MeshKit();
  const extra = new MeshKit();
  const brown = '#6d4c3d';
  const cream = '#f3e5ab';

  // Plump owl body + cream speckled belly
  body.sphere(0.5, brown, [0, 0.48, -0.04], [1.0, 0.98, 0.98], 16);
  body.sphere(0.38, cream, [0, 0.46, 0.16], [0.85, 0.85, 0.72], 12);
  // Tiny feathered feet
  for (const s of [1, -1]) body.box(0.16, 0.08, 0.22, '#ffb300', [0.18 * s, 0.05, 0.36]);

  // Flapping wings
  for (const s of [1, -1]) {
    extra.sphere(0.24, brown, [0.54 * s, 0, 0], [0.55, 1.1, 0.85], 10, [0, 0, 0.25 * s]);
  }

  // Big round owl head + golden eye rings + ear tufts
  head.sphere(0.46, brown, [0, 0, 0], [1.08, 0.96, 0.96], 16);
  for (const s of [1, -1]) {
    head.sphere(0.17, cream, [0.16 * s, 0.05, 0.32], [1, 1, 0.5], 10);
    head.cone(0.1, 0.28, '#4e342e', [0.3 * s, 0.42, 0.02], [0, 0, -0.35 * s], 6);
  }
  eyes(head, 0.16, 0.05, 0.38, 0.13);
  cheeks(head, 0.28, -0.1, 0.32, 0.06);
  // Cute little curved yellow beak
  head.cone(0.08, 0.18, '#ffb300', [0, -0.05, 0.46], [Math.PI / 2 + 0.3, 0, 0], 6);

  return {
    body,
    head,
    extra,
    headPivot: [0, 1.02, 0.06],
    extraPivot: [0, 0.56, -0.02],
    extraMotion: 'flap',
    scale: 0.94,
  };
}
