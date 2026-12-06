/** Rascal the kea: olive-green parrot, bright orange stunt helmet, goggles, orange underwings & cheeky grin. */
import { arms, cheeks, eyes, helmetAndGoggles, MeshKit, type CharacterParts } from './common';

export function buildRascal(): CharacterParts {
  const body = new MeshKit();
  const head = new MeshKit();
  const extra = new MeshKit();
  const olive = '#6b8e23';
  const darkOlive = '#4e6b18';
  body.sphere(0.5, olive, [0, 0.5, -0.05], [0.98, 1.04, 1], 16);
  body.sphere(0.32, '#8aa83a', [0, 0.45, 0.28], [1, 1.1, 0.6], 12);
  body.torus(0.32, 0.06, '#ff7a1a', [0, 0.85, 0.04], [Math.PI / 2, 0, 0]);
  body.box(0.3, 0.06, 0.45, darkOlive, [0, 0.35, -0.55], [-0.5, 0, 0]);
  arms(body, darkOlive, 0.55, 0.4);
  for (const s of [1, -1]) {
    extra.sphere(0.32, darkOlive, [0.42 * s, 0, -0.05], [0.35, 1, 0.9], 10);
    extra.sphere(0.24, '#ff7a1a', [0.36 * s, -0.04, -0.02], [0.3, 0.9, 0.8], 8);
  }
  head.sphere(0.43, olive, [0, 0, 0], [1, 0.95, 1], 16);
  head.cone(0.11, 0.36, '#3a3a3a', [0, -0.08, 0.45], [Math.PI / 2 + 0.6, 0, 0]);
  head.sphere(0.095, '#3a3a3a', [0, 0.0, 0.4], [1, 1, 1], 8);
  eyes(head, 0.18, 0.04, 0.32, 0.12, '#1a1a1a', 0.25);
  cheeks(head, 0.27, -0.1, 0.32, 0.07);
  head.torus(0.12, 0.02, '#2a2238', [0.12, -0.16, 0.36], [0, 0, Math.PI + 0.3], Math.PI * 0.8);
  helmetAndGoggles(head, '#ff6d00', '#ffffff', '#263238');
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
