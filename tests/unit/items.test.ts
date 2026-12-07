import { describe, expect, it } from 'vitest';
import { ENABLED_ITEMS, ITEMS, ODDS, itemOdds, pickItem } from '../../src/config/items';
import { KART } from '../../src/config/kart';
import { STARTERS } from '../../src/characters/registry';
import { SIM_DT } from '../../src/core/loop';
import { ItemsModule } from '../../src/items/itemSystem';
import { emptyInput, placeKart } from '../../src/physics/kartController';
import { RaceSim, type Kart } from '../../src/race/raceSim';
import { generateTrack } from '../../src/track/generator';

const CODE = 'FRM-0BFK-HMY';
const { track } = generateTrack(CODE);

/** A race with every kart parked (no AI), past the countdown, with an items module attached. */
function setup() {
  const sim = new RaceSim({
    track,
    licence: 'restricted',
    player: 'kiri',
    rivals: STARTERS.filter((c) => c !== 'kiri'),
    laps: 3,
    pace: 'off',
    autopilot: false,
    seed: CODE,
  });
  for (const k of sim.karts) k.ai = null;
  const items = new ItemsModule(sim);
  // Clear placed pickups so tests control everything.
  items.bins.length = 0;
  items.kiwis.length = 0;
  sim.modules.push(items);
  const input = emptyInput();
  while (sim.phase === 'countdown') sim.step(SIM_DT, input);
  const s0 = track.grid[0].s;
  // Park every kart far apart, well up the start straight and beyond.
  sim.karts.forEach((k, i) => put(sim, k, s0 + 300 + i * 25, 0));
  return { sim, items, s0, input };
}

function put(sim: RaceSim, k: Kart, s: number, lateral: number) {
  const ss = sim.track.wrap(Math.round(s));
  placeKart(k.st, sim.track, ss, lateral);
  k.prevS = ss;
  k.dist = s;
}

function run(sim: RaceSim, seconds: number, input = emptyInput()) {
  for (let t = 0; t < seconds; t += SIM_DT) sim.step(SIM_DT, input);
}

const events = (sim: RaceSim) => sim.drainEvents();

describe('item odds', () => {
  it('normalise to 1 for every position and never offer zero-weight items', () => {
    for (let place = 1; place <= 8; place++) {
      const odds = itemOdds(place);
      expect(odds.reduce((a, o) => a + o.p, 0)).toBeCloseTo(1, 10);
      for (const o of odds) expect(o.p).toBeGreaterThan(0);
    }
    expect(itemOdds(1).some((o) => o.id === 'kereru')).toBe(false);
    expect(itemOdds(8).some((o) => o.id === 'pavSplat')).toBe(false);
  });

  it('normalise over the full table too, and pick by cumulative weight', () => {
    const all = Object.keys(ODDS) as (keyof typeof ODDS)[];
    for (let place = 1; place <= 8; place++)
      expect(itemOdds(place, all).reduce((a, o) => a + o.p, 0)).toBeCloseTo(1, 10);
    expect(pickItem(1, 0)).toBe(itemOdds(1)[0].id);
    expect(ENABLED_ITEMS).toContain(pickItem(8, 0.999));
  });

  it('match the table frequencies when sampled', () => {
    const counts: Record<string, number> = {};
    const N = 20000;
    for (let i = 0; i < N; i++) {
      const id = pickItem(4, (i + 0.5) / N);
      counts[id] = (counts[id] ?? 0) + 1;
    }
    for (const o of itemOdds(4)) expect(counts[o.id] / N).toBeCloseTo(o.p, 2);
  });
});

