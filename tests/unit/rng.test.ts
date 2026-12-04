import { describe, expect, it } from 'vitest';
import { hash32, makeStreams, Rng } from '../../src/core/rng';

describe('Rng', () => {
  it('is deterministic for the same seed', () => {
    const a = new Rng('kiwi');
    const b = new Rng('kiwi');
    for (let i = 0; i < 1000; i++) expect(a.nextU32()).toBe(b.nextU32());
  });
  it('differs for different seeds', () => {
    const a = new Rng('kiwi');
    const b = new Rng('kiwj');
    let same = 0;
    for (let i = 0; i < 100; i++) if (a.nextU32() === b.nextU32()) same++;
    expect(same).toBeLessThan(3);
  });
  it('produces floats in [0, 1) with a sensible mean', () => {
    const r = new Rng('mean');
    let sum = 0;
    for (let i = 0; i < 20000; i++) {
      const v = r.next();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
      sum += v;
    }
    expect(sum / 20000).toBeGreaterThan(0.48);
    expect(sum / 20000).toBeLessThan(0.52);
  });
  it('int is inclusive and in range', () => {
    const r = new Rng('int');
    const seen = new Set<number>();
    for (let i = 0; i < 2000; i++) {
      const v = r.int(2, 5);
      expect(v).toBeGreaterThanOrEqual(2);
      expect(v).toBeLessThanOrEqual(5);
      seen.add(v);
    }
    expect(seen.size).toBe(4);
  });
  it('weighted never picks zero weights', () => {
    const r = new Rng('w');
    for (let i = 0; i < 2000; i++) expect(r.weighted({ a: 0, b: 1, c: 3 })).not.toBe('a');
  });
  it('named streams are independent', () => {
    const s1 = makeStreams('seed');
    const s2 = makeStreams('seed');
    s1.decor.next();
    s1.decor.next();
    expect(s1.layout.next()).toBe(s2.layout.next());
    expect(s1.items.next()).not.toBe(s1.ai.next());
  });
  it('state can be saved and restored', () => {
    const r = new Rng('state');
    r.next();
    const st = r.getState();
    const a = [r.next(), r.next()];
    r.setState(st);
    expect([r.next(), r.next()]).toEqual(a);
  });
  it('hash32 is stable', () => {
    expect(hash32('Kiwi Kart')).toBe(hash32('Kiwi Kart'));
  });
});
