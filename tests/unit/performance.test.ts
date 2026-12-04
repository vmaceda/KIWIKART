import { describe, it, expect } from 'vitest';
import { generateTrack } from '../../src/track/generator';
import { TrackSpace } from '../../src/physics/trackSpace';
import { RaceSim } from '../../src/race/raceSim';
import { TrackFeaturesModule } from '../../src/race/trackFeatures';
import { HazardsModule } from '../../src/race/hazards';
import { ItemsModule } from '../../src/items/itemSystem';
import { STARTERS } from '../../src/characters/registry';
import { SIM_DT } from '../../src/core/loop';
import { emptyInput } from '../../src/physics/kartController';

describe('Performance budgets', () => {
  it('generates Farm Country tracks within budget', () => {
    const seeds = ['FRM-7KQ2-M9X', 'FRM-4B8N-P2J', 'FRM-9W3C-K5T', 'FRM-2H6R-V8D', 'FRM-5M1P-Z4G'];
    const t0 = performance.now();
    for (const s of seeds) {
      const { track } = generateTrack(s);
      expect(track.n).toBeGreaterThan(200);
    }
    const elapsed = performance.now() - t0;
    expect(elapsed / seeds.length).toBeLessThan(1500);
  });

  it('steps an 8-kart race with items and hazards faster than 10x real-time', () => {
    const { track } = generateTrack('FRM-7KQ2-M9X');
    const sim = new RaceSim({
      track,
      seed: 'perf-race',
      licence: 'restricted',
      player: STARTERS[0],
      rivals: STARTERS.slice(1),
      laps: 3,
      autopilot: true,
      pace: 'mild',
    });
    sim.modules.push(new TrackFeaturesModule(), new HazardsModule(sim), new ItemsModule(sim));

    const inp = emptyInput();
    const steps = 120 * 20; // 20 seconds of simulated 120 Hz race time
    const t0 = performance.now();
    for (let i = 0; i < steps; i++) sim.step(SIM_DT, inp);
    const elapsed = performance.now() - t0;

    expect(elapsed).toBeLessThan(2000);
    for (const k of sim.karts) {
      expect(Number.isFinite(k.st.x + k.st.z + k.st.speed)).toBe(true);
    }
  });

  it('projects 10,000 track-space queries within 150 ms', () => {
    const { track } = generateTrack('FRM-7KQ2-M9X');
    const space = new TrackSpace(track);
    const out = { i: 0, t: 0, s: 0, lateral: 0 };
    const t0 = performance.now();
    for (let k = 0; k < 10000; k++) {
      const idx = k % track.n;
      space.project(track.px[idx] + 1.5, track.pz[idx] - 1.5, idx, out);
    }
    const elapsed = performance.now() - t0;
    expect(elapsed).toBeLessThan(150);
  });
});
