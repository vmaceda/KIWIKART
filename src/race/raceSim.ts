/**
 * Deterministic race simulation: karts, AI, laps and checkpoints, places, countdown and rocket starts,
 * kart contact, rescue chopper and wrong-way detection. No rendering; runs headless for tests.
 * Items and hazards plug in as SimModules.
 */
import { AiDriver } from '../ai/driver';
import { speedProfile } from '../ai/speedProfile';
import { AI, type PaceMode } from '../config/ai';
import { KART } from '../config/kart';
import type { ItemId } from '../config/items';
import { LICENCES, type LicenceId } from '../config/classes';
import { CHARACTERS, type CharacterId } from '../characters/registry';
import { Rng } from '../core/rng';
import {
  boost,
  emptyInput,
  makeKartState,
  makeStats,
  placeKart,
  stepKart,
  type KartInput,
  type KartState,
  type KartStats,
} from '../physics/kartController';
import { TrackSpace } from '../physics/trackSpace';
import type { TrackData } from '../track/types';

export type RacePhase = 'countdown' | 'racing' | 'done';

export interface Kart {
  index: number;
  character: CharacterId;
  isPlayer: boolean;
  stats: KartStats;
  st: KartState;
  ai: AiDriver | null;
  input: KartInput;
  lap: number;
  nextCp: number;
  dist: number;
  prevS: number;
  finished: boolean;
  finishTime: number;
  place: number;
  lapStart: number;
  lapTimes: number[];
  rescueT: number; // >0 while the rescue chopper is active
  rescueTarget: number;
  rescueMoved: boolean;
  noProgT: number;
  progressMark: number;
  lastGoodS: number;
  wrongWayT: number;
  wrongWay: boolean;
  rescues: number;
  stuckEvents: number;
  throttleAt: number; // countdown time when throttle was first pressed (rocket start)
  /** Item slot and related state is owned by the items module; kept here for convenience. */
  item: ItemId | null;
  itemCount: number;
  rouletteT: number;
  shieldT: number;
  hits: number;
  draftT: number;
  eliminated: boolean;
}

export type RaceEvent =
  | { type: 'countdown'; n: number }
  | { type: 'go' }
  | { type: 'lap'; kart: number; lap: number; time: number }
  | { type: 'finish'; kart: number; place: number; time: number }
  | { type: 'rescue'; kart: number; reason: string }
  | { type: 'turbo'; kart: number; tier: number }
  | { type: 'tierUp'; kart: number; tier: number }
  | { type: 'driftStart'; kart: number }
  | { type: 'wall'; kart: number; strength: number }
  | { type: 'bump'; a: number; b: number; strength: number }
  | { type: 'land'; kart: number }
  | { type: 'launch'; kart: number }
  | { type: 'trick'; kart: number }
  | { type: 'rocket'; kart: number; good: boolean }
  | { type: 'spin'; kart: number; by: number; cause: string }
  | { type: 'wrongWay'; on: boolean }
  | { type: 'place'; kart: number; place: number }
  | { type: 'custom'; name: string; kart: number; data?: number };

export interface SimModule {
  step(sim: RaceSim, dt: number): void;
}

export interface RaceOptions {
  track: TrackData;
  licence: LicenceId;
  player: CharacterId;
  rivals: CharacterId[];
  laps: number;
  pace: PaceMode;
  /** When true the player kart is driven by the AI too (headless tests, attract mode). */
  autopilot: boolean;
  knockout?: boolean;
  seed: string;
}

export const COUNTDOWN = 4;

export class RaceSim {
  readonly track: TrackSpace;
  readonly karts: Kart[] = [];
  readonly rng: Rng;
  phase: RacePhase = 'countdown';
  /** Race clock: negative during the countdown, 0 at GO. */
  time = -COUNTDOWN;
  events: RaceEvent[] = [];
  modules: SimModule[] = [];
  /** Moving or static obstacles the AI should steer round (sheep, tractor), refreshed by hazard modules. */
  obstacles: { s: number; lateral: number; speed: number }[] = [];
  readonly laps: number;
  readonly profileByKart: Float32Array[] = [];
  private lastCount = COUNTDOWN + 1;
  private finishOrder = 0;
  stepCount = 0;

