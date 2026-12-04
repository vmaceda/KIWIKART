/**
 * Farm Country race song: bouncy country/bluegrass feel. Original composition: banjo-style rolls over
 * a I-IV-I-V progression in G, boom-chick bass, brushed backbeat and a fiddle-like tune.
 */
import { bass, chick, fiddle, kick, pluck, type Song } from './sequencer';

// Chords as MIDI root + triad offsets. Two 8-bar sections.
const G = [55, 59, 62];
const C = [48, 52, 55];
const D = [50, 54, 57];
const Em = [52, 55, 59];
const A = [57, 61, 64];
const PROG = [G, C, G, D, G, C, D, G, Em, C, G, D, C, G, A, D];
// Fiddle tune (scale degrees in G major as MIDI, 0 = rest), one note per beat, 64 beats.
const TUNE = [
  67, 71, 74, 71, 72, 76, 72, 69, 67, 71, 74, 79, 78, 74, 69, 0, 67, 71, 74, 71, 72, 76, 79, 76, 74, 72, 69,
  66, 67, 0, 67, 0, 71, 74, 76, 74, 72, 69, 72, 76, 74, 71, 67, 71, 74, 72, 69, 66, 72, 76, 79, 76, 74, 71,
  67, 71, 69, 73, 76, 73, 74, 0, 74, 0,
];
const ROLL = [0, 1, 2, 3, 1, 2, 3, 2];

export const FARM_SONG: Song = {
  bpm: 132,
  stepsPerBeat: 2,
  length: 16 * 4 * 2,
  play(s, step, at, bus) {
    const beat = Math.floor(step / 2);
    const bar = Math.floor(beat / 4) % PROG.length;
    const chord = PROG[bar];
    const eighth = step % 8;
    // Banjo roll on every eighth.
    const r = ROLL[eighth];
    const note = r === 3 ? chord[0] + 12 : chord[r] + 12;
    pluck(s, note, at, bus, 0.07, 0.25);
    if (step % 2 === 0) {
      const b = beat % 4;
      // Boom-chick bass: root on 1, fifth on 3.
      if (b === 0) bass(s, chord[0] - 12, at, bus);
      if (b === 2) bass(s, chord[2] - 12, at, bus);
      if (b === 0 || b === 2) kick(s, at, bus, 0.35);
      if (b === 1 || b === 3) chick(s, at, bus, 0.1);
      // Fiddle tune enters on the second time through.
      if (step >= 128 || bar >= 0) {
        const m = TUNE[beat % TUNE.length];
        if (m && step >= 64) fiddle(s, m, at, bus, 0.42);
      }
    }
  },
};

/** Menu theme: relaxed strum in C with a whistled hook. */
const MENU_PROG = [
  [48, 52, 55],
  [45, 48, 52],
  [41, 45, 48],
  [43, 47, 50],
];
const HOOK = [72, 0, 74, 76, 79, 0, 76, 74, 72, 0, 69, 72, 74, 0, 0, 0];
export const MENU_SONG: Song = {
  bpm: 96,
  stepsPerBeat: 2,
  length: 64,
  play(s, step, at, bus) {
    const beat = Math.floor(step / 2);
    const chord = MENU_PROG[Math.floor(beat / 4) % MENU_PROG.length];
    if (step % 2 === 0 || step % 4 === 3)
      for (let k = 0; k < 3; k++) pluck(s, chord[k] + 12, at + k * 0.012, bus, 0.045, 0.4);
    if (step % 4 === 0) bass(s, chord[0] - 12, at, bus, 0.16, 0.5);
    if (step % 2 === 0) {
      const m = HOOK[beat % HOOK.length];
      if (m)
        s.tone(440 * Math.pow(2, (m - 69) / 12), 0.35, { type: 'sine', gain: 0.06, at, bus, attack: 0.03 });
    }
  },
};
