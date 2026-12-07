/**
 * Arcade kart controller in track space (Section 7). Kinematic: no rigid bodies, so no flips, wheelies or
 * wall snags. State is position, heading, speed, vertical velocity and drift state; walls and road edges
 * are resolved in (s, lateral) coordinates; ground height and bank come from the track.
 */
import { KART } from '../config/kart';
import { SURFACES } from '../config/surfaces';
import { approach, clamp, wrapAngle } from '../core/mathx';
import type { Projection, TrackSpace } from './trackSpace';
import type { WeightClass } from '../config/classes';

export interface KartInput {
  throttle: number; // 0..1
  brake: number; // 0..1
  steer: number; // -1..1, positive = left
  analog: boolean; // analog stick/joystick (no ramping)
  drift: boolean;
  item: boolean;
  /** Aim items backward (down) or forward (up): -1, 0, 1. */
  aim: number;
}

export const emptyInput = (): KartInput => ({
  throttle: 0,
  brake: 0,
  steer: 0,
  analog: false,
  drift: false,
  item: false,
  aim: 0,
});

export interface KartStats {
  topSpeed: number;
  accelTau: number;
  lateralAccel: number;
  mass: number;
  offroad: number; // stat 1..5
  weight: WeightClass;
}

export interface DriftState {
  active: boolean;
  dir: number;
  charge: number;
  tier: number; // 0 none, 1 fern, 2 kowhai, 3 pohutukawa
}

export interface KartState {
  x: number;
  y: number;
  z: number;
  heading: number;
  speed: number;
  vy: number;
  /** Direction of travel (lags heading by grip). */
  velHeading: number;
  steer: number;
  grounded: boolean;
  airTime: number;
  drift: DriftState;
  driftHeld: boolean;
  /** Visual body yaw offset (drift slip). */
  slip: number;
  boostT: number;
  boostKind: number; // 0 none, 1 mini-turbo/pad, 2 item
  knockX: number;
  knockZ: number;
  spinT: number;
  stallT: number;
  flattenT: number;
  trickArmed: boolean;
  trickWindow: number;
  proj: Projection;
  surface: number;
  offroad: boolean;
  wallHit: number; // impact strength this step (0 = none)
  kiwifruit: number;
  /** Vertical loop state (-1 when on normal road). */
  loopIndex: number;
  loopU: number;
  pitch: number;
  prevPitch: number;
  upX: number;
  upY: number;
  upZ: number;
  /** Diverging branch index (-1 when on main spline) and sample hint on branch. */
  branch: number;
  branchI: number;
  /** Previous-step pose for render interpolation. */
  prevX: number;
  prevY: number;
  prevZ: number;
  prevHeading: number;
  prevSlip: number;
}

export interface StepEvents {
  driftStart?: boolean;
  tierUp?: number;
  turbo?: number;
  wall?: number;
  launch?: boolean;
  land?: boolean;
  trick?: boolean;
}

export function makeKartState(track: TrackSpace, s: number, lateral: number): KartState {
  const p = track.pointAt(s, lateral);
  const st: KartState = {
    x: p.x,
    y: p.y,
    z: p.z,
    heading: p.heading,
    speed: 0,
    vy: 0,
    velHeading: p.heading,
    steer: 0,
    grounded: true,
    airTime: 0,
    drift: { active: false, dir: 0, charge: 0, tier: 0 },
    driftHeld: false,
    slip: 0,
    boostT: 0,
    boostKind: 0,
    knockX: 0,
    knockZ: 0,
    spinT: 0,
    stallT: 0,
    flattenT: 0,
    trickArmed: false,
    trickWindow: 0,
    proj: { i: track.wrap(Math.floor(s)), t: 0, s, lateral },
    surface: 0,
    offroad: false,
    wallHit: 0,
    kiwifruit: 0,
    loopIndex: -1,
    loopU: 0,
    pitch: 0,
    prevPitch: 0,
    upX: 0,
    upY: 1,
    upZ: 0,
    branch: -1,
    branchI: 0,
    prevX: p.x,
    prevY: p.y,
    prevZ: p.z,
    prevHeading: p.heading,
    prevSlip: 0,
  };
  track.project(st.x, st.z, st.proj.i, st.proj);
  return st;
}

