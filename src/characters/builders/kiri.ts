/** Kiri the brown kiwi: round fluffy body, long beak, tiny gumboots, racing goggles. */
import { arms, cheeks, eyes, MeshKit, type CharacterParts } from './common';

export function buildKiri(): CharacterParts {
  const body = new MeshKit();
  const head = new MeshKit();
  const brown = '#8d6e4a';
  const dark = '#6b5136';
  body.sphere(0.56, brown, [0, 0.48, -0.05], [1, 0.95, 1.05], 16);
  // Fluffy tufts.
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    body.sphere(
      0.16,
      dark,
      [Math.cos(a) * 0.5, 0.5 + Math.sin(a * 2) * 0.08, Math.sin(a) * 0.5 - 0.05],
      [1, 0.8, 1],
      6,
    );
  }
  // Gumboots.
  for (const s of [1, -1]) {
    body.cyl(0.11, 0.12, 0.26, '#1b1b1b', [0.2 * s, 0.12, 0.35]);
    body.box(0.22, 0.08, 0.3, '#1b1b1b', [0.2 * s, 0.02, 0.42]);
  }
  arms(body, dark, 0.55, 0.42);
  head.sphere(0.44, brown, [0, 0, 0], [1, 0.95, 1], 16);
  head.cone(0.08, 0.95, '#e6cf9a', [0, -0.12, 0.78], [Math.PI / 2 + 0.25, 0, 0]);
  eyes(head, 0.17, 0.06, 0.34, 0.12);
  cheeks(head, 0.27, -0.1, 0.32, 0.07);
  // Racing goggles pushed up on the forehead.
  for (const s of [1, -1]) head.torus(0.1, 0.035, '#ff8f00', [0.13 * s, 0.33, 0.28], [-0.7, 0, 0]);
  head.torus(0.43, 0.03, '#5d4037', [0, 0.3, 0], [Math.PI / 2 - 0.4, 0, 0]);
  return { body, head, headPivot: [0, 1.05, 0.08], scale: 1 };
}
