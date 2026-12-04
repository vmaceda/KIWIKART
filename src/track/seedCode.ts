/**
 * Human-shareable seed codes: biome prefix + 7 Crockford base32 characters, e.g. FRM-7KQ2-M9X.
 * The length class is encoded in the first payload character (value mod 3).
 */
import { BIOMES, biomeByPrefix, type BiomeId } from '../biomes/registry';
import { LENGTH_ORDER, type LengthClass } from '../config/classes';

export const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

export interface ParsedSeed {
  code: string;
  biome: BiomeId;
  lengthClass: LengthClass;
}

/** Make a new code from any random source (UI randomness is fine: the code itself is the seed). */
export function makeSeedCode(biome: BiomeId, length: LengthClass, random: () => number): string {
  const chars: string[] = [];
  for (let i = 0; i < 7; i++) chars.push(ALPHABET[Math.floor(random() * 32)]);
  const li = LENGTH_ORDER.indexOf(length);
  // Adjust the first character so its value mod 3 encodes the length class.
  let v = ALPHABET.indexOf(chars[0]);
  v = v - (v % 3) + li;
  if (v > 31) v -= 3;
  chars[0] = ALPHABET[v];
  return `${BIOMES[biome].prefix}-${chars.slice(0, 4).join('')}-${chars.slice(4).join('')}`;
}

/** Parse and normalise a typed code; tolerant of case, spaces, O/0 and I/L/1 confusions. */
export function parseSeedCode(input: string): ParsedSeed | null {
  const clean = input
    .toUpperCase()
    .replace(/[\s_]/g, '')
    .replace(/-/g, '');
  if (clean.length !== 10) return null;
  const prefix = clean.slice(0, 3);
  const biome = biomeByPrefix(prefix);
  if (!biome) return null;
  const payload = clean
    .slice(3)
    .replace(/O/g, '0')
    .replace(/[IL]/g, '1')
    .replace(/U/g, 'V');
  for (const c of payload) if (!ALPHABET.includes(c)) return null;
  const li = ALPHABET.indexOf(payload[0]) % 3;
  return {
    code: `${prefix}-${payload.slice(0, 4)}-${payload.slice(4)}`,
    biome: biome.id,
    lengthClass: LENGTH_ORDER[li],
  };
}
