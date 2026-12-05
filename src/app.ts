/**
 * App: boots the renderer, menus, input and audio, and runs the Quick Race flow
 * (title -> driver -> setup -> loading -> intro -> race -> results -> next / again).
 */
import { availableBiomes, type BiomeId } from './biomes/registry';
import type { CharacterId } from './characters/registry';
import type { LengthClass, LicenceId } from './config/classes';
import { loadSave, writeSave, type SaveData, type Settings } from './core/save';
import { uiRandom } from './core/rng';
import { DebugOverlay } from './debug/overlay';
import { InputHub } from './input';
import { TouchControls } from './input/touch';
import { RaceSession, type RaceResult, type RaceSetup } from './modes/raceSession';
import { createScene, type SceneBundle } from './render/scene';
import { makeSeedCode, parseSeedCode } from './track/seedCode';
import { Hud } from './ui/hud/hud';
import { Menus } from './ui/menus/menus';
import { renderPortraits } from './ui/portraits';
import { STARTERS } from './characters/registry';
import { RaceAudio } from './audio/raceAudio';
import { synth } from './audio/synth';
import { sfx } from './audio/sfx';
import { buildIdleScene, type IdleScene } from './render/idleScene';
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
    this.menus.portraits = renderPortraits(this.gfx.renderer, STARTERS);
    this.input.keyboard.onPress = (a) => {
      if (a === 'pause' && this.session) {
        if (this.session.paused) this.actions().resume();
        else this.pause();
      } else if (a === 'reset' && this.session && !this.session.paused) {
        this.session.resetPlayer();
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
    root.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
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
  }

  private actions() {
    return {
      quickRace: (o: {
        driver: CharacterId;
        biome: BiomeId | 'surprise';
        licence: LicenceId;
        length: LengthClass;
      }) => {
        const biomes = availableBiomes();
        const biome = o.biome === 'surprise' ? biomes[Math.floor(uiRandom() * biomes.length)].id : o.biome;
        this.save.lastDriver = o.driver;
        this.save.lastLicence = o.licence;
        this.save.lastLength = o.length;
        writeSave(this.save);
        void this.startRace({
          code: makeSeedCode(biome, o.length, uiRandom),
          licence: o.licence,
          player: o.driver,
          laps: 3,
          pace: this.save.settings.pace,
        });
      },
      raceCode: (code: string, driver: CharacterId, licence: LicenceId) => {
        void this.startRace({ code, licence, player: driver, laps: 3, pace: this.save.settings.pace });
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
      settings: { reducedMotion: this.save.settings.reducedMotion, captions: this.save.settings.captions },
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
    this.audio.startRace();
    session.start();
    this.busy = false;
  }

  private finished(r: RaceResult): void {
    this.lastResult = r;
    this.save.racesRun++;
    this.save.kiwifruitBank += r.kiwifruit;
    const key = r.track.seedCode;
    if (r.bestLap > 0 && (!this.save.bestTimes[key] || r.bestLap < this.save.bestTimes[key]))
      this.save.bestTimes[key] = r.bestLap;
    writeSave(this.save);
    this.touch.show(false);
    this.audio.podiumMusic();
    this.menus.results(r);
  }
}
