import { describe, expect, it } from 'vitest';
import { Rng } from '../../src/core/rng';
import { LENGTH_ORDER } from '../../src/config/classes';
import { makeSeedCode, parseSeedCode } from '../../src/track/seedCode';

describe('seed codes', () => {
  it('round-trips biome and length class', () => {
    const r = new Rng('codes');
    for (let i = 0; i < 300; i++) {
      const len = LENGTH_ORDER[i % 3];
      const code = makeSeedCode('farm', len, () => r.next());
      expect(code).toMatch(/^FRM-[0-9A-Z]{4}-[0-9A-Z]{3}$/);
      const p = parseSeedCode(code)!;
      expect(p.code).toBe(code);
      expect(p.biome).toBe('farm');
      expect(p.lengthClass).toBe(len);
    }
  });
  it('tolerates case, spaces and confusable letters', () => {
    expect(parseSeedCode('frm 7kq2 m9x')?.code).toBe('FRM-7KQ2-M9X');
    expect(parseSeedCode('FRM-OIL0-000')?.code).toBe('FRM-0110-000');
  });
  it('rejects nonsense', () => {
    expect(parseSeedCode('hello')).toBeNull();
    expect(parseSeedCode('XXX-1234-567')).toBeNull();
  });
});