  constructor(readonly opts: RaceOptions) {
    this.track = new TrackSpace(opts.track);
    this.rng = new Rng(`${opts.seed}|ai`);
    this.laps = opts.laps;
    const lic = LICENCES[opts.licence];
    const roster: CharacterId[] = [...opts.rivals.slice(0, 7), opts.player];
    // Player starts at the back of the grid (classic), rivals ahead.
    roster.forEach((ch, idx) => {
      const def = CHARACTERS[ch];
      const isPlayer = idx === roster.length - 1;
      const stats = makeStats(lic.topSpeed, def.weight, def.stats);
      const slot = opts.track.grid[idx];
      const st = makeKartState(this.track, slot.s, slot.lateral);
      const profile = speedProfile(
        opts.track,
        stats.topSpeed,
        AI.cornerAccel * (0.82 + 0.18 * lic.aiSkill) * (stats.lateralAccel / KART.steer.lateralAccel),
        AI.brakeDecel,
      );
      this.profileByKart.push(profile);
      const ai =
        !isPlayer || opts.autopilot
          ? new AiDriver(def.personality, lic.aiSkill, new Rng(`${opts.seed}|ai|${idx}`), profile)
          : null;
      this.karts.push({
        index: idx,
        character: ch,
        isPlayer,
        stats,
        st,
        ai,
        input: emptyInput(),
        lap: 1,
        nextCp: 0,
        dist: -this.track.delta(slot.s, 0) * this.track.sp,
        prevS: st.proj.s,
        finished: false,
        finishTime: 0,
        place: idx + 1,
        lapStart: 0,
        lapTimes: [],
        rescueT: 0,
        rescueTarget: 0,
        rescueMoved: false,
        noProgT: 0,
        progressMark: 0,
        lastGoodS: slot.s,
        wrongWayT: 0,
        wrongWay: false,
        rescues: 0,
        stuckEvents: 0,
        throttleAt: Infinity,
        item: null,
        itemCount: 0,
        rouletteT: 0,
        shieldT: 0,
        hits: 0,
        draftT: 0,
        eliminated: false,
      });
    });
    for (const k of this.karts) k.progressMark = k.dist;
    this.updatePlaces();
  }

  get player(): Kart {
    return this.karts[this.karts.length - 1];
  }

  emit(e: RaceEvent): void {
    this.events.push(e);
  }

  drainEvents(): RaceEvent[] {
    const e = this.events;
    this.events = [];
    return e;
  }

  step(dt: number, playerInput: KartInput): void {
    this.stepCount++;
    this.time += dt;
    if (this.phase === 'countdown') {
      const n = Math.ceil(-this.time);
      if (n < this.lastCount && n >= 0) {
        this.lastCount = n;
        if (n > 0) this.emit({ type: 'countdown', n });
      }
      // Rocket start: remember when throttle was first pressed.
      const p = this.player;
      if (!p.ai) {
        if (playerInput.throttle > 0.5 && p.throttleAt === Infinity) p.throttleAt = this.time;
        if (playerInput.throttle < 0.5) p.throttleAt = Infinity;
      }
      for (const k of this.karts) this.syncPrev(k);
      if (this.time >= 0) this.go(playerInput);
      return;
    }
    for (const k of this.karts) this.stepOne(k, dt, playerInput);
    this.stepSlipstream(dt);
    this.collide();
    for (const m of this.modules) m.step(this, dt);
    this.updatePlaces();
    if (this.opts.knockout) this.checkKnockout();
    if (this.karts.every((k) => k.finished)) this.phase = 'done';
  }

  private checkKnockout(): void {
    const alive = this.karts.filter((k) => !k.eliminated);
    if (alive.length <= 2) return;
    const maxLap = Math.max(...alive.map((k) => k.lap));
    if (maxLap <= 1) return;
    const behind = alive.filter((k) => k.lap < maxLap);
    if (behind.length === 1) {
      const loser = behind[0];
      loser.eliminated = true;
      loser.finished = true;
      loser.finishTime = Infinity;
      this.emit({ type: 'custom', name: 'knockout', kart: loser.index });
      if (loser.isPlayer) this.phase = 'done';
    }
  }

