/**
 * Chibi-arcade kart bodies (cosmetic only) inspired by open-wheel racers and kiwifruit-themed karts.
 */
import { MeshKit } from '../render/meshKit';

export type KartBodyId =
  'farmUte' | 'quadBike' | 'mower' | 'jetBoat' | 'tractor' | 'surfBuggy' | 'bachBox' | 'woolBale';

export const KART_BODY_NAMES: Record<KartBodyId, string> = {
  farmUte: 'Classic Racer',
  quadBike: 'Aero Spoiler',
  mower: 'Ride-on Mower',
  jetBoat: 'Kiwi Slice',
  tractor: 'Vintage Tractor',
  surfBuggy: 'Turbo Buggy',
  bachBox: 'Bach Box',
  woolBale: 'Wool-bale Cart',
};

/** Shared open-wheel kart base: tubular frame, bucket seat, steering wheel, sidepods, rear engine & exhaust. */
function addOpenWheelBase(k: MeshKit, paint: string, accent: string): void {
  const dark = '#252630';
  const chrome = '#cfd8dc';
  // Tubular floor pan & chassis frame
  k.box(1.15, 0.14, 2.05, dark, [0, 0.24, 0.02]);
  // Twin sidepods
  for (const s of [1, -1]) {
    k.box(0.32, 0.24, 0.92, paint, [0.56 * s, 0.34, 0.02]);
    k.box(0.34, 0.08, 0.72, accent, [0.57 * s, 0.36, 0.02]);
  }
  // Bucket seat & backrest
  k.box(0.76, 0.16, 0.56, dark, [0, 0.42, -0.14]);
  k.box(0.74, 0.48, 0.14, dark, [0, 0.66, -0.44], [-0.18, 0, 0]);
  // Steering column & chunky wheel
  k.cyl(0.04, 0.04, 0.48, chrome, [0, 0.64, 0.34], [0.55, 0, 0], 8);
  k.torus(0.18, 0.035, dark, [0, 0.84, 0.42], [-0.95, 0, 0]);
  // Exposed rear chrome engine block
  k.box(0.46, 0.3, 0.36, '#78909c', [0, 0.52, -0.82]);
  k.box(0.36, 0.12, 0.28, chrome, [0, 0.7, -0.82]);
  // Angled chrome exhaust pipe
  k.cyl(0.06, 0.08, 0.46, chrome, [0.36, 0.74, -0.98], [-0.65, 0, -0.2], 10);
  k.cyl(0.075, 0.075, 0.08, '#ffd54f', [0.4, 0.82, -1.08], [-0.65, 0, -0.2], 10);
}

/** Classic Racer (Image 1 style): wide front bumper, angled nosecone with number plate, sidepods & chrome engine. */
export function buildFarmUte(paint: string): MeshKit {
  const k = new MeshKit();
  const accent = '#ffe066';
  addOpenWheelBase(k, paint, accent);
  // Wide front bumper
  k.box(1.44, 0.18, 0.32, paint, [0, 0.28, 1.14]);
  k.box(1.36, 0.08, 0.14, accent, [0, 0.36, 1.16]);
  // Angled front nosecone + white number plate
  k.box(0.56, 0.24, 0.68, paint, [0, 0.52, 0.76], [0.34, 0, 0]);
  k.box(0.42, 0.06, 0.36, '#ffffff', [0, 0.62, 0.78], [0.34, 0, 0]);
  // Little front headlights
  for (const s of [1, -1]) k.sphere(0.08, '#fff59d', [0.46 * s, 0.36, 1.24], [1, 1, 0.5], 8);
  return k;
}

/** Aero Spoiler (Image 2 style): racing stripes, twin-pylon rear spoiler wing, front bumper & nosecone. */
export function buildQuadBike(paint: string): MeshKit {
  const k = new MeshKit();
  addOpenWheelBase(k, paint, '#ffffff');
  // Front bumper with white racing stripes
  k.box(1.48, 0.18, 0.34, paint, [0, 0.28, 1.15]);
  for (const s of [1, -1]) k.box(0.1, 0.2, 0.36, '#ffffff', [0.16 * s, 0.29, 1.15]);
  // Angled nosecone with twin stripes & number badge
  k.box(0.58, 0.24, 0.68, paint, [0, 0.52, 0.76], [0.34, 0, 0]);
  k.box(0.42, 0.06, 0.34, '#ffffff', [0, 0.62, 0.78], [0.34, 0, 0]);
  // Twin-pylon rear spoiler wing
  for (const s of [1, -1]) k.box(0.07, 0.44, 0.14, '#252630', [0.44 * s, 0.78, -0.92], [-0.15, 0, 0]);
  k.box(1.36, 0.09, 0.34, paint, [0, 1.0, -0.98], [0.15, 0, 0]);
  k.box(0.44, 0.1, 0.35, '#ffffff', [0, 1.0, -0.98], [0.15, 0, 0]);
  for (const s of [1, -1]) k.box(0.06, 0.24, 0.38, paint, [0.68 * s, 1.0, -0.98], [0.15, 0, 0]);
  return k;
}

