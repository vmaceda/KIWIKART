/**
 * Menu screens: title, driver select, quick race setup, seed code entry, loading, pause, results,
 * settings and glossary. Pure DOM; the App decides what happens on each choice.
 */
import { BIOMES, BIOME_ORDER, type BiomeId } from '../../biomes/registry';
import { CHARACTERS, type CharacterId } from '../../characters/registry';
import { AVAILABLE_BODIES, KART_BODY_NAMES, type KartBodyId } from '../../karts/bodies';
import { LENGTH_ORDER, LENGTHS, LICENCES, type LengthClass, type LicenceId } from '../../config/classes';
import { BUILD } from '../../core/build';
import { HORNS, TRAILS, TRIMS, type CosmeticItem } from '../../core/cosmetics';
import { MISSIONS, racerRank } from '../../core/missions';
import { writeSave, type SaveData, type Settings } from '../../core/save';
import { uiRandom } from '../../core/rng';
import type { Action, Keyboard } from '../../input/keyboard';
import { GLOSSARY } from '../glossary';
import { GREETING, FAREWELL, LOADING_LINES, ORDINALS, TAGLINE } from '../strings';
import { button, choice, h, onTap } from './dom';
import type { RaceMode, RaceResult } from '../../modes/raceSession';
import { parseSeedCode } from '../../track/seedCode';

const UNLOCK_REQS: Partial<Record<CharacterId, { kiwi: number; races: number }>> = {
  fleecy: { kiwi: 15, races: 2 },
  wiri: { kiwi: 30, races: 4 },
  mo: { kiwi: 50, races: 6 },
  nan: { kiwi: 75, races: 8 },
};

export interface MenuActions {
  quickRace(opts: {
    driver: CharacterId;
    body: KartBodyId;
    biome: BiomeId | 'surprise';
    licence: LicenceId;
    length: LengthClass;
    mode: RaceMode;
  }): void;
  dailyChallenge(driver: CharacterId, body: KartBodyId, licence: LicenceId): void;
  nextCupRace(): void;
  raceCode(code: string, driver: CharacterId, licence: LicenceId): void;
  resume(): void;
  restart(): void;
  quit(): void;
  nextTrack(): void;
  raceAgain(): void;
  saveTrack(): void;
  copyCode(): void;
  settingsChanged(s: Settings): void;
  toggleDebug(): void;
  click(): void;
}

export class Menus {
  readonly el: HTMLDivElement;
  private card: HTMLDivElement;
  portraits = new Map<CharacterId, string>();
  private pick = {
    driver: 'kiri' as CharacterId,
    body: 'farmUte' as KartBodyId,
    biome: 'farm' as BiomeId | 'surprise',
    licence: 'restricted' as LicenceId,
    length: 'medium' as LengthClass,
    mode: 'quick' as RaceMode,
  };
  current = '';

  constructor(
    parent: HTMLElement,
    private save: SaveData,
    private a: MenuActions,
    private keyboard: Keyboard,
  ) {
    this.el = h('div', { class: 'overlay' });
    this.card = h('div', { class: 'card' });
    this.el.append(this.card);
    parent.append(this.el);
    this.pick.driver = save.lastDriver;
    this.pick.body = save.lastBody ?? 'farmUte';
    this.pick.licence = save.lastLicence;
    this.pick.length = save.lastLength;
  }

  hide(): void {
    this.el.classList.remove('on');
    this.current = '';
  }

  private screen(name: string, ...children: (Node | string)[]): void {
    this.current = name;
    this.card.className = `card screen-${name}`;
    this.card.replaceChildren(...children);
    this.el.classList.add('on');
    const first = this.card.querySelector('button:not([disabled])') as HTMLButtonElement | null;
    first?.focus({ preventScroll: true });
  }

  private isBrowser(): boolean {
    const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
    return typeof document !== 'undefined' && !!document.fullscreenEnabled && !cap?.isNativePlatform?.();
  }

