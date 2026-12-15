/**
 * One race on screen: loads the track (worker), builds meshes and kart views, runs the fixed-step sim,
 * draws interpolated state, drives the camera, HUD, effects and audio, and reports the result.
 */
import * as THREE from 'three';
import { BIOMES } from '../biomes/registry';
import type { CharacterId } from '../characters/registry';
import { STARTERS } from '../characters/registry';
import type { PaceMode } from '../config/ai';
import type { LicenceId } from '../config/classes';
import { FixedLoop } from '../core/loop';
import { uiRandom, Rng } from '../core/rng';
import type { HornId, TrailId, TrimId } from '../core/cosmetics';
import type { DebugOverlay } from '../debug/overlay';
import { haptics } from '../input/haptics';
import type { InputHub } from '../input';
import { emptyInput, placeKart } from '../physics/kartController';
import { ChaseCamera } from '../render/camera';
import { Effects, TIER_COLOURS } from '../render/effects';
import { KartView } from '../render/kartView';
import type { SceneBundle } from '../render/scene';
import { RaceSim, type Kart, type RaceEvent } from '../race/raceSim';
import type { TimeOfDay } from '../render/scene';
import { ComboSystem } from '../race/comboSystem';
import { loadTrack } from '../track/client';
import { buildTrackMeshes, type TrackMeshes } from '../track/mesh';
import type { TrackData } from '../track/types';
import type { KartBodyId } from '../karts/bodies';
import type { Hud } from '../ui/hud/hud';
import { AFTER_RESCUE, CALLOUTS } from '../ui/strings';
import type { RaceAudio } from '../audio/raceAudio';
import { TauntDirector, type TauntView } from '../audio/taunts';
import { CHARACTERS } from '../characters/registry';
import { itemIndex } from '../items/itemSystem';
import { attachRaceExtras, type RaceExtras } from './raceExtras';

export type RaceMode = 'quick' | 'gp' | 'knockout' | 'timeTrial';

export interface RaceSetup {
  code: string;
  licence: LicenceId;
  player: CharacterId;
  body?: KartBodyId;
  laps: number;
  pace: PaceMode;
  mode?: RaceMode;
  ghost?: number[];
  autopilot?: boolean;
  skipIntro?: boolean;
  isDaily?: boolean;
}

export interface RaceResult {
  track: TrackData;
  setup: RaceSetup;
  standings: { character: CharacterId; isPlayer: boolean; place: number; time: number; finished: boolean }[];
  playerPlace: number;
  playerTime: number;
  bestLap: number;
  kiwifruit: number;
  combo?: { best: number; score: number; rank: string; bonusKiwifruit: number };
  ghost?: number[];
}

export interface SessionContext {
  gfx: SceneBundle;
  input: InputHub;
  hud: Hud;
  debug: DebugOverlay;
  audio: RaceAudio;
  settings: {
    reducedMotion: boolean;
    captions: boolean;
    taunts: boolean;
    trail?: TrailId;
    horn?: HornId;
    trim?: TrimId;
  };
}

export class RaceSession {
  sim!: RaceSim;
  track!: TrackData;
  private meshes!: TrackMeshes;
  private views: KartView[] = [];
  private taunts = new TauntDirector();
  private tauntView!: TauntView;
  private camera!: ChaseCamera;
  readonly effects = new Effects();
  private loop: FixedLoop;
  private root = new THREE.Group();
  private introLeft = 0;
  private finishedT = -1;
  private lastPlayerPlace = 8;
  paused = false;
  onFinish: ((r: RaceResult) => void) | null = null;
  private extras: RaceExtras | null = null;
  private sparkTimer = 0;
  private stuckHintT = 0;
  private ghostRec: number[] = [];
  private ghostTimer = 0;
  private ghostView: KartView | null = null;
  private resultSent = false;
  private warning = false;
  readonly combo = new ComboSystem();
  private stuntT = 0;
  private nearMissAt = new Map<number, number>();
  private bountyIndex = -1;
  private prevBountyPlace = 9;
  private lastBountyAt = -99;
  private tod: TimeOfDay = 'day';
  private tunnels: { s: number; len: number }[] = [];

