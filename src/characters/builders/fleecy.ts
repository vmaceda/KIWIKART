/** Fleecy the Merino sheep: cloud-wool puffs, teal-orange racing helmet, curled horns & goggles. */
import { arms, cheeks, eyes, helmetAndGoggles, MeshKit, type CharacterParts } from './common';

export function buildFleecy(): CharacterParts {
  const body = new MeshKit();
  const head = new MeshKit();
  const wool = '#faf7f0';
  const face = '#3d3734';
  const horn = '#e6c280';

  body.sphere(0.58, wool, [0, 0.5, -0.04], [1.06, 0.96, 1.08], 16);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    body.sphere(0.24, wool, [Math.cos(a) * 0.44, 0.52 + (i % 2) * 0.1, Math.sin(a) * 0.42 - 0.04], [1, 0.9, 1], 8);
  }
  body.torus(0.36, 0.06, '#ff7043', [0, 0.9, 0.04], [Math.PI / 2, 0, 0]);
  arms(body, face, 0.56, 0.42);

  head.sphere(0.43, face, [0, 0, 0], [0.98, 0.94, 1.04], 16);
  head.sphere(0.22, wool, [0, 0.2, 0.24], [1.1, 0.55, 0.65], 8);
  for (const s of [1, -1]) {
    head.capsule(0.08, 0.24, face, [0.46 * s, -0.06, 0.02], [0.2, 0, -0.85 * s]);
    head.torus(0.12, 0.04, horn, [0.42 * s, 0.16, -0.04], [0, Math.PI / 2, 0.35 * s]);
  }
  eyes(head, 0.16, 0.02, 0.37, 0.13);
  cheeks(head, 0.26, -0.11, 0.34, 0.075);
  head.sphere(0.06, '#f48fb1', [0, -0.09, 0.44], [1.2, 0.8, 0.8], 8);
  helmetAndGoggles(head, '#00acc1', '#ff7043', '#ff7043', 'beanie');

  return { body, head, headPivot: [0, 1.04, 0.08], scale: 1.04 };
}
