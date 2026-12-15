/** Boomer the kākāpō: chubby mossy-green parrot, royal-purple champion helmet, goggles & gold collar. */
import { arms, cheeks, eyes, helmetAndGoggles, MeshKit, type CharacterParts } from './common';

export function buildBoomer(): CharacterParts {
  const body = new MeshKit();
  const head = new MeshKit();
  const moss = '#7cb342';
  const dark = '#558b2f';
  body.sphere(0.62, moss, [0, 0.55, -0.05], [1.05, 1, 1.05], 16);
  body.sphere(0.42, '#c0ca33', [0, 0.45, 0.28], [1, 1, 0.55], 12);
  body.torus(0.36, 0.07, '#ffd54f', [0, 0.94, 0.04], [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    body.sphere(0.12, dark, [Math.cos(a) * 0.55, 0.65, Math.sin(a) * 0.5 - 0.1], [1, 0.6, 1], 6);
  }
  arms(body, dark, 0.6, 0.48);

  head.sphere(0.47, moss, [0, 0, 0], [1.05, 0.95, 1], 16);
  head.sphere(0.36, '#d4e157', [0, -0.05, 0.24], [1.05, 0.95, 0.5], 14);
  head.cone(0.09, 0.22, '#9e9e9e', [0, -0.13, 0.48], [Math.PI / 2 + 0.5, 0, 0]);
  eyes(head, 0.16, 0.02, 0.4, 0.11, '#3e2723');
  cheeks(head, 0.28, -0.11, 0.35, 0.075);
  helmetAndGoggles(head, '#6a1b9a', '#ffd54f', '#4a148c', 'beanie');
  return { body, head, headPivot: [0, 1.15, 0.05], scale: 1.12 };
}