  constructor(private ctx: SessionContext) {
    this.loop = new FixedLoop({
      step: (dt) => this.step(dt),
      render: (alpha, dt) => this.render(alpha, dt),
    });
  }

  async load(setup: RaceSetup): Promise<void> {
    this.setup = setup;
    this.track = await loadTrack(setup.code);
    const t = this.track;
    const gfx = this.ctx.gfx;
    const tod = new Rng(t.seedCode).pick(['day', 'day', 'sunset', 'night'] as const);
    this.tod = tod;
    this.tunnels = t.features.filter((f) => f.type === 'tunnel').map((f) => ({ s: f.s, len: f.len }));
    gfx.setPalette(BIOMES[t.biome].palette, tod, t.biome);
    if (tod !== 'day') this.ctx.hud.say(tod === 'sunset' ? 'Golden Sunset' : 'Starry Night', 2.2);
    this.meshes = buildTrackMeshes(t);
    this.root.add(this.meshes.group);
    const mode = setup.mode ?? 'quick';
    const rivals = mode === 'timeTrial' ? [] : this.pickRivals(setup.player);
    this.sim = new RaceSim({
      track: t,
      licence: setup.licence,
      player: setup.player,
      rivals,
      laps: setup.laps,
      pace: setup.pace,
      autopilot: !!setup.autopilot,
      knockout: mode === 'knockout',
      seed: `${setup.code}|${setup.licence}`,
    });
    this.taunts.reset();
    const sim = this.sim;
    const boostItem = itemIndex('flatWhite');
    this.tauntView = {
      player: sim.player.index,
      karts: sim.karts.length,
      get time() {
        return sim.time;
      },
      placeOf: (i) => sim.karts[i].place,
      characterOf: (i) => sim.karts[i].character,
      kartAtPlace: (p) => sim.karts.find((k) => k.place === p)?.index ?? -1,
      isBoostItem: (d) => d === boostItem,
    };
    if (this.ctx.settings.taunts) this.ctx.audio.preloadTaunts(sim.karts.map((k) => k.character));
    for (const k of this.sim.karts) {
      const v = new KartView(k.character, k.isPlayer ? (setup.body ?? 'farmUte') : 'farmUte', k.isPlayer);
      this.views.push(v);
      this.root.add(v.root, v.shadow);
    }
    if (mode === 'timeTrial' && setup.ghost && setup.ghost.length >= 8) {
      this.ghostView = new KartView(setup.player, setup.body ?? 'farmUte');
      this.ghostView.root.traverse((o) => {
        if (o instanceof THREE.Mesh && o.material instanceof THREE.Material) {
          o.material = o.material.clone();
          o.material.transparent = true;
          o.material.opacity = 0.42;
        }
      });
      this.root.add(this.ghostView.root);
    }
    this.root.add(this.effects.points, this.effects.skids);
    if (mode !== 'timeTrial') {
      this.extras = attachRaceExtras(this.sim, this.root, this.ctx, {
        effects: this.effects,
        kartPos: (i) => this.views[i].root.position,
      });
    }
    gfx.scene.add(this.root);
    this.camera = new ChaseCamera(gfx.camera, this.sim.track);
    this.camera.reducedMotion = this.ctx.settings.reducedMotion;
    this.effects.reducedMotion = this.ctx.settings.reducedMotion;
    this.ctx.hud.setTrack(t);
    this.ctx.hud.captionsOn = this.ctx.settings.captions;
    this.ctx.debug.seed = t.seedCode;
    // Warm up every shader and material variant now so nothing compiles mid-race.
    this.render(1, 0);
    gfx.renderer.compile(gfx.scene, gfx.camera);
    this.introLeft = setup.skipIntro ? 0 : 5.5;
    this.camera.mode = setup.skipIntro ? 'chase' : 'intro';
    this.camera.introT = 0;
  }

