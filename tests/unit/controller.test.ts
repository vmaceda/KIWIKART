import { describe, expect, it } from 'vitest';
import { KART } from '../../src/config/kart';
import { SIM_DT } from '../../src/core/loop';
import {
  emptyInput,
  makeKartState,
  makeStats,
  stepKart,
  type KartInput,
} from '../../src/physics/kartController';
import { TrackSpace } from '../../src/physics/trackSpace';
import { generateTrack } from '../../src/track/generator';

const { track } = generateTrack('FRM-3HQ6-SAH');
const ts = new TrackSpace(track);
// Grid slot 0 sits on the start straight, facing along the road.
const start = track.n - 60;

function run(
  k: ReturnType<typeof makeKartState>,
  stats: ReturnType<typeof makeStats>,
  input: Partial<KartInput>,
  seconds: number,
) {
  const inp = { ...emptyInput(), ...input };
  const steps = Math.round(seconds / SIM_DT);
  const evs = [];
  for (let i = 0; i < steps; i++) evs.push(stepKart(k, inp, stats, ts, SIM_DT));
  return evs;
}

describe('arcade kart controller', () => {
  it('reaches 90% of top speed in about 2.1 s (medium class)', () => {
    const stats = makeStats(30, 'medium', { spd: 3, acc: 3, hdl: 3, wt: 3, off: 3 });
    const k = makeKartState(ts, start - 40, 0);
    let t = 0;
    while (k.speed < stats.topSpeed * 0.9 && t < 6) {
      stepKart(k, { ...emptyInput(), throttle: 1 }, stats, ts, SIM_DT);
      t += SIM_DT;
    }
    expect(t).toBeGreaterThan(1.8);
    expect(t).toBeLessThan(2.5);
  });

  it('light karts accelerate faster than heavy ones', () => {
    const time90 = (w: 'light' | 'heavy') => {
      const stats = makeStats(30, w, { spd: 3, acc: 3, hdl: 3, wt: 3, off: 3 });
      const k = makeKartState(ts, start - 40, 0);
      let t = 0;
      while (k.speed < stats.topSpeed * 0.9 && t < 6) {
        stepKart(k, { ...emptyInput(), throttle: 1 }, stats, ts, SIM_DT);
        t += SIM_DT;
      }
      return t;
    };
    expect(time90('light')).toBeLessThan(time90('heavy'));
  });

  it('digital full lock ramps instead of snapping the kart round', () => {
    const stats = makeStats(30, 'medium', { spd: 3, acc: 3, hdl: 3, wt: 3, off: 3 });
    const k = makeKartState(ts, start - 40, 0);
    k.speed = 28;
    const h0 = k.heading;
    run(k, stats, { throttle: 1, steer: 1 }, 0.1);
    expect(Math.abs(k.heading - h0)).toBeLessThan(0.06);
  });

  it('drift charges mini-turbo tiers at 0.8 / 1.6 / 2.6 s and boosts on release', () => {
    const stats = makeStats(30, 'medium', { spd: 3, acc: 3, hdl: 3, wt: 3, off: 3 });
    const k = makeKartState(ts, start - 40, 0);
    k.speed = 25;
    k.velHeading = k.heading;
    // Hop into a drift (steer then press drift); keep holding.
    run(k, stats, { throttle: 1, steer: 1 }, 0.05);
    const tiers: { tier: number; t: number }[] = [];
    let t = 0;
    let airborne = 0;
    for (let i = 0; i < Math.round(2.9 / SIM_DT); i++) {
      const ev = stepKart(k, { ...emptyInput(), throttle: 1, steer: 0.3, drift: true }, stats, ts, SIM_DT);
      t += SIM_DT;
      if (!k.grounded) airborne += SIM_DT;
      if (ev.tierUp) tiers.push({ tier: ev.tierUp, t: t - airborne });
      k.x = ts.pointAt(start - 40, 0).x; // keep it in the open so walls do not interfere
      k.z = ts.pointAt(start - 40, 0).z;
    }
    expect(tiers.map((x) => x.tier)).toEqual([1, 2, 3]);
    expect(tiers[0].t).toBeLessThan(0.6);
    expect(tiers[1].t).toBeLessThan(1.2);
    expect(tiers[2].t).toBeLessThan(2.0);
    const ev = stepKart(k, { ...emptyInput(), throttle: 1 }, stats, ts, SIM_DT);
    expect(ev.turbo).toBe(3);
    expect(k.boostT).toBeGreaterThan(KART.drift.tiers[2].boost - 0.05);
  });

  it('latches drift mid-hop when player presses drift just before steering', () => {
    const stats = makeStats(30, 'medium', { spd: 3, acc: 3, hdl: 3, wt: 3, off: 3 });
    const k = makeKartState(ts, start - 40, 0);
    k.speed = 25;
    k.velHeading = k.heading;
    stepKart(k, { ...emptyInput(), throttle: 1, drift: true }, stats, ts, SIM_DT);
    expect(k.drift.active).toBe(false);
    const ev = stepKart(k, { ...emptyInput(), throttle: 1, steer: 1, drift: true }, stats, ts, SIM_DT);
    expect(k.drift.active).toBe(true);
    expect(ev.driftStart).toBe(true);
  });

  it('glancing wall contact slides with a small speed loss', () => {
    const stats = makeStats(30, 'medium', { spd: 3, acc: 3, hdl: 3, wt: 3, off: 3 });
    const k = makeKartState(ts, start - 60, track.bL[start - 60] - 1.4);
    k.speed = 25;
    k.heading = k.velHeading = ts.headingAt(start - 60) + 0.15; // nose slightly toward the left wall
    run(k, stats, { throttle: 1 }, 0.5);
    expect(k.speed).toBeGreaterThan(20);
    expect(k.proj.lateral).toBeLessThanOrEqual(track.bL[k.proj.i] - KART.radius + 0.05);
  });

  it('head-on wall contact bounces back and never passes the wall', () => {
    const stats = makeStats(30, 'medium', { spd: 3, acc: 3, hdl: 3, wt: 3, off: 3 });
    const k = makeKartState(ts, start - 60, 0);
    k.speed = 20;
    k.heading = k.velHeading = ts.headingAt(start - 60) + Math.PI / 2; // straight at the left wall
    let bounced = false;
    for (let i = 0; i < 120; i++) {
      stepKart(k, emptyInput(), stats, ts, SIM_DT);
      if (k.speed < 0) bounced = true;
      expect(k.proj.lateral).toBeLessThanOrEqual(track.bL[k.proj.i] - KART.radius + 0.05);
    }
    expect(bounced).toBe(true);
  });

  it('braking cancels a boost', () => {
    const stats = makeStats(30, 'medium', { spd: 3, acc: 3, hdl: 3, wt: 3, off: 3 });
    const k = makeKartState(ts, start - 40, 0);
    k.speed = 20;
    k.boostT = 1;
    run(k, stats, { brake: 1 }, 0.1);
    expect(k.boostT).toBe(0);
  });
});
