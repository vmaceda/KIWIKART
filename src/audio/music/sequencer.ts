/**
 * Tiny look-ahead step sequencer. A Song is a set of tracks, each a function that schedules notes for a
 * given step. All songs are original compositions written for this game.
 */
import type { Synth } from '../synth';

export interface Song {
  bpm: number;
  stepsPerBeat: number;
  length: number; // steps per loop
  play(s: Synth, step: number, at: number, bus: AudioNode): void;
}

export class Sequencer {
  private timer: number | null = null;
  private step = 0;
  private nextTime = 0;
  private bus: GainNode | null = null;
  song: Song | null = null;

  constructor(private s: Synth) {}

  start(song: Song): void {
    this.stop();
    if (!this.s.ctx) return;
    this.song = song;
    this.step = 0;
    this.bus = this.s.ctx.createGain();
    this.bus.gain.value = 1;
    this.bus.connect(this.s.music);
    this.nextTime = this.s.ctx.currentTime + 0.08;
    this.timer = window.setInterval(() => this.tick(), 25);
  }

  private tick(): void {
    const c = this.s.ctx;
    if (!c || !this.song || !this.bus) return;
    const dur = 60 / this.song.bpm / this.song.stepsPerBeat;
    while (this.nextTime < c.currentTime + 0.15) {
      this.song.play(this.s, this.step % this.song.length, this.nextTime, this.bus);
      this.nextTime += dur;
      this.step++;
    }
  }

  stop(): void {
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
    if (this.bus && this.s.ctx) {
      const b = this.bus;
      b.gain.setTargetAtTime(0, this.s.ctx.currentTime, 0.1);
      setTimeout(() => b.disconnect(), 600);
    }
    this.bus = null;
    this.song = null;
  }

  get playing(): boolean {
    return this.song !== null;
  }
}

/** MIDI note to frequency. */
export const mtof = (m: number): number => 440 * Math.pow(2, (m - 69) / 12);

/** Plucked string (banjo/guitar-ish): bright attack, fast decay. */
export function pluck(s: Synth, midi: number, at: number, bus: AudioNode, gain = 0.12, dur = 0.35): void {
  s.tone(mtof(midi), dur, { type: 'triangle', gain, at, bus, attack: 0.002 });
  s.tone(mtof(midi) * 2, dur * 0.4, { type: 'square', gain: gain * 0.25, at, bus, attack: 0.002 });
}

export function bass(s: Synth, midi: number, at: number, bus: AudioNode, gain = 0.22, dur = 0.3): void {
  s.tone(mtof(midi), dur, { type: 'triangle', gain, at, bus, attack: 0.005 });
}

export function kick(s: Synth, at: number, bus: AudioNode, gain = 0.5): void {
  s.tone(120, 0.18, { type: 'sine', gain, at, bus, slide: 0.35 });
}

export function chick(s: Synth, at: number, bus: AudioNode, gain = 0.12): void {
  s.burst(0.08, { freq: 6000, type: 'highpass', gain, at, bus });
}

export function snare(s: Synth, at: number, bus: AudioNode, gain = 0.2): void {
  s.burst(0.14, { freq: 1800, q: 0.7, gain, at, bus });
  s.tone(190, 0.08, { type: 'triangle', gain: gain * 0.6, at, bus });
}

/** Bowed/fiddle-like lead: slight vibrato via two detuned saws. */
export function fiddle(s: Synth, midi: number, at: number, bus: AudioNode, dur: number, gain = 0.07): void {
  s.tone(mtof(midi), dur, { type: 'sawtooth', gain, at, bus, attack: 0.04 });
  s.tone(mtof(midi) * 1.006, dur, { type: 'sawtooth', gain: gain * 0.7, at, bus, attack: 0.05 });
}