  setup!: RaceSetup;

  private pickRivals(player: CharacterId): CharacterId[] {
    return STARTERS.filter((c) => c !== player);
  }

  start(): void {
    this.ctx.hud.show(true);
    if (this.introLeft > 0) this.ctx.hud.showIntro(this.track);
    this.loop.start();
  }

  setPaused(p: boolean): void {
    this.paused = p;
    this.ctx.audio.setPaused(p);
    if (!p) this.loop.resetAccumulator();
  }

  private step(dt: number): void {
    if (this.paused) return;
    const input = this.ctx.input.read();
    if (this.introLeft > 0) {
      this.introLeft -= dt;
      if (this.introLeft <= 0) {
        this.ctx.hud.showIntro(null);
        this.camera.mode = 'chase';
        this.camera.snap();
        this.ctx.hud.lollipop('STOP');
        this.ctx.audio.countdown(0);
      }
      return;
    }
    this.sim.step(dt, this.sim.player.ai ? emptyInput() : input);
    const pl = this.sim.player;
    if (
      this.sim.phase === 'racing' &&
      !pl.finished &&
      pl.rescueT <= 0 &&
      pl.st.spinT <= 0 &&
      pl.st.stallT <= 0 &&
      Math.abs(pl.st.speed) < 2.5 &&
      (input.throttle > 0.5 || input.brake > 0.5 || pl.st.offroad)
    ) {
      this.stuckHintT += dt;
    } else {
      this.stuckHintT = 0;
    }
    this.ctx.hud.setStuck(this.stuckHintT > 0.6);
    if (this.setup.mode === 'timeTrial' && this.sim.phase === 'racing' && !pl.finished) {
      this.ghostTimer += dt;
      if (this.ghostTimer >= 0.1) {
        this.ghostTimer -= 0.1;
        this.ghostRec.push(
          Math.round(pl.st.x * 100) / 100,
          Math.round(pl.st.y * 100) / 100,
          Math.round(pl.st.z * 100) / 100,
          Math.round(pl.st.heading * 1000) / 1000,
        );
      }
    }
    this.extras?.step(dt, input);
    for (const e of this.sim.drainEvents()) this.onEvent(e);
    if (this.sim.phase === 'racing' && !pl.finished) {
      if (this.stuntT > 0) this.stuntT = Math.max(0, this.stuntT - dt);
      // High-speed near-miss combo when slicing past rivals.
      if (pl.st.speed > 18 && pl.st.spinT <= 0) {
        for (const r of this.sim.karts) {
          if (r === pl || r.finished || r.rescueT > 0) continue;
          const d = Math.hypot(pl.st.x - r.st.x, pl.st.z - r.st.z);
          if (d < 2.4 && this.sim.time - (this.nearMissAt.get(r.index) ?? -9) > 2.5) {
            this.nearMissAt.set(r.index, this.sim.time);
            this.triggerCombo('NEAR MISS!', 110);
          }
        }
      }
      // Rival Bounty: overtaking the top rival mid-combo awards instant Fever.
      const topRival = this.sim.karts
        .filter((k) => !k.isPlayer && !k.finished)
        .sort((a, b) => a.place - b.place)[0];
      if (topRival) {
        if (
          this.bountyIndex === topRival.index &&
          pl.place < topRival.place &&
          this.prevBountyPlace >= topRival.place &&
          this.combo.count >= 2 &&
          this.sim.time - this.lastBountyAt > 8
        ) {
          this.lastBountyAt = this.sim.time;
          const res = this.combo.triggerFever('RIVAL BOUNTY!', 500);
          this.ctx.audio.combo(res.multiplier, true);
          this.ctx.hud.say('RIVAL BOUNTY! FEVER!', 2.0);
        }
        this.bountyIndex = topRival.index;
        this.prevBountyPlace = pl.place;
      } else {
        this.bountyIndex = -1;
      }
      this.combo.step(dt, pl.st.drift.active || !pl.st.grounded);
      if (this.sim.time > 3 && pl.place < this.lastPlayerPlace) {
        this.triggerCombo('OVERTAKE!', 120);
      }
      this.lastPlayerPlace = pl.place;
      if (this.combo.fever && pl.st.speed > 5) {
        pl.st.speed = Math.min(pl.stats.topSpeed * 1.12, pl.st.speed + 6 * dt);
      }
    }
    if (this.sim.player.finished && this.finishedT < 0) this.finishedT = 0;
    if (this.finishedT >= 0) {
      this.finishedT += dt;
      // Show results once everyone is home, or 8 s after the player finishes.
      if (!this.resultSent && (this.sim.phase === 'done' || this.finishedT > 8)) {
        this.resultSent = true;
        this.onFinish?.(this.result());
      }
    }
  }

