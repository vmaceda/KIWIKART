/** Wiri the Wētā: glossy amber carapace, red racing helmet with sweeping antennae & aviator goggles. */
import { arms, cheeks, eyes, helmetAndGoggles, MeshKit, type CharacterParts } from './common';

export function buildWiri(): CharacterParts {
  const body = new MeshKit();
  const head = new MeshKit();
  const extra = new MeshKit();
  const shell = '#a65319';
  const belly = '#cf8342';
  const dark = '#4e270e';

  body.sphere(0.46, shell, [0, 0.45, -0.05], [0.96, 1.0, 1.15], 14);
  body.sphere(0.38, belly, [0, 0.44, 0.08], [0.85, 0.88, 0.9], 12);
  for (let i = 0; i < 3; i++) {
    body.torus(0.42 - i * 0.04, 0.04, dark, [0, 0.32 + i * 0.16, -0.08], [Math.PI / 2, 0, 0]);
  }
  body.torus(0.32, 0.07, '#7ed957', [0, 0.82, 0.04], [Math.PI / 2, 0, 0]);
  arms(body, shell, 0.48, 0.42);

  head.sphere(0.42, shell, [0, 0, 0], [1.02, 0.94, 0.98], 14);
  eyes(head, 0.16, 0.02, 0.35, 0.13);
  cheeks(head, 0.25, -0.1, 0.31, 0.075);
  for (const s of [1, -1]) head.sphere(0.05, dark, [0.06 * s, -0.16, 0.37]);
  helmetAndGoggles(head, '#e53935', '#ffffff', '#263238');

  for (const s of [1, -1]) {
    extra.cyl(0.025, 0.04, 0.65, dark, [0.16 * s, 0.34, 0.04], [-0.45, 0, -0.35 * s], 6);
    extra.sphere(0.055, '#ffd54f', [0.28 * s, 0.6, -0.1]);
  }

  return {
    body,
    head,
    extra,
    headPivot: [0, 0.98, 0.08],
    extraPivot: [0, 1.15, 0.08],
    extraMotion: 'flick',
    scale: 0.92,
  };
}
