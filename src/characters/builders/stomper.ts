/** Stomper the pūkeko: indigo feathers, crimson racing helmet, red shield beak & dangling orange legs. */
import { arms, cheeks, eyes, helmetAndGoggles, MeshKit, type CharacterParts } from './common';

export function buildStomper(): CharacterParts {
  const body = new MeshKit();
  const head = new MeshKit();
  const indigo = '#3949ab';
  const navy = '#1a237e';
  body.sphere(0.5, indigo, [0, 0.55, -0.05], [0.95, 1.1, 1], 16);
  body.sphere(0.18, '#ffffff', [0, 0.38, -0.5], [1, 0.8, 0.8], 8);
  arms(body, navy, 0.6, 0.4);
  for (const s of [1, -1]) {
    body.cyl(0.05, 0.05, 0.75, '#ff7043', [0.42 * s, 0.2, 0.25], [0.3, 0, 0.9 * s]);
    body.box(0.28, 0.04, 0.22, '#ff7043', [0.75 * s, -0.08, 0.35]);
  }
  head.sphere(0.42, navy, [0, 0, 0], [1, 0.95, 1], 16);
  head.sphere(0.13, '#d32f2f', [0, 0.14, 0.37], [0.9, 1.2, 0.5], 10);
  head.cone(0.11, 0.34, '#d32f2f', [0, -0.05, 0.52], [Math.PI / 2, 0, 0]);
  eyes(head, 0.19, 0.03, 0.3, 0.12, '#b71c1c');
  cheeks(head, 0.27, -0.1, 0.29, 0.065);
  helmetAndGoggles(head, '#d32f2f', '#ffffff', '#263238');
  return { body, head, headPivot: [0, 1.08, 0.05], scale: 1 };
}
