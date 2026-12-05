/** Race audio director: engines, event SFX, and the biome song. Muted runs make every call a no-op. */
import type * as THREE from 'three';
import type { RaceSim } from '../race/raceSim';
import { EngineVoice } from './engine';
import { MusicPlayer, PODIUM_TRACK, TITLE_TRACK, pickRaceTrack, type RaceMusicContext } from './musicPlayer';
import { sfx } from './sfx';
import { synth } from './synth';
import { CHARACTERS } from '../characters/registry';

export class RaceAudio {
  private player: EngineVoice | null = null;
  private ai: EngineVoice[] = [];
  readonly music = new MusicPlayer();
  private paused = false;
  private lastPlace = 0;

  private get ok(): boolean {
    return !!synth.ctx && !synth.muted;
  }

  menuMusic(): void {
    this.music.play(TITLE_TRACK, { loop: true });
  }

  podiumMusic(): void {
    this.music.play(PODIUM_TRACK, { loop: true });
  }

  private playRandomRaceTrack(exclude?: string | null, ctx?: RaceMusicContext): void {
    const track = pickRaceTrack(undefined, exclude, ctx);
    this.music.play(track, {
      loop: false,
      onEnded: () => this.playRandomRaceTrack(track),
    });
  }

  startRace(ctx?: RaceMusicContext): void {
    this.stopRace();
    if (synth.ctx) {
      this.player = new EngineVoice(synth, 70, 0.5);
      for (let i = 0; i < 3; i++) this.ai.push(new EngineVoice(synth, 80 + i * 9, 0.18));
    }
    this.playRandomRaceTrack(undefined, ctx);
  }

  stopRace(): void {
    this.player?.stop();
    this.player = null;
    for (const v of this.ai) v.stop();
    this.ai = [];
    this.music.stop();
  }

  setPaused(p: boolean): void {
    this.paused = p;
    this.music.setPaused(p);
    if (synth.ctx) synth.master.gain.setTargetAtTime(p || synth.muted ? 0 : 1, synth.ctx.currentTime, 0.05);
  }

  syncVolume(): void {
    this.music.syncVolume();
  }

  update(sim: RaceSim, _dt: number, cam: THREE.Camera): void {
    if (!this.ok || !this.player || this.paused) return;
    const p = sim.player;
    this.player.update(Math.max(0, p.st.speed) / p.stats.topSpeed, p.input.throttle, !p.st.grounded, 1);
    // Nearest three rivals get a voice, panned and faded by distance.
    const others = sim.karts
      .filter((k) => !k.isPlayer)
      .map((k) => ({ k, d: Math.hypot(k.st.x - cam.position.x, k.st.z - cam.position.z) }))
      .sort((a, b) => a.d - b.d)
      .slice(0, this.ai.length);
    const right = { x: Math.cos(-p.st.heading), z: Math.sin(-p.st.heading) };
    others.forEach(({ k, d }, i) => {
      const dx = k.st.x - p.st.x;
      const dz = k.st.z - p.st.z;
      const pan = Math.max(-1, Math.min(1, ((dx * right.x + dz * right.z) / Math.max(1, d)) * -1));
      const vol = Math.max(0, 1 - d / 60);
      this.ai[i].update(
        Math.max(0, k.st.speed) / k.stats.topSpeed,
        k.input.throttle,
        !k.st.grounded,
        vol,
        pan,
      );
    });
    if (
      p.place < this.lastPlace &&
      p.place > 0 &&
      sim.phase === 'racing' &&
      CHARACTERS[p.character].id === 'hunta'
    )
      sfx.bark();
    this.lastPlace = p.place;
  }

  countdown(n: number): void {
    if (this.ok) sfx.countdown(n);
  }
  go(): void {
    if (this.ok) sfx.go();
  }
  lap(final: boolean): void {
    if (this.ok) sfx.lap(final);
  }
  finish(place: number): void {
    this.music.stop();
    if (!this.ok) return;
    sfx.finish(place);
  }
  chopper(isPlayer: boolean): void {
    if (this.ok && isPlayer) sfx.chopper();
  }
  turbo(t: number): void {
    if (this.ok) sfx.turbo(t);
  }
  tier(t: number): void {
    if (this.ok) sfx.tier(t);
  }
  hop(): void {
    if (this.ok) sfx.hop();
  }
  thud(s: number): void {
    if (this.ok) sfx.thud(s);
  }
  bump(s: number): void {
    if (this.ok) sfx.bump(s);
  }
  land(): void {
    if (this.ok) sfx.land();
  }
  stall(): void {
    if (this.ok) sfx.stall();
  }
  play(name: keyof typeof sfx, arg?: number): void {
    if (!this.ok) return;
    (sfx[name] as (a?: number) => void)(arg);
  }
}
