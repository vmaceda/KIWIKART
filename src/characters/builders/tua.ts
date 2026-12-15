/** Tua the tuatara: emerald racing helmet with spiky crest mohawk, goggles, third eye & calm smile. */
import { arms, cheeks, eyes, helmetAndGoggles, MeshKit, type CharacterParts } from './common';

export function buildTua(): CharacterParts {
  const body = new MeshKit();
  const head = new MeshKit();
  const green = '#7a8b4a';
  const pale = '#d8d2a0';
  body.sphere(0.55, green, [0, 0.5, -0.05], [1, 1, 1.1], 16);
  body.sphere(0.36, '#a7b56a', [0, 0.42, 0.24], [1, 1, 0.6], 12);
  for (let i = 0; i < 4; i++)
    body.cone(0.06, 0.18, pale, [0, 0.98 - i * 0.12, -0.25 - i * 0.12], [-0.6, 0, 0], 5);
  body.capsule(0.12, 0.5, green, [0.3, 0.2, -0.55], [1.3, 0.6, 0]);
  arms(body, green, 0.55, 0.44);

  head.sphere(0.43, green, [0, 0, 0.04], [1.06, 0.92, 1.08], 16);
  eyes(head, 0.19, 0.02, 0.34, 0.11, '#5d4037');
  cheeks(head, 0.28, -0.1, 0.33, 0.07);
  head.torus(0.2, 0.02, '#2a2238', [0, -0.08, 0.37], [0, 0, Math.PI + 0.35], Math.PI * 0.75);
  helmetAndGoggles(head, '#2e7d32', '#ffd54f', '#1b5e20', 'visor');
  // Spiky pale-gold crest poking right through the helmet!
  for (let i = 0; i < 5; i++)
    head.cone(0.055, 0.22, pale, [0, 0.54 - i * 0.02, 0.1 - i * 0.12], [-0.25, 0, 0], 5);
  head.sphere(0.05, '#ffe082', [0, 0.2, 0.42], [1, 0.7, 0.6], 6);
  return { body, head, headPivot: [0, 1.02, 0.08], scale: 1.08 };
}
