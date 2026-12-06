/** Race audio director: engines, event SFX, and the biome song. Muted runs make every call a no-op. */
import type * as THREE from 'three';
import type { RaceSim } from '../race/raceSim';
import { EngineVoice } from './engine';
import { MusicPlayer, PODIUM_TRACK, TITLE_TRACK, pickRaceTrack, type RaceMusicContext } from './musicPlayer';
import { sfx } from './sfx';
import { synth } from './synth';
import { CHARACTERS, type CharacterId } from '../characters/registry';
import { TAUNTS, type TauntLine } from './taunts';

/** Voice level on the sfx bus, and how far the music dips under a line. */
const VOICE_GAIN = 0.95;
const MUSIC_DUCK = 0.45;

export class RaceAudio {
  private player: EngineVoice | null = null;
  private ai: EngineVoice[] = [];
  readonly music = new MusicPlayer();
  private paused = false;
  private lastPlace = 0;
  private voiceBufs = new Map<string, AudioBuffer>();
  private voiceLoading = new Set<string>();
  private voice: AudioBufferSourceNode | null = null;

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

  private ensureVoices(): void {
    if (!synth.ctx || this.player) return;
    this.player = new EngineVoice(synth, 70, 0.5);
    for (let i = 0; i < 3; i++) this.ai.push(new EngineVoice(synth, 80 + i * 9, 0.18));
  }

  startRace(ctx?: RaceMusicContext): void {
    this.stopRace();
    this.ensureVoices();
    this.playRandomRaceTrack(undefined, ctx);
  }

  /** Fetches and decodes the taunt clips for the racers in this race. Missing clips are skipped quietly. */
  preloadTaunts(characters: readonly CharacterId[]): void {
    const ctx = synth.ctx;
    if (!ctx || typeof fetch === 'undefined') return;
    for (const id of new Set(characters)) {
      for (const line of TAUNTS[id]) {
        const url = line.file;
        if (this.voiceBufs.has(url) || this.voiceLoading.has(url)) continue;
        this.voiceLoading.add(url);
        fetch(url)
          .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.statusText))))
          .then((b) => ctx.decodeAudioData(b))
          .then((buf) => this.voiceBufs.set(url, buf))
          .catch(() => {})
          .finally(() => this.voiceLoading.delete(url));
      }
    }
  }

  /** Plays a taunt over the music. Returns false when sound is off or the clip is not loaded yet. */
  taunt(line: TauntLine): boolean {
    if (!this.ok || this.paused || !synth.ctx) return false;
    const buf = this.voiceBufs.get(line.file);
    if (!buf) return false;
    this.stopVoice();
    const ctx = synth.ctx;
    if (ctx.state !== 'running') void ctx.resume().catch(() => {});
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const g = ctx.createGain();
    g.gain.value = VOICE_GAIN;
    src.connect(g);
    g.connect(synth.sfx);
    src.onended = () => {
      if (this.voice !== src) return;
      this.voice = null;
      this.music.setDuck(1);
    };
    this.voice = src;
    this.music.setDuck(MUSIC_DUCK);
    src.start();
    return true;
  }

  private stopVoice(): void {
    const v = this.voice;
    this.voice = null;
    this.music.setDuck(1);
    if (!v) return;
    try {
      v.stop();
    } catch {
      /* already stopped */
    }
  }

  stopRace(): void {
    this.stopVoice();
    this.player?.stop();
    this.player = null;
    for (const v of this.ai) v.stop();
    this.ai = [];
    this.music.stop();
  }

  setPaused(p: boolean): void {
    this.paused = p;
    if (p) this.stopVoice();
    this.music.setPaused(p);
    if (synth.ctx) {
      if (!p && synth.ctx.state !== 'running') void synth.ctx.resume().catch(() => {});
      synth.master.gain.setTargetAtTime(p || synth.muted ? 0 : 1, synth.ctx.currentTime, 0.05);
    }
  }

  syncVolume(): void {
    this.music.syncVolume();
  }

  update(sim: RaceSim, _dt: number, cam: THREE.Camera): void {
    if (!this.ok || this.paused) return;
    if (synth.ctx && synth.ctx.state !== 'running') void synth.ctx.resume().catch(() => {});
    this.ensureVoices();
    if (!this.player) return;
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
  combo(mult: number, fever: boolean): void {
    if (this.ok) sfx.combo(mult, fever);
  }
  horn(kind: 'beep' | 'kiwi' | 'airhorn' = 'beep'): void {
    if (this.ok) sfx.horn(kind);
  }
  stall(): void {
    if (this.ok) sfx.stall();
  }
  play(name: keyof typeof sfx, arg?: number): void {
    if (!this.ok) return;
    (sfx[name] as (a?: number) => void)(arg);
  }
}
