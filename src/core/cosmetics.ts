/** Unlockable exhaust trails, horns, and kart trims purchasable with banked kiwifruit. */

export type TrailId = 'flame' | 'kiwi' | 'volcanic' | 'rainbow';
export type HornId = 'beep' | 'kiwi' | 'airhorn';
export type TrimId = 'standard' | 'gold' | 'neon';

export interface CosmeticItem<T extends string> {
  id: T;
  name: string;
  cost: number;
  desc: string;
}

export const TRAILS: CosmeticItem<TrailId>[] = [
  { id: 'flame', name: 'Classic Flame', cost: 0, desc: 'Warm orange boost exhaust' },
  { id: 'kiwi', name: 'Kiwi Slice', cost: 15, desc: 'Zesty green & gold kiwifruit sparks' },
  { id: 'volcanic', name: 'Volcanic Ember', cost: 25, desc: 'Glowing magma & crimson embers' },
  { id: 'rainbow', name: 'Rainbow Fever', cost: 30, desc: 'Prismatic arcade boost trail' },
];

export const HORNS: CosmeticItem<HornId>[] = [
  { id: 'beep', name: 'Classic Beep', cost: 0, desc: 'Friendly double toot (H key)' },
  { id: 'kiwi', name: 'Kiwibird Call', cost: 10, desc: 'Cheeky native bird whistle' },
  { id: 'airhorn', name: 'Stadium Airhorn', cost: 20, desc: 'Loud celebration blast' },
];

export const TRIMS: CosmeticItem<TrimId>[] = [
  { id: 'standard', name: 'Standard', cost: 0, desc: 'Factory paddock finish' },
  { id: 'gold', name: 'Gold Trim', cost: 20, desc: 'Championship gold aura' },
  { id: 'neon', name: 'Neon Cyan', cost: 35, desc: 'Electric cyan bloom glow' },
];
