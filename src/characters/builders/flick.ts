/** Flick the pīwakawaka (fantail): tiny, cream belly, white brows, a fanned tail that flicks constantly. */
import { arms, eyes, MeshKit, type CharacterParts } from './common';

export function buildFlick(): CharacterParts {
  const body = new MeshKit();
  const head = new MeshKit();
  const extra = new MeshKit();
  const brown = '#7a6652';
  body.sphere(0.42, brown, [0, 0.45, -0.02], [1, 1.05, 1], 14);
  body.sphere(0.3, '#f2d6a2', [0, 0.38, 0.2], [1, 1.1, 0.6], 12);
  arms(body, brown, 0.5, 0.34);
  // Fanned tail: thin feathers with white edges.
  for (let i = -3; i <= 3; i++) {
    const a = i * 0.24;
    extra.box(
      0.1,
      0.02,
      0.62,
      i % 2 ? '#3d3229' : '#ffffff',
      [Math.sin(a) * 0.28, 0, -Math.cos(a) * 0.28],
      [0.1, a, 0],
    );
  }
  head.sphere(0.38, '#3d3229', [0, 0, 0], [1, 0.95, 1], 14);
  head.sphere(0.2, '#ffffff', [0, -0.2, 0.25], [1.2, 0.6, 0.6], 10);
  head.cone(0.05, 0.14, '#2a2a2a', [0, -0.04, 0.42], [Math.PI / 2, 0, 0]);
  eyes(head, 0.15, 0.06, 0.28, 0.11);
  for (const s of [1, -1]) head.box(0.2, 0.04, 0.06, '#ffffff', [0.16 * s, 0.2, 0.3], [0, 0, 0.2 * s]);
  return {
    body,
    head,
    extra,
    headPivot: [0, 0.92, 0.04],
    extraPivot: [0, 0.45, -0.42],
    scale: 0.85,
    extraMotion: 'flick',
  };
}
