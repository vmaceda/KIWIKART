/**
 * Web Audio core: context, master / music / sfx buses, the mobile unlock gesture, and small synth helpers.
 * All sound in the game is synthesised here; there are no audio files.
 */
export class Synth {
  ctx: AudioContext | null = null;
  master!: GainNode;
  music!: GainNode;
  sfx!: GainNode;
  private noiseBuf: AudioBuffer | null = null;
  musicVolume = 0.6;
  sfxVolume = 0.8;
  muted = false;

  /** Must be called from a user gesture (tap / key) for mobile browsers. */
  unlock(): void {
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.music = this.ctx.createGain();
      this.sfx = this.ctx.createGain();
      const comp = this.ctx.createDynamicsCompressor();
      this.music.connect(this.master);
      this.sfx.connect(this.master);
      this.master.connect(comp);
      comp.connect(this.ctx.destination);
      this.applyVolumes();
      try {
        (navigator as unknown as { audioSession?: { type: string } }).audioSession!.type = 'playback';
      } catch {
        /* not supported */
      }
    }
    if (this.ctx.state !== 'running') void this.ctx.resume().catch(() => {});
  }

  applyVolumes(): void {
    if (!this.ctx) return;
    this.master.gain.value = this.muted ? 0 : 1;
    this.music.gain.value = this.musicVolume * 0.55;
    this.sfx.gain.value = this.sfxVolume;
  }

  get now(): number {
    return this.ctx?.currentTime ?? 0;
  }

  noise(): AudioBuffer {
    if (this.noiseBuf) return this.noiseBuf;
    const c = this.ctx!;
    const buf = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const d = buf.getChannelData(0);
    let seed = 1234567;
    for (let i = 0; i < d.length; i++) {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      d[i] = (seed / 0x7fffffff) * 2 - 1;
    }
    this.noiseBuf = buf;
    return buf;
  }

  /** A pitched blip with an envelope. */
  tone(
    freq: number,
    dur: number,
    opts: {
      type?: OscillatorType;
      gain?: number;
      slide?: number;
      at?: number;
      bus?: AudioNode;
      attack?: number;
    } = {},
  ): void {
    const c = this.ctx;
    if (!c) return;
    if (c.state !== 'running') void c.resume().catch(() => {});
    const t = opts.at ?? c.currentTime;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = opts.type ?? 'square';
    o.frequency.setValueAtTime(freq, t);
    if (opts.slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * opts.slide), t + dur);
    const peak = opts.gain ?? 0.2;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + (opts.attack ?? 0.005));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(opts.bus ?? this.sfx);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  /** Filtered noise burst (whoosh, thud, rattle, steam). */
  burst(
    dur: number,
    opts: {
      freq?: number;
      q?: number;
      gain?: number;
      type?: BiquadFilterType;
      at?: number;
      bus?: AudioNode;
      sweep?: number;
    } = {},
  ): void {
    const c = this.ctx;
    if (!c) return;
    if (c.state !== 'running') void c.resume().catch(() => {});
    const t = opts.at ?? c.currentTime;
    const s = c.createBufferSource();
    s.buffer = this.noise();
    const f = c.createBiquadFilter();
    f.type = opts.type ?? 'bandpass';
    f.frequency.setValueAtTime(opts.freq ?? 800, t);
    if (opts.sweep)
      f.frequency.exponentialRampToValueAtTime(Math.max(40, (opts.freq ?? 800) * opts.sweep), t + dur);
    f.Q.value = opts.q ?? 1;
    const g = c.createGain();
    g.gain.setValueAtTime(opts.gain ?? 0.3, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f);
    f.connect(g);
    g.connect(opts.bus ?? this.sfx);
    s.start(t, (t * 7.31) % 0.5);
    s.stop(t + dur + 0.05);
  }
}

export const synth = new Synth();
