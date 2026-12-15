/**
 * App: boots the renderer, menus, input and audio, and runs the Quick Race flow
 * (title -> driver -> setup -> loading -> intro -> race -> results -> next / again).
 */
import { availableBiomes, type BiomeId } from './biomes/registry';
import { CHARACTERS, type CharacterId } from './characters/registry';
import type { KartBodyId } from './karts/bodies';
import type { LengthClass, LicenceId } from './config/classes';
import { evaluateMissions } from './core/missions';
import { loadSave, writeSave, type SaveData, type Settings } from './core/save';
import { Rng, uiRandom } from './core/rng';
import { DebugOverlay } from './debug/overlay';
import { InputHub } from './input';
import { TouchControls } from './input/touch';
import { RaceSession, type RaceMode, type RaceResult, type RaceSetup } from './modes/raceSession';
import { createScene, type SceneBundle } from './render/scene';
import { makeSeedCode, parseSeedCode } from './track/seedCode';
import { Hud } from './ui/hud/hud';
import { Menus } from './ui/menus/menus';
import { renderPortraits } from './ui/portraits';
import { RaceAudio } from './audio/raceAudio';
import { synth } from './audio/synth';
import { sfx } from './audio/sfx';
import { buildIdleScene, type IdleScene } from './render/idleScene';
import { buildPodiumScene, type PodiumScene } from './render/podiumScene';
import { FAREWELL } from './ui/strings';

export class App {
  readonly gfx: SceneBundle;
  readonly input = new InputHub();
  readonly hud: Hud;
  readonly debug: DebugOverlay;
  readonly menus: Menus;
  readonly audio = new RaceAudio();
  save: SaveData;
  session: RaceSession | null = null;
  private lastSetup: RaceSetup | null = null;
  private lastResult: RaceResult | null = null;
  private touch: TouchControls;
  private idle: IdleScene | null = null;
  private podium: PodiumScene | null = null;
  private gp: {
    race: number;
    total: number;
    scores: Record<string, number>;
    biome: BiomeId | 'surprise';
    licence: LicenceId;
    length: LengthClass;
    driver: CharacterId;
    body: KartBodyId;
  } | null = null;
  private busy = false;

