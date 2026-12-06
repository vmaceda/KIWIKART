/** Hunta the huntaway sheepdog: black and tan, farm bandana, sky-blue racing helmet, goggles & wagging ears. */
import { arms, cheeks, eyes, helmetAndGoggles, MeshKit, type CharacterParts } from './common';

export function buildHunta(): CharacterParts {
  const body = new MeshKit();
  const head = new MeshKit();
  const extra = new MeshKit();
  const black = '#262626';
  const tan = '#c68642';
  body.sphere(0.5, black, [0, 0.5, -0.05], [1, 1.05, 1.05], 16);
  body.sphere(0.3, tan, [0, 0.42, 0.25], [1, 1.1, 0.6], 12);
  body.torus(0.32, 0.07, '#e53935', [0, 0.84, 0.04], [Math.PI / 2, 0, 0]);
  arms(body, tan, 0.55, 0.42);
  head.sphere(0.43, black, [0, 0, 0], [1.05, 0.95, 1], 16);
  head.sphere(0.24, tan, [0, -0.12, 0.3], [1.1, 0.8, 1], 12);
  head.sphere(0.08, '#111111', [0, -0.04, 0.52], [1.2, 0.9, 1], 8);
  head.sphere(0.07, '#ff8fa3', [0.04, -0.25, 0.45], [1, 0.5, 1.2], 8);
  for (const s of [1, -1]) head.sphere(0.07, tan, [0.16 * s, 0.16, 0.33], [1, 0.6, 0.5], 6);
  eyes(head, 0.17, 0.03, 0.32, 0.12, '#6d4c41');
  cheeks(head, 0.26, -0.1, 0.32, 0.065);
  helmetAndGoggles(head, '#1976d2', '#ffeb3b', '#263238');
  for (const s of [1, -1]) extra.sphere(0.17, black, [0.4 * s, -0.14, 0], [0.45, 1.25, 0.8], 10);
  return {
    body,
    head,
    extra,
    headPivot: [0, 1.0, 0.05],
    extraPivot: [0, 1.15, 0.05],
    scale: 1,
    extraMotion: 'wag',
  };
}
