/** Stomper the pūkeko: indigo feathers, red shield beak, long legs dangling over the side. */
import { arms, eyes, MeshKit, type CharacterParts } from './common';

export function buildStomper(): CharacterParts {
  const body = new MeshKit();
  const head = new MeshKit();
  const indigo = '#3949ab';
  const navy = '#1a237e';
  body.sphere(0.5, indigo, [0, 0.55, -0.05], [0.95, 1.1, 1], 16);
  body.sphere(0.18, '#ffffff', [0, 0.38, -0.5], [1, 0.8, 0.8], 8);
  arms(body, navy, 0.6, 0.4);
  // Long orange legs dangling over the sides of the kart.
  for (const s of [1, -1]) {
    body.cyl(0.05, 0.05, 0.75, '#ff7043', [0.42 * s, 0.2, 0.25], [0.3, 0, 0.9 * s]);
    body.box(0.28, 0.04, 0.22, '#ff7043', [0.75 * s, -0.08, 0.35]);
  }
  head.sphere(0.4, navy, [0, 0, 0], [1, 0.95, 1], 16);
  // Red frontal shield and beak.
  head.sphere(0.14, '#d32f2f', [0, 0.16, 0.36], [0.9, 1.3, 0.5], 10);
  head.cone(0.11, 0.34, '#d32f2f', [0, -0.04, 0.52], [Math.PI / 2, 0, 0]);
  eyes(head, 0.19, 0.06, 0.28, 0.11, '#b71c1c');
  return { body, head, headPivot: [0, 1.08, 0.05], scale: 1 };
}
