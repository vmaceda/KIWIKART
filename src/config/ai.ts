/** AI tuning and personalities (Section 8). */
export type PersonalityId =
  'ace' | 'trickster' | 'wild' | 'drifter' | 'defender' | 'aggressor' | 'steady' | 'bully';

export interface Personality {
  /** Share of the racing line used (1 = full line, 0 = centre). */
  lineUse: number;
  /** Typical lane bias spread (share of half-width). */
  laneSpread: number;
  /** Corner speed confidence multiplier. */
  cornerConfidence: number;
  /** Mistakes per minute (small wobbles, late lifts). */
  mistakeRate: number;
  overtake: number; // 0..1 willingness to pull out and pass
  defend: number; // 0..1 blocks the kart behind
  aggression: number; // 0..1 fires at karts ahead, bumps
  hoard: number; // 0..1 holds items
  driftLove: number; // 0..1 drifts long corners for mini-turbos
}

export const PERSONALITIES: Record<PersonalityId, Personality> = {
  ace: {
    lineUse: 0.95,
    laneSpread: 0.15,
    cornerConfidence: 1.0,
    mistakeRate: 0.2,
    overtake: 0.7,
    defend: 0.4,
    aggression: 0.5,
    hoard: 0.3,
    driftLove: 0.6,
  },
  trickster: {
    lineUse: 0.8,
    laneSpread: 0.3,
    cornerConfidence: 0.96,
    mistakeRate: 0.6,
    overtake: 0.6,
    defend: 0.5,
    aggression: 0.5,
    hoard: 0.8,
    driftLove: 0.4,
  },
  wild: {
    lineUse: 0.6,
    laneSpread: 0.45,
    cornerConfidence: 1.03,
    mistakeRate: 1.4,
    overtake: 0.9,
    defend: 0.2,
    aggression: 0.6,
    hoard: 0.1,
    driftLove: 0.5,
  },
  drifter: {
    lineUse: 0.85,
    laneSpread: 0.25,
    cornerConfidence: 0.98,
    mistakeRate: 0.5,
    overtake: 0.6,
    defend: 0.3,
    aggression: 0.4,
    hoard: 0.3,
    driftLove: 1.0,
  },
  defender: {
    lineUse: 0.8,
    laneSpread: 0.25,
    cornerConfidence: 0.95,
    mistakeRate: 0.4,
    overtake: 0.4,
    defend: 1.0,
    aggression: 0.3,
    hoard: 0.7,
    driftLove: 0.3,
  },
  aggressor: {
    lineUse: 0.8,
    laneSpread: 0.3,
    cornerConfidence: 1.0,
    mistakeRate: 0.8,
    overtake: 0.9,
    defend: 0.3,
    aggression: 1.0,
    hoard: 0.1,
    driftLove: 0.4,
  },
  steady: {
    lineUse: 0.9,
    laneSpread: 0.15,
    cornerConfidence: 0.95,
    mistakeRate: 0.15,
    overtake: 0.5,
    defend: 0.5,
    aggression: 0.4,
    hoard: 0.4,
    driftLove: 0.3,
  },
  bully: {
    lineUse: 0.75,
    laneSpread: 0.3,
    cornerConfidence: 0.97,
    mistakeRate: 0.7,
    overtake: 0.8,
    defend: 0.6,
    aggression: 0.8,
    hoard: 0.3,
    driftLove: 0.2,
  },
};

export const AI = {
  lookahead: { base: 7, perSpeed: 0.42 },
  /** Lateral acceleration the speed table assumes (m/s^2), times licence skill. */
  cornerAccel: 14.5,
  brakeDecel: 13,
  /** Lift (no throttle) when this far above target; brake only when well above. */
  liftMargin: 0.4,
  brakeMargin: 4.5,
  followGap: 7,
  passOffset: 3.2,
  /** Pace modulation ("rubber band"): Mild by default. */
  pace: {
    off: { aheadSlow: 1, behindFast: 1 },
    mild: { aheadSlow: 0.965, behindFast: 1.035 },
    classic: { aheadSlow: 0.92, behindFast: 1.07 },
  },
  paceAheadDistance: 90,
  paceBehindDistance: 110,
  driftMinRadius: 18,
  driftMaxRadius: 75,
};

export type PaceMode = keyof typeof AI.pace;