/** Kiwi Slice Kart (Image 3 style): fuzzy brown kiwifruit hood, lime flesh, cream core & seed ring! */
export function buildJetBoat(_paint: string): MeshKit {
  const k = new MeshKit();
  const kiwiGreen = '#7ed957';
  const skin = '#8d5a2b';
  addOpenWheelBase(k, kiwiGreen, '#eaffb0');
  // Front kiwifruit-slice bumper & round hood
  k.box(1.38, 0.16, 0.3, kiwiGreen, [0, 0.26, 1.12]);
  k.cyl(0.62, 0.64, 0.2, skin, [0, 0.44, 0.82], [0.22, 0, 0], 18);
  k.cyl(0.56, 0.56, 0.22, kiwiGreen, [0, 0.46, 0.82], [0.22, 0, 0], 18);
  k.cyl(0.24, 0.24, 0.23, '#eaffb0', [0, 0.47, 0.82], [0.22, 0, 0], 14);
  // Ring of tiny black kiwifruit seeds on the hood
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    k.sphere(0.032, '#1f1f24', [Math.cos(a) * 0.34, 0.57 - Math.sin(a) * 0.06, 0.82 + Math.sin(a) * 0.32], [1, 0.5, 1.4], 6);
  }
  // Round kiwifruit-slice seatback behind the driver!
  k.cyl(0.46, 0.46, 0.14, skin, [0, 0.72, -0.48], [Math.PI / 2 - 0.2, 0, 0], 16);
  k.cyl(0.4, 0.4, 0.16, kiwiGreen, [0, 0.72, -0.47], [Math.PI / 2 - 0.2, 0, 0], 16);
  k.cyl(0.16, 0.16, 0.17, '#eaffb0', [0, 0.72, -0.46], [Math.PI / 2 - 0.2, 0, 0], 12);
  return k;
}

/** Turbo Buggy: open-wheel dune/surf kart with bright roll hoops and surfboard fin. */
export function buildSurfBuggy(paint: string): MeshKit {
  const k = new MeshKit();
  const yellow = '#ffea00';
  addOpenWheelBase(k, paint, yellow);
  k.box(1.42, 0.18, 0.3, yellow, [0, 0.28, 1.14]);
  k.box(0.56, 0.22, 0.68, paint, [0, 0.5, 0.76], [0.32, 0, 0]);
  for (const s of [1, -1]) k.cyl(0.045, 0.045, 1.25, yellow, [0.52 * s, 0.82, -0.15], [0.28, 0, 0], 8);
  k.box(1.06, 0.06, 0.06, yellow, [0, 1.38, -0.32]);
  k.box(0.52, 0.06, 1.55, '#00e5ff', [0, 1.44, -0.22]);
  return k;
}

export const AVAILABLE_BODIES: KartBodyId[] = ['farmUte', 'quadBike', 'jetBoat', 'surfBuggy'];

export function buildKartBody(id: KartBodyId, paint: string): MeshKit {
  if (id === 'quadBike') return buildQuadBike(paint);
  if (id === 'jetBoat') return buildJetBoat(paint);
  if (id === 'surfBuggy') return buildSurfBuggy(paint);
  return buildFarmUte(paint);
}

/** One single chunky wheel centred at the origin, for independent steering hubs. */
export function buildWheel(radius: number, rim = '#eceff1'): MeshKit {
  const k = new MeshKit();
  k.cyl(radius, radius, 0.34, '#1c1d24', [0, 0, 0], [0, 0, Math.PI / 2], 16);
  k.cyl(radius * 0.58, radius * 0.58, 0.36, rim, [0, 0, 0], [0, 0, Math.PI / 2], 10);
  k.cyl(radius * 0.28, radius * 0.28, 0.38, '#546e7a', [0, 0, 0], [0, 0, Math.PI / 2], 8);
  return k;
}

/** One axle (two chunky wheels) as a single mesh, pivoting at its centre. */
export function buildAxle(width: number, radius: number, rim = '#eceff1'): MeshKit {
  const k = new MeshKit();
  for (const s of [1, -1]) {
    k.cyl(radius, radius, 0.34, '#1c1d24', [width * s, 0, 0], [0, 0, Math.PI / 2], 16);
    k.cyl(radius * 0.58, radius * 0.58, 0.36, rim, [width * s, 0, 0], [0, 0, Math.PI / 2], 10);
    k.cyl(radius * 0.28, radius * 0.28, 0.38, '#546e7a', [width * s, 0, 0], [0, 0, Math.PI / 2], 8);
  }
  return k;
}