  private stepSlipstream(dt: number): void {
    for (const k of this.karts) {
      if (k.finished || k.rescueT > 0 || !k.st.grounded || k.st.speed < 12) {
        k.draftT = 0;
        continue;
      }
      let drafting = false;
      for (const o of this.karts) {
        if (o === k || o.finished || o.rescueT > 0) continue;
        const ds = this.track.delta(k.st.proj.s, o.st.proj.s) * this.track.sp;
        const dl = Math.abs(o.st.proj.lateral - k.st.proj.lateral);
        if (ds >= 3 && ds <= 15 && dl < 2.2) {
          drafting = true;
          break;
        }
      }
      if (drafting) {
        k.draftT += dt;
        if (k.draftT >= 1.0) {
          k.draftT = 0;
          boost(k.st, 0.95, 1);
          this.emit({ type: 'custom', name: 'draft', kart: k.index });
        }
      } else {
        k.draftT = Math.max(0, k.draftT - dt * 2);
      }
    }
  }

  private syncPrev(k: Kart): void {
    k.st.prevX = k.st.x;
    k.st.prevY = k.st.y;
    k.st.prevZ = k.st.z;
    k.st.prevHeading = k.st.heading;
    k.st.prevSlip = k.st.slip;
  }

  private go(playerInput: KartInput): void {
    this.phase = 'racing';
    this.time = 0;
    this.emit({ type: 'go' });
    const R = KART.rocketStart;
    for (const k of this.karts) {
      if (k.ai) {
        const skill = LICENCES[this.opts.licence].aiSkill;
        if (this.rng.chance(0.25 + 0.5 * skill))
          boost(k.st, KART.boost.rocketStartTime * this.rng.range(0.5, 1));
        continue;
      }
      if (playerInput.throttle > 0.5 && k.throttleAt !== Infinity) {
        if (k.throttleAt >= -R.windowStart && k.throttleAt <= -R.windowEnd) {
          boost(k.st, KART.boost.rocketStartTime);
          this.emit({ type: 'rocket', kart: k.index, good: true });
        } else if (k.throttleAt < -R.stallIfBefore) {
          k.st.stallT = R.stallTime;
          this.emit({ type: 'rocket', kart: k.index, good: false });
        }
      }
    }
  }

