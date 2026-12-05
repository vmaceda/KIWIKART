/**
 * Character voice taunts: the line table and the director that decides who speaks when.
 *
 * The director is pure (no audio, no DOM): it reads race events and returns a line to play, so it can
 * be unit tested. It uses `uiRandom` for its chance rolls, never a sim stream, so taunts never change
 * a race. Clips live in public/audio/taunts and are made by tools/make-taunts.py (see CREDITS.md).
 */
import type { CharacterId } from '../characters/registry';
import { uiRandom } from '../core/rng';
import type { RaceEvent } from '../race/raceSim';

export type TauntMoment = 'start' | 'overtake' | 'hit' | 'boost' | 'win' | 'ouch';

export interface TauntLine {
  moment: TauntMoment;
  /** On-screen caption text. */
  text: string;
  /** Site-relative clip path, like the music tracks. */
  file: string;
  seconds: number;
}

export const TAUNTS: Record<CharacterId, readonly TauntLine[]> = {
  kiri: [
    {
      moment: 'start',
      text: "Kia ora! Gumboots laced, let's go!",
      file: 'audio/taunts/kiri/kiri_01_start.mp3',
      seconds: 2.27,
    },
    {
      moment: 'overtake',
      text: 'Beep beep! Fluffy coming through!',
      file: 'audio/taunts/kiri/kiri_02_overtake.mp3',
      seconds: 1.88,
    },
    {
      moment: 'hit',
      text: 'Sorry, mate! Ka pai throw, if I do say so.',
      file: 'audio/taunts/kiri/kiri_03_hit.mp3',
      seconds: 3.06,
    },
    {
      moment: 'boost',
      text: 'Wheeee! Round and fast!',
      file: 'audio/taunts/kiri/kiri_04_boost.mp3',
      seconds: 1.54,
    },
    {
      moment: 'win',
      text: 'Sweet as! Kiwi on top!',
      file: 'audio/taunts/kiri/kiri_05_win.mp3',
      seconds: 1.75,
    },
    { moment: 'ouch', text: 'Oi! My fluff!', file: 'audio/taunts/kiri/kiri_06_ouch.mp3', seconds: 1.25 },
  ],
  rascal: [
    {
      moment: 'start',
      text: 'Ooh, what does this button do?',
      file: 'audio/taunts/rascal/rascal_01_start.mp3',
      seconds: 1.44,
    },
    {
      moment: 'overtake',
      text: 'Hehe! Nicked your spot!',
      file: 'audio/taunts/rascal/rascal_02_overtake.mp3',
      seconds: 1.31,
    },
    {
      moment: 'hit',
      text: "Gotcha! A kea's gotta kea.",
      file: 'audio/taunts/rascal/rascal_03_hit.mp3',
      seconds: 1.72,
    },
    {
      moment: 'boost',
      text: 'Orange flash! See ya!',
      file: 'audio/taunts/rascal/rascal_04_boost.mp3',
      seconds: 1.28,
    },
    {
      moment: 'win',
      text: 'Too cheeky to catch!',
      file: 'audio/taunts/rascal/rascal_05_win.mp3',
      seconds: 1.25,
    },
    {
      moment: 'ouch',
      text: 'Hey! That was MY trick!',
      file: 'audio/taunts/rascal/rascal_06_ouch.mp3',
      seconds: 1.36,
    },
  ],
  flick: [
    {
      moment: 'start',
      text: 'Ready-ready-ready, go go go!',
      file: 'audio/taunts/flick/flick_01_start.mp3',
      seconds: 1.96,
    },
    {
      moment: 'overtake',
      text: 'Zip! Zip! Flitted right past ya!',
      file: 'audio/taunts/flick/flick_02_overtake.mp3',
      seconds: 1.93,
    },
    { moment: 'hit', text: "Tag, you're it!", file: 'audio/taunts/flick/flick_03_hit.mp3', seconds: 1.23 },
    {
      moment: 'boost',
      text: 'Flutter, flutter, WHOOSH!',
      file: 'audio/taunts/flick/flick_04_boost.mp3',
      seconds: 1.59,
    },
    {
      moment: 'win',
      text: 'Did anyone see me? I was SO fast!',
      file: 'audio/taunts/flick/flick_05_win.mp3',
      seconds: 2.09,
    },
    {
      moment: 'ouch',
      text: "Wobbly! Wobbly! I'm fine!",
      file: 'audio/taunts/flick/flick_06_ouch.mp3',
      seconds: 1.88,
    },
  ],
  kora: [
    {
      moment: 'start',
      text: "Surf's up, little legs!",
      file: 'audio/taunts/kora/kora_01_start.mp3',
      seconds: 1.99,
    },
    {
      moment: 'overtake',
      text: 'Sliiide on by!',
      file: 'audio/taunts/kora/kora_02_overtake.mp3',
      seconds: 1.62,
    },
    {
      moment: 'hit',
      text: 'Splash! Hope you packed a towel.',
      file: 'audio/taunts/kora/kora_03_hit.mp3',
      seconds: 2.32,
    },
    { moment: 'boost', text: 'Catching a wave!', file: 'audio/taunts/kora/kora_04_boost.mp3', seconds: 1.7 },
    {
      moment: 'win',
      text: 'Smallest penguin, biggest trophy!',
      file: 'audio/taunts/kora/kora_05_win.mp3',
      seconds: 2.4,
    },
    { moment: 'ouch', text: 'Brrr! Wipeout!', file: 'audio/taunts/kora/kora_06_ouch.mp3', seconds: 2.12 },
  ],
  stomper: [
    {
      moment: 'start',
      text: 'Red shield up. Nobody passes.',
      file: 'audio/taunts/stomper/stomper_01_start.mp3',
      seconds: 2.53,
    },
    {
      moment: 'overtake',
      text: 'Stomp, stomp! Step aside!',
      file: 'audio/taunts/stomper/stomper_02_overtake.mp3',
      seconds: 2.22,
    },
    {
      moment: 'hit',
      text: "That's my lane, mate.",
      file: 'audio/taunts/stomper/stomper_03_hit.mp3',
      seconds: 1.8,
    },
    {
      moment: 'boost',
      text: 'Long legs, long strides!',
      file: 'audio/taunts/stomper/stomper_04_boost.mp3',
      seconds: 1.96,
    },
    {
      moment: 'win',
      text: 'Held the line! Hard out!',
      file: 'audio/taunts/stomper/stomper_05_win.mp3',
      seconds: 1.83,
    },
    {
      moment: 'ouch',
      text: 'Hey! I was standing there!',
      file: 'audio/taunts/stomper/stomper_06_ouch.mp3',
      seconds: 1.91,
    },
  ],
  hunta: [
    {
      moment: 'start',
      text: "Woof! Let's round 'em up!",
      file: 'audio/taunts/hunta/hunta_01_start.mp3',
      seconds: 1.46,
    },
    {
      moment: 'overtake',
      text: 'Get in behind!',
      file: 'audio/taunts/hunta/hunta_02_overtake.mp3',
      seconds: 1.15,
    },
    { moment: 'hit', text: 'Herded ya!', file: 'audio/taunts/hunta/hunta_03_hit.mp3', seconds: 1.44 },
    {
      moment: 'boost',
      text: 'Zoomies! ZOOMIES!',
      file: 'audio/taunts/hunta/hunta_04_boost.mp3',
      seconds: 1.25,
    },
    {
      moment: 'win',
      text: "Who's a good racer? ME!",
      file: 'audio/taunts/hunta/hunta_05_win.mp3',
      seconds: 1.57,
    },
    {
      moment: 'ouch',
      text: 'Awww, not the ears!',
      file: 'audio/taunts/hunta/hunta_06_ouch.mp3',
      seconds: 1.44,
    },
  ],
  tua: [
    {
      moment: 'start',
      text: 'I have seen... many starts.',
      file: 'audio/taunts/tua/tua_01_start.mp3',
      seconds: 2.72,
    },
    {
      moment: 'overtake',
      text: 'Patience. Passing you... now.',
      file: 'audio/taunts/tua/tua_02_overtake.mp3',
      seconds: 2.87,
    },
    {
      moment: 'hit',
      text: 'Two hundred million years of aim.',
      file: 'audio/taunts/tua/tua_03_hit.mp3',
      seconds: 3.5,
    },
    {
      moment: 'boost',
      text: 'Even I can hurry. Sometimes.',
      file: 'audio/taunts/tua/tua_04_boost.mp3',
      seconds: 3.13,
    },
    {
      moment: 'win',
      text: 'Slow and steady... and first.',
      file: 'audio/taunts/tua/tua_05_win.mp3',
      seconds: 3.03,
    },
    { moment: 'ouch', text: 'Hmm. Rude.', file: 'audio/taunts/tua/tua_06_ouch.mp3', seconds: 2.04 },
  ],
  boomer: [
    {
      moment: 'start',
      text: "BOOM! Big bird's here!",
      file: 'audio/taunts/boomer/boomer_01_start.mp3',
      seconds: 2.12,
    },
    {
      moment: 'overtake',
      text: 'Coming through! Mossy and mighty!',
      file: 'audio/taunts/boomer/boomer_02_overtake.mp3',
      seconds: 2.4,
    },
    {
      moment: 'hit',
      text: 'Pav Splat! Flat as a pav!',
      file: 'audio/taunts/boomer/boomer_03_hit.mp3',
      seconds: 2.43,
    },
    {
      moment: 'boost',
      text: 'Boom, boom, BOOOM!',
      file: 'audio/taunts/boomer/boomer_04_boost.mp3',
      seconds: 2.01,
    },
    {
      moment: 'win',
      text: "Can't fly? Don't need to!",
      file: 'audio/taunts/boomer/boomer_05_win.mp3',
      seconds: 2.19,
    },
    {
      moment: 'ouch',
      text: 'Oof! Who threw that?',
      file: 'audio/taunts/boomer/boomer_06_ouch.mp3',
      seconds: 1.85,
    },
  ],
  fleecy: [
    {
      moment: 'start',
      text: 'Baa-dy or not, here I come!',
      file: 'audio/taunts/fleecy/fleecy_01_start.mp3',
      seconds: 2.12,
    },
    {
      moment: 'overtake',
      text: 'Fluffing past ya!',
      file: 'audio/taunts/fleecy/fleecy_02_overtake.mp3',
      seconds: 1.65,
    },
    {
      moment: 'hit',
      text: 'Ewe just got wooled!',
      file: 'audio/taunts/fleecy/fleecy_03_hit.mp3',
      seconds: 1.65,
    },
    {
      moment: 'boost',
      text: 'Boing, boing, boing!',
      file: 'audio/taunts/fleecy/fleecy_04_boost.mp3',
      seconds: 1.67,
    },
    {
      moment: 'win',
      text: 'Shear brilliance!',
      file: 'audio/taunts/fleecy/fleecy_05_win.mp3',
      seconds: 1.49,
    },
    {
      moment: 'ouch',
      text: 'Baaa! My good fleece!',
      file: 'audio/taunts/fleecy/fleecy_06_ouch.mp3',
      seconds: 1.72,
    },
  ],
  wiri: [
    {
      moment: 'start',
      text: "Antennae up! Let's race!",
      file: 'audio/taunts/wiri/wiri_01_start.mp3',
      seconds: 1.83,
    },
    {
      moment: 'overtake',
      text: 'Skitter skitter, see ya later!',
      file: 'audio/taunts/wiri/wiri_02_overtake.mp3',
      seconds: 1.93,
    },
    { moment: 'hit', text: 'Bonk! Armour wins!', file: 'audio/taunts/wiri/wiri_03_hit.mp3', seconds: 1.72 },
    {
      moment: 'boost',
      text: 'Six legs, hard out!',
      file: 'audio/taunts/wiri/wiri_04_boost.mp3',
      seconds: 1.72,
    },
    { moment: 'win', text: 'Small bug, big win!', file: 'audio/taunts/wiri/wiri_05_win.mp3', seconds: 1.72 },
    {
      moment: 'ouch',
      text: "Ow! Good thing I'm crunchy.",
      file: 'audio/taunts/wiri/wiri_06_ouch.mp3',
      seconds: 1.99,
    },
  ],
  mo: [
    {
      moment: 'start',
      text: 'Hoo! I see every corner.',
      file: 'audio/taunts/mo/mo_01_start.mp3',
      seconds: 2.17,
    },
    {
      moment: 'overtake',
      text: 'Hoo-hoo! Too slow!',
      file: 'audio/taunts/mo/mo_02_overtake.mp3',
      seconds: 1.96,
    },
    {
      moment: 'hit',
      text: "I saw that coming. You didn't.",
      file: 'audio/taunts/mo/mo_03_hit.mp3',
      seconds: 2.43,
    },
    {
      moment: 'boost',
      text: 'Night vision, full speed!',
      file: 'audio/taunts/mo/mo_04_boost.mp3',
      seconds: 2.3,
    },
    {
      moment: 'win',
      text: 'More... pork? No. More WINNING.',
      file: 'audio/taunts/mo/mo_05_win.mp3',
      seconds: 2.3,
    },
    { moment: 'ouch', text: 'Hoo-ouch!', file: 'audio/taunts/mo/mo_06_ouch.mp3', seconds: 1.65 },
  ],
  nan: [
    {
      moment: 'start',
      text: "Right, dears. Put the jug on, this won't take long.",
      file: 'audio/taunts/nan/nan_01_start.mp3',
      seconds: 3.32,
    },
    {
      moment: 'overtake',
      text: "Excuse me, sweetheart! Nan's coming through!",
      file: 'audio/taunts/nan/nan_02_overtake.mp3',
      seconds: 3.16,
    },
    { moment: 'hit', text: 'Have a gumboot, love!', file: 'audio/taunts/nan/nan_03_hit.mp3', seconds: 2.3 },
    {
      moment: 'boost',
      text: 'Hold onto your cardigans!',
      file: 'audio/taunts/nan/nan_04_boost.mp3',
      seconds: 2.4,
    },
    {
      moment: 'win',
      text: 'Back in my day, we raced on a metal road. Uphill!',
      file: 'audio/taunts/nan/nan_05_win.mp3',
      seconds: 3.58,
    },
    {
      moment: 'ouch',
      text: 'Ooh! You cheeky little so-and-so!',
      file: 'audio/taunts/nan/nan_06_ouch.mp3',
      seconds: 2.8,
    },
  ],
};

