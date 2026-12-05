/** Wiri the Wētā: glossy amber carapace, tiny spiny legs, bright scarf, sweeping antennae. */
import { arms, cheeks, eyes, MeshKit, type CharacterParts } from './common';

export function buildWiri(): CharacterParts {
  const body = new MeshKit();
  const head = new MeshKit();
  const extra = new MeshKit();
  const shell = '#9e5018';
  const belly = '#c97a38';
  const dark = '#4e270e';

  // Segmented glossy carapace
  body.sphere(0.46, shell, [0, 0.45, -0.05], [0.95, 1.0, 1.15], 14);
  body.sphere(0.38, belly, [0, 0.44, 0.08], [0.85, 0.88, 0.9], 12);
  for (let i = 0; i < 3; i++) {
    body.torus(0.42 - i * 0.04, 0.04, dark, [0, 0.32 + i * 0.16, -0.08], [Math.PI / 2, 0, 0]);
  }
  // Bright lime racing scarf
  body.torus(0.32, 0.07, '#7ed957', [0, 0.82, 0.04], [Math.PI / 2, 0, 0]);
  arms(body, shell, 0.48, 0.42);

  // Cute round head with big glossy eyes
  head.sphere(0.4, shell, [0, 0, 0], [1.02, 0.92, 0.98], 14);
  eyes(head, 0.16, 0.06, 0.34, 0.13);
  cheeks(head, 0.25, -0.08, 0.3, 0.07);
  // Little mandibles smile
  for (const s of [1, -1]) head.sphere(0.05, dark, [0.06 * s, -0.16, 0.37]);

  // Sweeping antennae (animated with flick!)
  for (const s of [1, -1]) {
    extra.cyl(0.025, 0.04, 0.65, dark, [0.14 * s, 0.28, 0.05], [-0.45, 0, -0.35 * s], 6);
    extra.sphere(0.05, '#ffd54f', [0.26 * s, 0.54, -0.08]);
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