  private stepOne(k: Kart, dt: number, playerInput: KartInput): void {
    const st = k.st;
    // Rescue chopper in progress: kart is winched back to the road.
    if (k.rescueT > 0) {
      k.rescueT -= dt;
      this.syncPrev(k);
      if (!k.rescueMoved && k.rescueT < KART.rescue.duration * 0.5) {
        placeKart(st, this.track, k.rescueTarget, 0);
        k.prevS = st.proj.s;
        k.rescueMoved = true;
      }
      if (k.rescueT <= 0) {
        k.rescueT = 0;
        k.noProgT = 0;
        k.progressMark = k.dist;
      }
      return;
    }
    // Input.
    let input: KartInput;
    if (k.ai) {
      const view = {
        others: this.karts
          .filter((o) => o !== k)
          .map((o) => ({
            x: o.st.x,
            z: o.st.z,
            s: o.st.proj.s,
            lateral: o.st.proj.lateral,
            speed: o.st.speed,
            dist: o.dist,
          }))
          .concat(
            this.obstacles.map((o) => ({
              x: 0,
              z: 0,
              s: o.s,
              lateral: o.lateral,
              speed: o.speed,
              dist: k.dist + this.track.delta(st.proj.s, o.s) * this.track.sp,
              obstacle: true,
            })),
          ),
        myDist: k.dist,
        playerDist: this.player.dist,
        pace: k.isPlayer ? ('off' as PaceMode) : this.opts.pace,
      };
      input = k.ai.think(st, k.stats, this.track, view, dt);
    } else input = playerInput;
    k.input = input;
    const ev = stepKart(st, input, k.stats, this.track, dt);
    if (ev.driftStart) this.emit({ type: 'driftStart', kart: k.index });
    if (ev.tierUp) this.emit({ type: 'tierUp', kart: k.index, tier: ev.tierUp });
    if (ev.turbo) this.emit({ type: 'turbo', kart: k.index, tier: ev.turbo });
    if (ev.wall) this.emit({ type: 'wall', kart: k.index, strength: ev.wall });
    if (ev.land) this.emit({ type: 'land', kart: k.index });
    if (ev.launch) this.emit({ type: 'launch', kart: k.index });
    if (ev.trick) this.emit({ type: 'trick', kart: k.index });

    // Progress and laps.
    const s = st.proj.s;
    const ds = this.track.delta(k.prevS, s);
    k.dist += ds * this.track.sp;
    this.checkpoints(k, k.prevS, s);
    k.prevS = s;

    // Last good road position (for rescues).
    const onRoad =
      st.proj.lateral < this.track.t.wL[st.proj.i] && st.proj.lateral > -this.track.t.wR[st.proj.i];
    if (onRoad && st.grounded && ds > 0) k.lastGoodS = s;

    // Stuck watchdog: accelerating but not progressing.
    if (input.throttle > 0.5 && st.spinT <= 0 && st.stallT <= 0) {
      k.noProgT += dt;
      if (k.dist - k.progressMark > KART.rescue.noProgressDistance) {
        k.progressMark = k.dist;
        k.noProgT = 0;
      }
      if (k.noProgT >= KART.rescue.noProgressTime) {
        k.stuckEvents++;
        this.rescue(k, 'stuck');
      }
    } else {
      k.noProgT = 0;
      k.progressMark = k.dist;
    }
    // Fell out of the world (safety net).
    if (st.y < this.track.height(st.proj.i, st.proj.t, st.proj.lateral) - 15 || !Number.isFinite(st.x))
      this.rescue(k, 'fell');

    // Wrong way (player only).
    if (k.isPlayer && !k.finished) {
      const fwd =
        Math.sin(st.heading) * this.track.t.tx[st.proj.i] + Math.cos(st.heading) * this.track.t.tz[st.proj.i];
      if (fwd < KART.wrongWay.dot && Math.abs(st.speed) > KART.wrongWay.minSpeed) k.wrongWayT += dt;
      else k.wrongWayT = Math.max(0, k.wrongWayT - dt * 2);
      const ww = k.wrongWayT > KART.wrongWay.time;
      if (ww !== k.wrongWay) {
        k.wrongWay = ww;
        this.emit({ type: 'wrongWay', on: ww });
      }
    }
  }

  rescue(k: Kart, reason: string): void {
    if (k.rescueT > 0) return;
    k.rescues++;
    k.rescueT = KART.rescue.duration;
    k.rescueMoved = false;
    // Go back from the last good sample; never onto the start of a jump ramp.
    let target = this.track.wrap(Math.floor(k.lastGoodS) - Math.round(KART.rescue.backOff / this.track.sp));
    for (const f of this.track.t.features)
      if (
        f.type === 'jump' &&
        this.track.delta(f.s - 10, target) >= 0 &&
        this.track.delta(target, f.s + 60) >= 0
      )
        target = this.track.wrap(f.s - 15);
    k.rescueTarget = target;
    k.st.speed = 0;
    k.st.kiwifruit = Math.max(0, k.st.kiwifruit - KART.rescue.kiwifruitCost);
    this.emit({ type: 'rescue', kart: k.index, reason });
  }

  private checkpoints(k: Kart, prevS: number, s: number): void {
    if (Math.abs(this.track.delta(prevS, s)) > 30) return;
    const cps = this.track.t.checkpoints;
    const m = cps.length;
    const target = k.nextCp >= m ? 0 : cps[k.nextCp];
    const before = this.track.delta(prevS, target);
    const after = this.track.delta(s, target);
    if (before > 0 && after <= 0) {
      if (k.nextCp === 0) k.nextCp = 1;
      else if (k.nextCp >= m) {
        // Crossed the line with every checkpoint passed: lap complete.
        k.lapTimes.push(this.time - k.lapStart);
        k.lapStart = this.time;
        if (k.lap >= this.laps) {
          if (!k.finished) this.finish(k);
        } else {
          k.lap++;
          this.emit({ type: 'lap', kart: k.index, lap: k.lap, time: this.time });
        }
        k.nextCp = 1;
      } else k.nextCp++;
    }
  }

