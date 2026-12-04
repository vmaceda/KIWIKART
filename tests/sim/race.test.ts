import { describe, expect, it } from 'vitest';
import { LENGTH_ORDER } from '../../src/config/classes';
import { ENABLED_ITEMS } from '../../src/config/items';
import { Rng } from '../../src/core/rng';
import { runHeadless } from '../../src/race/headless';
import { makeSeedCode } from '../../src/track/seedCode';

const COUNT = Number(process.env.SIM_SEEDS ?? 8);
const rng = new Rng('simtest');

describe(`headless 8-kart 3-lap races on ${COUNT} seeds (Restricted)`, () => {
  const results = Array.from({ length: COUNT }, (_, i) =>
    runHeadless(
      makeSeedCode('farm', LENGTH_ORDER[i % 3], () => rng.next()),
      'restricted',
    ),
  );

  it('every kart finishes with no NaNs and no stuck events', () => {
    for (const r of results) {
      expect(r.nan).toBe(false);
      expect(r.finished).toBe(8);
      expect(r.stuck).toBe(0);
    }
  });

  it('averages under 1 AI rescue per race', () => {
    const avg = results.reduce((a, r) => a + r.aiRescues, 0) / results.length;
    expect(avg).toBeLessThan(1);
  });

  it('keeps the field within 20 s at Restricted', () => {
    for (const r of results) expect(r.spread).toBeLessThan(20);
  });

  it('the AI uses every enabled item across the races, and items land hits', () => {
    for (const id of ENABLED_ITEMS)
      expect(
        results.reduce((a, r) => a + (r.itemsUsed[id] ?? 0), 0),
        id,
      ).toBeGreaterThan(0);
    expect(results.reduce((a, r) => a + r.hits, 0)).toBeGreaterThan(0);
  });

  it('is deterministic: same seed, same result', () => {
    const code = makeSeedCode('farm', 'short', () => 0.42);
    const a = runHeadless(code, 'restricted');
    const b = runHeadless(code, 'restricted');
    expect(a.times).toEqual(b.times);
    expect(a.itemsUsed).toEqual(b.itemsUsed);
  });
});
