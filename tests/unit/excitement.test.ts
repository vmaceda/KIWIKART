import { describe, it, expect } from 'vitest';
import { PerspectiveCamera } from 'three';
import { ChaseCamera } from '../../src/render/camera';
import { ItemsModule } from '../../src/items/itemSystem';
import { ENABLED_ITEMS } from '../../src/config/items';
import { availableBiomes } from '../../src/biomes/registry';
import { BUILDERS, buildCharacter } from '../../src/characters/builders';
import { CHARACTERS, type CharacterId } from '../../src/characters/registry';
import { evaluateMissions, racerRank } from '../../src/core/missions';
import { DEFAULT_SAVE } from '../../src/core/save';
import { RaceSim } from '../../src/race/raceSim';
import { STARTERS } from '../../src/characters/registry';
import { AiDriver } from '../../src/ai/driver';
import { speedProfile } from '../../src/ai/speedProfile';
import { LICENCES } from '../../src/config/classes';
import { SIM_DT } from '../../src/core/loop';
import { emptyInput, makeKartState, makeStats, placeKart, stepKart } from '../../src/physics/kartController';
import { TrackSpace } from '../../src/physics/trackSpace';
import { generateTrack } from '../../src/track/generator';
import { makeSeedCode } from '../../src/track/seedCode';
import { Rng } from '../../src/core/rng';
import type { FeatureType } from '../../src/track/types';

