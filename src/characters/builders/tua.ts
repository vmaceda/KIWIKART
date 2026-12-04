/** Tua the tuatara: spiky crest, calm ancient smile, and a tiny third eye that winks. */
import { arms, eyes, MeshKit, type CharacterParts } from './common';

export function buildTua(): CharacterParts {
  const body = new MeshKit();
  const head = new MeshKit();
  const green = '#7a8b4a';
  const pale = '#d8d2a0';
  body.sphere(0.55, green, [0, 0.5, -0.05], [1, 1, 1.1], 16);
  body.sphere(0.36, '#a7b56a', [0, 0.42, 0.24], [1, 1, 0.6], 12);
  for (let i = 0; i < 4; i++)
    body.cone(0.06, 0.18, pale, [0, 0.98 - i * 0.12, -0.25 - i * 0.12], [-0.6, 0, 0], 5);
  // Tail curling round the seat.
  body.capsule(0.12, 0.5, green, [0.3, 0.2, -0.55], [1.3, 0.6, 0]);
  arms(body, green, 0.55, 0.44);
  head.sphere(0.42, green, [0, 0, 0.04], [1.08, 0.9, 1.1], 16);
  for (let i = 0; i < 5; i++)
    head.cone(0.05, 0.2, pale, [0, 0.36 - i * 0.02, 0.15 - i * 0.12], [-0.3, 0, 0], 5);
  eyes(head, 0.19, 0.06, 0.32, 0.1, '#5d4037');
  // Third eye (parietal) on top: small and twinkly.
  head.sphere(0.05, '#ffe082', [0, 0.35, 0.18], [1, 0.6, 1], 6);
  // Calm wide smile.
  head.torus(0.2, 0.02, '#2a2238', [0, -0.06, 0.36], [0, 0, Math.PI + 0.35], Math.PI * 0.75);
  return { body, head, headPivot: [0, 1.02, 0.08], scale: 1.08 };
}
