/**
 * AI driver: pure pursuit toward a look-ahead point on its own lane (racing line blended with a per-lap
 * side bias), target speed from the speed table, lift rather than brake, kart avoidance, drifting for
 * mini-turbos on long corners, and occasional personality mistakes.
 */
import { AI, PERSONALITIES, type PaceMode, type Personality, type PersonalityId } from '../config/ai';
import { KART } from '../config/kart';
import { clamp, wrapAngle } from '../core/mathx';
import type { Rng } from '../core/rng';
import { emptyInput, type KartInput, type KartState, type KartStats } from '../physics/kartController';
import type { TrackSpace } from '../physics/trackSpace';

export interface AiView {
  /** Other karts: position, progress (metres) and speed. */
  others: {
    x: number;
    z: number;
    s: number;
    lateral: number;
    speed: number;
    dist: number;
    obstacle?: boolean;
  }[];
  /** Race distance of this kart and of the player (for pace modulation). */
  myDist: number;
  playerDist: number;
  pace: PaceMode;
}

export class AiDriver {
  readonly p: Personality;
  private laneBias = 0;
  private lineUse: number;
  private wobbleT = 0;
  private wobble = 0;
  private lastLapS = -1;
  private driftWant = false;
  input: KartInput = emptyInput();

  constructor(
    personality: PersonalityId,
    private skill: number,
    private rng: Rng,
    private profile: Float32Array,
  ) {
    this.p = PERSONALITIES[personality];
    this.lineUse = this.p.lineUse;
    this.reroll();
  }

  setProfile(p: Float32Array): void {
    this.profile = p;
  }

  /** New lane bias each lap so the field does not follow one robotic line. */
  reroll(): void {
    this.laneBias = this.rng.range(-1, 1) * this.p.laneSpread;
    this.lineUse = Math.min(1, this.p.lineUse * this.rng.range(0.85, 1.1));
  }

  think(k: KartState, stats: KartStats, track: TrackSpace, view: AiView, dt: number): KartInput {
    const t = track.t;
    const inp = this.input;
    const i = k.proj.i;
    if (this.lastLapS > track.n * 0.8 && i < track.n * 0.2) this.reroll();
    this.lastLapS = i;
    const v = Math.max(0, k.speed);

    // --- Target lane at the look-ahead point ---
    const Ld = AI.lookahead.base + v * AI.lookahead.perSpeed;
    const j = track.wrap(i + Math.round(Ld / track.sp));
    const half = (t.wL[j] + t.wR[j]) / 2;
    let lat = t.lineOffset[j] * this.lineUse + this.laneBias * half;
    // Avoid slower karts ahead: pick the side with more room.
    let followSlow = 1;
    for (const o of view.others) {
      const ahead = o.dist - view.myDist;
      const window = o.obstacle ? 45 : 18;
      if (ahead > 0 && ahead < window && Math.abs(o.lateral - k.proj.lateral) < (o.obstacle ? 3.4 : 2.6)) {
        if (o.obstacle) {
          lat = o.lateral + (o.lateral > 0 ? -1 : 1) * (AI.passOffset + 0.8);
        } else if (o.speed < v - 0.5 && this.p.overtake > 0.3) {
          const room = o.lateral > 0 ? -1 : 1;
          lat = o.lateral + room * AI.passOffset;
        } else if (ahead < AI.followGap) followSlow = 0.97;
      }
    }
    let target: { x: number; z: number };
    if (k.branch >= 0) {
      const br = track.branches[k.branch];
      const bi = Math.min(br.n - 1, k.branchI + Math.round(Ld / track.sp));
      target = { x: br.px[bi], z: br.pz[bi] };
    } else {
      const medHere = track.medianAt(k.proj.s);
      const medAhead = track.medianAt(j);
      const med = Math.max(medHere, medAhead);
      if (med > 0 && Math.abs(lat) < med + 2.4) {
        const side = medHere > 0 ? (k.proj.lateral >= 0 ? 1 : -1) : this.laneBias >= 0 ? 1 : -1;
        lat = side * (med + 2.6);
      }
      lat = clamp(lat, -t.wR[j] + 1.6, t.wL[j] - 1.6);
      target = track.pointAt(j, lat);
    }

    // --- Pure pursuit ---
    const dx = target.x - k.x;
    const dz = target.z - k.z;
    const alpha = wrapAngle(Math.atan2(dx, dz) - k.heading);
    const dist = Math.max(3, Math.hypot(dx, dz));
    const kappa = (2 * Math.sin(alpha)) / dist;
    const desiredYaw = kappa * Math.max(v, 3);
    let steer: number;
    if (k.drift.active) {
      const maxYaw = Math.min(KART.steer.lowSpeedYaw * 1.1, KART.drift.lateralAccel / Math.max(v, 1));
      const share = Math.abs(desiredYaw) / maxYaw;
      steer = k.drift.dir * clamp((share - KART.drift.baseShare) / KART.drift.steerShare, -1, 1);
    } else {
      const maxYaw = Math.min(KART.steer.lowSpeedYaw, stats.lateralAccel / Math.max(v, 1));
      steer = clamp(desiredYaw / maxYaw, -1, 1);
    }

    // --- Mistakes: brief wobbles ---
    this.wobbleT -= dt;
    if (this.wobbleT <= 0 && this.rng.chance(((this.p.mistakeRate * (1.3 - this.skill) * dt) / 60) * 3)) {
      this.wobbleT = this.rng.range(0.25, 0.6);
      this.wobble = this.rng.range(-0.5, 0.5);
    }
    if (this.wobbleT > 0) steer = clamp(steer + this.wobble, -1, 1);

    // --- Speed target ---
    const look = track.wrap(i + Math.round((4 + v * 0.25) / track.sp));
    let vt = Math.min(this.profile[i], this.profile[look]) * this.p.cornerConfidence;
    vt *= 0.9 + 0.1 * this.skill;
    vt *= followSlow;
    const P = AI.pace[view.pace];
    const gap = view.myDist - view.playerDist;
    if (gap > AI.paceAheadDistance) vt *= P.aheadSlow;
    else if (gap < -AI.paceBehindDistance) vt *= P.behindFast;
    if (k.branch >= 0) vt = Math.min(vt, 22);
    if (k.offroad) vt = Math.min(vt, stats.topSpeed);
    let throttle = 1;
    let brake = 0;
    if (v > vt + AI.brakeMargin) brake = 1;
    else if (v > vt + AI.liftMargin) throttle = 0;

    // --- Drift for mini-turbos on long corners ---
    const R = t.lineRadius[look];
    const longCorner = R > AI.driftMinRadius && R < AI.driftMaxRadius;
    if (!k.drift.active) {
      this.driftWant =
        longCorner && v > 14 && Math.abs(steer) > 0.45 && this.rng.chance(this.p.driftLove * dt * 4);
    } else {
      // Release once the corner opens up or the steering wants the other way.
      const opp = Math.sign(desiredYaw) !== k.drift.dir && Math.abs(desiredYaw) > 0.05;
      this.driftWant = !(opp || R > AI.driftMaxRadius * 1.6 || (k.drift.tier >= 2 && R > AI.driftMaxRadius));
    }
    inp.throttle = brake > 0 ? 0 : throttle;
    inp.brake = brake;
    inp.steer = steer;
    inp.analog = true;
    inp.drift = this.driftWant;
    inp.item = false;
    inp.aim = 0;
    return inp;
  }
}