/** Teleport (respawn, grid): also resets interpolation history so nothing streaks across the screen. */
export function placeKart(k: KartState, track: TrackSpace, s: number, lateral: number): void {
  const p = track.pointAt(s, lateral);
  k.x = k.prevX = p.x;
  k.y = k.prevY = p.y;
  k.z = k.prevZ = p.z;
  k.heading = k.prevHeading = k.velHeading = p.heading;
  k.slip = k.prevSlip = 0;
  k.speed = 0;
  k.vy = 0;
  k.grounded = true;
  k.knockX = k.knockZ = 0;
  k.drift.active = false;
  k.drift.charge = 0;
  k.drift.tier = 0;
  k.boostT = 0;
  k.spinT = 0;
  k.loopIndex = -1;
  k.loopU = 0;
  k.pitch = k.prevPitch = 0;
  k.upX = 0;
  k.upY = 1;
  k.upZ = 0;
  k.branch = -1;
  k.branchI = 0;
  k.proj.i = track.wrap(Math.floor(s));
  track.project(k.x, k.z, k.proj.i, k.proj);
}

export function boost(k: KartState, seconds: number, kind = 1): void {
  k.boostT = Math.max(k.boostT, seconds);
  k.boostKind = kind;
}

export function topSpeedOf(k: KartState, stats: KartStats): number {
  const base = stats.topSpeed * (1 + Math.min(KART.kiwifruit.max, k.kiwifruit) * KART.kiwifruit.topSpeedPer);
  return k.flattenT > 0.45 ? base * 0.35 : k.flattenT > 0 ? base * 0.65 : base;
}

