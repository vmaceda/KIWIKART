/**
 * MP3 soundtrack player for title, race, and podium music.
 * Falls back to a no-op in non-DOM environments (e.g. headless unit tests).
 */
import type { BiomeId } from '../biomes/registry';
import { clamp } from '../core/mathx';
import { uiRandom } from '../core/rng';
import type { RaceMode } from '../modes/raceSession';
import { synth } from './synth';

export const TITLE_TRACK = 'audio/Openning.mp3';
export const PODIUM_TRACK = 'audio/Podium_Drift.mp3';
export const BEACH_TRACK = 'audio/Beach_Groove.mp3';
export const GP_FUNK_TRACK = 'audio/Grand_Prix_Funk.mp3';
export const VOLCANIC_KO_TRACK = 'audio/Volcanic_Knockout.mp3';
export const ALPINE_TRACK = 'audio/Alpine_Chime.mp3';
export const FARM_TRACKS = ['audio/Race_Track_1.mp3', 'audio/Race_Track_2.mp3'] as const;

export const RACE_TRACKS = [
  ...FARM_TRACKS,
  BEACH_TRACK,
  GP_FUNK_TRACK,
  VOLCANIC_KO_TRACK,
  ALPINE_TRACK,
] as const;

export interface RaceMusicContext {
  biome?: BiomeId;
  mode?: RaceMode;
}

function pickFrom(pool: readonly string[], random: () => number, exclude?: string | null): string {
  const filtered = exclude && pool.length > 1 ? pool.filter((t) => t !== exclude) : [...pool];
  const idx = Math.min(filtered.length - 1, Math.floor(random() * filtered.length));
  return filtered[idx];
}

/** Picks a signature track for the active biome/mode, falling back to a random race track. */
export function pickRaceTrack(
  random: () => number = uiRandom,
  exclude?: string | null,
  ctx?: RaceMusicContext,
): string {
  if (!exclude && ctx) {
    if (ctx.mode === 'knockout') return VOLCANIC_KO_TRACK;
    if (ctx.biome === 'beach') return BEACH_TRACK;
    if (ctx.biome === 'alpine') return ALPINE_TRACK;
    if (ctx.biome === 'volcanic') return VOLCANIC_KO_TRACK;
    if (ctx.mode === 'gp' || ctx.mode === 'timeTrial') return GP_FUNK_TRACK;
    if (ctx.biome === 'farm') return pickFrom(FARM_TRACKS, random, exclude);
  }
  return pickFrom(RACE_TRACKS, random, exclude);
}

export class MusicPlayer {
  private el: HTMLAudioElement | null = null;
  currentUrl: string | null = null;
  private paused = false;
  /** Music level multiplier while a voice line plays (1 = no duck). */
  private duck = 1;
  private onEnded?: () => void;

  play(url: string, opts: { loop?: boolean; onEnded?: () => void } = {}): void {
    this.onEnded = opts.onEnded;
    if (typeof Audio === 'undefined') {
      this.currentUrl = url;
      return;
    }
    if (this.currentUrl === url && this.el) {
      this.el.loop = opts.loop ?? true;
      this.syncVolume();
      if (!this.paused && this.el.paused) void this.el.play().catch(() => {});
      return;
    }
    this.stop();
    const el = new Audio(url);
    el.preload = 'metadata';
    el.loop = opts.loop ?? true;
    el.addEventListener('ended', () => {
      if (this.el === el) this.onEnded?.();
    });
    this.el = el;
    this.currentUrl = url;
    this.paused = false;
    this.syncVolume();
    void el.play().catch(() => {});
  }

  stop(): void {
    if (this.el) {
      this.el.pause();
      this.el.src = '';
      this.el = null;
    }
    this.currentUrl = null;
    this.onEnded = undefined;
  }

  setPaused(p: boolean): void {
    this.paused = p;
    if (!this.el) return;
    if (p) this.el.pause();
    else void this.el.play().catch(() => {});
  }

  /** Lowers the music under a voice line; 1 restores it. */
  setDuck(level: number): void {
    this.duck = clamp(level, 0, 1);
    this.syncVolume();
  }

  syncVolume(): void {
    if (!this.el) return;
    this.el.volume = synth.muted ? 0 : clamp(synth.musicVolume * 0.7 * this.duck, 0, 1);
  }
}
