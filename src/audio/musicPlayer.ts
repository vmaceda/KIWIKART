/**
 * MP3 soundtrack player for title, race, and podium music.
 * Falls back to a no-op in non-DOM environments (e.g. headless unit tests).
 */
import { clamp } from '../core/mathx';
import { uiRandom } from '../core/rng';
import { synth } from './synth';

export const TITLE_TRACK = 'audio/Openning.mp3';
export const PODIUM_TRACK = 'audio/Podium_Drift.mp3';
export const RACE_TRACKS = ['audio/Race_Track_1.mp3', 'audio/Race_Track_2.mp3'] as const;

/** Picks a random race track, avoiding `exclude` when more than one track exists. */
export function pickRaceTrack(random: () => number = uiRandom, exclude?: string | null): string {
  const pool = exclude && RACE_TRACKS.length > 1 ? RACE_TRACKS.filter((t) => t !== exclude) : [...RACE_TRACKS];
  const idx = Math.min(pool.length - 1, Math.floor(random() * pool.length));
  return pool[idx];
}

export class MusicPlayer {
  private el: HTMLAudioElement | null = null;
  currentUrl: string | null = null;
  private paused = false;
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
    el.preload = 'auto';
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

  syncVolume(): void {
    if (!this.el) return;
    this.el.volume = synth.muted ? 0 : clamp(synth.musicVolume * 0.7, 0, 1);
  }
}
