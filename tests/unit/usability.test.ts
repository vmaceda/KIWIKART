import { describe, it, expect, afterEach } from 'vitest';
import { readGamepad } from '../../src/input/gamepad';
import { ChaseCamera } from '../../src/render/camera';
import { PerspectiveCamera } from 'three';
import { generateTrack } from '../../src/track/generator';
import { TrackSpace } from '../../src/physics/trackSpace';
import { makeKartState } from '../../src/physics/kartController';
import {
  ALPINE_TRACK,
  BEACH_TRACK,
  FARM_TRACKS,
  GP_FUNK_TRACK,
  pickRaceTrack,
  PODIUM_TRACK,
  RACE_TRACKS,
  TITLE_TRACK,
  VOLCANIC_KO_TRACK,
} from '../../src/audio/musicPlayer';
import { RaceAudio } from '../../src/audio/raceAudio';
import { triggerHaptics } from '../../src/input/haptics';
import { DEFAULT_KEYS } from '../../src/input/keyboard';

function mockGamepad(opts: {
  axes?: number[];
  pressed?: Record<number, number>;
}): Gamepad {
  const buttons = Array.from({ length: 16 }, (_, i) => ({
    pressed: (opts.pressed?.[i] ?? 0) > 0.5,
    touched: (opts.pressed?.[i] ?? 0) > 0.5,
    value: opts.pressed?.[i] ?? 0,
  }));
  return {
    id: 'Mock Standard Gamepad',
    index: 0,
    connected: true,
    mapping: 'standard',
    timestamp: 0,
    axes: opts.axes ?? [0, 0, 0, 0],
    buttons,
    hapticActuators: [],
    vibrationActuator: null as unknown as GamepadHapticActuator,
  } as unknown as Gamepad;
}

describe('Usability: Gamepad, Camera Viewport & Soundtrack', () => {
  const origNav = globalThis.navigator;

  afterEach(() => {
    Object.defineProperty(globalThis, 'navigator', { value: origNav, configurable: true });
  });

  it('readGamepad applies deadzone and maps steering, pedals, drift, item, aim, and pause', () => {
    Object.defineProperty(globalThis, 'navigator', {
      value: {
        getGamepads: () => [
          mockGamepad({
            axes: [0.05, -0.8, 0, 0], // X inside deadzone, Y pushed up -> aim +1
            pressed: { 0: 1, 5: 1, 9: 1 }, // A throttle, RB drift, Start pause
          }),
        ],
      },
      configurable: true,
    });
    const pad = readGamepad();
    expect(pad.connected).toBe(true);
    expect(pad.steer).toBe(0);
    expect(pad.throttle).toBe(1);
    expect(pad.drift).toBe(true);
    expect(pad.aim).toBe(1);
    expect(pad.pause).toBe(true);

    Object.defineProperty(globalThis, 'navigator', {
      value: {
        getGamepads: () => [
          mockGamepad({
            axes: [-1, 0.9, 0, 0], // Full left stick -> steer +1, Y down -> aim -1
            pressed: { 6: 0.7, 4: 1 }, // LT brake, LB item
          }),
        ],
      },
      configurable: true,
    });
    const pad2 = readGamepad();
    expect(pad2.steer).toBeCloseTo(1, 5);
    expect(pad2.brake).toBeCloseTo(0.7, 5);
    expect(pad2.item).toBe(true);
    expect(pad2.aim).toBe(-1);
  });

  it('ChaseCamera widens FOV on portrait phones and narrows on landscape PC', () => {
    const { track } = generateTrack('FRM-7KQ2-M9X');
    const space = new TrackSpace(track);
    const k = makeKartState(space, 10, 0);

    const perspPc = new PerspectiveCamera(62, 16 / 9, 0.2, 1600);
    const camPc = new ChaseCamera(perspPc, space);
    for (let i = 0; i < 20; i++) camPc.update(k, 1, 0.1, 26);
    expect(perspPc.fov).toBeCloseTo(64, 1);

    const perspPhone = new PerspectiveCamera(62, 9 / 19.5, 0.2, 1600);
    const camPhone = new ChaseCamera(perspPhone, space);
    for (let i = 0; i < 20; i++) camPhone.update(k, 1, 0.1, 26);
    expect(perspPhone.fov).toBeGreaterThan(90);
    expect(perspPhone.fov).toBeLessThanOrEqual(100);
  });

  it('RaceAudio routes title, random race tracks, and podium music correctly', () => {
    const audio = new RaceAudio();
    audio.menuMusic();
    expect(audio.music.currentUrl).toBe(TITLE_TRACK);

    audio.startRace();
    expect(RACE_TRACKS).toContain(audio.music.currentUrl);

    audio.podiumMusic();
    expect(audio.music.currentUrl).toBe(PODIUM_TRACK);

    // pickRaceTrack rotates away from exclude when multiple tracks exist
    const other = pickRaceTrack(() => 0, RACE_TRACKS[0]);
    expect(other).toBe(RACE_TRACKS[1]);

    // Biome and mode routing
    expect(pickRaceTrack(() => 0, null, { biome: 'beach', mode: 'quick' })).toBe(BEACH_TRACK);
    expect(pickRaceTrack(() => 0, null, { biome: 'alpine', mode: 'quick' })).toBe(ALPINE_TRACK);
    expect(pickRaceTrack(() => 0, null, { biome: 'volcanic', mode: 'quick' })).toBe(VOLCANIC_KO_TRACK);
    expect(pickRaceTrack(() => 0, null, { biome: 'farm', mode: 'knockout' })).toBe(VOLCANIC_KO_TRACK);
    expect(pickRaceTrack(() => 0, null, { biome: 'farm', mode: 'gp' })).toBe(GP_FUNK_TRACK);
    expect(pickRaceTrack(() => 0, null, { biome: 'farm', mode: 'timeTrial' })).toBe(GP_FUNK_TRACK);
    expect(FARM_TRACKS).toContain(pickRaceTrack(() => 0, null, { biome: 'farm', mode: 'quick' }));
    expect(RACE_TRACKS).toContain(pickRaceTrack(() => 0.7));

    audio.startRace({ biome: 'beach', mode: 'quick' });
    expect(audio.music.currentUrl).toBe(BEACH_TRACK);
  });

  it('triggers phone and gamepad vibration safely and binds KeyR to reset', () => {
    let vibrated = 0;
    let rumbled = false;
    Object.defineProperty(globalThis, 'navigator', {
      value: {
        vibrate: (ms: number) => {
          vibrated = ms;
          return true;
        },
        getGamepads: () => [
          {
            connected: true,
            vibrationActuator: {
              playEffect: () => {
                rumbled = true;
                return Promise.resolve('complete');
              },
            },
          },
        ],
      },
      configurable: true,
    });
    triggerHaptics(75, 0.6, 0.4);
    expect(vibrated).toBe(75);
    expect(rumbled).toBe(true);
    expect(DEFAULT_KEYS.reset).toContain('KeyR');
  });
});
