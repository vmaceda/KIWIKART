/** Driver roster (Section 5.2). Stats are 1-5 and map to config multipliers in makeStats(). */
import type { WeightClass } from '../config/classes';
import type { PersonalityId } from '../config/ai';

export type CharacterId =
  | 'kiri'
  | 'rascal'
  | 'flick'
  | 'kora'
  | 'stomper'
  | 'hunta'
  | 'tua'
  | 'boomer'
  | 'fleecy'
  | 'wiri'
  | 'mo'
  | 'nan';

export interface CharacterDef {
  id: CharacterId;
  name: string;
  animal: string;
  weight: WeightClass;
  stats: { spd: number; acc: number; hdl: number; wt: number; off: number };
  personality: PersonalityId;
  blurb: string;
  colour: string; // UI accent
  unlock: boolean;
}

export const CHARACTERS: Record<CharacterId, CharacterDef> = {
  kiri: {
    id: 'kiri',
    name: 'Kiri',
    animal: 'Brown kiwi',
    weight: 'medium',
    stats: { spd: 3, acc: 3, hdl: 3, wt: 3, off: 4 },
    personality: 'ace',
    blurb: 'Round, fluffy and fast in gumboots.',
    colour: '#8d6e4a',
    unlock: false,
  },
  rascal: {
    id: 'rascal',
    name: 'Rascal',
    animal: 'Kea',
    weight: 'light',
    stats: { spd: 2, acc: 4, hdl: 4, wt: 2, off: 3 },
    personality: 'trickster',
    blurb: 'Cheeky alpine parrot. Flashes orange on boost.',
    colour: '#6b8e23',
    unlock: false,
  },
  flick: {
    id: 'flick',
    name: 'Flick',
    animal: 'Pīwakawaka (fantail)',
    weight: 'light',
    stats: { spd: 2, acc: 5, hdl: 4, wt: 1, off: 2 },
    personality: 'wild',
    blurb: 'Tiny, twitchy, never still.',
    colour: '#a0785a',
    unlock: false,
  },
  kora: {
    id: 'kora',
    name: 'Kora',
    animal: 'Kororā (little blue penguin)',
    weight: 'light',
    stats: { spd: 3, acc: 4, hdl: 3, wt: 2, off: 2 },
    personality: 'drifter',
    blurb: 'Surf-waxed and slippery round the bends.',
    colour: '#4a6fa5',
    unlock: false,
  },
  stomper: {
    id: 'stomper',
    name: 'Stomper',
    animal: 'Pūkeko',
    weight: 'medium',
    stats: { spd: 3, acc: 3, hdl: 3, wt: 3, off: 3 },
    personality: 'defender',
    blurb: 'Long legs, red shield, holds the line.',
    colour: '#3949ab',
    unlock: false,
  },
  hunta: {
    id: 'hunta',
    name: 'Hunta',
    animal: 'Huntaway sheepdog',
    weight: 'medium',
    stats: { spd: 4, acc: 3, hdl: 2, wt: 3, off: 3 },
    personality: 'aggressor',
    blurb: 'Barks on every overtake.',
    colour: '#5d4037',
    unlock: false,
  },
  tua: {
    id: 'tua',
    name: 'Tua',
    animal: 'Tuatara',
    weight: 'heavy',
    stats: { spd: 4, acc: 2, hdl: 3, wt: 4, off: 3 },
    personality: 'steady',
    blurb: 'Calm, ancient and very hard to rattle.',
    colour: '#7a8b4a',
    unlock: false,
  },
  boomer: {
    id: 'boomer',
    name: 'Boomer',
    animal: 'Kākāpō',
    weight: 'heavy',
    stats: { spd: 5, acc: 1, hdl: 2, wt: 5, off: 2 },
    personality: 'bully',
    blurb: 'Big mossy parrot. Booms when boosting.',
    colour: '#7cb342',
    unlock: false,
  },
  fleecy: {
    id: 'fleecy',
    name: 'Fleecy',
    animal: 'Merino sheep',
    weight: 'heavy',
    stats: { spd: 4, acc: 2, hdl: 3, wt: 4, off: 4 },
    personality: 'steady',
    blurb: 'A bouncing cloud of wool.',
    colour: '#eeeeee',
    unlock: true,
  },
  wiri: {
    id: 'wiri',
    name: 'Wiri',
    animal: 'Wētā',
    weight: 'light',
    stats: { spd: 2, acc: 5, hdl: 5, wt: 1, off: 3 },
    personality: 'wild',
    blurb: 'Armoured, friendly, all antennae.',
    colour: '#8d5524',
    unlock: true,
  },
  mo: {
    id: 'mo',
    name: 'Mo',
    animal: 'Ruru (morepork)',
    weight: 'light',
    stats: { spd: 3, acc: 4, hdl: 3, wt: 2, off: 2 },
    personality: 'drifter',
    blurb: 'Huge yellow eyes. Sees every apex.',
    colour: '#795548',
    unlock: true,
  },
  nan: {
    id: 'nan',
    name: 'Gumboot Nan',
    animal: 'Original Kiwi character',
    weight: 'heavy',
    stats: { spd: 5, acc: 2, hdl: 2, wt: 4, off: 3 },
    personality: 'aggressor',
    blurb: 'Knitted jersey, thermos of tea, no mercy.',
    colour: '#c62828',
    unlock: true,
  },
};

export const STARTERS: CharacterId[] = [
  'kiri',
  'rascal',
  'flick',
  'kora',
  'stomper',
  'hunta',
  'tua',
  'boomer',
];