  private fullscreenBtn(refresh: () => void): HTMLElement | '' {
    if (!this.isBrowser()) return '';
    const active = !!document.fullscreenElement;
    return button(active ? 'Exit Fullscreen' : 'Fullscreen', () => {
      const p = active
        ? document.exitFullscreen()
        : document.documentElement.requestFullscreen();
      void p.then(refresh).catch(() => {});
    });
  }

  title(): void {
    const label = h('div', { class: 'build-label', role: 'button', tabindex: '0' }, `build ${BUILD}`);
    onTap(label, () => this.a.toggleDebug());
    const rank = racerRank(this.save);
    const doneCount = (this.save.missionsDone ?? []).length;
    const sCount = Object.values(this.save.biomeSRanks ?? {}).filter(Boolean).length;
    const comboStr = this.save.bestComboEver > 0 ? ` · Best x${this.save.bestComboEver}` : '';
    this.screen(
      'title',
      h('div', { class: 'greet' }, `${GREETING} · ${rank.title} (${this.save.kiwifruitBank} 🥝 · ${doneCount}/${MISSIONS.length} missions · ${sCount}/4 S-Medals${comboStr})`),
      h(
        'h1',
        { class: 'logo' },
        h('span', { class: 'logo-kiwi' }, 'Kiwi'),
        ' ',
        h('span', { class: 'logo-kart' }, 'Kart'),
      ),
      h('p', { class: 'tagline' }, TAGLINE),
      h(
        'div',
        { class: 'stack' },
        button(
          'Quick Race',
          () => {
            this.pick.mode = 'quick';
            this.driver();
          },
          'primary big',
        ),
        button('Grand Prix Cup (3 Races)', () => {
          this.pick.mode = 'gp';
          this.driver();
        }),
        button('Knockout Elimination', () => {
          this.pick.mode = 'knockout';
          this.driver();
        }),
        button('Time Trial + Ghost', () => {
          this.pick.mode = 'timeTrial';
          this.driver();
        }),
        button('Daily Challenge', () => this.a.dailyChallenge(this.pick.driver, this.pick.body, this.pick.licence)),
        button('Garage Shop', () => this.garage()),
        button('Enter a Track Code', () => this.codeEntry()),
        button('Settings', () => this.settings(() => this.title())),
        button('Glossary', () => this.glossary(() => this.title())),
        this.fullscreenBtn(() => this.title()),
      ),
      label,
    );
  }

