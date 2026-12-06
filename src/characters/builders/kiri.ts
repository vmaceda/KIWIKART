/** Kiri the brown kiwi: chibi fluffy body, curved beak, tiny toes, sky-blue racing helmet & aviator goggles. */
import { arms, cheeks, eyes, helmetAndGoggles, MeshKit, type CharacterParts } from './common';

export function buildKiri(): CharacterParts {
  const body = new MeshKit();
  const head = new MeshKit();
  const brown = '#8d5b32';
  const dark = '#6d4423';
  body.sphere(0.56, brown, [0, 0.48, -0.05], [1.02, 0.96, 1.05], 16);
  // Fluffy feather tufts
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    body.sphere(0.16, dark, [Math.cos(a) * 0.48, 0.48 + Math.sin(a * 2) * 0.08, Math.sin(a) * 0.48 - 0.05], [1, 0.8, 1], 6);
  }
  // Cute kiwi toes peeking out
  for (const s of [1, -1]) {
    body.cyl(0.08, 0.09, 0.22, '#e6b87d', [0.2 * s, 0.12, 0.36]);
    body.box(0.2, 0.06, 0.22, '#e6b87d', [0.2 * s, 0.04, 0.44]);
  }
  arms(body, brown, 0.56, 0.43);

  head.sphere(0.45, brown, [0, 0, 0], [1.02, 0.96, 1], 16);
  head.cone(0.075, 0.88, '#f0cf8e', [0, -0.1, 0.74], [Math.PI / 2 + 0.28, 0, 0]);
  eyes(head, 0.17, 0.03, 0.36, 0.13);
  cheeks(head, 0.28, -0.12, 0.34, 0.075);
  helmetAndGoggles(head, '#1e88e5', '#ffffff', '#263238');
  return { body, head, headPivot: [0, 1.03, 0.08], scale: 1 };
}