  private finish(k: Kart): void {
    k.finished = true;
    k.finishTime = this.time;
    this.finishOrder++;
    k.place = this.finishOrder;
    this.emit({ type: 'finish', kart: k.index, place: k.place, time: this.time });
    if (!k.ai) {
      // The AI drives the player's kart to a stop after the line.
      const def = CHARACTERS[k.character];
      k.ai = new AiDriver(
        def.personality,
        0.8,
        new Rng(`${this.opts.seed}|ai|player`),
        this.profileByKart[k.index],
      );
    }
  }

  /** Mass-based kart contact. */
  private collide(): void {
    const r2 = (KART.radius * 2) ** 2;
    for (let a = 0; a < this.karts.length; a++)
      for (let b = a + 1; b < this.karts.length; b++) {
        const A = this.karts[a];
        const B = this.karts[b];
        if (A.rescueT > 0 || B.rescueT > 0) continue;
        const dx = B.st.x - A.st.x;
        const dz = B.st.z - A.st.z;
        const d2 = dx * dx + dz * dz;
        if (d2 >= r2 || Math.abs(A.st.y - B.st.y) > 2) continue;
        const d = Math.sqrt(d2) || 0.01;
        const nx = dx / d;
        const nz = dz / d;
        const overlap = KART.radius * 2 - d;
        const mA = A.stats.mass;
        const mB = B.stats.mass;
        const wA = mB / (mA + mB);
        const wB = mA / (mA + mB);
        A.st.x -= nx * overlap * wA;
        A.st.z -= nz * overlap * wA;
        B.st.x += nx * overlap * wB;
        B.st.z += nz * overlap * wB;
        const vAx = Math.sin(A.st.velHeading) * A.st.speed + A.st.knockX;
        const vAz = Math.cos(A.st.velHeading) * A.st.speed + A.st.knockZ;
        const vBx = Math.sin(B.st.velHeading) * B.st.speed + B.st.knockX;
        const vBz = Math.cos(B.st.velHeading) * B.st.speed + B.st.knockZ;
        const rel = (vAx - vBx) * nx + (vAz - vBz) * nz;
        if (rel <= 0) continue;
        const j = (1 + KART.bump.restitution) * rel;
        A.st.knockX -= nx * j * wA;
        A.st.knockZ -= nz * j * wA;
        B.st.knockX += nx * j * wB;
        B.st.knockZ += nz * j * wB;
        // Rear kart loses a little speed, front kart gains a little (along their headings).
        const fA = Math.sin(A.st.heading) * nx + Math.cos(A.st.heading) * nz;
        const fB = Math.sin(B.st.heading) * nx + Math.cos(B.st.heading) * nz;
        if (fA > 0.5) A.st.speed -= rel * 0.25 * wA;
        if (fB < -0.5) B.st.speed -= rel * 0.25 * wB;
        if (rel > 2) this.emit({ type: 'bump', a: A.index, b: B.index, strength: rel });
      }
  }

  private updatePlaces(): void {
    const order = this.karts.slice().sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.dist - a.dist;
    });
    order.forEach((k, i) => {
      if (k.place !== i + 1) {
        k.place = i + 1;
        this.emit({ type: 'place', kart: k.index, place: i + 1 });
      }
    });
  }

  /** Spin a kart out (items, hazards). Returns false if a shield absorbed it. */
  spinOut(k: Kart, by: number, cause: string): boolean {
    if (k.shieldT > 0) {
      k.shieldT = 0;
      this.emit({ type: 'custom', name: 'shieldPop', kart: k.index });
      return false;
    }
    if (k.st.spinT > 0 || k.rescueT > 0) return false;
    k.st.spinT = KART.spinOut.time;
    k.st.drift.active = false;
    k.st.drift.charge = 0;
    k.st.drift.tier = 0;
    k.st.boostT = 0;
    k.hits++;
    this.emit({ type: 'spin', kart: k.index, by, cause });
    return true;
  }

  /** Distance (metres) from kart a forward to kart b along the track, in (-L/2, L/2]. */
  gap(a: Kart, b: Kart): number {
    return b.dist - a.dist;
  }
}
