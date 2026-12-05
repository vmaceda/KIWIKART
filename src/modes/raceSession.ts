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
import { uiRandom } from '../core/rng';
import type { DebugOverlay } from '../debug/overlay';
import { haptics } from '../input/haptics';
import type { InputHub } from '../input';
import { emptyInput, placeKart } from '../physics/kartController';
import { ChaseCamera } from '../render/camera';
import { Effects, TIER_COLOURS } from '../render/effects';
import { KartView } from '../render/kartView';
import type { SceneBundle } from '../render/scene';
import { RaceSim, type Kart, type RaceEvent } from '../race/raceSim';
import { loadTrack } from '../track/client';
import { buildTrackMeshes, type TrackMeshes } from '../track/mesh';
import type { TrackData } from '../track/types';
import type { Hud } from '../ui/hud/hud';
import { AFTER_RESCUE, CALLOUTS } from '../ui/strings';
import type { RaceAudio } from '../audio/raceAudio';
import { attachRaceExtras, type RaceExtras } from './raceExtras';

export interface RaceSetup {
  code: string;
  licence: LicenceId;
  player: CharacterId;
  laps: number;
  pace: PaceMode;
  autopilot?: boolean;
  skipIntro?: boolean;
}

export interface RaceResult {
  track: TrackData;
  setup: RaceSetup;
  standings: { character: CharacterId; isPlayer: boolean; place: number; time: number; finished: boolean }[];
  playerPlace: number;
  playerTime: number;
  bestLap: number;
  kiwifruit: number;
}

export interface SessionContext {
  gfx: SceneBundle;
  input: InputHub;
  hud: Hud;
  debug: DebugOverlay;
  audio: RaceAudio;
  settings: { reducedMotion: boolean; captions: boolean };
}

export class RaceSession {
  sim!: RaceSim;
  track!: TrackData;
  private meshes!: TrackMeshes;
  private views: KartView[] = [];
  private camera!: ChaseCamera;
  readonly effects = new Effects();
  private loop: FixedLoop;
  private root = new THREE.Group();
  private introLeft = 0;
  private finishedT = -1;
  paused = false;
  onFinish: ((r: RaceResult) => void) | null = null;
  private extras: RaceExtras | null = null;
  private sparkTimer = 0;
  private stuckHintT = 0;
  private resultSent = false;
  private warning = false;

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
    gfx.setPalette(BIOMES[t.biome].palette);
    this.meshes = buildTrackMeshes(t);
    this.root.add(this.meshes.group);
    const rivals = this.pickRivals(setup.player);
    this.sim = new RaceSim({
      track: t,
      licence: setup.licence,
      player: setup.player,
      rivals,
      laps: setup.laps,
      pace: setup.pace,
      autopilot: !!setup.autopilot,
      seed: `${setup.code}|${setup.licence}`,
    });
    for (const k of this.sim.karts) {
      const v = new KartView(k.character);
      this.views.push(v);
      this.root.add(v.root);
    }
    this.root.add(this.effects.points);
    this.extras = attachRaceExtras(this.sim, this.root, this.ctx, {
      effects: this.effects,
      kartPos: (i) => this.views[i].root.position,
    });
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
    this.extras?.step(dt, input);
    for (const e of this.sim.drainEvents()) this.onEvent(e);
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
        if (e.kart === pi) audio.tier(e.tier);
        break;
      case 'driftStart':
        if (e.kart === pi) audio.hop();
        break;
      case 'wall':
        if (e.kart === pi) {
          audio.thud(e.strength);
          haptics.wall(e.strength);
        }
        break;
      case 'bump':
        if (e.a === pi || e.b === pi) {
          audio.bump(e.strength);
          haptics.bump(e.strength);
        }
        break;
      case 'land':
        if (e.kart === pi) {
          audio.land();
          haptics.land();
        }
        break;
      case 'trick':
        if (e.kart === pi) hud.say('Hard out!');
        break;
      case 'spin':
        if (e.kart === pi) haptics.spin();
        break;
      case 'rocket':
        if (e.kart === pi) {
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
    if (e.type === 'spin' || e.type === 'custom') this.extras?.onEvent(e);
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
      v.update(
        k.st,
        alpha,
        dt,
        {
          lookBack: (k.isPlayer && this.ctx.input.lookBack) || this.extras?.lookBack(k) === true,
          victory,
          defeat: k.finished && k.place > 5,
        },
        sim.track.t.bank[k.st.proj.i],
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
        if (k.st.boostT > 0)
          this.effects.puff(v.exhaust.getWorldPosition(new THREE.Vector3()), '#ff9f43', 0.45);
        if (k.st.offroad && Math.abs(k.st.speed) > 6)
          this.effects.puff(v.sparkL.getWorldPosition(new THREE.Vector3()), '#8d6e4a', 0.6);
      }
    }
    this.effects.update(dt);
    this.extras?.render(alpha, dt);
    this.meshes.update?.(dt);
    this.camera.update(player.st, alpha, dt, player.stats.topSpeed);
    // Sun follows the camera so the shadowless toon lighting stays consistent.
    gfx.sun.position.set(
      gfx.camera.position.x + 120,
      gfx.camera.position.y + 220,
      gfx.camera.position.z + 80,
    );
    gfx.sun.target.position.copy(gfx.camera.position);
    gfx.sun.target.updateMatrixWorld();
    gfx.renderer.render(gfx.scene, gfx.camera);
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
    return {
      track: this.track,
      setup: this.setup,
      standings,
      playerPlace: me.place,
      playerTime: me.time,
      bestLap: sim.player.lapTimes.length ? Math.min(...sim.player.lapTimes) : 0,
      kiwifruit: sim.player.st.kiwifruit,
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
