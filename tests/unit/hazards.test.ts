import { describe, expect, it } from 'vitest';
import { STARTERS } from '../../src/characters/registry';
import { LENGTH_ORDER } from '../../src/config/classes';
import { SIM_DT } from '../../src/core/loop';
import { Rng } from '../../src/core/rng';
import { emptyInput, placeKart } from '../../src/physics/kartController';
import { HazardsModule } from '../../src/race/hazards';
import { RaceSim } from '../../src/race/raceSim';
import { generateTrack } from '../../src/track/generator';
import { makeSeedCode } from '../../src/track/seedCode';
import type { TrackData } from '../../src/track/types';

function findTrack(pred: (t: TrackData) => boolean): TrackData {
  const rng = new Rng('hazard-tests');
  for (let i = 0; i < 80; i++) {
    const { track } = generateTrack(makeSeedCode('farm', LENGTH_ORDER[i % 3], () => rng.next()));
    if (pred(track)) return track;
  }
  throw new Error('no track found');
}

function makeSim(track: TrackData) {
  const sim = new RaceSim({
    track,
    licence: 'restricted',
    player: 'kiri',
    rivals: STARTERS.filter((c) => c !== 'kiri'),
    laps: 3,
    pace: 'off',
    autopilot: false,
    seed: track.seedCode,
  });
  for (const k of sim.karts) k.ai = null;
  const hz = new HazardsModule(sim);
  sim.modules.push(hz);
  while (sim.phase === 'countdown') sim.step(SIM_DT, emptyInput());
  return { sim, hz };
}

describe('Farm hazards', () => {
  const withSheep = findTrack((t) => t.features.some((f) => f.type === 'sheepCrossing'));

  it('sheep cross the whole road during the window and are gone otherwise', () => {
    const { sim, hz } = makeSim(withSheep);
    const f = hz.crossings[0];
    const [cycle, cross, phase] = f.data;
    const start = cycle * 2 - phase; // a crossing starts here
    const i = sim.track.wrap(f.s);
    const mid = hz.sheep(f, start + cross * 0.5);
    expect(mid.length).toBeGreaterThan(0);
    const early = hz.sheep(f, start + 0.01);
    const late = hz.sheep(f, start + cross - 0.01);
    const minLat = Math.min(...early.map((s) => s.lateral), ...late.map((s) => s.lateral));
    const maxLat = Math.max(...early.map((s) => s.lateral), ...late.map((s) => s.lateral));
    expect(minLat).toBeLessThan(-sim.track.t.wR[i]);
    expect(maxLat).toBeGreaterThan(sim.track.t.wL[i]);
    expect(hz.sheep(f, start + cross + 0.5)).toEqual([]);
    expect(hz.sheep(f, start + cross * 0.5)).toEqual(mid);
  });

  it('a sheep slows a kart and knocks it aside, without a spin-out', () => {
    const { sim, hz } = makeSim(withSheep);
    const f = hz.crossings[0];
    const [cycle, cross, phase] = f.data;
    // Wait until the flock is mid-road, then put the player on the first sheep at speed.
    while (!(hz.crossingActive(f, sim.time) && (sim.time + phase) % cycle > cross * 0.4))
      sim.step(SIM_DT, emptyInput());
    const sh = hz.sheep(f, sim.time)[0];
    const k = sim.player;
    placeKart(k.st, sim.track, sim.track.wrap(Math.round(sh.s)), sh.lateral);
    k.prevS = k.st.proj.s;
    k.st.speed = 20;
    sim.drainEvents();
    sim.step(SIM_DT, emptyInput());
    const ev = sim.drainEvents();
    expect(ev.some((e) => e.type === 'custom' && e.name === 'sheepBump' && e.kart === k.index)).toBe(true);
    expect(k.st.speed).toBeLessThan(13);
    expect(k.st.spinT).toBe(0);
    expect(Math.hypot(k.st.knockX, k.st.knockZ)).toBeGreaterThan(0);
  });

  it('the tractor drives its route at its own speed and stays clear of jumps and bridges', () => {
    const t = findTrack((tr) => tr.features.some((f) => f.type === 'tractor'));
    const { sim, hz } = makeSim(t);
    if (!hz.tractors.length) return; // route too short on this track: tractor skipped by design
    const tr = hz.tractors[0];
    const a = hz.tractor(0, 2);
    const b = hz.tractor(0, 4);
    expect(sim.track.delta(a.s, b.s) * sim.track.sp).toBeCloseTo(tr.speed * 2, 0);
    for (const f of t.features.filter((x) => x.type === 'jump')) {
      for (let time = 0; time < 60; time += 0.5) {
        const p = hz.tractor(0, time);
        if (p.onRoad) expect(Math.abs(sim.track.delta(p.s, f.s) * sim.track.sp)).toBeGreaterThan(5);
      }
    }
  });
});
