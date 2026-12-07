/** Save data in localStorage with a schema version and migrations. */
import type { BiomeId } from '../biomes/registry';
import type { CharacterId } from '../characters/registry';
import type { KartBodyId } from '../karts/bodies';
import type { LengthClass, LicenceId } from '../config/classes';
import type { PaceMode } from '../config/ai';
import type { HornId, TrailId, TrimId } from './cosmetics';

export const SAVE_VERSION = 1;
const KEY = 'kiwikart.save';

export interface Settings {
  musicVolume: number;
  sfxVolume: number;
  muted: boolean;
  steering: 'buttons' | 'joystick';
  orientation: 'portrait' | 'landscape';
  autoAccelerate: boolean;
  steeringAssist: boolean;
  reducedMotion: boolean;
  captions: boolean;
  /** Character voice taunts during races. */
  taunts: boolean;
  pace: PaceMode;
}

export interface SaveData {
  version: number;
  settings: Settings;
  lastDriver: CharacterId;
  lastBody: KartBodyId;
  lastLicence: LicenceId;
  lastLength: LengthClass;
  kiwifruitBank: number;
  favourites: { code: string; name: string }[];
  bestTimes: Record<string, number>;
  ghosts: Record<string, number[]>;
  dailyDone: Record<string, number>;
  cupWins: number;
  winStreak: number;
  bestStreak: number;
  missionsDone: string[];
  unlocked: string[];
  racesRun: number;
  trail: TrailId;
  horn: HornId;
  trim: TrimId;
  unlockedCosmetics: string[];
  biomeSRanks: Partial<Record<BiomeId, boolean>>;
  bestComboEver: number;
}

export const DEFAULT_SAVE: SaveData = {
  version: SAVE_VERSION,
  settings: {
    musicVolume: 0.6,
    sfxVolume: 0.8,
    muted: false,
    steering: 'joystick',
    orientation: 'portrait',
    autoAccelerate: false,
    steeringAssist: false,
    reducedMotion: false,
    captions: true,
    taunts: true,
    pace: 'mild',
  },
  lastDriver: 'kiri',
  lastBody: 'farmUte',
  lastLicence: 'restricted',
  lastLength: 'medium',
  kiwifruitBank: 0,
  favourites: [],
  bestTimes: {},
  ghosts: {},
  dailyDone: {},
  cupWins: 0,
  winStreak: 0,
  bestStreak: 0,
  missionsDone: [],
  unlocked: [],
  racesRun: 0,
  trail: 'flame',
  horn: 'beep',
  trim: 'standard',
  unlockedCosmetics: ['flame', 'beep', 'standard'],
  biomeSRanks: {},
  bestComboEver: 0,
};

type Migration = (d: Record<string, unknown>) => Record<string, unknown>;
/** migrations[n] upgrades version n to n + 1. */
const MIGRATIONS: Record<number, Migration> = {};

export function migrate(raw: Record<string, unknown>): SaveData {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return structuredClone(DEFAULT_SAVE);
  let d = raw;
  let v = typeof d.version === 'number' ? d.version : 0;
  while (v < SAVE_VERSION) {
    const m = MIGRATIONS[v];
    d = m ? m(d) : { ...d };
    v++;
    d.version = v;
  }
  const base = structuredClone(DEFAULT_SAVE);
  if (d.lastDriver === 'hunta') d = { ...d, lastDriver: 'boly' };
  return {
    ...base,
    ...(d as Partial<SaveData>),
    settings: { ...base.settings, ...((d.settings as Partial<Settings>) ?? {}) },
  };
}

export function loadSave(): SaveData {
  try {
    const s = localStorage.getItem(KEY);
    if (!s) return structuredClone(DEFAULT_SAVE);
    return migrate(JSON.parse(s));
  } catch {
    return structuredClone(DEFAULT_SAVE);
  }
}

export function writeSave(d: SaveData): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(d));
  } catch {
    /* storage full or blocked */
  }
}
