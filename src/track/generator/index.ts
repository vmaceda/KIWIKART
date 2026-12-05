/**
 * Track generator entry point: seed code in, TrackData out. Pure and deterministic (no Math.random, no
 * clock in the output), so the same code gives byte-identical data on any device.
 */
import { BIOMES, type BiomeDef } from '../../biomes/registry';
import { LENGTHS } from '../../config/classes';
import { SURFACE_INDEX, type SurfaceId } from '../../config/surfaces';
import { TRACK } from '../../config/track';
import { Rng } from '../../core/rng';
import {
  applyBanking,
  applyElevation,
  applyWidths,
  buildDraft,
  findCrossings,
  placeStart,
  type Draft,
} from '../geometry';
import { placeExcitementFeatures } from '../excitement';
import { detectCorners, detectSignatures, placeJump } from '../features';
import { buildMinimap } from '../minimap';
import { trackName } from '../names';
import { checkpoints, Occupancy, placeHazards, placeItems, placeLandmarks, startGrid } from '../placement';
import { computeRacingLine } from '../racingLine';
import { scoreDraft } from '../score';
import { parseSeedCode } from '../seedCode';
import type { Corner, Feature, FamilyId, SignatureId, TrackData } from '../types';
import { validateDraft } from '../validate';
import { blob } from './families/blob';
import type { FamilyFn } from './families/common';
import { elongated } from './families/elongated';
import { figureEight } from './families/figureEight';
import { pieceWalk } from './families/pieceWalk';
import { TEMPLATE_COUNT, templateCtrl } from './templates';
import { minRadius } from '../validate';
import { smoothClosed } from '../spline';

const FAMILIES: Record<Exclude<FamilyId, 'template'>, FamilyFn> = { blob, pieceWalk, figureEight, elongated };

export interface GenStats {
  tried: number;
  valid: number;
  fallback: boolean;
  reasons: Record<string, number>;
}

interface Candidate {
  draft: Draft;
  corners: Corner[];
  jump: Feature | null;
  signatures: { id: SignatureId; s: number }[];
  score: number;
  iq: number;
  family: FamilyId;
  index: number;
}

function buildCandidate(
  seed: string,
  index: number,
  biome: BiomeDef,
  lengthMin: number,
  lengthMax: number,
  target: number,
  forced: { family: FamilyId; ctrl: ReturnType<typeof templateCtrl>; crossing: boolean } | null,
  reasons: Record<string, number>,
  familyIn: FamilyId = 'pieceWalk',
): Candidate | null {
  const rng = new Rng(`${seed}#${index}|layout`);
  let family: FamilyId = familyIn;
  let res: { ctrl: { x: number; z: number }[]; crossing: boolean } | null;
  if (forced) {
    family = forced.family;
    res = forced;
  } else {
    res = FAMILIES[family as Exclude<FamilyId, 'template'>](rng);
  }
  const fail = (r: string) => {
    reasons[r] = (reasons[r] ?? 0) + 1;
    return null;
  };
  if (!res) return fail('family');
  const len = target * rng.range(0.95, 1.05);
  const d = buildDraft(res.ctrl, len);
  if (minRadius(d) < TRACK.minRadius) return fail('minRadius');
  applyWidths(d, rng, biome.halfWidth);
  if (placeStart(d) < TRACK.startStraight) return fail('startStraight');
  if (res.crossing) {
    const cr = findCrossings(d);
    if (cr.length !== 1) return fail('crossing');
    // Upper road: the pass farther from the start line (the start straight stays flat).
    const da = Math.min(cr[0].a, d.n - cr[0].a);
    const db = Math.min(cr[0].b, d.n - cr[0].b);
    d.crossings = da > db ? [{ upper: cr[0].a, lower: cr[0].b }] : [{ upper: cr[0].b, lower: cr[0].a }];
    if (Math.min(d.crossings[0].upper, d.n - d.crossings[0].upper) * d.spacing < 160)
      return fail('crossingNearStart');
  }
  const elevRng = new Rng(`${seed}#${index}|elev`);
  if (!applyElevation(d, elevRng, biome.elevationAmp)) return fail('grade');
  applyBanking(d);
  const corners = detectCorners(d);
  const v = validateDraft(d, corners, { lengthMin, lengthMax, requireVariety: family !== 'template' });
  if (!v.ok) {
    for (const r of v.reasons) reasons[r] = (reasons[r] ?? 0) + 1;
    return null;
  }
  const jump = placeJump(d, new Rng(`${seed}#${index}|jump`), biome.jumpChance);
  const signatures = detectSignatures(d, corners, jump ? [jump] : []);
  if (!signatures.length) return fail('noSignature');
  const fw = (biome.families as Record<string, number>)[family] ?? 0;
  const maxW = Math.max(...Object.values(biome.families as Record<string, number>));
  const { score, iq } = scoreDraft(d, corners, signatures, maxW ? fw / maxW : 0);
  return { draft: d, corners, jump, signatures, score, iq, family, index };
}

