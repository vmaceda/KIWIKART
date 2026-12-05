import type { BiomeId } from '../biomes/registry';
import type { LengthClass } from '../config/classes';

export type FamilyId = 'blob' | 'pieceWalk' | 'figureEight' | 'elongated' | 'template';

export type SignatureId =
  | 'hairpin'
  | 'carousel'
  | 'doubleApex'
  | 'chicane'
  | 'esses'
  | 'kink'
  | 'bridgeCrossover'
  | 'jump'
  | 'tunnelBend'
  | 'spiralLoop'
  | 'verticalLoop'
  | 'splitRoad';

export type FeatureType =
  | 'itemRow'
  | 'kiwiLine'
  | 'boostPad'
  | 'jump'
  | 'bridge'
  | 'sheepCrossing'
  | 'cattleStop'
  | 'oneLaneBridge'
  | 'tractor'
  | 'tunnel'
  | 'verticalLoop'
  | 'medianSplit'
  | 'forkSplit'
  | 'skyDrop';

export interface BranchPath {
  startS: number;
  endS: number;
  n: number;
  px: Float32Array;
  py: Float32Array;
  pz: Float32Array;
  tx: Float32Array;
  tz: Float32Array;
  bank: Float32Array;
  wL: Float32Array;
  wR: Float32Array;
  bL: Float32Array;
  bR: Float32Array;
}

export interface Feature {
  type: FeatureType;
  /** Sample index (arc length in metres from the start line). */
  s: number;
  /** Extent along the road in metres. */
  len: number;
  /** Lateral offset from the centreline (positive = left), where relevant. */
  lateral: number;
  /** Feature-specific extra numbers (e.g. lateral positions of each chilly bin). */
  data: number[];
}

export interface Landmark {
  kind: string;
  x: number;
  z: number;
  y: number;
  rot: number;
  radius: number;
}

export interface Corner {
  start: number;
  end: number;
  apex: number;
  radius: number;
  turn: number; // signed radians, positive = left
}

export interface TrackMeta {
  name: string;
  signature: SignatureId;
  signatureS: number;
  difficulty: number;
  iq: number;
  minRadius: number;
  elevRange: number;
  family: FamilyId;
  candidate: number;
  fallback: boolean;
  corners: number;
}

export interface TrackData {
  version: number;
  seedCode: string;
  biome: BiomeId;
  lengthClass: LengthClass;
  /** Number of samples; the loop closes from n-1 back to 0. */
  n: number;
  length: number;
  spacing: number;
  px: Float32Array;
  py: Float32Array;
  pz: Float32Array;
  /** Unit tangent (x, z). */
  tx: Float32Array;
  tz: Float32Array;
  /** Signed curvature, positive = left turn (1/m). */
  curvature: Float32Array;
  /** Bank angle in radians, positive = left side lower. */
  bank: Float32Array;
  /** Road half-widths to the left and right edge. */
  wL: Float32Array;
  wR: Float32Array;
  /** Distance from the centreline to the barrier face on each side. */
  bL: Float32Array;
  bR: Float32Array;
  surface: Uint8Array;
  /** Racing line lateral offset and its local radius (m). */
  lineOffset: Float32Array;
  lineRadius: Float32Array;
  checkpoints: number[];
  grid: { s: number; lateral: number }[];
  features: Feature[];
  landmarks: Landmark[];
  corners: Corner[];
  /** Pairs of sample indices where the road passes over itself (upper, lower). */
  crossings: { upper: number; lower: number }[];
  /** Optional diverging road branches that fork and rejoin the main loop. */
  branches?: BranchPath[];
  minimap: Float32Array;
  decorSeed: string;
  meta: TrackMeta;
}

/** Left normal of a tangent (x, z) for heading convention forward = (sin h, cos h). */
export const leftNormalX = (_tx: number, tz: number): number => tz;
export const leftNormalZ = (tx: number, _tz: number): number => -tx;