  driver(): void {
    const grid = h('div', { class: 'driver-grid' });
    const detail = h('div', { class: 'driver-detail' });
    const isUnlocked = (id: CharacterId) => {
      const c = CHARACTERS[id];
      if (!c.unlock) return true;
      if (this.save.unlocked.includes(id)) return true;
      const req = UNLOCK_REQS[id];
      return !!req && (this.save.kiwifruitBank >= req.kiwi || this.save.racesRun >= req.races);
    };
    const showDetail = (id: CharacterId) => {
      const c = CHARACTERS[id];
      const bar = (label: string, v: number) =>
        h('div', { class: 'stat' }, h('span', {}, label), h('i', { style: `--v:${v / 5}` }));
      const req = UNLOCK_REQS[id];
      const lockedNote =
        !isUnlocked(id) && req
          ? h('p', { class: 'hint small' }, `Locked · Collect ${req.kiwi} kiwifruit or run ${req.races} races`)
          : '';
      detail.replaceChildren(
        h('h3', {}, c.name, h('small', {}, ` ${c.animal}`)),
        h('p', {}, c.blurb),
        lockedNote,
        h(
          'div',
          { class: 'stats' },
          bar('Speed', c.stats.spd),
          bar('Accel', c.stats.acc),
          bar('Handling', c.stats.hdl),
          bar('Weight', c.stats.wt),
          bar('Off-road', c.stats.off),
        ),
      );
    };
    for (const id of Object.keys(CHARACTERS) as CharacterId[]) {
      const c = CHARACTERS[id];
      const unlocked = isUnlocked(id);
      const img = h('img', { alt: c.name, src: this.portraits.get(id) ?? this.portraits.get('kiri') ?? '' });
      const b = h(
        'button',
        {
          class: `driver ${id === this.pick.driver ? 'on' : ''}`,
          type: 'button',
          style: `--accent:${c.colour};opacity:${unlocked ? 1 : 0.45}`,
        },
        img,
        h('span', {}, unlocked ? c.name : `🔒 ${c.name}`),
      );
      if (!unlocked) b.disabled = true;
      if (unlocked) {
        onTap(b, () => {
          this.a.click();
          this.pick.driver = id;
          for (const x of grid.querySelectorAll('.driver')) x.classList.remove('on');
          b.classList.add('on');
          showDetail(id);
        });
      }
      b.addEventListener('focus', () => showDetail(id));
      grid.append(b);
    }
    showDetail(this.pick.driver);
    const bodyRow = choice(
      AVAILABLE_BODIES.map((b) => ({ value: b, label: KART_BODY_NAMES[b] })),
      this.pick.body,
      (v) => (this.pick.body = v),
    );
    this.screen(
      'driver',
      h('h2', {}, 'Pick your driver'),
      h('div', { class: 'driver-layout' }, grid, detail),
      h('label', {}, 'Kart Body'),
      bodyRow,
      h(
        'div',
        { class: 'row' },
        button('Back', () => this.title()),
        button('Next', () => this.setup(), 'primary'),
      ),
    );
  }

  setup(): void {
    const biomes = BIOME_ORDER.map((id) => ({
      value: id as BiomeId | 'surprise',
      label: BIOMES[id].name,
      disabled: !BIOMES[id].available,
      title: BIOMES[id].available ? '' : 'Coming in a later build',
    }));
    biomes.unshift({ value: 'surprise', label: 'Surprise me', disabled: false, title: '' });
    const modeTitle =
      this.pick.mode === 'gp'
        ? 'Grand Prix Cup (3 Races)'
        : this.pick.mode === 'knockout'
          ? 'Knockout Elimination'
          : this.pick.mode === 'timeTrial'
            ? 'Time Trial + Ghost'
            : 'Quick Race';
    this.screen(
      'setup',
      h('h2', {}, modeTitle),
      h('p', { class: 'hint' }, 'Every race runs on a brand-new track.'),
      h('label', {}, 'Scene'),
      choice(biomes, this.pick.biome, (v) => (this.pick.biome = v)),
      h('label', {}, 'Licence'),
      choice(
        (['learner', 'restricted', 'full'] as LicenceId[]).map((id) => ({
          value: id,
          label: `${LICENCES[id].badge} · ${LICENCES[id].name}`,
        })),
        this.pick.licence,
        (v) => (this.pick.licence = v),
      ),
      h('label', {}, 'Length'),
      choice(
        LENGTH_ORDER.map((id) => ({ value: id, label: LENGTHS[id].label })),
        this.pick.length,
        (v) => (this.pick.length = v),
      ),
      h(
        'div',
        { class: 'row' },
        button('Back', () => this.driver()),
        button('Start!', () => this.a.quickRace({ ...this.pick }), 'primary big'),
      ),
    );
  }

