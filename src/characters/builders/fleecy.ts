/** Fleecy the Merino sheep: fluffy cloud-wool puffs, dark face, floppy ears, tiny curled horns. */
import { arms, cheeks, eyes, MeshKit, type CharacterParts } from './common';

export function buildFleecy(): CharacterParts {
  const body = new MeshKit();
  const head = new MeshKit();
  const wool = '#faf7f0';
  const face = '#3d3734';
  const horn = '#e0c699';

  // Fluffy cloud-like wool body
  body.sphere(0.58, wool, [0, 0.5, -0.04], [1.05, 0.95, 1.08], 16);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    body.sphere(0.24, wool, [Math.cos(a) * 0.44, 0.52 + (i % 2) * 0.1, Math.sin(a) * 0.42 - 0.04], [1, 0.9, 1], 8);
  }
  // Cute red racing ribbon collar
  body.torus(0.36, 0.06, '#e53935', [0, 0.9, 0.04], [Math.PI / 2, 0, 0]);
  arms(body, face, 0.56, 0.42);

  // Dark face + fluffy wool crown tuft
  head.sphere(0.42, face, [0, 0, 0], [0.95, 0.92, 1.04], 16);
  head.sphere(0.26, wool, [0, 0.38, -0.02], [1.15, 0.75, 1.05], 10);
  head.sphere(0.18, wool, [-0.16, 0.34, 0.08], [1, 0.85, 1], 8);
  head.sphere(0.18, wool, [0.16, 0.34, 0.08], [1, 0.85, 1], 8);

  // Floppy ears + cute little curled horns
  for (const s of [1, -1]) {
    head.capsule(0.08, 0.24, face, [0.44 * s, -0.02, 0.02], [0.2, 0, -0.8 * s]);
    head.torus(0.11, 0.035, horn, [0.3 * s, 0.28, -0.04], [0, Math.PI / 2, 0.3 * s]);
  }
  eyes(head, 0.16, 0.05, 0.36, 0.12);
  cheeks(head, 0.25, -0.1, 0.33, 0.07);
  // Pink nose
  head.sphere(0.06, '#f48fb1', [0, -0.08, 0.43], [1.2, 0.8, 0.8], 8);

  return { body, head, headPivot: [0, 1.05, 0.08], scale: 1.04 };
}
