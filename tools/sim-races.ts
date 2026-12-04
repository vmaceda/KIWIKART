/** npm run sim -- --count 20 [--licence restricted] : headless 8-kart, 3-lap races on random seeds. */
import { Rng } from '../src/core/rng';
import { LENGTH_ORDER, type LicenceId } from '../src/config/classes';
import { runHeadless } from '../src/race/headless';
import { makeSeedCode } from '../src/track/seedCode';

const args = process.argv.slice(2);
const arg = (name: string, def: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : def;
};
const count = Number(arg('count', '10'));
const licence = arg('licence', 'restricted') as LicenceId;
const rng = new Rng(arg('salt', 'sim'));
let allFinish = 0;
let rescues = 0;
let worstSpread = 0;
let stuck = 0;
for (let i = 0; i < count; i++) {
  const code = arg('code', '') || makeSeedCode('farm', LENGTH_ORDER[i % 3], () => rng.next());
  const t0 = performance.now();
  const r = runHeadless(code, licence);
  const ms = performance.now() - t0;
  if (r.finished === 8) allFinish++;
  rescues += r.aiRescues;
  stuck += r.stuck;
  worstSpread = Math.max(worstSpread, r.spread);
  console.log(
    `${code} finished ${r.finished}/8 spread ${r.spread.toFixed(1)}s best lap ${r.bestLap.toFixed(1)}s rescues ${r.aiRescues} stuck ${r.stuck}${r.nan ? ' NaN!' : ''} hits ${r.hits} sheep ${r.events['custom:sheepBump'] ?? 0} tractor ${r.events['custom:tractorBump'] ?? 0} items ${JSON.stringify(r.itemsUsed)} (${ms.toFixed(0)} ms)`,
  );
}
console.log(
  `All finished: ${allFinish}/${count}; avg rescues/race ${(rescues / count).toFixed(2)}; stuck ${stuck}; worst spread ${worstSpread.toFixed(1)} s`,
);