/** Advance one fixed step. */
export function stepKart(
  k: KartState,
  input: KartInput,
  stats: KartStats,
  track: TrackSpace,
  dt: number,
): StepEvents {
  const ev: StepEvents = {};
  k.prevX = k.x;
  k.prevY = k.y;
  k.prevZ = k.z;
  k.prevHeading = k.heading;
  k.prevSlip = k.slip;
  k.prevPitch = k.pitch;
  k.wallHit = 0;

  const S = KART.steer;
  const spun = k.spinT > 0;
  if (spun) k.spinT -= dt;
  if (k.stallT > 0) k.stallT -= dt;
  if (k.flattenT > 0) k.flattenT = Math.max(0, k.flattenT - dt);
  const throttle = spun || k.stallT > 0 ? 0 : input.throttle;
  const brake = spun ? 0 : input.brake;
  const steerIn = spun ? 0 : clamp(input.steer, -1, 1);

  // --- Steering: analog follows the stick; digital ramps with a speed-sensitive lock. ---
  const speedShare = clamp(Math.abs(k.speed) / stats.topSpeed, 0, 1);
  if (input.analog) {
    k.steer += (steerIn - k.steer) * (1 - Math.exp(-S.analogSmoothing * dt));
  } else {
    const lock = 1 - (1 - S.digitalLockAtTop) * speedShare;
    const target = steerIn * lock;
    const rate =
      Math.abs(target) < Math.abs(k.steer) || Math.sign(target) !== Math.sign(k.steer)
        ? S.returnRate
        : S.rampRate;
    k.steer = approach(k.steer, target, rate * dt);
  }

  // --- Surface ---
  const p = k.proj;
  const wL = track.halfWidthLeft(p.i, p.t);
  const wR = track.halfWidthRight(p.i, p.t);
  k.offroad = p.lateral > wL + 0.3 || p.lateral < -wR - 0.3;
  const roadSurf = track.t.surface[p.i];
  k.surface = k.offroad ? 4 : roadSurf;
  const surf = SURFACES[k.surface];
  let speedMul: number = surf.speed;
  if (surf.offroad) speedMul = clamp(speedMul + (stats.offroad - 3) * 0.05, 0.3, 1);
  const grip = surf.grip;

  // --- Drift: hop into a drift while steering; charge mini-turbo; release to fire. ---
  const D = KART.drift;
  const driftPressed = input.drift && !k.driftHeld;
  k.driftHeld = input.drift;
  if (driftPressed && k.grounded && !spun) {
    if (Math.abs(steerIn) > D.minSteer && k.speed > D.minSpeed) {
      k.drift.active = true;
      k.drift.dir = Math.sign(steerIn);
      k.drift.charge = 0;
      k.drift.tier = 0;
      ev.driftStart = true;
    }
    k.vy = D.hopVelocity;
    k.grounded = false;
  }
  // Forgiving drift latch: if Drift is held right after hopping and player steers, enter drift.
  if (!k.drift.active && input.drift && !k.grounded && k.airTime < 0.25 && !spun) {
    if (Math.abs(steerIn) > D.minSteer && k.speed > D.minSpeed) {
      k.drift.active = true;
      k.drift.dir = Math.sign(steerIn);
      k.drift.charge = 0;
      k.drift.tier = 0;
      ev.driftStart = true;
    }
  }
  // Air trick: drift pressed just after leaving a lip.
  if (driftPressed && !k.grounded && k.trickWindow > 0) {
    k.trickArmed = true;
    k.trickWindow = 0;
    ev.trick = true;
  }
  if (k.drift.active) {
    const endDrift = !input.drift || k.speed < D.minSpeed * 0.75 || brake > 0.5 || spun;
    if (endDrift) {
      if (!spun && brake <= 0.5 && k.drift.tier > 0) {
        const tier = D.tiers[k.drift.tier - 1];
        boost(k, tier.boost, 1);
        ev.turbo = k.drift.tier;
      }
      k.drift.active = false;
      k.drift.charge = 0;
      k.drift.tier = 0;
    } else if (k.grounded) {
      const steerRel = clamp(k.steer * k.drift.dir, -1, 1);
      k.drift.charge += dt * (1 + D.inwardChargeBonus * Math.max(0, steerRel));
      const nextTier = D.tiers.findIndex((t) => k.drift.charge < t.charge);
      const tier = nextTier < 0 ? D.tiers.length : nextTier;
      if (tier > k.drift.tier) {
        k.drift.tier = tier;
        ev.tierUp = tier;
      }
    }
  }

  // --- Yaw ---
  const v = Math.abs(k.speed);
  const lowSpeedFade = clamp(v / 4, 0, 1);
  let yawRate: number;
  if (k.drift.active) {
    const steerRel = clamp(k.steer * k.drift.dir, -1, 1); // +1 inward, -1 outward
    const share = D.baseShare + D.steerShare * steerRel;
    const maxYaw = Math.min(S.lowSpeedYaw * 1.1, (D.lateralAccel * grip) / Math.max(v, 1));
    yawRate = k.drift.dir * share * maxYaw;
  } else {
    const lat = stats.lateralAccel * grip;
    const maxYaw = Math.min(S.lowSpeedYaw, lat / Math.max(v, 1));
    yawRate = k.steer * maxYaw * lowSpeedFade * (k.speed < 0 ? -S.reverseFactor : 1);
  }
  if (spun) yawRate = 0;
  if (!k.grounded && !k.drift.active) yawRate *= 0.6;
  k.heading = wrapAngle(k.heading + yawRate * dt);
  // Travel direction follows the nose by grip.
  const gripRate = KART.gripRate * grip * (k.drift.active ? 1.6 : 1);
  k.velHeading = wrapAngle(
    k.velHeading + wrapAngle(k.heading - k.velHeading) * (1 - Math.exp(-gripRate * dt)),
  );
  // Visual slip.
  const slipTarget = k.drift.active ? k.drift.dir * D.bodySlip : 0;
  k.slip += (slipTarget - k.slip) * (1 - Math.exp(-10 * dt));
  if (spun) k.slip = wrapAngle(k.slip + 14 * dt);

  // --- Speed ---
  const top = topSpeedOf(k, stats) * speedMul * (k.drift.active ? D.speedFactor : 1);
  if (k.boostT > 0) {
    k.boostT -= dt;
    if (brake > 0.3) k.boostT = 0;
    const bTop = topSpeedOf(k, stats) * KART.boost.speedFactor * Math.max(speedMul, 0.85);
    k.speed = approach(k.speed, bTop, KART.boost.accel * dt);
  } else if (brake > 0) {
    if (k.speed > 0.5) k.speed = Math.max(0, k.speed - KART.brakeDecel * brake * dt);
    else k.speed = approach(k.speed, -KART.reverseTopSpeed, (KART.reverseTopSpeed / 1.5) * dt);
  } else if (throttle > 0) {
    if (k.speed < top)
      k.speed +=
        ((top - k.speed) / stats.accelTau) * throttle * dt + (k.speed < 0 ? KART.brakeDecel * dt : 0);
    else k.speed = approach(k.speed, top, Math.max(KART.coastDecel, (k.speed - top) * 1.8) * dt);
  } else {
    k.speed = approach(k.speed, 0, KART.coastDecel * dt);
    if (k.speed > top) k.speed = approach(k.speed, top, (k.speed - top) * 1.8 * dt);
  }
  if (spun) k.speed *= Math.exp(-2.2 * dt);

  // --- Vertical 360° loop traversal ---
  if (k.loopIndex >= 0) {
    const vl = track.verticalLoops[k.loopIndex];
    k.speed = Math.max(k.speed, 26); // Guaranteed smooth clear even after an item hit
    if (k.boostT > 0) k.boostT -= dt;
    k.proj.lateral = clamp(
      k.proj.lateral + k.steer * 10 * dt,
      -(vl.halfW - KART.radius),
      vl.halfW - KART.radius,
    );
    k.loopU += (k.speed * dt) / vl.arcLen;
    if (k.loopU >= 1) {
      k.loopIndex = -1;
      k.loopU = 0;
      k.pitch = k.prevPitch = 0;
      k.upX = 0;
      k.upY = 1;
      k.upZ = 0;
      const exitS = track.wrap(vl.s + Math.round(vl.len));
      const exitP = track.pointAt(exitS, k.proj.lateral);
      k.x = exitP.x;
      k.y = exitP.y;
      k.z = exitP.z;
      k.heading = k.velHeading = exitP.heading;
      k.grounded = true;
      k.vy = 0;
      track.project(k.x, k.z, exitS, k.proj);
    } else {
      const pose = track.loopPose(k.loopIndex, k.loopU, k.proj.lateral);
      k.x = pose.x;
      k.y = pose.y;
      k.z = pose.z;
      k.heading = k.velHeading = pose.heading;
      k.pitch = pose.pitch;
      k.upX = pose.upX;
      k.upY = pose.upY;
      k.upZ = pose.upZ;
      k.grounded = true;
      k.vy = 0;
      k.proj.s = track.wrap(Math.floor(vl.s + k.loopU * vl.len)) + (k.loopU * vl.len) % 1;
      k.proj.i = track.wrap(Math.floor(k.proj.s));
    }
    return ev;
  }

  // Enter vertical loop when crossing entry pad.
  if (k.grounded && k.branch < 0 && track.verticalLoops.length > 0) {
    for (let li = 0; li < track.verticalLoops.length; li++) {
      const vl = track.verticalLoops[li];
      const ds = track.delta(vl.s, p.s);
      if (ds >= 0 && ds <= 3 && Math.abs(p.lateral) <= vl.halfW) {
        k.loopIndex = li;
        k.loopU = ds / vl.len;
        boost(k, 1.8, 1);
        ev.turbo = 1;
        break;
      }
    }
  }

  // --- Integrate ---
  const vx = Math.sin(k.velHeading) * k.speed + k.knockX;
  const vz = Math.cos(k.velHeading) * k.speed + k.knockZ;
  const decay = Math.exp(-KART.bump.knockDecay * dt);
  k.knockX *= decay;
  k.knockZ *= decay;
  k.x += vx * dt;
  k.z += vz * dt;

  // Enter/exit diverging fork branch.
  if (k.branch < 0 && track.branches.length > 0) {
    for (let bi = 0; bi < track.branches.length; bi++) {
      const b = track.branches[bi];
      const ds = track.delta(b.startS, p.s);
      if (ds >= 0 && ds <= 5 && p.lateral < -0.4) {
        k.branch = bi;
        k.branchI = 0;
        break;
      }
    }
  }

  let ground: number;
  let wallBL: number;
  let wallBR: number;
  let wallTx: number;
  let wallTz: number;

  if (k.branch >= 0) {
    const biPos = track.projectBranch(k.branch, k.x, k.z, k.branchI, p);
    k.branchI = Math.floor(biPos);
    const br = track.branches[k.branch];
    if (biPos >= br.n - 1.5) {
      k.branch = -1;
      track.project(k.x, k.z, br.endS, p);
      ground = track.height(p.i, p.t, p.lateral);
      wallBL = track.barrierLeft(p.i, p.t) - KART.radius;
      wallBR = track.barrierRight(p.i, p.t) - KART.radius;
      wallTx = track.t.tx[p.i];
      wallTz = track.t.tz[p.i];
    } else {
      const idx = Math.min(br.n - 2, Math.max(0, Math.floor(biPos)));
      ground = track.branchHeight(k.branch, biPos, p.lateral);
      wallBL = br.bL[idx] - KART.radius;
      wallBR = br.bR[idx] - KART.radius;
      wallTx = br.tx[idx];
      wallTz = br.tz[idx];
    }
  } else {
    track.project(k.x, k.z, p.i, p);
    ground = track.height(p.i, p.t, p.lateral);
    wallBL = track.barrierLeft(p.i, p.t) - KART.radius;
    wallBR = track.barrierRight(p.i, p.t) - KART.radius;
    wallTx = track.t.tx[p.i];
    wallTz = track.t.tz[p.i];
  }

  // --- Walls (track space, including median split islands) ---
  const medHalf = k.branch < 0 ? track.medianAt(p.s) : 0;
  if (medHalf > 0 && Math.abs(p.lateral) < medHalf + KART.radius) {
    const side = p.lateral >= 0 ? 1 : -1;
    const limit = side * (medHalf + KART.radius);
    const push = limit - p.lateral;
    k.x += wallTz * push;
    k.z += -wallTx * push;
    p.lateral = limit;
    const tangentHeading = Math.atan2(wallTx, wallTz);
    k.velHeading = wrapAngle(k.velHeading + wrapAngle(tangentHeading - k.velHeading) * 0.45);
    k.speed *= 0.992;
  }

  const bL = wallBL;
  const bR = wallBR;
  if (p.lateral > bL || p.lateral < -bR) {
    const side = p.lateral > bL ? 1 : -1;
    const limit = side > 0 ? bL : -bR;
    // Push back onto the limit along the normal.
    const push = limit - p.lateral;
    const nx = wallTz;
    const nz = -wallTx;
    k.x += nx * push;
    k.z += nz * push;
    p.lateral = limit;
    // Velocity relative to the wall.
    const tx = wallTx;
    const tz = wallTz;
    const dirX = Math.sin(k.velHeading) * Math.sign(k.speed || 1);
    const dirZ = Math.cos(k.velHeading) * Math.sign(k.speed || 1);
    const intoWall = (dirX * nx + dirZ * nz) * side; // >0 moving toward this wall
    // Remove the knock component into the wall.
    const kn = (k.knockX * nx + k.knockZ * nz) * side;
    if (kn > 0) {
      k.knockX -= nx * kn * side;
      k.knockZ -= nz * kn * side;
    }
    if (intoWall > 0.02 && Math.abs(k.speed) > 0.5) {
      const W = KART.walls;
      if (intoWall < W.glancingSin) {
        // Glancing: slide along, small speed loss, nose turns toward the wall tangent.
        const along = Math.sign(dirX * tx + dirZ * tz) || 1;
        const tangentHeading = Math.atan2(tx * along, tz * along) + (k.speed < 0 ? Math.PI : 0);
        k.velHeading = wrapAngle(tangentHeading);
        k.heading = wrapAngle(
          k.heading + wrapAngle(tangentHeading - k.heading) * W.alignRate * Math.min(1, intoWall * 4),
        );
        k.speed *= 1 - W.slideLoss * intoWall;
        k.wallHit = intoWall * Math.abs(k.speed);
      } else {
        // Head-on: bounce back.
        k.wallHit = Math.abs(k.speed);
        k.speed = -k.speed * W.bounceFactor;
        k.velHeading = k.heading;
        if (k.drift.active) {
          k.drift.active = false;
          k.drift.charge = 0;
          k.drift.tier = 0;
        }
        k.boostT = 0;
      }
      if (k.wallHit > 2) ev.wall = k.wallHit;
    }
  }

  // --- Vertical ---
  if (k.grounded) {
    // Leaving a jump lip at speed launches the kart.
    if (track.isLip(p.i) && k.speed > 8) {
      k.grounded = false;
      const isSky = track.height(p.i, 0, 0) - track.t.py[p.i] > 3;
      k.vy = k.speed * (isSky ? 0.22 : 0.17);
      if (isSky) boost(k, 1.0, 1);
      k.trickWindow = KART.air.trickWindow;
      ev.launch = true;
    }
    k.y = ground;
  }
  if (!k.grounded) {
    k.airTime += dt;
    if (k.trickWindow > 0) k.trickWindow -= dt;
    k.vy -= KART.gravity * dt;
    k.y += k.vy * dt;
    if (k.y <= ground) {
      k.y = ground;
      k.vy = 0;
      if (k.airTime > 0.25) ev.land = true;
      k.grounded = true;
      k.airTime = 0;
      if (k.trickArmed) {
        k.trickArmed = false;
        boost(k, KART.boost.airTrickTime, 1);
        ev.turbo = 1;
      }
    }
  }
  return ev;
}

export function makeStats(
  licenceTop: number,
  weight: WeightClass,
  stat: { spd: number; acc: number; hdl: number; wt: number; off: number },
): KartStats {
  const t90 = Math.max(1.2, KART.accelTime90[weight] - (stat.acc - 3) * KART.accelStatStep);
  return {
    topSpeed: licenceTop * (1 + (stat.spd - 3) * KART.speedStatStep),
    accelTau: t90 / Math.log(10),
    lateralAccel: KART.steer.lateralAccel * (1 + (stat.hdl - 3) * KART.steer.handlingStatStep),
    mass: KART.bump.massByClass[weight] * (1 + (stat.wt - 3) * 0.08),
    offroad: stat.off,
    weight,
  };
}