  codeEntry(): void {
    const input = h('input', {
      class: 'code-input',
      placeholder: 'FRM-7KQ2-M9X',
      maxlength: '14',
      autocapitalize: 'characters',
      spellcheck: 'false',
    });
    const msg = h('p', { class: 'hint' }, 'Type a seed code to race the exact same track as a mate.');
    const go = () => {
      const p = parseSeedCode(input.value);
      if (!p) {
        msg.textContent = 'Hmm, that code does not look right. It should look like FRM-7KQ2-M9X.';
        return;
      }
      if (!BIOMES[p.biome].available) {
        msg.textContent = `${BIOMES[p.biome].name} arrives in a later build.`;
        return;
      }
      this.a.raceCode(p.code, this.pick.driver, this.pick.licence);
    };
    input.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') go();
    });
    this.screen(
      'code',
      h('h2', {}, 'Enter a Track Code'),
      input,
      msg,
      h(
        'div',
        { class: 'row' },
        button('Back', () => this.title()),
        button('Race it', go, 'primary'),
      ),
    );
    input.focus();
  }

  loading(): void {
    const line = LOADING_LINES[Math.floor(uiRandom() * LOADING_LINES.length)];
    this.screen('loading', h('div', { class: 'spinner' }), h('p', { class: 'loading-line' }, line));
  }

  pause(): void {
    this.screen(
      'pause',
      h('h2', {}, 'Paused'),
      h(
        'div',
        { class: 'stack' },
        button('Resume', () => this.a.resume(), 'primary'),
        button('Restart', () => this.a.restart()),
        button('Settings', () => this.settings(() => this.pause())),
        this.fullscreenBtn(() => this.pause()),
        button(`Quit · ${FAREWELL}`, () => this.a.quit()),
      ),
    );
  }

  results(r: RaceResult, cup?: { race: number; total: number; points: number; rank: number }): void {
    const rows = r.standings.map((s) =>
      h(
        'tr',
        { class: s.isPlayer ? 'me' : '' },
        h('td', {}, ORDINALS[s.place]),
        h(
          'td',
          {},
          h('img', { src: this.portraits.get(s.character) ?? '', alt: '' }),
          CHARACTERS[s.character].name,
        ),
        h('td', {}, s.time === Infinity ? 'OUT' : fmt(s.time) + (s.finished ? '' : ' *')),
      ),
    );
    const title = cup
      ? cup.race < cup.total
        ? `Cup Race ${cup.race}/${cup.total} · ${ORDINALS[cup.rank] ?? `${cup.rank}th`} overall`
        : `Cup Complete! ${ORDINALS[cup.rank] ?? `${cup.rank}th`} Place (${cup.points} pts)`
      : r.setup.mode === 'timeTrial'
        ? `Time Trial · ${fmt(r.playerTime)}`
        : r.playerPlace === 1
          ? 'Sweet as! You won!'
          : r.playerPlace <= 3
            ? 'Good as gold!'
            : 'Good effort, mate';
    const code = h('code', { class: 'seed' }, r.track.seedCode);
    const primaryBtn =
      cup && cup.race < cup.total
        ? button(`Next Cup Race (${cup.race + 1}/${cup.total})`, () => this.a.nextCupRace(), 'primary')
        : button('Next Track', () => this.a.nextTrack(), 'primary');
    const nextLock = (Object.entries(UNLOCK_REQS) as [CharacterId, { kiwi: number; races: number }][]).find(
      ([id]) => !this.save.unlocked.includes(id),
    );
    const unlockNote = nextLock
      ? `Next Unlock (${CHARACTERS[nextLock[0]].name}): ${Math.max(0, nextLock[1].kiwi - this.save.kiwifruitBank)} kiwifruit or ${Math.max(0, nextLock[1].races - this.save.racesRun)} race(s) to go!`
      : 'All drivers unlocked! Try Garage trims & S-Rank medals.';
    this.screen(
      'results',
      h('h2', {}, title),
      h(
        'p',
        { class: 'hint' },
        `${r.track.meta.name} · best lap ${fmt(r.bestLap)} · ${r.kiwifruit} kiwifruit (Bank: ${this.save.kiwifruitBank})${r.combo ? ` · Combo Rank ${r.combo.rank} (x${r.combo.best} max)` : ''}`,
      ),
      h('p', { class: 'hint small' }, unlockNote),
      h('table', { class: 'standings' }, h('tbody', {}, ...rows)),
      h(
        'p',
        { class: 'hint small' },
        'Seed code ',
        code,
        r.standings.some((s) => !s.finished) ? ' · * estimated' : '',
      ),
      h(
        'div',
        { class: 'row wrap' },
        primaryBtn,
        button('Beat Combo & Time', () => this.a.raceAgain()),
        button('Save Track', () => this.a.saveTrack()),
        button('Copy Seed Code', () => this.a.copyCode()),
        button('Menu', () => this.a.quit()),
      ),
    );
  }

  garage(): void {
    const section = <T extends string>(
      title: string,
      items: CosmeticItem<T>[],
      equipped: T,
      equip: (id: T) => void,
    ) => {
      const row = h('div', { class: 'row wrap' });
      for (const item of items) {
        const owned = item.cost === 0 || (this.save.unlockedCosmetics ?? []).includes(item.id);
        const active = equipped === item.id;
        const label = active ? `✓ ${item.name}` : owned ? item.name : `${item.name} (${item.cost} 🥝)`;
        const btn = button(
          label,
          () => {
            if (owned) {
              equip(item.id);
              writeSave(this.save);
              this.garage();
            } else if (this.save.kiwifruitBank >= item.cost) {
              this.save.kiwifruitBank -= item.cost;
              this.save.unlockedCosmetics.push(item.id);
              equip(item.id);
              writeSave(this.save);
              this.toast(`Unlocked ${item.name}!`);
              this.garage();
            } else {
              this.toast(`Need ${item.cost} kiwifruit!`);
            }
          },
          active ? 'primary' : '',
        );
        btn.title = item.desc;
        row.append(btn);
      }
      return h('div', {}, h('label', {}, title), row);
    };
    this.screen(
      'garage',
      h('h2', {}, 'Garage Shop'),
      h('p', { class: 'hint' }, `Bank: ${this.save.kiwifruitBank} 🥝 · Earn kiwifruit by racing & chaining combos!`),
      section('Exhaust Trails', TRAILS, this.save.trail, (id) => (this.save.trail = id)),
      section('Kart Horns (Press H)', HORNS, this.save.horn, (id) => (this.save.horn = id)),
      section('Kart Trims', TRIMS, this.save.trim, (id) => (this.save.trim = id)),
      h('div', { class: 'row' }, button('Back', () => this.title(), 'primary')),
    );
  }

  toast(text: string): void {
    const t = h('div', { class: 'toast' }, text);
    this.el.parentElement!.append(t);
    setTimeout(() => t.remove(), 2200);
  }

  settings(back: () => void): void {
    const s = this.save.settings;
    const changed = () => this.a.settingsChanged(s);
    const slider = (label: string, get: () => number, set: (v: number) => void) => {
      const r = h('input', { type: 'range', min: '0', max: '1', step: '0.05', value: String(get()) });
      r.addEventListener('input', () => {
        set(Number(r.value));
        changed();
      });
      return h('div', { class: 'setting' }, h('label', {}, label), r);
    };
    const toggle = (label: string, get: () => boolean, set: (v: boolean) => void) =>
      h(
        'div',
        { class: 'setting' },
        h('label', {}, label),
        choice(
          [
            { value: 'on', label: 'On' },
            { value: 'off', label: 'Off' },
          ],
          get() ? 'on' : 'off',
          (v) => {
            set(v === 'on');
            changed();
          },
        ),
      );
    const remap = h('div', { class: 'remap' });
    const actions: [Action, string][] = [
      ['up', 'Accelerate'],
      ['down', 'Brake / reverse'],
      ['left', 'Steer left'],
      ['right', 'Steer right'],
      ['drift', 'Hop / drift'],
      ['item', 'Use item'],
      ['lookBack', 'Look back'],
    ];
    const renderRemap = () => {
      remap.replaceChildren(
        ...actions.map(([act, label]) => {
          const b = button(
            this.keyboard.bindings[act].map(prettyKey).join(' / '),
            () => {
              b.textContent = 'Press a key...';
              const once = (e: KeyboardEvent) => {
                e.preventDefault();
                e.stopPropagation();
                window.removeEventListener('keydown', once, true);
                if (e.code !== 'Escape') this.keyboard.bindings[act] = [e.code];
                renderRemap();
              };
              window.addEventListener('keydown', once, true);
            },
            'small',
          );
          return h('div', { class: 'setting' }, h('label', {}, label), b);
        }),
      );
    };
    renderRemap();
    this.screen(
      'settings',
      h('h2', {}, 'Settings'),
      h(
        'div',
        { class: 'settings-grid' },
        slider(
          'Music',
          () => s.musicVolume,
          (v) => (s.musicVolume = v),
        ),
        slider(
          'Sound effects',
          () => s.sfxVolume,
          (v) => (s.sfxVolume = v),
        ),
        toggle(
          'All sound',
          () => !s.muted,
          (v) => (s.muted = !v),
        ),
        toggle(
          'Character taunts',
          () => s.taunts,
          (v) => (s.taunts = v),
        ),
        h(
          'div',
          { class: 'setting' },
          h('label', {}, 'Touch steering'),
          choice(
            [
              { value: 'joystick', label: 'Joystick' },
              { value: 'buttons', label: 'Buttons' },
            ],
            s.steering,
            (v) => {
              s.steering = v;
              changed();
            },
          ),
        ),
        h(
          'div',
          { class: 'setting' },
          h('label', {}, 'Screen orientation'),
          choice(
            [
              { value: 'portrait', label: 'Portrait' },
              { value: 'landscape', label: 'Landscape' },
            ],
            s.orientation,
            (v) => {
              s.orientation = v;
              changed();
            },
          ),
        ),
        this.isBrowser()
          ? h('div', { class: 'setting' }, h('label', {}, 'Display'), this.fullscreenBtn(() => this.settings(back)))
          : '',
        toggle(
          'Auto-accelerate (touch)',
          () => s.autoAccelerate,
          (v) => (s.autoAccelerate = v),
        ),
        toggle(
          'Steering assist',
          () => s.steeringAssist,
          (v) => (s.steeringAssist = v),
        ),
        toggle(
          'Reduced motion',
          () => s.reducedMotion,
          (v) => (s.reducedMotion = v),
        ),
        toggle(
          'Captions',
          () => s.captions,
          (v) => (s.captions = v),
        ),
        h(
          'div',
          { class: 'setting' },
          h('label', {}, 'Rival pace'),
          choice(
            [
              { value: 'off', label: 'Off' },
              { value: 'mild', label: 'Mild' },
              { value: 'classic', label: 'Classic' },
            ],
            s.pace,
            (v) => {
              s.pace = v;
              changed();
            },
          ),
        ),
      ),
      h('h3', {}, 'Keyboard'),
      remap,
      h('div', { class: 'row' }, button('Done', back, 'primary')),
    );
  }

  glossary(back: () => void): void {
    const list = h('dl', { class: 'glossary' });
    for (const g of GLOSSARY)
      list.append(h('dt', {}, g.term, h('small', {}, ` ${g.kind}`)), h('dd', {}, g.meaning));
    this.screen(
      'glossary',
      h('h2', {}, 'Glossary'),
      h('p', { class: 'hint' }, 'Every te reo Māori word and bit of Kiwi slang in the game.'),
      list,
      h('div', { class: 'row' }, button('Back', back, 'primary')),
    );
  }
}

export function fmt(t: number): string {
  if (!t || !Number.isFinite(t)) return '-';
  return `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`;
}

function prettyKey(code: string): string {
  return code
    .replace(/^Key/, '')
    .replace(/^Arrow/, '')
    .replace(/^Digit/, '');
}