  resetPlayer(): void {
    if (!this.sim || this.sim.phase !== 'racing') return;
    const pl = this.sim.player;
    if (pl.finished || pl.rescueT > 0) return;
    this.stuckHintT = 0;
    this.ctx.hud.setStuck(false);
    this.sim.rescue(pl, 'manual');
  }

  private onEvent(e: RaceEvent): void {
    const hud = this.ctx.hud;
    const audio = this.ctx.audio;
    const pi = this.sim.player.index;
    const view = (i: number) => this.views[i];
    switch (e.type) {
      case 'countdown':
        hud.lollipop(String(e.n));
        audio.countdown(e.n);
        break;
      case 'go':
        hud.lollipop('GO');
        audio.go();
        break;
      case 'lap':
        if (e.kart === pi) {
          hud.say(e.lap === this.sim.laps ? 'Final lap!' : `Lap ${e.lap}`);
          audio.lap(e.lap === this.sim.laps);
        }
        break;
      case 'finish':
        if (e.kart === pi) {
          hud.say(e.place <= 3 ? CALLOUTS[Math.floor(uiRandom() * CALLOUTS.length)] : 'Finished!', 3);
          audio.finish(e.place);
          this.camera.mode = 'orbit';
          this.camera.introT = 0;
        }
        break;
      case 'rescue':
        if (e.kart === pi) {
          this.combo.breakCombo();
          hud.say(AFTER_RESCUE, 2);
          hud.captionText('Rescue chopper');
          haptics.rescue();
        }
        audio.chopper(e.kart === pi);
        break;
      case 'turbo':
        if (e.kart === pi) {
          audio.turbo(e.tier);
          haptics.boost();
          this.camera.impulse(0.08 * e.tier, 0.18);
          this.triggerCombo('DRIFT BOOST!', 150 * e.tier);
          if (e.tier >= 3) hud.say(CALLOUTS[Math.floor(uiRandom() * CALLOUTS.length)]);
        }
        for (let k = 0; k < 6; k++)
          this.effects.puff(
            view(e.kart).exhaust.getWorldPosition(new THREE.Vector3()),
            TIER_COLOURS[e.tier],
            0.5,
          );
        break;
      case 'tierUp':
        if (e.kart === pi) {
          audio.tier(e.tier);
          const kv = view(e.kart);
          this.effects.sparks(kv.sparkL.getWorldPosition(new THREE.Vector3()), e.tier);
          this.effects.sparks(kv.sparkR.getWorldPosition(new THREE.Vector3()), e.tier);
        }
        break;
      case 'driftStart':
        if (e.kart === pi) audio.hop();
        break;
      case 'wall':
        if (e.kart === pi) {
          audio.thud(e.strength);
          haptics.wall(e.strength);
          this.camera.impulse(e.strength * 0.22, 0.22);
        }
        break;
      case 'bump':
        if (e.a === pi || e.b === pi) {
          audio.bump(e.strength);
          haptics.bump(e.strength);
          this.camera.impulse(e.strength * 0.16, 0.18);
        }
        break;
      case 'land':
        if (e.kart === pi) {
          audio.land();
          haptics.land();
        }
        break;
      case 'trick':
        if (e.kart === pi) {
          this.stuntT = 0.45;
          hud.say('STUNT FLIP!');
          this.triggerCombo('AIR TRICK!', 140);
        }
        break;
      case 'spin':
        if (e.kart === pi) {
          this.combo.breakCombo();
          haptics.spin();
          this.camera.impulse(0.32, 0.32);
        } else if (e.by === pi) {
          this.triggerCombo('DIRECT HIT!', 180);
        }
        break;
      case 'rocket':
        if (e.kart === pi) {
          if (e.good) this.triggerCombo('ROCKET START!', 150);
          hud.say(e.good ? 'Chur! Rocket start' : 'Stalled!');
          if (!e.good) audio.stall();
        }
        break;
      case 'wrongWay':
        if (e.on) hud.captionText('Wrong way');
        break;
      case 'place':
        break;
      default:
        break;
    }
    if (e.type === 'custom' && e.kart === pi) {
      if (e.name === 'pad') this.triggerCombo('BOOST PAD!', 100);
      else if (e.name === 'draft') this.triggerCombo('SLIPSTREAM!', 100);
      else if (e.name === 'kiwi') this.triggerCombo('KIWIFRUIT!', 50);
      else if (e.name === 'itemUse') this.triggerCombo('ITEM USE!', 60);
      else if (e.name === 'reflected') this.triggerCombo('BOUNCED BACK!', 200);
      else if (e.name === 'warpSwap') this.triggerCombo('WARP SWAP!', 150);
      else if (e.name === 'kiwiLost' || e.name === 'bubbleFlatten') this.combo.breakCombo();
    } else if (e.type === 'custom' && e.name === 'bubbleFlatten' && e.data === pi) {
      this.triggerCombo('BUBBLE SQUASH!', 180);
    }
    if (e.type === 'spin' || e.type === 'custom') this.extras?.onEvent(e);
    if (this.ctx.settings.taunts) {
      const pick = this.taunts.onEvent(e, this.tauntView);
      if (pick && audio.taunt(pick.line))
        hud.captionText(`${CHARACTERS[pick.character].name}: ${pick.line.text}`, 2.5);
    }
  }

