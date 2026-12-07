/** Track-space objects owned by the items module. Positions are (s in samples, lateral in metres). */
import type { ItemId } from '../config/items';

export interface Bin {
  s: number;
  lateral: number;
  respawnT: number; // >0 while gone
  dodgy: boolean;
}

export interface KiwiPickup {
  s: number;
  lateral: number;
  respawnT: number;
  /** Scattered fruit vanish when life runs out instead of respawning. */
  scatter: boolean;
  life: number;
  /** Kart that dropped it cannot re-collect for a moment. */
  dropper: number;
  noPickT: number;
}

export interface PavObj {
  id: number;
  s: number;
  lateral: number;
  owner: number;
  age: number;
  /** >0 while lobbed through the air (no hits). */
  airT: number;
  vs: number; // samples per second while airborne
}

export interface BootObj {
  id: number;
  s: number;
  lateral: number;
  vLat: number;
  dir: 1 | -1;
  owner: number;
  age: number;
  bounces: number;
}

export interface BirdObj {
  id: number;
  s: number;
  lateral: number;
  owner: number;
  target: number; // kart index, or -1 when flying free
  age: number;
}

export interface JandalObj {
  id: number;
  s: number;
  lateral: number;
  owner: number;
  age: number;
  returning: boolean;
}

export interface StampedeObj {
  id: number;
  s: number;
  lateral: number;
  owner: number;
  age: number;
}

export interface BubbleObj {
  id: number;
  s: number;
  lateral: number;
  yOffset: number;
  vy: number;
  owner: number;
  age: number;
  hits: number[];
}

export interface CycloneObj {
  id: number;
  s: number;
  lateral: number;
  owner: number;
  age: number;
}

export interface ParachuteDrop {
  id: number;
  s: number;
  lateral: number;
  height: number;
  life: number;
  phase: number;
}

export interface KartItemState {
  pending: ItemId | null;
  trailing: boolean;
  prevBtn: boolean;
  holdT: number;
  ai: { delay: number; holdMax: number };
}