export function generateTrack(seedCode: string): { track: TrackData; stats: GenStats } {
  const parsed = parseSeedCode(seedCode);
  if (!parsed) throw new Error(`Bad seed code: ${seedCode}`);
  const seed = parsed.code;
  const biome = BIOMES[parsed.biome];
  const L = LENGTHS[parsed.lengthClass];
  const reasons: Record<string, number> = {};
  let best: Candidate | null = null;
  let valid = 0;
  let tried = 0;
  // The family is picked once per seed by biome weight; if it cannot produce a valid layout, the last
  // quarter of the candidates use the piece walk (the most robust family).
  const family = new Rng(`${seed}|family`).weighted(biome.families as Record<string, number>) as FamilyId;
  const ownShare = Math.round(TRACK.candidates * 0.75);
  for (let c = 0; c < TRACK.candidates && valid < TRACK.enoughValid; c++) {
    if (c === ownShare && valid > 0) break;
    tried++;
    const fam: FamilyId = c < ownShare ? family : 'pieceWalk';
    const cand = buildCandidate(seed, c, biome, L.min, L.max, L.target, null, reasons, fam);
    if (!cand) continue;
    valid++;
    if (!best || cand.score > best.score) best = cand;
  }
  let fallback = false;
  if (!best) {
    fallback = true;
    const first = new Rng(`${seed}|template`).int(0, TEMPLATE_COUNT - 1);
    for (let t = 0; t < TEMPLATE_COUNT * 4 && !best; t++) {
      const ctrl = templateCtrl(first + t);
      best = buildCandidate(
        seed,
        1000 + t,
        biome,
        L.min * 0.85,
        L.max * 1.15,
        L.target,
        { family: 'template', ctrl, crossing: false },
        reasons,
      );
    }
    if (!best) throw new Error('No template produced a valid track');
  }
  return {
    track: finalise(seed, parsed.lengthClass, biome, best, fallback),
    stats: { tried, valid, fallback, reasons },
  };
}