export function tauntFor(id: CharacterId, moment: TauntMoment): TauntLine | undefined {
  return TAUNTS[id].find((t) => t.moment === moment);
}

/** Every clip path, for preloading and the service worker precache. */
export const TAUNT_FILES: readonly string[] = Object.values(TAUNTS).flatMap((ls) => ls.map((l) => l.file));

export const TAUNT_TUNING = {
  /** Quiet gap after a line ends before the next one may start (s). */
  gap: 2.5,
  /** The same character does not repeat the same moment within this window (s). */
  repeatWindow: 20,
  /** No place-change taunts in the first seconds after GO, while the grid sorts itself out (s). */
  settleTime: 3,
  chance: { playerOvertake: 0.7, rivalOvertake: 0.5, playerHit: 0.85, rivalHit: 0.5, boost: 0.5, ouch: 0.6 },
} as const;

/** What the director needs to know about the race, read at event time. */
export interface TauntView {
  player: number;
  /** Number of karts in the race. */
  karts: number;
  /** Current place of a kart (1-based). */
  placeOf(kart: number): number;
  /** Sim time in seconds (negative during the countdown). */
  time: number;
  characterOf(kart: number): CharacterId;
  /** Kart index currently holding a place (1-based), or -1. */
  kartAtPlace(place: number): number;
  /** True for the item id the Flat White boost uses in `itemUse` events. */
  isBoostItem(data: number | undefined): boolean;
}

