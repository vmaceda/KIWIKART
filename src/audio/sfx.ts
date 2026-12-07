/** One-shot sound effects, all synthesised. */
import { synth as s } from './synth';

export const sfx = {
  click: () => s.tone(880, 0.06, { type: 'square', gain: 0.08 }),
  countdown: (n: number) => s.tone(n === 0 ? 330 : 440, 0.25, { type: 'square', gain: 0.18 }),
  go: () => {
    s.tone(880, 0.5, { type: 'square', gain: 0.2 });
    s.tone(1320, 0.5, { type: 'triangle', gain: 0.12 });
  },
  hop: () => s.tone(300, 0.1, { type: 'square', gain: 0.08, slide: 1.8 }),
  tier: (t: number) => s.tone([0, 660, 880, 1100][t] ?? 660, 0.12, { type: 'triangle', gain: 0.12 }),
  turbo: (t: number) => {
    s.burst(0.35 + t * 0.15, { freq: 600, sweep: 4, gain: 0.25 });
    s.tone(220, 0.3, { type: 'sawtooth', gain: 0.08, slide: 2.5 });
  },
  thud: (strength: number) =>
    s.burst(0.18, { freq: 180, type: 'lowpass', gain: Math.min(0.5, 0.1 + strength * 0.02) }),
  bump: (strength: number) => s.burst(0.12, { freq: 400, q: 2, gain: Math.min(0.4, 0.08 + strength * 0.03) }),
  land: () => s.burst(0.15, { freq: 250, type: 'lowpass', gain: 0.25 }),
  stall: () => {
    for (let k = 0; k < 4; k++) s.tone(90, 0.08, { type: 'square', gain: 0.1, at: s.now + k * 0.1 });
  },
  lap: (final: boolean) => {
    const notes = final ? [660, 880, 1100, 1320] : [660, 880];
    notes.forEach((f, k) => s.tone(f, 0.15, { type: 'square', gain: 0.12, at: s.now + k * 0.09 }));
  },
  finish: (place: number) => {
    const good = place <= 3;
    const notes = good ? [523, 659, 784, 1047, 784, 1047] : [523, 494, 440];
    notes.forEach((f, k) => s.tone(f, 0.22, { type: 'square', gain: 0.12, at: s.now + k * 0.13 }));
  },
  chopper: () => {
    for (let k = 0; k < 10; k++) s.burst(0.07, { freq: 220, q: 3, gain: 0.25, at: s.now + k * 0.11 });
  },
  rattle: () => {
    for (let k = 0; k < 6; k++) s.burst(0.03, { freq: 2500, q: 4, gain: 0.15, at: s.now + k * 0.035 });
  },
  baa: () => {
    s.tone(420, 0.45, { type: 'sawtooth', gain: 0.06, slide: 0.85, attack: 0.05 });
    s.tone(426, 0.45, { type: 'square', gain: 0.03, slide: 0.85, attack: 0.05 });
  },
  bark: () => {
    s.burst(0.09, { freq: 700, q: 2, gain: 0.35 });
    s.tone(380, 0.09, { type: 'sawtooth', gain: 0.12, slide: 0.6 });
    s.burst(0.09, { freq: 650, q: 2, gain: 0.3, at: s.now + 0.16 });
  },
  pickup: () => s.tone(1200, 0.08, { type: 'triangle', gain: 0.1, slide: 1.4 }),
  roulette: () => s.tone(1500, 0.03, { type: 'square', gain: 0.04 }),
  itemGot: () => {
    s.tone(990, 0.1, { type: 'square', gain: 0.1 });
    s.tone(1320, 0.15, { type: 'square', gain: 0.1, at: s.now + 0.08 });
  },
  throw: () => s.burst(0.2, { freq: 900, sweep: 0.4, gain: 0.2 }),
  splat: () => s.burst(0.25, { freq: 500, type: 'lowpass', gain: 0.35, sweep: 0.3 }),
  spin: () => s.tone(600, 0.6, { type: 'triangle', gain: 0.12, slide: 0.3 }),
  shield: () => s.tone(500, 0.4, { type: 'sine', gain: 0.15, slide: 2 }),
  shieldPop: () => s.burst(0.2, { freq: 3000, q: 1, gain: 0.25 }),
  coo: () => {
    s.tone(320, 0.25, { type: 'sine', gain: 0.1, slide: 0.8 });
    s.tone(300, 0.3, { type: 'sine', gain: 0.1, slide: 0.8, at: s.now + 0.3 });
  },
  alarm: () => {
    s.tone(1000, 0.08, { type: 'square', gain: 0.08 });
    s.tone(800, 0.08, { type: 'square', gain: 0.08, at: s.now + 0.1 });
  },
  boom: () => s.tone(70, 0.4, { type: 'sine', gain: 0.4, slide: 0.6 }),
  combo: (mult: number, fever: boolean) => {
    const base = 520 + Math.min(mult, 5) * 95;
    s.tone(base, 0.09, { type: 'triangle', gain: 0.11, slide: 1.15 });
    if (fever) {
      [784, 988, 1175, 1568].forEach((f, i) =>
        s.tone(f, 0.18, { type: 'triangle', gain: 0.11, at: s.now + i * 0.055 }),
      );
    }
  },
  horn: (kind: 'beep' | 'kiwi' | 'airhorn' = 'beep') => {
    if (kind === 'kiwi') {
      s.tone(1100, 0.12, { type: 'sine', gain: 0.14, slide: 1.35 });
      s.tone(1480, 0.16, { type: 'sine', gain: 0.14, slide: 0.9, at: s.now + 0.12 });
    } else if (kind === 'airhorn') {
      s.tone(440, 0.32, { type: 'sawtooth', gain: 0.12 });
      s.tone(554, 0.32, { type: 'sawtooth', gain: 0.1, at: s.now + 0.02 });
    } else {
      s.tone(620, 0.09, { type: 'square', gain: 0.1 });
      s.tone(620, 0.12, { type: 'square', gain: 0.1, at: s.now + 0.12 });
    }
  },
  bubbleFlatten: () => {
    s.tone(260, 0.25, { type: 'sawtooth', gain: 0.16, slide: 0.35 });
    s.tone(320, 0.35, { type: 'triangle', gain: 0.14, slide: 2.2, at: s.now + 0.95 });
  },
  reflect: () => {
    s.tone(660, 0.12, { type: 'triangle', gain: 0.14, slide: 1.6 });
    s.tone(990, 0.16, { type: 'triangle', gain: 0.14, slide: 1.4, at: s.now + 0.08 });
  },
  warp: () => {
    s.tone(440, 0.25, { type: 'sine', gain: 0.15, slide: 2.4 });
  },
};
