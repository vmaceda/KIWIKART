/** Surface grip and speed multipliers. Ids are stored per track sample as a byte. */
export const SURFACES = [
  { id: 'tarmac', grip: 1.0, speed: 1.0, offroad: false },
  { id: 'chipseal', grip: 0.98, speed: 0.99, offroad: false },
  { id: 'metal', grip: 0.85, speed: 0.93, offroad: false },
  { id: 'boardwalk', grip: 0.95, speed: 0.99, offroad: false },
  { id: 'grass', grip: 0.8, speed: 0.6, offroad: true },
  { id: 'sand', grip: 0.75, speed: 0.62, offroad: true },
  { id: 'mud', grip: 0.7, speed: 0.5, offroad: true },
  { id: 'snow', grip: 0.7, speed: 0.75, offroad: true },
  { id: 'ice', grip: 0.35, speed: 1.0, offroad: false },
  { id: 'wet', grip: 0.82, speed: 0.98, offroad: false },
  { id: 'caverock', grip: 0.95, speed: 1.0, offroad: false },
  { id: 'cloud', grip: 0.92, speed: 1.0, offroad: false },
  { id: 'cattlestop', grip: 0.9, speed: 0.92, offroad: false },
] as const;

export type SurfaceId = (typeof SURFACES)[number]['id'];
export const SURFACE_INDEX: Record<SurfaceId, number> = Object.fromEntries(
  SURFACES.map((s, i) => [s.id, i]),
) as Record<SurfaceId, number>;
