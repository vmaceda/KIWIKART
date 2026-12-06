/** Kart bodies (cosmetic only). Farm Ute ships first; the rest arrive with Phase 7 unlocks. */
import { MeshKit } from '../render/meshKit';

export type KartBodyId =
  'farmUte' | 'quadBike' | 'mower' | 'jetBoat' | 'tractor' | 'surfBuggy' | 'bachBox' | 'woolBale';

export const KART_BODY_NAMES: Record<KartBodyId, string> = {
  farmUte: 'Farm Ute',
  quadBike: 'Quad Bike',
  mower: 'Ride-on Mower',
  jetBoat: 'Jet Boat on Wheels',
  tractor: 'Vintage Tractor',
  surfBuggy: 'Surf Buggy',
  bachBox: 'Bach Box',
  woolBale: 'Wool-bale Cart',
};

/** Farm Ute: low chassis, little bonnet with a bull bar, wooden tray at the back, exhaust stack. */
export function buildFarmUte(paint: string): MeshKit {
  const k = new MeshKit();
  const dark = '#2b2b33';
  k.box(1.5, 0.28, 2.3, paint, [0, 0.42, 0]);
  k.box(1.36, 0.36, 0.8, paint, [0, 0.62, 0.78], [-0.12, 0, 0]);
  k.box(1.2, 0.1, 0.5, '#bfe3ff', [0, 0.82, 0.42], [0.5, 0, 0]);
  // Bull bar.
  k.cyl(0.04, 0.04, 1.3, '#cfd8dc', [0, 0.55, 1.22], [0, 0, Math.PI / 2], 6);
  for (const s of [1, -1]) k.cyl(0.04, 0.04, 0.35, '#cfd8dc', [0.5 * s, 0.5, 1.2], [0, 0, 0], 6);
  // Headlights.
  for (const s of [1, -1]) k.sphere(0.09, '#fff59d', [0.45 * s, 0.6, 1.2], [1, 1, 0.5], 8);
  // Wooden tray.
  k.box(1.46, 0.08, 0.85, '#a1887f', [0, 0.6, -0.78]);
  for (const s of [1, -1]) k.box(0.06, 0.22, 0.85, '#8d6e63', [0.7 * s, 0.72, -0.78]);
  k.box(1.46, 0.22, 0.06, '#8d6e63', [0, 0.72, -1.2]);
  // Seat.
  k.box(0.8, 0.18, 0.55, dark, [0, 0.62, -0.1]);
  k.box(0.8, 0.5, 0.14, dark, [0, 0.85, -0.38], [-0.15, 0, 0]);
  // Steering wheel.
  k.torus(0.18, 0.03, dark, [0, 0.95, 0.45], [-1.0, 0, 0]);
  // Exhaust stack.
  k.cyl(0.06, 0.06, 0.6, '#90a4ae', [0.55, 0.85, -0.45], [0, 0, 0], 8);
  // Mudflaps.
  for (const s of [1, -1]) k.box(0.3, 0.3, 0.03, dark, [0.6 * s, 0.25, -1.18]);
  return k;
}

export function buildQuadBike(paint: string): MeshKit {
  const k = new MeshKit();
  const dark = '#2b2b33';
  k.box(1.15, 0.25, 2.0, dark, [0, 0.4, 0]);
  k.box(1.25, 0.22, 0.85, paint, [0, 0.58, 0.65], [-0.15, 0, 0]);
  k.box(1.15, 0.16, 0.75, paint, [0, 0.55, -0.65]);
  k.box(0.65, 0.22, 0.8, dark, [0, 0.68, -0.15]);
  k.cyl(0.04, 0.04, 0.9, '#cfd8dc', [0, 0.95, 0.45], [0, 0, Math.PI / 2], 6);
  for (const s of [1, -1]) k.sphere(0.09, '#fff59d', [0.35 * s, 0.62, 1.05], [1, 1, 0.5], 8);
  return k;
}

export function buildJetBoat(paint: string): MeshKit {
  const k = new MeshKit();
  k.box(1.45, 0.35, 2.5, paint, [0, 0.48, -0.05]);
  k.cone(0.78, 1.0, paint, [0, 0.52, 1.45], [Math.PI / 2, 0, 0], 6);
  k.box(1.2, 0.12, 0.55, '#bfe3ff', [0, 0.82, 0.45], [0.45, 0, 0]);
  k.cyl(0.22, 0.26, 0.5, '#546e7a', [0, 0.52, -1.3], [Math.PI / 2, 0, 0], 10);
  k.box(0.75, 0.22, 0.5, '#2b2b33', [0, 0.65, -0.1]);
  return k;
}

export function buildSurfBuggy(paint: string): MeshKit {
  const k = new MeshKit();
  k.box(1.4, 0.22, 2.2, paint, [0, 0.4, 0]);
  for (const s of [1, -1]) k.cyl(0.05, 0.05, 1.4, '#ffea00', [0.55 * s, 0.85, -0.1], [0.25, 0, 0], 6);
  k.box(1.1, 0.06, 0.06, '#ffea00', [0, 1.42, -0.25]);
  // Surfboard strapped on top!
  k.box(0.55, 0.06, 1.9, '#00e5ff', [0, 1.48, -0.15]);
  k.box(0.75, 0.25, 0.5, '#2b2b33', [0, 0.62, -0.15]);
  return k;
}

export const AVAILABLE_BODIES: KartBodyId[] = ['farmUte', 'quadBike', 'jetBoat', 'surfBuggy'];

export function buildKartBody(id: KartBodyId, paint: string): MeshKit {
  if (id === 'quadBike') return buildQuadBike(paint);
  if (id === 'jetBoat') return buildJetBoat(paint);
  if (id === 'surfBuggy') return buildSurfBuggy(paint);
  return buildFarmUte(paint);
}

/** One single wheel centred at the origin, for independent steering hubs. */
export function buildWheel(radius: number, rim = '#eeeeee'): MeshKit {
  const k = new MeshKit();
  k.cyl(radius, radius, 0.32, '#1e1e24', [0, 0, 0], [0, 0, Math.PI / 2], 14);
  k.cyl(radius * 0.55, radius * 0.55, 0.34, rim, [0, 0, 0], [0, 0, Math.PI / 2], 8);
  return k;
}

/** One axle (two wheels) as a single mesh, pivoting at its centre. */
export function buildAxle(width: number, radius: number, rim = '#eeeeee'): MeshKit {
  const k = new MeshKit();
  for (const s of [1, -1]) {
    k.cyl(radius, radius, 0.32, '#1e1e24', [width * s, 0, 0], [0, 0, Math.PI / 2], 14);
    k.cyl(radius * 0.55, radius * 0.55, 0.34, rim, [width * s, 0, 0], [0, 0, Math.PI / 2], 8);
  }
  return k;
}