  constructor(private root: HTMLElement) {
    const canvas = root.querySelector('canvas') as HTMLCanvasElement;
    this.gfx = createScene(canvas);
    this.save = loadSave();
    this.hud = new Hud(root);
    this.hud.show(false);
    this.hud.onReset = () => this.session?.resetPlayer();
    this.debug = new DebugOverlay(root);
    this.touch = new TouchControls(root, this.save.settings.steering);
    this.input.touch = this.touch;
    this.touch.show(false);
    this.menus = new Menus(root, this.save, this.actions(), this.input.keyboard);
    this.applySettings(this.save.settings);
    this.menus.portraits = renderPortraits(this.gfx.renderer, Object.keys(CHARACTERS) as CharacterId[]);
    this.input.keyboard.onPress = (a) => {
      if (a === 'pause' && this.session) {
        if (this.session.paused) this.actions().resume();
        else this.pause();
      } else if (a === 'reset' && this.session && !this.session.paused) {
        this.session.resetPlayer();
      } else if (a === 'horn' && this.session && !this.session.paused) {
        this.audio.horn(this.save.horn);
      }
    };
    window.addEventListener('blur', () => {
      if (this.session && !this.session.paused) this.pause();
    });
    // Audio unlock on the first gesture (mobile requirement).
    const unlock = () => {
      synth.unlock();
      if (!this.session) this.audio.menuMusic();
    };
    root.addEventListener('pointerdown', unlock, { capture: true });
    root.addEventListener('touchstart', unlock, { capture: true, passive: true });
    window.addEventListener('keydown', unlock, { capture: true });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        if (this.session && !this.session.paused) this.pause();
        this.audio.setPaused(true);
        void synth.ctx?.suspend?.().catch(() => {});
        this.gfx.trimMemory();
      } else if (document.visibilityState === 'visible') {
        synth.unlock();
        if (!this.session || !this.session.paused) this.audio.setPaused(false);
      }
    });
    window.addEventListener('pagehide', () => {
      this.gfx.trimMemory();
    });
    window.addEventListener('focus', () => synth.unlock());
    const pauseBtn = document.createElement('button');
    pauseBtn.className = 'pause-btn';
    pauseBtn.setAttribute('aria-label', 'Pause');
    pauseBtn.textContent = 'II';
    pauseBtn.addEventListener('pointerup', () => this.session && !this.session.paused && this.pause());
    root.append(pauseBtn);
    this.idle = buildIdleScene(this.gfx);
    this.menus.title();
  }

  private pause(): void {
    if (!this.session) return;
    this.session.setPaused(true);
    this.menus.pause();
  }

  private applySettings(s: Settings): void {
    synth.musicVolume = s.musicVolume;
    synth.sfxVolume = s.sfxVolume;
    synth.muted = s.muted;
    synth.applyVolumes();
    this.audio.syncVolume();
    this.touch.setMode(s.steering);
    this.touch.autoAccelerate = s.autoAccelerate;
    document.documentElement.classList.toggle('reduced-motion', s.reducedMotion);
    document.documentElement.dataset.orientation = s.orientation;
    try {
      const ori = screen.orientation as { lock?: (mode: string) => Promise<void> } | undefined;
      void ori?.lock?.(s.orientation)?.catch(() => {});
    } catch {
      /* orientation lock unsupported */
    }
    this.gfx.resize();
  }

  private actions() {
    return {
      quickRace: (o: {
        driver: CharacterId;
        body: KartBodyId;
        biome: BiomeId | 'surprise';
        licence: LicenceId;
        length: LengthClass;
        mode: RaceMode;
      }) => {
        const biomes = availableBiomes();
        const biome = o.biome === 'surprise' ? biomes[Math.floor(uiRandom() * biomes.length)].id : o.biome;
        this.save.lastDriver = o.driver;
        this.save.lastBody = o.body;
        this.save.lastLicence = o.licence;
        this.save.lastLength = o.length;
        writeSave(this.save);
        this.gp =
          o.mode === 'gp'
            ? {
                race: 1,
                total: 3,
                scores: {},
                biome: o.biome,
                licence: o.licence,
                length: o.length,
                driver: o.driver,
                body: o.body,
              }
            : null;
        const code = makeSeedCode(biome, o.length, uiRandom);
        void this.startRace({
          code,
          licence: o.licence,
          player: o.driver,
          body: o.body,
          laps: 3,
          pace: this.save.settings.pace,
          mode: o.mode,
          ghost: o.mode === 'timeTrial' ? this.save.ghosts[code] : undefined,
        });
      },
      dailyChallenge: (driver: CharacterId, body: KartBodyId, licence: LicenceId) => {
        const day = new Date().toISOString().slice(0, 10);
        const rng = new Rng(`daily|${day}`);
        const biomes = availableBiomes();
        const biome = biomes[rng.int(0, biomes.length - 1)].id;
        const code = makeSeedCode(biome, 'medium', () => rng.next());
        this.gp = null;
        this.menus.toast(`Daily Challenge · ${day}`);
        void this.startRace({
          code,
          licence,
          player: driver,
          body,
          laps: 3,
          pace: this.save.settings.pace,
          mode: 'quick',
          isDaily: true,
        });
      },
      nextCupRace: () => {
        if (!this.gp) return;
        this.gp.race++;
        const biomes = availableBiomes();
        const biome =
          this.gp.biome === 'surprise' ? biomes[Math.floor(uiRandom() * biomes.length)].id : this.gp.biome;
        void this.startRace({
          code: makeSeedCode(biome, this.gp.length, uiRandom),
          licence: this.gp.licence,
          player: this.gp.driver,
          body: this.gp.body,
          laps: 3,
          pace: this.save.settings.pace,
          mode: 'gp',
        });
      },
      raceCode: (code: string, driver: CharacterId, licence: LicenceId) => {
        this.gp = null;
        void this.startRace({
          code,
          licence,
          player: driver,
          body: this.save.lastBody,
          laps: 3,
          pace: this.save.settings.pace,
          ghost: this.save.ghosts[code],
        });
      },
      resume: () => {
        this.menus.hide();
        this.session?.setPaused(false);
      },
      restart: () => {
        if (this.lastSetup) void this.startRace({ ...this.lastSetup, skipIntro: true });
      },
      quit: () => {
        this.endSession();
        this.menus.toast(FAREWELL);
        this.idle = buildIdleScene(this.gfx);
        this.audio.menuMusic();
        this.menus.title();
      },
      nextTrack: () => {
        if (!this.lastSetup) return;
        const p = parseSeedCode(this.lastSetup.code)!;
        void this.startRace({
          ...this.lastSetup,
          code: makeSeedCode(p.biome, p.lengthClass, uiRandom),
          skipIntro: false,
        });
      },
      raceAgain: () => {
        if (this.lastSetup) void this.startRace({ ...this.lastSetup, skipIntro: true });
      },
      saveTrack: () => {
        const r = this.lastResult;
        if (!r) return;
        if (!this.save.favourites.some((f) => f.code === r.track.seedCode)) {
          this.save.favourites.push({ code: r.track.seedCode, name: r.track.meta.name });
          writeSave(this.save);
        }
        this.menus.toast('Track saved. Chur!');
      },
      copyCode: () => {
        const code = this.lastResult?.track.seedCode ?? '';
        navigator.clipboard?.writeText(code).then(
          () => this.menus.toast(`Copied ${code}`),
          () => this.menus.toast(code),
        );
      },
      settingsChanged: (s: Settings) => {
        this.applySettings(s);
        writeSave(this.save);
      },
      toggleDebug: () => this.debug.toggle(),
      click: () => {
        if (synth.ctx && !synth.muted) sfx.click();
      },
    };
  }

  private endSession(): void {
    this.session?.dispose();
    this.session = null;
    this.podium?.dispose();
    this.podium = null;
    this.touch.show(false);
    this.root.classList.remove('racing');
  }

  async startRace(setup: RaceSetup): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    synth.unlock();
    this.endSession();
    this.idle?.dispose();
    this.idle = null;
    this.menus.loading();
    this.lastSetup = setup;
    // Let the loading card paint before the heavy work.
    await new Promise((r) => setTimeout(r, 30));
    const session = new RaceSession({
      gfx: this.gfx,
      input: this.input,
      hud: this.hud,
      debug: this.debug,
      audio: this.audio,
      settings: {
        reducedMotion: this.save.settings.reducedMotion,
        captions: this.save.settings.captions,
        taunts: this.save.settings.taunts,
        trail: this.save.trail,
        horn: this.save.horn,
        trim: this.save.trim,
      },
    });
    try {
      await session.load(setup);
    } catch (e) {
      console.error(e);
      this.menus.toast('Could not build that track. Try another.');
      this.audio.menuMusic();
      this.menus.title();
      this.busy = false;
      return;
    }
    this.session = session;
    session.onFinish = (r) => this.finished(r);
    this.menus.hide();
    this.root.classList.add('racing');
    this.touch.show(matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window);
    this.audio.startRace({ biome: session.track.biome, mode: setup.mode });
    session.start();
    this.busy = false;
  }

  private finished(r: RaceResult): void {
    this.lastResult = r;
    this.save.racesRun++;
    this.save.kiwifruitBank += r.kiwifruit;
    if (r.setup.isDaily) {
      const day = new Date().toISOString().slice(0, 10);
      if (!this.save.dailyDone[day]) {
        this.save.dailyDone[day] = 1;
        this.save.kiwifruitBank += 15;
        this.menus.toast('Daily Challenge Complete! +15 kiwifruit');
      }
    }
    if (r.playerPlace === 1 && r.setup.mode !== 'timeTrial') {
      this.save.winStreak++;
      this.save.bestStreak = Math.max(this.save.bestStreak, this.save.winStreak);
      if (this.save.winStreak >= 2) {
        const bonus = Math.min(15, this.save.winStreak * 3);
        this.save.kiwifruitBank += bonus;
        this.menus.toast(`${this.save.winStreak}x Win Streak! +${bonus} kiwifruit`);
      }
    } else if (r.setup.mode !== 'timeTrial') {
      this.save.winStreak = 0;
    }
    const key = r.track.seedCode;
    if (r.combo) {
      this.save.bestComboEver = Math.max(this.save.bestComboEver, r.combo.best);
      if (r.combo.rank === 'S' && !this.save.biomeSRanks[r.track.biome]) {
        this.save.biomeSRanks[r.track.biome] = true;
        this.menus.toast(`S-Rank Medal earned for ${r.track.biome}!`);
      }
    }
    const improved = r.bestLap > 0 && (!this.save.bestTimes[key] || r.bestLap < this.save.bestTimes[key]);
    if (improved) this.save.bestTimes[key] = r.bestLap;
    if (r.setup.mode === 'timeTrial' && r.ghost && (improved || !this.save.ghosts[key])) {
      this.save.ghosts[key] = r.ghost;
      const keys = Object.keys(this.save.ghosts);
      if (keys.length > 5) delete this.save.ghosts[keys[0]];
    }
    // Check character unlocks.
    const unlocks: [CharacterId, number, number, string][] = [
      ['fleecy', 15, 2, 'Fleecy'],
      ['wiri', 30, 4, 'Wiri'],
      ['mo', 50, 6, 'Mo'],
      ['nan', 75, 8, 'Gumboot Nan'],
    ];
    for (const [id, kw, rc, name] of unlocks) {
      if (!this.save.unlocked.includes(id) && (this.save.kiwifruitBank >= kw || this.save.racesRun >= rc)) {
        this.save.unlocked.push(id);
        this.menus.toast(`Unlocked ${name}!`);
      }
    }
    for (const m of evaluateMissions(this.save)) {
      this.menus.toast(`Mission: ${m.title} (+${m.reward} kiwifruit!)`);
    }
    let cupSummary: { race: number; total: number; points: number; rank: number } | undefined;
    if (this.gp && r.setup.mode === 'gp') {
      const ptsTable = [10, 8, 6, 5, 4, 3, 2, 1];
      for (const s of r.standings) {
        this.gp.scores[s.character] = (this.gp.scores[s.character] ?? 0) + (ptsTable[s.place - 1] ?? 1);
      }
      const ranked = Object.entries(this.gp.scores).sort((a, b) => b[1] - a[1]);
      const myRank = ranked.findIndex(([ch]) => ch === r.setup.player) + 1;
      const myPts = this.gp.scores[r.setup.player] ?? 0;
      cupSummary = { race: this.gp.race, total: this.gp.total, points: myPts, rank: myRank };
      if (this.gp.race >= this.gp.total) {
        if (myRank === 1) {
          this.save.cupWins++;
          this.save.kiwifruitBank += 15;
          this.menus.toast('Cup Champion! +15 kiwifruit!');
        }
        this.gp = null;
      }
    }
    writeSave(this.save);
    this.endSession();
    this.podium = buildPodiumScene(this.gfx, r.standings);
    this.audio.podiumMusic();
    this.menus.results(r, cupSummary);
  }
}
