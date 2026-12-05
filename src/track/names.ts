/**
 * Track names: a curated place-style name plus a curated English Kiwi descriptor.
 * Te reo Māori words appear ONLY from the curated list below, spelled with macrons.
 * Never build new words from syllables. Review list: docs/culture-and-ip.md.
 */
import type { Rng } from '../core/rng';
import type { BiomeId } from '../biomes/registry';
import type { SignatureId } from './types';

/** Curated te reo Māori words used in names (real words, checked spelling). */
export const TE_REO_NAME_WORDS = ['Pūkeko', 'Kōwhai', 'Tōtara', 'Harakeke', 'Raupō', 'Mānuka'] as const;

const PLACES: Partial<Record<BiomeId, string[]>> = {
  farm: [
    'Woolshed',
    'Back Paddock',
    'Cattle Stop',
    'Haybarn',
    'Shelter Belt',
    'Muddy Gate',
    'Windmill',
    'Milking Shed',
    'Top Paddock',
    'Creek Crossing',
    'Pūkeko',
    'Kōwhai',
    'Tōtara',
    'Harakeke',
    'Raupō',
    'Mānuka',
  ],
  beach: ['Golden Bay', 'Driftwood', 'Shellbank', 'Tidepool', 'Dunes', 'Surf Break', 'Pōhutukawa'],
  alpine: ['Powder Ridge', 'Glacier', 'Tussock', 'Chairlift', 'Snowline', 'Summit'],
  volcanic: ['Basalt', 'Crater Rim', 'Ash Flats', 'Obsidian', 'Caldera', 'Lava Flow'],
};

const DESCRIPTORS: Record<SignatureId | 'any', string[]> = {
  any: ['Run', 'Ramble', 'Loop', 'Dash', 'Scramble', 'Circuit', 'Rally'],
  hairpin: ['Hairpin', 'Switchback', 'Doubleback'],
  carousel: ['Roundabout', 'Merry-go-round', 'Carousel'],
  doubleApex: ['Double Dip', 'Two-step'],
  chicane: ['Shuffle', 'Jink', 'Wiggle'],
  esses: ['Squiggle', 'Snake', 'Wiggle'],
  kink: ['Kink', 'Dogleg'],
  bridgeCrossover: ['Overpass', 'Crossover', 'Figure Eight'],
  jump: ['Leap', 'Airtime', 'Hop'],
  tunnelBend: ['Tunnel Bend'],
  spiralLoop: ['Spiral', 'Corkscrew', 'Loopback'],
  verticalLoop: ['Loop-de-Loop', 'Flip', 'Stunt Loop'],
  splitRoad: ['Fork', 'Twin Lanes', 'Split'],
};

const PLACE_TAILS = ['Flats', 'Rise', 'Gully', 'Corner', 'Hill', 'Valley', 'Bend'];

export function trackName(rng: Rng, biome: BiomeId, biomeName: string, signature: SignatureId): string {
  const places = PLACES[biome] ?? PLACES.farm!;
  let place = rng.pick(places);
  if (TE_REO_NAME_WORDS.includes(place as (typeof TE_REO_NAME_WORDS)[number]))
    place = `${place} ${rng.pick(PLACE_TAILS)}`;
  const pool = rng.chance(0.65) ? DESCRIPTORS[signature] : DESCRIPTORS.any;
  return `${biomeName}: ${place} ${rng.pick(pool)}`;
}
