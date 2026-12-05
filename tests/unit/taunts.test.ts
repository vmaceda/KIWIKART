import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CHARACTERS, type CharacterId } from '../../src/characters/registry';
import {
  TAUNT_FILES,
  TAUNT_TUNING,
  TAUNTS,
  TauntDirector,
  type TauntMoment,
  type TauntView,
} from '../../src/audio/taunts';
import type { RaceEvent } from '../../src/race/raceSim';

const MOMENTS: TauntMoment[] = ['start', 'overtake', 'hit', 'boost', 'win', 'ouch'];
const ROSTER: CharacterId[] = ['kiri', 'rascal', 'flick', 'kora', 'stomper', 'hunta', 'tua', 'boomer'];

/** A tiny fake race: kart i drives ROSTER[i], places are editable, time is set by the test. */
function fakeRace(): TauntView & { places: number[]; t: number } {
  const r = {
    player: 0,
    karts: ROSTER.length,
    places: ROSTER.map((_, i) => i + 1),
    t: 0,
    get time() {
      return r.t;
    },
    placeOf: (i: number) => r.places[i],
    characterOf: (i: number) => ROSTER[i],
    kartAtPlace: (p: number) => r.places.indexOf(p),
    isBoostItem: (d: number | undefined) => d === 0,
  };
  return r;
}

const always = () => 0;
const never = () => 0.999;

describe('taunt lines', () => {
  it('give every character one line for every moment', () => {
    for (const id of Object.keys(CHARACTERS) as CharacterId[]) {
      expect(TAUNTS[id].map((l) => l.moment).sort()).toEqual([...MOMENTS].sort());
    }
  });

  it('point at clips that exist in public/', () => {
    expect(TAUNT_FILES).toHaveLength(Object.keys(CHARACTERS).length * MOMENTS.length);
    for (const f of TAUNT_FILES) expect(existsSync(`public/${f}`), f).toBe(true);
  });

  it('keep clear of the banned item words', () => {
    const banned = /\b(shell|banana|mushroom|star)s?\b/i;
    for (const ls of Object.values(TAUNTS)) for (const l of ls) expect(l.text).not.toMatch(banned);
  });
});

describe('TauntDirector', () => {
  const go: RaceEvent = { type: 'go' };

  it('opens with the player line at GO', () => {
    const d = new TauntDirector(always);
    const pick = d.onEvent(go, fakeRace());
    expect(pick?.character).toBe('kiri');
    expect(pick?.line.moment).toBe('start');
  });

  it('lets one voice finish before the next starts', () => {
    const d = new TauntDirector(always);
    const r = fakeRace();
    const first = d.onEvent(go, r)!;
    r.t = TAUNT_TUNING.settleTime + 0.1;
    if (r.t < first.line.seconds + TAUNT_TUNING.gap) {
      expect(d.onEvent({ type: 'turbo', kart: 0, tier: 3 }, r)).toBeNull();
    }
    r.t = first.line.seconds + TAUNT_TUNING.gap + 0.1;
    expect(d.onEvent({ type: 'turbo', kart: 0, tier: 3 }, r)?.line.moment).toBe('boost');
  });

  it('has the rival who passed the player taunt them', () => {
    const d = new TauntDirector(always);
    const r = fakeRace();
    r.places = [2, 3, 1, 4, 5, 6, 7, 8];
    d.onEvent(go, r);
    r.t = 30;
    // Flick (kart 2) was in 1st; now the player drops from 2nd to 3rd behind Rascal (kart 1).
    r.places = [3, 2, 1, 4, 5, 6, 7, 8];
    const pick = d.onEvent({ type: 'place', kart: 0, place: 3 }, r);
    expect(pick?.character).toBe('rascal');
    expect(pick?.line.moment).toBe('overtake');
  });

  it('cheers the player on an overtake, but not while the grid settles', () => {
    const d = new TauntDirector(always);
    const r = fakeRace();
    r.places = [3, 1, 2, 4, 5, 6, 7, 8];
    d.onEvent(go, r);
    r.t = 0.5;
    expect(d.onEvent({ type: 'place', kart: 0, place: 2 }, r)).toBeNull();
    r.t = 30;
    expect(d.onEvent({ type: 'place', kart: 0, place: 1 }, r)?.line.moment).toBe('overtake');
  });

  it('voices hits from both sides', () => {
    const r = fakeRace();
    r.t = 30;
    const byRival = new TauntDirector(always).onEvent({ type: 'spin', kart: 0, by: 7, cause: 'gumboot' }, r);
    expect(byRival).toMatchObject({ character: 'boomer', line: { moment: 'hit' } });
    const byPlayer = new TauntDirector(always).onEvent(
      { type: 'spin', kart: 4, by: 0, cause: 'pavSplat' },
      r,
    );
    expect(byPlayer).toMatchObject({ character: 'kiri', line: { moment: 'hit' } });
    const hazard = new TauntDirector(always).onEvent({ type: 'spin', kart: 0, by: -1, cause: 'sheep' }, r);
    expect(hazard).toMatchObject({ character: 'kiri', line: { moment: 'ouch' } });
  });

  it('stays quiet when the chance roll fails, and between rivals', () => {
    const r = fakeRace();
    r.t = 30;
    expect(new TauntDirector(never).onEvent({ type: 'turbo', kart: 0, tier: 3 }, r)).toBeNull();
    expect(
      new TauntDirector(always).onEvent({ type: 'spin', kart: 3, by: 5, cause: 'gumboot' }, r),
    ).toBeNull();
  });

  it('does not repeat a line inside the repeat window', () => {
    const d = new TauntDirector(always);
    const r = fakeRace();
    r.t = 30;
    expect(d.onEvent({ type: 'turbo', kart: 0, tier: 3 }, r)).not.toBeNull();
    r.t = 30 + TAUNT_TUNING.repeatWindow - 1;
    expect(d.onEvent({ type: 'turbo', kart: 0, tier: 3 }, r)).toBeNull();
    r.t = 30 + TAUNT_TUNING.repeatWindow + 1;
    expect(d.onEvent({ type: 'turbo', kart: 0, tier: 3 }, r)).not.toBeNull();
  });

  it('always lets the race winner speak, once', () => {
    const d = new TauntDirector(always);
    const r = fakeRace();
    r.t = 30;
    d.onEvent({ type: 'turbo', kart: 0, tier: 3 }, r);
    const win = d.onEvent({ type: 'finish', kart: 6, place: 1, time: 31 }, r);
    expect(win).toMatchObject({ character: 'tua', line: { moment: 'win' } });
    expect(d.onEvent({ type: 'finish', kart: 0, place: 1, time: 32 }, r)).toBeNull();
  });
});
