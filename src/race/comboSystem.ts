/**
 * Arcade combo chain and Fever system.
 * Chaining drift boosts, boost pads, air tricks, slipstreams, kiwifruit pickups, and item hits
 * builds a decaying multiplier (x1 -> x5 -> FEVER!).
 */
export interface ComboTriggerResult {
  count: number;
  multiplier: number;
  points: number;
  feverStarted: boolean;
}

export class ComboSystem {
  count = 0;
  bestCombo = 0;
  totalScore = 0;
  timer = 0;
  readonly maxTimer = 4.5;
  lastAction = '';
  lastPoints = 0;

  get multiplier(): number {
    return this.count === 0 ? 1 : Math.min(5, 1 + Math.floor(this.count / 2));
  }

  get fever(): boolean {
    return this.count >= 8;
  }

  get timerFraction(): number {
    return this.count > 0 ? Math.max(0, Math.min(1, this.timer / this.maxTimer)) : 0;
  }

  get bonusKiwifruit(): number {
    return Math.floor(this.totalScore / 450);
  }

  /** Record a combo action, extend the decay timer, and award multiplied points. */
  trigger(action: string, basePoints: number): ComboTriggerResult {
    const wasFever = this.fever;
    this.count++;
    if (this.count > this.bestCombo) this.bestCombo = this.count;
    const mult = this.multiplier;
    const points = Math.round(basePoints * mult);
    this.totalScore += points;
    this.lastAction = action;
    this.lastPoints = points;
    this.timer = this.maxTimer;
    return {
      count: this.count,
      multiplier: mult,
      points,
      feverStarted: !wasFever && this.fever,
    };
  }

  /** Jump straight into Fever Mode (e.g. on Rival Bounty takedown). */
  triggerFever(action: string, basePoints: number): ComboTriggerResult {
    const wasFever = this.fever;
    this.count = Math.max(this.count + 1, 8);
    if (this.count > this.bestCombo) this.bestCombo = this.count;
    const mult = this.multiplier;
    const points = Math.round(basePoints * mult);
    this.totalScore += points;
    this.lastAction = action;
    this.lastPoints = points;
    this.timer = this.maxTimer;
    return {
      count: this.count,
      multiplier: mult,
      points,
      feverStarted: !wasFever && this.fever,
    };
  }

  /** Advance the decay timer. Drifting or being airborne slows decay so chains feel generous. */
  step(dt: number, extend: boolean): void {
    if (this.count <= 0) return;
    this.timer -= dt * (extend ? 0.35 : 1);
    if (this.timer <= 0) {
      this.count = 0;
      this.timer = 0;
    }
  }

  /** Break the active chain on spin-out, hazard hit, or rescue. */
  breakCombo(): void {
    this.count = 0;
    this.timer = 0;
  }

  rank(): 'S' | 'A' | 'B' | 'C' {
    if (this.bestCombo >= 10 || this.totalScore >= 3500) return 'S';
    if (this.bestCombo >= 6 || this.totalScore >= 1800) return 'A';
    if (this.bestCombo >= 3 || this.totalScore >= 600) return 'B';
    return 'C';
  }
}
