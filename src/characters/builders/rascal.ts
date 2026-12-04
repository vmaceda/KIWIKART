/** Rascal the kea: olive-green parrot, orange underwings that flash on boost, cheeky grin. */
import { arms, eyes, MeshKit, type CharacterParts } from './common';

export function buildRascal(): CharacterParts {
  const body = new MeshKit();
  const head = new MeshKit();
  const extra = new MeshKit();
  const olive = '#6b8e23';
  const darkOlive = '#4e6b18';
  body.sphere(0.5, olive, [0, 0.5, -0.05], [0.95, 1.05, 1], 16);
  body.sphere(0.32, '#8aa83a', [0, 0.45, 0.28], [1, 1.1, 0.6], 12);
  body.box(0.3, 0.06, 0.45, darkOlive, [0, 0.35, -0.55], [-0.5, 0, 0]);
  arms(body, darkOlive, 0.55, 0.4);
  // Wings with orange undersides (the extra part flaps open on boost).
  for (const s of [1, -1]) {
    extra.sphere(0.32, darkOlive, [0.42 * s, 0, -0.05], [0.35, 1, 0.9], 10);
    extra.sphere(0.24, '#ff7a1a', [0.36 * s, -0.04, -0.02], [0.3, 0.9, 0.8], 8);
  }
  head.sphere(0.42, olive, [0, 0, 0], [1, 0.95, 1], 16);
  // Hooked beak.
  head.cone(0.12, 0.38, '#3a3a3a', [0, -0.08, 0.45], [Math.PI / 2 + 0.6, 0, 0]);
  head.sphere(0.1, '#3a3a3a', [0, 0.0, 0.4], [1, 1, 1], 8);
  eyes(head, 0.18, 0.08, 0.3, 0.11, '#1a1a1a', 0.25);
  // Cheeky grin.
  head.torus(0.12, 0.02, '#2a2238', [0.12, -0.16, 0.36], [0, 0, Math.PI + 0.3], Math.PI * 0.8);
  return {
    body,
    head,
    extra,
    headPivot: [0, 1.0, 0.05],
    extraPivot: [0, 0.6, 0],
    scale: 0.95,
    extraMotion: 'flap',
  };
}
