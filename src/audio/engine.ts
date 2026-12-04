/**
 * Engine voices with virtual gears. The player has a richer voice; the nearest AI karts get simple panned
 * voices faded by distance. Revs follow throttle and rise in the air; idle is soft to avoid a drone.
 */
import type { Synth } from './synth';

const GEARS = [0, 0.28, 0.5, 0.72, 0.9, 1.25];

export class EngineVoice {
  private oscA: OscillatorNode;
  private oscB: OscillatorNode;
  private filter: BiquadFilterNode;
  private gain: GainNode;
  readonly panner: StereoPannerNode;
  private rpm = 0;

  constructor(
    private s: Synth,
    private base: number,
    private loud: number,
  ) {
    const c = s.ctx!;
    this.oscA = c.createOscillator();
    this.oscB = c.createOscillator();
    this.oscA.type = 'sawtooth';
    this.oscB.type = 'square';
    this.filter = c.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.Q.value = 3;
    this.gain = c.createGain();
    this.gain.gain.value = 0;
    this.panner = c.createStereoPanner();
    this.oscA.connect(this.filter);
    this.oscB.connect(this.filter);
    this.filter.connect(this.gain);
    this.gain.connect(this.panner);
    this.panner.connect(s.sfx);
    this.oscA.start();
    this.oscB.start();
  }

  /** speedShare 0..1.3, throttle 0..1. */
  update(speedShare: number, throttle: number, airborne: boolean, volume: number, pan = 0): void {
    const c = this.s.ctx!;
    let g = 1;
    while (g < GEARS.length - 1 && speedShare > GEARS[g]) g++;
    const lo = GEARS[g - 1];
    const hi = GEARS[g];
    const inGear = Math.min(1, Math.max(0, (speedShare - lo) / (hi - lo)));
    let target = 0.25 + inGear * 0.75;
    if (airborne) target = Math.min(1.2, target + 0.35);
    if (throttle < 0.1) target *= 0.8;
    this.rpm += (target - this.rpm) * 0.2;
    const f = this.base * (0.6 + this.rpm * 1.4) * (1 + g * 0.04);
    const t = c.currentTime;
    this.oscA.frequency.setTargetAtTime(f, t, 0.03);
    this.oscB.frequency.setTargetAtTime(f * 0.5 * 1.01, t, 0.03);
    this.filter.frequency.setTargetAtTime(300 + this.rpm * 1400 + throttle * 600, t, 0.05);
    const idle = speedShare < 0.03 && throttle < 0.1;
    this.gain.gain.setTargetAtTime((idle ? 0.25 : 0.55 + throttle * 0.45) * this.loud * volume, t, 0.05);
    this.panner.pan.setTargetAtTime(pan, t, 0.05);
  }

  stop(): void {
    const t = this.s.ctx!.currentTime;
    this.gain.gain.setTargetAtTime(0, t, 0.05);
    this.oscA.stop(t + 0.3);
    this.oscB.stop(t + 0.3);
  }
}