describe('Excitement features: loops, tunnels, split roads & faster karts', () => {
  it('boosts licence top speeds by ~12%', () => {
    expect(LICENCES.learner.topSpeed).toBe(25);
    expect(LICENCES.restricted.topSpeed).toBe(29);
    expect(LICENCES.full.topSpeed).toBe(34);
    expect(LICENCES.northern.topSpeed).toBe(34);
  });

  it('procedurally generates vertical loops, tunnels, median splits, and fork splits across seeds', () => {
    const rng = new Rng('excitement-sweep');
    const seen = new Set<FeatureType>();
    for (let i = 0; i < 30; i++) {
      const code = makeSeedCode('farm', 'medium', () => rng.next());
      const { track } = generateTrack(code);
      for (const f of track.features) seen.add(f.type);
    }
    expect(seen.has('verticalLoop')).toBe(true);
    expect(seen.has('tunnel')).toBe(true);
    expect(seen.has('medianSplit')).toBe(true);
    expect(seen.has('forkSplit')).toBe(true);
  });

  it('traverses a vertical 360° loop upside-down and exits cleanly', () => {
    const rng = new Rng('loop-find');
    let foundTrack = null;
    for (let i = 0; i < 40; i++) {
      const { track } = generateTrack(makeSeedCode('farm', 'medium', () => rng.next()));
      if (track.features.some((f) => f.type === 'verticalLoop')) {
        foundTrack = track;
        break;
      }
    }
    expect(foundTrack).not.toBeNull();
    const space = new TrackSpace(foundTrack!);
    const vl = space.verticalLoops[0];
    const k = makeKartState(space, vl.s + 0.5, 0);
    k.speed = 18; // Even below lock speed, entry boost + min speed lock clears it
    const stats = makeStats(29, 'medium', { spd: 3, acc: 3, hdl: 3, wt: 3, off: 3 });
    const inp = { ...emptyInput(), throttle: 1 };
    const cam = new ChaseCamera(new PerspectiveCamera(62, 16 / 9, 0.2, 1600), space);

    let sawUpsideDown = false;
    for (let step = 0; step < 1200; step++) {
      stepKart(k, inp, stats, space, SIM_DT);
      cam.update(k, 1, SIM_DT, 29);
      expect(Number.isFinite(cam.cam.position.x + cam.cam.position.y + cam.cam.position.z)).toBe(true);
      expect(Number.isFinite(cam.cam.quaternion.x + cam.cam.quaternion.y + cam.cam.quaternion.z + cam.cam.quaternion.w)).toBe(true);
      if (k.upY < -0.5) sawUpsideDown = true;
      if (step > 20 && k.loopIndex < 0) break;
    }
    expect(sawUpsideDown).toBe(true);
    expect(k.loopIndex).toBe(-1);
    expect(k.upY).toBe(1);
    expect(Number.isFinite(k.x + k.y + k.z)).toBe(true);
  });

  it('keeps karts out of medianSplit central islands and supports forkSplit branches', () => {
    const rng = new Rng('split-find');
    let medianTrack = null;
    let forkTrack = null;
    for (let i = 0; i < 60 && (!medianTrack || !forkTrack); i++) {
      const { track } = generateTrack(makeSeedCode('farm', 'medium', () => rng.next()));
      if (!medianTrack && track.features.some((f) => f.type === 'medianSplit')) medianTrack = track;
      if (!forkTrack && track.branches && track.branches.length > 0) forkTrack = track;
    }
    expect(medianTrack).not.toBeNull();
    expect(forkTrack).not.toBeNull();

    const mSpace = new TrackSpace(medianTrack!);
    const ms = mSpace.medianSplits[0];
    const mk = makeKartState(mSpace, ms.s + 12, 0.2);
    mk.speed = 25;
    const stats = makeStats(29, 'medium', { spd: 3, acc: 3, hdl: 3, wt: 3, off: 3 });
    stepKart(mk, { ...emptyInput(), throttle: 1 }, stats, mSpace, SIM_DT);
    expect(Math.abs(mk.proj.lateral)).toBeGreaterThanOrEqual(ms.halfGap);

    const fSpace = new TrackSpace(forkTrack!);
    const br = fSpace.branches[0];
    const fk = makeKartState(fSpace, br.startS + 1, -2.5);
    fk.speed = 25;
    const prof = speedProfile(fSpace.t, 29, 14, 13);
    const ai = new AiDriver('ace', 0.8, new Rng('fork-ai'), prof);
    let enteredBranch = false;
    for (let s = 0; s < 1200; s++) {
      const inp = ai.think(fk, stats, fSpace, { myDist: 0, playerDist: 0, pace: 'off', others: [] }, SIM_DT);
      stepKart(fk, inp, stats, fSpace, SIM_DT);
      if (fk.branch >= 0) enteredBranch = true;
      if (enteredBranch && fk.branch < 0) break;
    }
    expect(enteredBranch).toBe(true);
    expect(fk.branch).toBe(-1);
  });

  it('launches karts high into the air off a skyDrop ramp', () => {
    const rng = new Rng('skydrop-find');
    let skyTrack = null;
    for (let i = 0; i < 60; i++) {
      const { track } = generateTrack(makeSeedCode('farm', 'medium', () => rng.next()));
      if (track.features.some((f) => f.type === 'skyDrop')) {
        skyTrack = track;
        break;
      }
    }
    expect(skyTrack).not.toBeNull();
    const space = new TrackSpace(skyTrack!);
    const sd = skyTrack!.features.find((f) => f.type === 'skyDrop')!;
    const k = makeKartState(space, sd.s + sd.len - 4, 0);
    k.speed = 30;
    const stats = makeStats(29, 'medium', { spd: 3, acc: 3, hdl: 3, wt: 3, off: 3 });
    let launched = false;
    for (let s = 0; s < 120; s++) {
      const ev = stepKart(k, { ...emptyInput(), throttle: 1 }, stats, space, SIM_DT);
      if (ev.launch) launched = true;
    }
    expect(launched).toBe(true);
  });

  it('spawns parachute chilly bins and executes all 7 new power-ups', () => {
    const { track } = generateTrack('FRM-7KQ2-M9X');
    const sim = new RaceSim({
      track,
      seed: 'items-v2',
      licence: 'restricted',
      player: STARTERS[0],
      rivals: STARTERS.slice(1),
      laps: 3,
      autopilot: false,
      pace: 'off',
    });
    const items = new ItemsModule(sim);
    sim.modules.push(items);
    sim.time = 0;
    sim.phase = 'racing';

    // Advance 7s to trigger first parachute drop
    for (let i = 0; i < 120 * 7; i++) sim.step(SIM_DT, emptyInput());
    expect(items.parachutes.length).toBeGreaterThanOrEqual(1);

    const p = sim.player;
    items.give(p, 'tripleShot');
    expect(p.itemCount).toBe(3);
    items.fire(p, 0);
    expect(p.itemCount).toBe(2);

    items.give(p, 'tripleGumboots');
    expect(p.itemCount).toBe(3);
    items.fire(p, 1);
    expect(items.boots.length).toBeGreaterThanOrEqual(1);

    items.give(p, 'jandal');
    items.fire(p, 1);
    expect(items.jandals.length).toBe(1);

    items.give(p, 'hokeyPokey');
    items.fire(p, 0);
    expect(p.shieldT).toBeGreaterThan(3);

    items.give(p, 'sheepStampede');
    items.fire(p, 1);
    expect(items.stampedes.length).toBe(4);

    items.give(p, 'roadworks');
    items.fire(p, -1);
    expect(items.cones.length).toBe(1);

    const beforeBins = items.bins.length;
    items.give(p, 'dodgyBin');
    items.fire(p, -1);
    expect(items.bins.length).toBe(beforeBins + 1);
    expect(items.bins[items.bins.length - 1].dodgy).toBe(true);

    expect(ENABLED_ITEMS.length).toBe(19);
    for (const id of ['bungy', 'jetBoat', 'keaRaid', 'polarBlast', 'mudBomb', 'sandflies', 'southernCross'] as const) {
      items.give(p, id);
      items.fire(p, 0);
    }
  });

  it('generates valid tracks for Farm, Bach Beach, Alpine, and Volcanic biomes', () => {
    const biomes = availableBiomes();
    expect(biomes.map((b) => b.id)).toEqual(['farm', 'beach', 'alpine', 'volcanic']);
    for (const b of biomes) {
      const { track } = generateTrack(makeSeedCode(b.id, 'short', () => 0.42));
      expect(track.biome).toBe(b.id);
      expect(track.n).toBeGreaterThan(200);
    }
  });

  it('triggers slipstream draft boost when trailing a rival closely', () => {
    const { track } = generateTrack('FRM-7KQ2-M9X');
    const sim = new RaceSim({
      track,
      seed: 'draft-test',
      licence: 'restricted',
      player: STARTERS[0],
      rivals: [STARTERS[1]],
      laps: 3,
      autopilot: false,
      pace: 'off',
    });
    sim.phase = 'racing';
    sim.time = 0;
    const [rival, player] = sim.karts;
    rival.ai = null;
    placeKart(rival.st, sim.track, player.st.proj.s + 8, player.st.proj.lateral);
    rival.st.speed = 24;
    player.st.speed = 24;
    let drafted = false;
    for (let i = 0; i < 240; i++) {
      rival.st.speed = 24;
      sim.step(SIM_DT, { ...emptyInput(), throttle: 1 });
      if (sim.drainEvents().some((e) => e.type === 'custom' && e.name === 'draft')) {
        drafted = true;
        break;
      }
    }
    expect(drafted).toBe(true);
  });

  it('builds distinct 3D models for all 12 drivers including Fleecy, Wiri, Mo, and Nan', () => {
    const ids = Object.keys(CHARACTERS) as CharacterId[];
    expect(ids.length).toBe(12);
    const counts = new Set<number>();
    for (const id of ids) {
      expect(BUILDERS[id]).toBeDefined();
      const parts = buildCharacter(id);
      const geo = parts.body.build();
      counts.add(geo.getAttribute('position').count);
      geo.dispose();
    }
    // At least 10 distinct vertex counts across the 12 models (unlockables are not Kiri clones).
    expect(counts.size).toBeGreaterThanOrEqual(10);
  });

  it('evaluates career missions and racer rank progression', () => {
    const save = structuredClone(DEFAULT_SAVE);
    expect(racerRank(save).title).toBe('Rookie');
    save.racesRun = 10;
    save.bestStreak = 3;
    save.cupWins = 1;
    save.kiwifruitBank = 120;
    const done = evaluateMissions(save);
    expect(done.length).toBeGreaterThanOrEqual(5);
    expect(racerRank(save).title).toBe('Aotearoa Legend');
  });
});
