/**
 * npm run tracks:sweep -- --count 2000 [--biome farm] [--length medium]
 * Validates the generator across seeds: pass rate without fallback, fallback rate, failure reasons, timing.
 */
import { BIOMES, type BiomeId } from '../src/biomes/registry';
import { LENGTH_ORDER, type LengthClass } from '../src/config/classes';
import { Rng } from '../src/core/rng';
import { generateTrack } from '../src/track/generator';
import { makeSeedCode } from '../src/track/seedCode';

const args = process.argv.slice(2);
const arg = (name: string, def: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : def;
};
const count = Number(arg('count', '200'));
const biome = arg('biome', 'farm') as BiomeId;
const lengthArg = arg('length', 'all');
const rng = new Rng(arg('salt', 'sweep'));

const times: number[] = [];
let fallback = 0;
let failed = 0;
const reasons: Record<string, number> = {};
const families: Record<string, number> = {};
const sigs: Record<string, number> = {};
for (let i = 0; i < count; i++) {
  const len: LengthClass = lengthArg === 'all' ? LENGTH_ORDER[i % 3] : (lengthArg as LengthClass);
  const code = makeSeedCode(biome, len, () => rng.next());
  const t0 = performance.now();
  try {
    const { track, stats } = generateTrack(code);
    times.push(performance.now() - t0);
    if (stats.fallback) fallback++;
    for (const [k, v] of Object.entries(stats.reasons)) reasons[k] = (reasons[k] ?? 0) + v;
    families[track.meta.family] = (families[track.meta.family] ?? 0) + 1;
    sigs[track.meta.signature] = (sigs[track.meta.signature] ?? 0) + 1;
  } catch (e) {
    failed++;
    console.error(code, (e as Error).message);
  }
}
times.sort((a, b) => a - b);
const pct = (p: number) => times[Math.min(times.length - 1, Math.floor(times.length * p))]?.toFixed(1);
console.log(`Biome ${BIOMES[biome].name}, ${count} seeds`);
console.log(`Pass without fallback: ${(((count - fallback - failed) / count) * 100).toFixed(2)}%`);
console.log(`Fallback: ${fallback} (${((fallback / count) * 100).toFixed(2)}%), hard failures: ${failed}`);
console.log(`Generation ms p50 ${pct(0.5)} p95 ${pct(0.95)} max ${pct(1)}`);
console.log('Families:', families);
console.log('Signatures:', sigs);
console.log(
  'Candidate rejection reasons:',
  Object.entries(reasons).sort((a, b) => b[1] - a[1]),
);
if (failed > 0) process.exitCode = 1;