export interface TauntPick {
  kart: number;
  character: CharacterId;
  line: TauntLine;
}

/** Picks at most one voice line per event, with a shared cooldown so voices never talk over each other. */
export class TauntDirector {
  private busyUntil = -Infinity;
  private lastSaid = new Map<string, number>();
  private places = new Map<number, number>();
  private finishedWinner = false;

  constructor(private readonly random: () => number = uiRandom) {}

  reset(): void {
    this.busyUntil = -Infinity;
    this.lastSaid.clear();
    this.places.clear();
    this.finishedWinner = false;
  }

  onEvent(e: RaceEvent, v: TauntView): TauntPick | null {
    const T = TAUNT_TUNING;
    const pl = v.player;
    switch (e.type) {
      case 'go':
        for (let i = 0; i < v.karts; i++) this.places.set(i, v.placeOf(i));
        return this.say(pl, 'start', v, 1, true);
      case 'place': {
        const prev = this.places.get(e.kart);
        this.places.set(e.kart, e.place);
        if (prev === undefined || v.time < T.settleTime || e.place === prev) return null;
        if (e.kart === pl && e.place < prev) return this.say(pl, 'overtake', v, T.chance.playerOvertake);
        if (e.kart === pl && e.place > prev) {
          const passer = v.kartAtPlace(e.place - 1);
          if (passer >= 0 && passer !== pl) return this.say(passer, 'overtake', v, T.chance.rivalOvertake);
        }
        return null;
      }
      case 'spin':
        if (e.kart === pl) {
          if (e.by >= 0 && e.by !== pl && this.random() < T.chance.rivalHit)
            return this.say(e.by, 'hit', v, 1);
          return this.say(pl, 'ouch', v, T.chance.ouch);
        }
        if (e.by === pl) return this.say(pl, 'hit', v, T.chance.playerHit);
        return null;
      case 'turbo':
        return e.kart === pl && e.tier >= 3 ? this.say(pl, 'boost', v, T.chance.boost) : null;
      case 'custom':
        if (e.name === 'itemUse' && e.kart === pl && v.isBoostItem(e.data))
          return this.say(pl, 'boost', v, T.chance.boost);
        return null;
      case 'finish': {
        if (e.place !== 1 || this.finishedWinner) return null;
        this.finishedWinner = true;
        // A win always gets its line, even over another voice.
        return this.say(e.kart, 'win', v, 1, true);
      }
      default:
        return null;
    }
  }

  private say(
    kart: number,
    moment: TauntMoment,
    v: TauntView,
    chance: number,
    force = false,
  ): TauntPick | null {
    if (!force && v.time < this.busyUntil) return null;
    const character = v.characterOf(kart);
    const key = `${character}:${moment}`;
    const last = this.lastSaid.get(key);
    if (!force && last !== undefined && v.time - last < TAUNT_TUNING.repeatWindow) return null;
    if (chance < 1 && this.random() >= chance) return null;
    const line = tauntFor(character, moment);
    if (!line) return null;
    this.lastSaid.set(key, v.time);
    this.busyUntil = v.time + line.seconds + TAUNT_TUNING.gap;
    return { kart, character, line };
  }
}