  private triggerCombo(action: string, basePoints: number): void {
    if (this.sim.phase !== 'racing' || this.sim.player.finished) return;
    const res = this.combo.trigger(action, basePoints);
    this.ctx.audio.combo(res.multiplier, res.feverStarted);
    if (res.feverStarted) this.ctx.hud.say('FEVER MODE!', 1.8);
  }

  private render(alpha: number, dt: number): void {
    if (!this.sim) return;
    const gfx = this.ctx.gfx;
    const sim = this.sim;
    const player = sim.player;
    for (let i = 0; i < sim.karts.length; i++) {
      const k = sim.karts[i];
      const v = this.views[i];
      v.root.visible = !(k.rescueT > 0 && k.rescueT < 0.6 * 1.5 && k.rescueT > 0.4 * 1.5) || true;
      const victory = k.finished && k.place <= 3;
      const groundY = sim.track.height(k.st.proj.i, k.st.proj.t, k.st.proj.lateral);
      const i0 = sim.track.wrap(k.st.proj.i - 1);
      const i1 = sim.track.wrap(k.st.proj.i + 1);
      const slope = Math.atan2(
        sim.track.height(i1, 0, k.st.proj.lateral) - sim.track.height(i0, 0, k.st.proj.lateral),
        2 * sim.track.sp,
      );
      const inTunnel = this.tunnels.some((tn) => {
        const d = (k.st.proj.s - tn.s + sim.track.n) % sim.track.n;
        return d <= tn.len;
      });
      v.update(
        k.st,
        alpha,
        dt,
        {
          lookBack: (k.isPlayer && this.ctx.input.lookBack) || this.extras?.lookBack(k) === true,
          victory,
          defeat: k.finished && k.place > 5,
          stuntSpin: k.isPlayer && this.stuntT > 0 ? this.stuntT / 0.45 : 0,
          bounty: k.index === this.bountyIndex,
          headlights: this.tod !== 'day' || inTunnel,
          trim: k.isPlayer ? this.ctx.settings.trim : 'standard',
        },
        sim.track.t.bank[k.st.proj.i],
        groundY,
        slope,
      );
      if (k.rescueT > 0) this.rescueLift(k, v);
    }
    // Sparks and smoke.
    this.sparkTimer += dt;
    if (this.sparkTimer > 1 / 45) {
      this.sparkTimer = 0;
      for (let i = 0; i < sim.karts.length; i++) {
        const k = sim.karts[i];
        const v = this.views[i];
        if (k.st.drift.active && k.st.grounded) {
          const p = (k.st.drift.dir > 0 ? v.sparkR : v.sparkL).getWorldPosition(new THREE.Vector3());
          this.effects.sparks(p, k.st.drift.tier);
          if (k.st.drift.tier === 0) this.effects.puff(p, '#bbbbbb', 0.4);
        }
        if (k.st.boostT > 0 || (k.isPlayer && this.combo.fever)) {
          const trail = k.isPlayer ? (this.ctx.settings.trail ?? 'flame') : 'flame';
          let col = '#ff9f43';
          if (k.isPlayer && this.combo.fever) col = '#ffe066';
          else if (trail === 'kiwi') col = '#84cc16';
          else if (trail === 'volcanic') col = '#ef4444';
          else if (trail === 'rainbow') {
            const hue = Math.floor((this.sim.time * 240) % 360);
            col = `hsl(${hue}, 95%, 60%)`;
          }
          this.effects.puff(
            v.exhaust.getWorldPosition(new THREE.Vector3()),
            col,
            k.isPlayer && this.combo.fever ? 0.55 : 0.45,
          );
        }
        if (k.st.drift.active && k.st.grounded && !k.st.offroad) {
          const sl = v.sparkL.getWorldPosition(new THREE.Vector3());
          const sr = v.sparkR.getWorldPosition(new THREE.Vector3());
          const gy = sim.track.height(k.st.proj.i, k.st.proj.t, k.st.proj.lateral);
          this.effects.addSkid(sl.x, gy, sl.z, k.st.heading + k.st.slip);
          this.effects.addSkid(sr.x, gy, sr.z, k.st.heading + k.st.slip);
        }
        if (k.isPlayer && (k.st.boostT > 0 || k.st.speed > k.stats.topSpeed * 0.92)) {
          this.effects.windStreak(k.st.x, k.st.y, k.st.z, k.st.heading, k.st.boostT > 0);
        }
        if (k.st.offroad && Math.abs(k.st.speed) > 6)
          this.effects.puff(v.sparkL.getWorldPosition(new THREE.Vector3()), '#8d6e4a', 0.6);
      }
      if (!this.ctx.settings.reducedMotion) {
        this.effects.ambientBiome(player.st.x, player.st.y, player.st.z, sim.track.t.biome);
      }
    }
    this.effects.update(dt);
    if (this.ghostView && this.setup.ghost && sim.phase === 'racing') {
      const g = this.setup.ghost;
      const idx = Math.floor(sim.time / 0.1);
      const frac = Math.max(0, Math.min(1, sim.time / 0.1 - idx));
      const i0 = Math.min(Math.floor(g.length / 4) - 1, Math.max(0, idx)) * 4;
      const i1 = Math.min(Math.floor(g.length / 4) - 1, idx + 1) * 4;
      this.ghostView.root.position.set(
        g[i0] + (g[i1] - g[i0]) * frac,
        g[i0 + 1] + (g[i1 + 1] - g[i0 + 1]) * frac,
        g[i0 + 2] + (g[i1 + 2] - g[i0 + 2]) * frac,
      );
      this.ghostView.root.rotation.set(0, g[i0 + 3], 0);
    }
    this.extras?.render(alpha, dt);
    this.meshes.update?.(dt);
    this.camera.update(player.st, alpha, dt, player.stats.topSpeed);
    gfx.render(new THREE.Vector3(player.st.x, player.st.y, player.st.z));
    // HUD.
    this.warning = this.extras?.incomingWarning() ?? false;
    this.ctx.hud.update(dt, {
      place: player.place,
      lap: player.lap,
      laps: sim.laps,
      kmh: player.st.speed * 3.6,
      kiwifruit: player.st.kiwifruit,
      wrongWay: player.wrongWay,
      time: sim.phase === 'countdown' ? 0 : player.finished ? player.finishTime : sim.time,
      warning: this.warning,
      boost: player.st.boostT > 0 || this.combo.fever,
      combo: {
        count: this.combo.count,
        multiplier: this.combo.multiplier,
        fever: this.combo.fever,
        timerFraction: this.combo.timerFraction,
        action: this.combo.lastAction,
      },
    });
    this.ctx.hud.drawMinimap(
      sim.karts.map((k) => ({ x: k.st.x, z: k.st.z, isPlayer: k.isPlayer, character: k.character })),
      sim.track.t.px[0],
      sim.track.t.pz[0],
    );
    this.ctx.audio.update(sim, dt, gfx.camera);
    this.ctx.debug.update(dt, gfx.renderer);
  }

