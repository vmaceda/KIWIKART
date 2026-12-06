import { describe, it, expect } from 'vitest';
import { ComboSystem } from '../../src/race/comboSystem';
import { migrate } from '../../src/core/save';
import { TRAILS, HORNS, TRIMS } from '../../src/core/cosmetics';

describe('ComboSystem', () => {
  it('builds multipliers, triggers Fever at 8x, and awards bonus kiwifruit', () => {
    const combo = new ComboSystem();
    expect(combo.multiplier).toBe(1);
    expect(combo.fever).toBe(false);

    for (let i = 1; i <= 7; i++) {
      const res = combo.trigger('DRIFT BOOST!', 150);
      expect(res.count).toBe(i);
      expect(res.feverStarted).toBe(false);
    }
    expect(combo.multiplier).toBe(4);

    const eighth = combo.trigger('BOOST PAD!', 100);
    expect(eighth.count).toBe(8);
    expect(eighth.multiplier).toBe(5);
    expect(eighth.feverStarted).toBe(true);
    expect(combo.fever).toBe(true);
    expect(combo.rank()).toBe('A');
    combo.trigger('SLIPSTREAM!', 100);
    combo.trigger('AIR TRICK!', 120);
    expect(combo.rank()).toBe('S');
    expect(combo.bonusKiwifruit).toBeGreaterThan(0);
  });

  it('jumps straight to Fever on triggerFever (Rival Bounty)', () => {
    const combo = new ComboSystem();
    combo.trigger('DRIFT BOOST!', 150);
    const res = combo.triggerFever('RIVAL BOUNTY!', 500);
    expect(res.count).toBeGreaterThanOrEqual(8);
    expect(res.feverStarted).toBe(true);
    expect(combo.fever).toBe(true);
  });

  it('migrates save data with default cosmetics and S-rank medals', () => {
    const migrated = migrate({ version: 1, kiwifruitBank: 42 });
    expect(migrated.trail).toBe('flame');
    expect(migrated.horn).toBe('beep');
    expect(migrated.trim).toBe('standard');
    expect(migrated.settings.steering).toBe('joystick');
    expect(migrated.settings.orientation).toBe('portrait');
    expect(migrated.biomeSRanks).toEqual({});
    expect(TRAILS.length).toBeGreaterThanOrEqual(4);
    expect(HORNS.length).toBeGreaterThanOrEqual(3);
    expect(TRIMS.length).toBeGreaterThanOrEqual(3);
  });

  it('slows decay while drifting/airborne and resets on timeout or break', () => {
    const combo = new ComboSystem();
    combo.trigger('AIR TRICK!', 120);
    combo.step(4.0, true); // 4.0 * 0.35 = 1.4s used of 4.5s
    expect(combo.count).toBe(1);
    expect(combo.timer).toBeCloseTo(3.1, 2);

    combo.step(4.0, false); // expires
    expect(combo.count).toBe(0);
    expect(combo.bestCombo).toBe(1);

    combo.trigger('KIWIFRUIT!', 50);
    combo.breakCombo();
    expect(combo.count).toBe(0);
    expect(combo.timer).toBe(0);
  });
});