describe('items in the sim', () => {
  it('chilly bin starts a roulette that ends in a deterministic item', () => {
    const got: string[] = [];
    for (let rep = 0; rep < 2; rep++) {
      const { sim, items } = setup();
      const k = sim.karts[0];
      items.bins.push({ s: k.st.proj.s, lateral: k.st.proj.lateral, respawnT: 0, dodgy: false });
      run(sim, SIM_DT * 2);
      expect(k.rouletteT).toBeGreaterThan(0);
      expect(items.bins[0].respawnT).toBeGreaterThan(0);
      run(sim, ITEMS.bin.roulette + 0.1);
      expect(k.item).not.toBeNull();
      got.push(k.item!);
      put(sim, k, k.dist + 40, 0);
      run(sim, ITEMS.bin.respawn);
      expect(items.bins[0].respawnT).toBeLessThanOrEqual(0);
    }
    expect(got[0]).toBe(got[1]);
  });

  it('kiwifruit add top speed up to 10, and a hit scatters 3', () => {
    const { sim, items } = setup();
    const k = sim.karts[0];
    for (let i = 0; i < 12; i++) {
      items.kiwis.push({
        s: k.st.proj.s,
        lateral: k.st.proj.lateral,
        respawnT: 0,
        scatter: false,
        life: 0,
        dropper: -1,
        noPickT: 0,
      });
      run(sim, SIM_DT);
    }
    expect(k.st.kiwifruit).toBe(KART.kiwifruit.max);
    items.kiwis.length = 0;
    expect(items.hit(k, 1, 'test')).toBe(true);
    expect(k.st.kiwifruit).toBe(KART.kiwifruit.max - KART.kiwifruit.lostOnHit);
    expect(items.kiwis.filter((p) => p.scatter).length).toBe(KART.kiwifruit.lostOnHit);
  });

  it('Flat White gives a boost and is used up', () => {
    const { sim, items } = setup();
    const k = sim.player;
    items.give(k, 'flatWhite');
    run(sim, SIM_DT, { ...emptyInput(), item: true });
    expect(k.st.boostT).toBeGreaterThan(ITEMS.flatWhite.boost - 0.1);
    expect(k.item).toBeNull();
  });

  it('Pav Splat dropped behind spins out a kart that drives into it, not its owner straight away', () => {
    const { sim, items } = setup();
    const owner = sim.player;
    items.give(owner, 'pavSplat');
    run(sim, SIM_DT, { ...emptyInput(), item: true }); // press: held behind
    expect(items.isTrailing(owner)).toBe(true);
    run(sim, SIM_DT); // release: drop
    expect(items.pavs.length).toBe(1);
    const pav = items.pavs[0];
    expect(sim.track.delta(owner.st.proj.s, pav.s)).toBeLessThan(0);
    expect(owner.st.spinT).toBe(0);
    const victim = sim.karts[0];
    put(sim, victim, pav.s, pav.lateral);
    run(sim, SIM_DT * 2);
    expect(victim.st.spinT).toBeGreaterThan(0);
    expect(items.pavs.length).toBe(0);
    expect(events(sim).some((e) => e.type === 'spin' && e.kart === victim.index)).toBe(true);
  });

  it('Pav Splat lobbed forward lands about 24 m ahead', () => {
    const { sim, items } = setup();
    const k = sim.player;
    items.give(k, 'pavSplat');
    run(sim, SIM_DT, { ...emptyInput(), item: true, aim: 1 });
    run(sim, SIM_DT, { ...emptyInput(), aim: 1 });
    run(sim, ITEMS.pavSplat.lobTime + 0.1);
    const ahead = sim.track.delta(k.st.proj.s, items.pavs[0].s) * sim.track.sp;
    expect(ahead).toBeGreaterThan(18);
    expect(ahead).toBeLessThan(32);
    expect(items.pavs[0].airT).toBeLessThanOrEqual(0);
  });

  it('Gumboot flies forward and hits a kart in the same lane', () => {
    const { sim, items } = setup();
    const k = sim.player;
    const target = sim.karts[0];
    put(sim, target, k.dist + 20, k.st.proj.lateral);
    items.give(k, 'gumboot');
    run(sim, SIM_DT, { ...emptyInput(), item: true });
    run(sim, SIM_DT);
    expect(items.boots.length).toBe(1);
    run(sim, 1);
    expect(target.st.spinT).toBeGreaterThan(0);
    expect(target.hits).toBe(1);
    expect(items.boots.length).toBe(0);
  });

  it('Gumboot ricochets off barriers and breaks after 5 bounces', () => {
    const { sim, items } = setup();
    items.boots.push({
      id: 99,
      s: sim.player.st.proj.s,
      lateral: 0,
      vLat: 30,
      dir: 1,
      owner: sim.player.index,
      age: 0,
      bounces: 0,
    });
    // Move every kart out of the way.
    sim.karts.forEach((k, i) => put(sim, k, sim.player.dist - 200 - i * 20, 0));
    let maxB = 0;
    let bounceEvents = 0;
    for (let t = 0; t < ITEMS.gumboot.life && items.boots.length; t += SIM_DT) {
      sim.step(SIM_DT, emptyInput());
      bounceEvents += sim.drainEvents().filter((e) => e.type === 'custom' && e.name === 'bootBounce').length;
      if (items.boots[0]) maxB = Math.max(maxB, items.boots[0].bounces);
    }
    expect(bounceEvents).toBeGreaterThanOrEqual(ITEMS.gumboot.bounces);
    expect(maxB).toBeLessThanOrEqual(ITEMS.gumboot.bounces);
    expect(items.boots.length).toBe(0);
  });

  it('Homing Kererū chases the racer ahead, even in another lane, and warns it', () => {
    const { sim, items } = setup();
    const k = sim.player;
    const target = sim.karts[0];
    put(sim, target, k.dist + 60, -3);
    // A decoy that is further ahead must not be chosen.
    put(sim, sim.karts[1], k.dist + 90, 3);
    items.give(k, 'kereru');
    run(sim, SIM_DT, { ...emptyInput(), item: true });
    expect(items.birds[0].target).toBe(target.index);
    run(sim, 0.2);
    expect(items.incoming(target)).toBe(true);
    run(sim, 3);
    expect(target.hits).toBe(1);
    expect(sim.karts[1].hits).toBe(0);
  });

  it('a held Pav Splat blocks a Homing Kererū from behind', () => {
    const { sim, items } = setup();
    const k = sim.player;
    const target = sim.karts[0];
    put(sim, target, k.dist + 50, 0);
    items.give(target, 'pavSplat');
    items.per[target.index].trailing = true;
    items.give(k, 'kereru');
    items.fire(k, 0);
    run(sim, 3);
    expect(target.hits).toBe(0);
    expect(target.item).toBeNull();
    expect(items.birds.length).toBe(0);
  });

  it('No. 8 Wire absorbs the next hit of any kind, then is gone', () => {
    const { sim, items } = setup();
    const k = sim.player;
    items.give(k, 'no8Wire');
    items.fire(k, 0);
    expect(k.shieldT).toBe(ITEMS.no8Wire.shield);
    expect(items.hit(k, 0, 'test')).toBe(false);
    expect(k.st.spinT).toBe(0);
    expect(k.shieldT).toBe(0);
    expect(items.hit(k, 0, 'test')).toBe(true);
  });

  it('No. 8 Wire wears off after 10 s', () => {
    const { sim, items } = setup();
    const k = sim.player;
    items.give(k, 'no8Wire');
    items.fire(k, 0);
    run(sim, ITEMS.no8Wire.shield + 0.1);
    expect(k.shieldT).toBe(0);
  });

  it('Mega Bubble rolls forward, bounces, and flattens rivals in its path', () => {
    const { sim, items } = setup();
    const k = sim.player;
    const target = sim.karts[0];
    put(sim, target, k.dist + 22, k.st.proj.lateral);
    items.give(k, 'megaBubble');
    run(sim, SIM_DT, { ...emptyInput(), item: true });
    run(sim, SIM_DT);
    expect(items.bubbles.length).toBe(1);
    run(sim, 1.0);
    expect(target.st.flattenT).toBeGreaterThan(0.5);
    expect(target.hits).toBe(1);
  });

  it('Mirror Bounce reflects an incoming hit back onto the attacker', () => {
    const { sim, items } = setup();
    const k = sim.player;
    const attacker = sim.karts[0];
    items.give(k, 'mirrorBounce');
    items.fire(k, 0);
    expect(items.reflectT[k.index]).toBe(ITEMS.mirrorBounce.duration);
    expect(items.hit(k, attacker.index, 'gumboot')).toBe(false);
    expect(k.st.spinT).toBe(0);
    expect(attacker.st.spinT).toBeGreaterThan(0);
    expect(items.reflectT[k.index]).toBe(0);
  });

  it('Cyclone, Kiwi Magnet, and Warp Swap execute cleanly', () => {
    const { sim, items } = setup();
    const k = sim.player;
    const ahead = sim.karts[0];
    put(sim, ahead, k.dist + 40, k.st.proj.lateral);
    items.give(k, 'warpSwap');
    items.fire(k, 0);
    expect(k.dist).toBeGreaterThan(ahead.dist);

    items.give(k, 'kiwiMagnet');
    items.fire(k, 0);
    expect(items.magnetT[k.index]).toBe(ITEMS.kiwiMagnet.duration);

    items.give(k, 'cyclone');
    items.fire(k, 0);
    expect(items.cyclones.length).toBe(1);
  });
});
