/**
 * Item tuning and odds. Ids are original to this game. Odds columns are race position groups in an
 * 8-kart field; weights are relative and normalised at runtime over the items that are enabled.
 */
export type ItemId =
  | 'pavSplat'
  | 'roadworks'
  | 'gumboot'
  | 'tripleGumboots'
  | 'dodgyBin'
  | 'no8Wire'
  | 'flatWhite'
  | 'tripleShot'
  | 'kereru'
  | 'jandal'
  | 'mudBomb'
  | 'sandflies'
  | 'bungy'
  | 'hokeyPokey'
  | 'southernCross'
  | 'jetBoat'
  | 'keaRaid'
  | 'polarBlast'
  | 'sheepStampede'
  | 'megaBubble'
  | 'mirrorBounce'
  | 'kiwiMagnet'
  | 'cyclone'
  | 'warpSwap';

export const ITEM_NAMES: Record<ItemId, string> = {
  pavSplat: 'Pav Splat',
  roadworks: 'Roadworks',
  gumboot: 'Gumboot',
  tripleGumboots: 'Triple Gumboots',
  dodgyBin: 'Dodgy Bin',
  no8Wire: 'No. 8 Wire',
  flatWhite: 'Flat White',
  tripleShot: 'Triple Shot',
  kereru: 'Homing Kererū',
  jandal: 'Jandal Boomerang',
  mudBomb: 'Mud Bomb',
  sandflies: 'Sandfly Swarm',
  bungy: 'Bungy',
  hokeyPokey: 'Hokey Pokey Rush',
  southernCross: 'Southern Cross',
  jetBoat: 'Jet Boat',
  keaRaid: 'Kea Raid',
  polarBlast: 'Polar Blast',
  sheepStampede: 'Sheep Stampede',
  megaBubble: 'Mega Bubble',
  mirrorBounce: 'Mirror Bounce',
  kiwiMagnet: 'Kiwi Magnet',
  cyclone: 'Tāwhiri Cyclone',
  warpSwap: 'Warp Swap',
};

/** Columns: 1st, 2nd-3rd, 4th-5th, 6th-7th, 8th. */
export const ODDS: Record<ItemId, [number, number, number, number, number]> = {
  pavSplat: [30, 15, 8, 3, 0],
  roadworks: [10, 8, 5, 2, 0],
  gumboot: [25, 18, 12, 6, 3],
  tripleGumboots: [5, 10, 10, 8, 5],
  dodgyBin: [10, 5, 2, 0, 0],
  no8Wire: [15, 10, 6, 3, 2],
  flatWhite: [5, 12, 12, 10, 8],
  tripleShot: [0, 5, 10, 12, 12],
  kereru: [0, 12, 14, 12, 10],
  jandal: [0, 5, 8, 6, 4],
  mudBomb: [0, 0, 5, 7, 6],
  sandflies: [0, 0, 4, 6, 6],
  bungy: [0, 0, 2, 4, 4],
  hokeyPokey: [0, 0, 2, 6, 8],
  southernCross: [0, 0, 0, 6, 10],
  jetBoat: [0, 0, 0, 5, 12],
  keaRaid: [0, 0, 0, 2, 4],
  polarBlast: [0, 0, 0, 1, 3],
  sheepStampede: [0, 3, 6, 8, 10],
  megaBubble: [0, 6, 10, 12, 10],
  mirrorBounce: [12, 10, 8, 4, 2],
  kiwiMagnet: [8, 10, 8, 6, 4],
  cyclone: [0, 5, 10, 10, 8],
  warpSwap: [0, 0, 4, 8, 12],
};

/** Items implemented so far (Phase 4). The roller only offers these. */
export const ENABLED_ITEMS: ItemId[] = [
  'pavSplat',
  'gumboot',
  'no8Wire',
  'flatWhite',
  'kereru',
  'tripleShot',
  'tripleGumboots',
  'jandal',
  'hokeyPokey',
  'sheepStampede',
  'roadworks',
  'dodgyBin',
  'bungy',
  'jetBoat',
  'keaRaid',
  'polarBlast',
  'mudBomb',
  'sandflies',
  'southernCross',
  'megaBubble',
  'mirrorBounce',
  'kiwiMagnet',
  'cyclone',
  'warpSwap',
];

export const ITEMS = {
  bin: { radius: 1.7, respawn: 2.0, roulette: 1.6 },
  kiwifruit: { radius: 1.4, respawn: 12, scatterLife: 9, scatterSpread: 3.5 },
  flatWhite: { boost: 1.3 },
  pavSplat: { radius: 1.5, dropBehind: 3.0, lobAhead: 24, lobTime: 0.7, max: 12 },
  gumboot: { speed: 48, radius: 1.5, bounces: 5, life: 7, armTime: 0.35 },
  kereru: { speed: 52, radius: 1.8, life: 14, turn: 6, diveDist: 6 },
  no8Wire: { shield: 10 },
  jandal: { speed: 44, radius: 1.6, returnAt: 1.1, life: 2.4 },
  hokeyPokey: { duration: 4.2 },
  sheepStampede: { count: 4, speed: 46, radius: 1.6, life: 5 },
  megaBubble: { speed: 54, radius: 2.6, life: 7, flattenTime: 1.1, pumpTime: 0.45 },
  mirrorBounce: { duration: 10 },
  kiwiMagnet: { duration: 8, range: 18 },
  cyclone: { speed: 46, radius: 3.8, life: 6 },
  roadworks: { radius: 1.7, dropBehind: 3.2 },
  dodgyBin: { radius: 1.7, dropBehind: 3.2 },
  parachute: { interval: 15, dropHeight: 24, fallSpeed: 6, radius: 2.2, life: 24 },
  /** Blocking with a held item: only hits from behind (within this many metres back) are blocked. */
  trailBlockBehind: 3,
  warnRange: 140,
  ai: {
    useDelay: [0.6, 2.2] as [number, number],
    gumbootAimLateral: 2.6,
    gumbootAimRange: 40,
    dropWhenBehind: 18,
    holdMax: [4, 9] as [number, number],
  },
} as const;

/** Odds column for a race position in an 8-kart field. */
export function oddsColumn(place: number, field = 8): number {
  // Scale positions for fields that are not 8 karts.
  const p = Math.round(((place - 1) / Math.max(1, field - 1)) * 7) + 1;
  if (p <= 1) return 0;
  if (p <= 3) return 1;
  if (p <= 5) return 2;
  if (p <= 7) return 3;
  return 4;
}

/** Normalised probabilities for a position over the enabled items. Items with zero weight are omitted. */
export function itemOdds(
  place: number,
  enabled: readonly ItemId[] = ENABLED_ITEMS,
  field = 8,
): { id: ItemId; p: number }[] {
  const col = oddsColumn(place, field);
  const rows = enabled.map((id) => ({ id, w: ODDS[id][col] })).filter((r) => r.w > 0);
  const total = rows.reduce((a, r) => a + r.w, 0);
  return rows.map((r) => ({ id: r.id, p: r.w / total }));
}

/** Pick an item for a position from a uniform number u in [0, 1). */
export function pickItem(
  place: number,
  u: number,
  enabled: readonly ItemId[] = ENABLED_ITEMS,
  field = 8,
): ItemId {
  const odds = itemOdds(place, enabled, field);
  let acc = 0;
  for (const o of odds) {
    acc += o.p;
    if (u < acc) return o.id;
  }
  return odds[odds.length - 1].id;
}