function finalise(
  seed: string,
  lengthClass: TrackData['lengthClass'],
  biome: BiomeDef,
  c: Candidate,
  fallback: boolean,
): TrackData {
  const d = c.draft;
  const streams = {
    hazards: new Rng(`${seed}|hazards`),
    items: new Rng(`${seed}|items`),
    decor: new Rng(`${seed}|decor`),
    names: new Rng(`${seed}|names`),
  };
  const occ = new Occupancy(d.n);
  // Keep the start zone clear of hazards and items.
  occ.take(0, 50);
  occ.take(d.n, 50);
  const excite = placeExcitementFeatures(d, new Rng(`${seed}|excite`), occ);
  const hazards = placeHazards(d, streams.hazards, biome.hazards, occ, c.jump);
  const line = computeRacingLine(d);
  const items = placeItems(d, streams.items, occ, line.offset);
  const features: Feature[] = [...(c.jump ? [c.jump] : []), ...excite.features, ...hazards, ...items];
  if (d.crossings.length)
    features.push({
      type: 'bridge',
      s: d.crossings[0].upper,
      len: 40,
      lateral: 0,
      data: [d.crossings[0].lower],
    });
  const landmarks = placeLandmarks(d, streams.decor, features);
  // Pick the signature corner: most memorable present.
  const sig = c.signatures.slice().sort((a, b) => rankOf(b.id) - rankOf(a.id))[0];
  const surf = SURFACE_INDEX[biome.roadSurface as SurfaceId] ?? 0;
  const surface = new Uint8Array(d.n).fill(surf);
  for (const f of features)
    if (f.type === 'cattleStop')
      for (let ds = -2; ds <= 2; ds++) surface[(f.s + ds + d.n) % d.n] = SURFACE_INDEX.cattlestop;
  let yMin = Infinity;
  let yMax = -Infinity;
  for (let i = 0; i < d.n; i++) {
    yMin = Math.min(yMin, d.y[i]);
    yMax = Math.max(yMax, d.y[i]);
  }
  const tight = c.corners.filter((k) => k.radius < 25).length;
  const mr = minRadius(d);
  const difficulty = Math.max(
    1,
    Math.min(5, Math.round(1 + tight * 0.7 + (mr < 18 ? 1 : 0) + (yMax - yMin) / 8 + hazards.length * 0.2)),
  );
  const f32 = (a: ArrayLike<number>) => Float32Array.from(a as ArrayLike<number>);
  return {
    version: TRACK.version,
    seedCode: seed,
    biome: biome.id,
    lengthClass,
    n: d.n,
    length: d.length,
    spacing: d.spacing,
    px: f32(d.x),
    py: f32(d.y),
    pz: f32(d.z),
    tx: f32(d.tx),
    tz: f32(d.tz),
    curvature: f32(d.k),
    bank: f32(d.bank),
    wL: f32(d.wL),
    wR: f32(d.wR),
    bL: f32(d.bL),
    bR: f32(d.bR),
    surface,
    lineOffset: f32(line.offset),
    lineRadius: f32(smoothClosed(line.radius, 1, 1)),
    checkpoints: checkpoints(d.n, d.spacing),
    grid: startGrid(d),
    features,
    landmarks,
    corners: c.corners,
    crossings: d.crossings,
    branches: excite.branches.length ? excite.branches : undefined,
    minimap: buildMinimap(d.x, d.z, d.n),
    decorSeed: `${seed}|decor2`,
    meta: {
      name: trackName(streams.names, biome.id, biome.name, sig.id),
      signature: sig.id,
      signatureS: sig.s,
      difficulty,
      iq: c.iq,
      minRadius: mr,
      elevRange: yMax - yMin,
      family: c.family,
      candidate: c.index,
      fallback,
      corners: c.corners.length,
    },
  };
}

const RANKS: Record<SignatureId, number> = {
  bridgeCrossover: 9,
  verticalLoop: 10,
  spiralLoop: 9,
  carousel: 8,
  splitRoad: 8,
  jump: 7,
  esses: 6,
  doubleApex: 5,
  tunnelBend: 5,
  hairpin: 4,
  chicane: 3,
  kink: 2,
};
const rankOf = (id: SignatureId) => RANKS[id];

/** Arrays to transfer (not copy) when posting from the worker. */
export function transferables(t: TrackData): ArrayBuffer[] {
  const bufs: ArrayBuffer[] = [
    t.px,
    t.py,
    t.pz,
    t.tx,
    t.tz,
    t.curvature,
    t.bank,
    t.wL,
    t.wR,
    t.bL,
    t.bR,
    t.surface,
    t.lineOffset,
    t.lineRadius,
    t.minimap,
  ].map((a) => a.buffer as ArrayBuffer);
  if (t.branches) {
    for (const b of t.branches) {
      bufs.push(
        b.px.buffer as ArrayBuffer,
        b.py.buffer as ArrayBuffer,
        b.pz.buffer as ArrayBuffer,
        b.tx.buffer as ArrayBuffer,
        b.tz.buffer as ArrayBuffer,
        b.bank.buffer as ArrayBuffer,
        b.wL.buffer as ArrayBuffer,
        b.wR.buffer as ArrayBuffer,
        b.bL.buffer as ArrayBuffer,
        b.bR.buffer as ArrayBuffer,
      );
    }
  }
  return bufs;
}
