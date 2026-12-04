/**
 * Biome registry. Each biome defines look, generator weights, hazards and music.
 * Phase 1-5 ships Farm Country; the others are listed (for seed codes and menus) but marked unavailable.
 */
import type { FamilyId } from '../track/types';
import { FARM } from './farm/def';

export type BiomeId =
  | 'farm'
  | 'beach'
  | 'springs'
  | 'alpine'
  | 'welly'
  | 'grotto'
  | 'fiord'
  | 'volcanic'
  | 'goldrush'
  | 'whale'
  | 'city'
  | 'aurora';

export interface BiomePalette {
  sky: [string, string]; // zenith, horizon
  fog: string;
  fogNear: number;
  fogFar: number;
  ground: string;
  groundFar: string;
  road: string;
  roadEdge: string;
  centreLine: string;
  verge: string;
  kerbA: string;
  kerbB: string;
  sun: string;
  ambientSky: string;
  ambientGround: string;
}

export interface BiomeDef {
  id: BiomeId;
  name: string;
  prefix: string; // seed code prefix, 3 letters
  available: boolean;
  families: Partial<Record<Exclude<FamilyId, 'template'>, number>>;
  halfWidth: [number, number];
  elevationAmp: number;
  jumpChance: number;
  roadSurface: string;
  vergeSurface: string;
  palette: BiomePalette;
  hazards: string[];
  music: string;
}

const stub = (id: BiomeId, name: string, prefix: string): BiomeDef => ({
  ...FARM,
  id,
  name,
  prefix,
  available: false,
  hazards: [],
});

export const BIOMES: Record<BiomeId, BiomeDef> = {
  farm: FARM,
  springs: stub('springs', 'Steamy Springs', 'GEO'),
  beach: stub('beach', 'Bach Beach', 'BCH'),
  alpine: stub('alpine', 'Alpine Ski Field', 'ALP'),
  welly: stub('welly', 'Windy Welly', 'WEL'),
  grotto: stub('grotto', 'Glowworm Grotto', 'GLO'),
  fiord: stub('fiord', 'Fiord Falls', 'FIO'),
  volcanic: stub('volcanic', 'Volcanic Plateau', 'VOL'),
  goldrush: stub('goldrush', 'Gold Rush Country', 'GLD'),
  whale: stub('whale', 'Whale Coast', 'WHL'),
  city: stub('city', 'City Lights', 'CTY'),
  aurora: stub('aurora', 'Aurora Sky Road', 'AUR'),
};

export const BIOME_ORDER: BiomeId[] = [
  'farm',
  'beach',
  'springs',
  'alpine',
  'welly',
  'grotto',
  'fiord',
  'volcanic',
  'goldrush',
  'whale',
  'city',
  'aurora',
];

export function biomeByPrefix(prefix: string): BiomeDef | undefined {
  const p = prefix.toUpperCase();
  return BIOME_ORDER.map((id) => BIOMES[id]).find((b) => b.prefix === p);
}

export const availableBiomes = (): BiomeDef[] =>
  BIOME_ORDER.map((id) => BIOMES[id]).filter((b) => b.available);