  /** Rescue chopper visual: the kart rises, then drops back in at the rescue point. */
  private rescueLift(k: Kart, v: KartView): void {
    const D = 1.5;
    const u = 1 - k.rescueT / D;
    const lift = u < 0.5 ? u * 2 * 6 : (1 - u) * 2 * 6;
    v.root.position.y += lift;
    v.root.rotation.y += Math.sin(u * 20) * 0.1;
  }

  result(): RaceResult {
    const sim = this.sim;
    // Karts still racing get an estimated finish from their pace.
    const standings = sim.karts
      .map((k) => {
        let time = k.finishTime;
        if (!k.finished) {
          const total = sim.track.length * sim.laps;
          const pace = Math.max(1, k.dist / Math.max(1, sim.time));
          time = sim.time + Math.max(0, total - k.dist) / pace;
        }
        return { character: k.character, isPlayer: k.isPlayer, place: 0, time, finished: k.finished };
      })
      .sort((a, b) => a.time - b.time);
    standings.forEach((s, i) => (s.place = i + 1));
    const me = standings.find((s) => s.isPlayer)!;
    const bonusKiwifruit = this.combo.bonusKiwifruit;
    return {
      track: this.track,
      setup: this.setup,
      standings,
      playerPlace: me.place,
      playerTime: me.time,
      bestLap: sim.player.lapTimes.length ? Math.min(...sim.player.lapTimes) : 0,
      kiwifruit: sim.player.st.kiwifruit + bonusKiwifruit,
      combo: {
        best: this.combo.bestCombo,
        score: this.combo.totalScore,
        rank: this.combo.rank(),
        bonusKiwifruit,
      },
      ghost: this.ghostRec.length ? this.ghostRec : undefined,
    };
  }

  /** Debug and screenshot helper: put the player at (s, lateral), facing along the road. */
  debugPlace(s: number, lateral = 0): void {
    const k = this.sim.player;
    placeKart(k.st, this.sim.track, this.sim.track.wrap(Math.round(s)), lateral);
    k.prevS = k.st.proj.s;
    this.camera.snap();
  }

  dispose(): void {
    this.loop.stop();
    this.ctx.gfx.scene.remove(this.root);
    this.meshes?.dispose();
    this.extras?.dispose();
    this.effects.clear();
    this.ctx.hud.show(false);
    this.ctx.audio.stopRace();
  }
}
