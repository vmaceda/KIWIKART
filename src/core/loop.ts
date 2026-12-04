/**
 * Fixed-timestep loop: the simulation always steps at SIM_HZ, rendering draws
 * an interpolated state using alpha = leftover / step.
 */
export const SIM_HZ = 120;
export const SIM_DT = 1 / SIM_HZ;
/** Never simulate more than this per frame (tab switch, debugger) to avoid a spiral of death. */
const MAX_FRAME = 0.25;

export interface LoopCallbacks {
  step(dt: number): void;
  render(alpha: number, frameDt: number): void;
}

export class FixedLoop {
  private acc = 0;
  private last = -1;
  private raf = 0;
  running = false;
  /** Simulation speed multiplier (debug fast-forward / slow-mo). */
  timeScale = 1;

  constructor(private cb: LoopCallbacks) {}

  start(): void {
    if (this.running) return;
    this.running = true;
    this.last = -1;
    const tick = (t: number) => {
      if (!this.running) return;
      this.raf = requestAnimationFrame(tick);
      this.frame(t / 1000);
    };
    this.raf = requestAnimationFrame(tick);
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  /** Advance by wall time `now` (seconds). Exposed for tests. */
  frame(now: number): number {
    if (this.last < 0) this.last = now;
    const frameDt = Math.min(MAX_FRAME, now - this.last);
    this.last = now;
    this.acc += frameDt * this.timeScale;
    let steps = 0;
    while (this.acc >= SIM_DT) {
      this.cb.step(SIM_DT);
      this.acc -= SIM_DT;
      steps++;
    }
    this.cb.render(this.acc / SIM_DT, frameDt);
    return steps;
  }

  /** Drop leftover time, e.g. after a teleport or pause, so interpolation restarts cleanly. */
  resetAccumulator(): void {
    this.acc = 0;
  }
}
