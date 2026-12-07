/** Arcade kart controller tuning. All behaviour code reads from here; no magic numbers there. */
export const KART = {
  radius: 1.15,
  gravity: 24,
  /** Time to 90% of top speed by weight class (seconds), before the acceleration stat. */
  accelTime90: { light: 1.7, medium: 2.1, heavy: 2.7 },
  /** Each acceleration stat point above 3 shaves this many seconds off accelTime90. */
  accelStatStep: 0.15,
  /** Each speed stat point away from 3 changes top speed by this share. */
  speedStatStep: 0.022,
  reverseTopSpeed: 7,
  brakeDecel: 26,
  coastDecel: 3.2,
  /** Steering. */
  steer: {
    rampRate: 5.2, // digital input: steer units per second toward target
    returnRate: 10.5, // digital input: back to centre
    analogSmoothing: 20, // analog input: exponential smoothing rate
    lowSpeedYaw: 2.5, // rad/s at full lock when slow
    lateralAccel: 18, // m/s^2: caps yaw rate at speed (radius = v^2 / a)
    handlingStatStep: 0.06, // share of lateralAccel per handling point away from 3
    /** At top speed a digital full lock is scaled by this (speed-sensitive lock). */
    digitalLockAtTop: 0.82,
    reverseFactor: 0.6,
  },
  /** How fast the travel direction follows the nose (grip). Lower = more slide. */
  gripRate: 12,
  drift: {
    minSpeed: 8.5,
    minSteer: 0.15,
    hopVelocity: 3.2,
    lateralAccel: 26, // tighter arc than normal grip
    baseShare: 0.5, // share of max drift yaw with neutral steering
    steerShare: 0.5, // +/- with inward/outward steering (0..1 full range)
    inwardChargeBonus: 0.5, // extra charge speed when carving inward
    speedFactor: 0.99, // top speed share while drifting
    bodySlip: 0.44, // visual yaw offset of the body (rad)
    /** Mini-turbo tiers: charge seconds and resulting boost seconds. */
    tiers: [
      { name: 'fern', charge: 0.55, boost: 0.55 },
      { name: 'kowhai', charge: 1.15, boost: 0.95 },
      { name: 'pohutukawa', charge: 1.95, boost: 1.45 },
    ],
  },
  boost: {
    speedFactor: 1.32, // share of top speed while boosting
    accel: 34, // m/s^2 toward boost speed
    padTime: 1.0,
    rocketStartTime: 0.9,
    airTrickTime: 0.6,
  },
  rocketStart: {
    windowStart: 0.95, // seconds before GO the good window opens
    windowEnd: 0.25, // ... and closes (pressing later just starts normally)
    stallIfBefore: 1.6, // pressing earlier than this stalls
    stallTime: 0.7,
  },
  walls: {
    /** A contact with sin(angle) below this is a glancing slide, above it a bounce. */
    glancingSin: 0.55,
    slideLoss: 0.18, // speed share lost per unit sin(angle) when sliding
    bounceFactor: 0.3, // reverse speed share on head-on contact
    alignRate: 0.65, // share of heading turned toward the wall tangent on slide
  },
  bump: {
    restitution: 0.5,
    knockDecay: 7,
    massByClass: { light: 1.0, medium: 1.3, heavy: 1.7 },
  },
  air: {
    trickWindow: 0.3,
  },
  rescue: {
    noProgressTime: 2.5,
    noProgressDistance: 1.5,
    duration: 1.5,
    kiwifruitCost: 2,
    backOff: 12, // metres back from the last good sample
  },
  wrongWay: { dot: -0.35, time: 1.0, minSpeed: 3 },
  kiwifruit: { topSpeedPer: 0.01, max: 10, lostOnHit: 3 },
  spinOut: { time: 1.1, speedFactor: 0.25 },
} as const;
