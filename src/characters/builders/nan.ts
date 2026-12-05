/** Gumboot Nan: cozy knitted cardigan, fluffy silver bun, round glasses, iconic green gumboots. */
import { arms, cheeks, eyes, MeshKit, type CharacterParts } from './common';

export function buildNan(): CharacterParts {
  const body = new MeshKit();
  const head = new MeshKit();
  const cardigan = '#00897b';
  const skin = '#f7cbb2';
  const hair = '#eceff1';
  const boot = '#2e7d32';

  // Cozy cardigan + magenta scarf
  body.sphere(0.52, cardigan, [0, 0.5, -0.04], [1.05, 1.02, 0.96], 16);
  body.torus(0.32, 0.08, '#ec407a', [0, 0.88, 0.04], [Math.PI / 2, 0, 0]);
  // Iconic green & yellow-trim gumboots!
  for (const s of [1, -1]) {
    body.cyl(0.12, 0.13, 0.32, boot, [0.22 * s, 0.16, 0.34]);
    body.cyl(0.13, 0.13, 0.05, '#ffeb3b', [0.22 * s, 0.31, 0.34]);
    body.box(0.24, 0.1, 0.32, boot, [0.22 * s, 0.04, 0.42]);
  }
  arms(body, cardigan, 0.54, 0.44);

  // Warm smiling head + silver hair + fluffy bun on top + round glasses
  head.sphere(0.41, skin, [0, 0, 0], [1, 1, 0.98], 16);
  head.sphere(0.43, hair, [0, 0.08, -0.08], [1.04, 0.95, 0.98], 14);
  head.sphere(0.22, hair, [0, 0.45, -0.14], [1, 0.9, 1], 12);
  eyes(head, 0.15, 0.05, 0.36, 0.1);
  cheeks(head, 0.24, -0.08, 0.33, 0.07);
  // Round gold spectacles
  for (const s of [1, -1]) head.torus(0.11, 0.018, '#ffd54f', [0.15 * s, 0.05, 0.41], [0, 0, 0]);
  head.box(0.1, 0.02, 0.02, '#ffd54f', [0, 0.06, 0.41]);

  return { body, head, headPivot: [0, 1.08, 0.06], scale: 1.02 };
}
