/**
 * AI item tactics. Simple, readable rules per item, with per-kart random delays (rolled from the
 * items stream when the item arrives) so rivals do not all fire on the same frame.
 */
import { ITEMS } from '../config/items';
import type { Kart, RaceSim } from '../race/raceSim';
import type { ItemsModule } from './itemSystem';
import type { KartItemState } from './types';

export interface AiItemDecision {
  use: boolean;
  trail: boolean;
  aim: number;
}

/** True if the road over the next `metres` is gentle enough for a boost. */
function straightAhead(sim: RaceSim, k: Kart, metres: number): boolean {
  const tr = sim.track;
  for (let d = 0; d < metres; d += 4) {
    const i = tr.wrap(Math.floor(k.st.proj.s + d / tr.sp));
    if (Math.abs(tr.t.curvature[i]) > 1 / 70) return false;
  }
  return true;
}

/** Nearest kart in a window ahead (positive) or behind (negative) along the track, with lateral gap. */
function nearest(
  sim: RaceSim,
  k: Kart,
  ahead: boolean,
  range: number,
): { kart: Kart; gap: number; dl: number } | null {
  let best: { kart: Kart; gap: number; dl: number } | null = null;
  for (const o of sim.karts) {
    if (o === k || o.finished || o.rescueT > 0) continue;
    const gap = o.dist - k.dist;
    if (ahead ? gap <= 0 || gap > range : gap >= 0 || gap < -range) continue;
    if (!best || Math.abs(gap) < Math.abs(best.gap))
      best = { kart: o, gap, dl: o.st.proj.lateral - k.st.proj.lateral };
  }
  return best;
}

export function aiItemDecision(sim: RaceSim, items: ItemsModule, k: Kart, st: KartItemState): AiItemDecision {
  const none = { use: false, trail: false, aim: 0 };
  if (!k.item || st.holdT < st.ai.delay) return none;
  const A = ITEMS.ai;
  const threatened = items.incoming(k);
  switch (k.item) {
    case 'flatWhite':
    case 'tripleShot':
    case 'hokeyPokey':
    case 'bungy':
    case 'jetBoat':
    case 'southernCross':
      return { use: straightAhead(sim, k, 50) || st.holdT > st.ai.holdMax, trail: false, aim: 0 };
    case 'sheepStampede':
    case 'megaBubble':
    case 'cyclone':
    case 'keaRaid':
    case 'polarBlast':
    case 'mudBomb':
    case 'sandflies':
      return { use: k.place > 1 || st.holdT > st.ai.holdMax * 1.4, trail: false, aim: 0 };
    case 'no8Wire':
    case 'mirrorBounce':
      return { use: threatened || st.holdT > st.ai.holdMax * 0.5, trail: false, aim: 0 };
    case 'kiwiMagnet':
      return { use: true, trail: false, aim: 0 };
    case 'kereru':
    case 'warpSwap':
      return { use: k.place > 1 || st.holdT > st.ai.holdMax * 2, trail: false, aim: 0 };
    case 'pavSplat':
    case 'roadworks':
    case 'dodgyBin': {
      const behind = nearest(sim, k, false, A.dropWhenBehind);
      if (behind && Math.abs(behind.dl) < 3) return { use: true, trail: true, aim: -1 };
      const ahead = nearest(sim, k, true, ITEMS.pavSplat.lobAhead + 6);
      if (ahead && ahead.gap > ITEMS.pavSplat.lobAhead - 6 && Math.abs(ahead.dl) < 2.5)
        return { use: true, trail: true, aim: 1 };
      // Keep it trailing as a shield while a homing bird is coming, otherwise drop it eventually.
      return { use: !threatened && st.holdT > st.ai.holdMax, trail: true, aim: -1 };
    }
    case 'gumboot':
    case 'tripleGumboots':
    case 'jandal': {
      const ahead = nearest(sim, k, true, A.gumbootAimRange);
      if (ahead && Math.abs(ahead.dl) < A.gumbootAimLateral && straightAhead(sim, k, Math.min(30, ahead.gap)))
        return { use: true, trail: true, aim: 1 };
      const behind = nearest(sim, k, false, 14);
      if (behind && Math.abs(behind.dl) < 2 && !threatened) return { use: true, trail: true, aim: -1 };
      return { use: !threatened && st.holdT > st.ai.holdMax * 1.5, trail: true, aim: 1 };
    }
    default:
      return { use: st.holdT > st.ai.holdMax, trail: false, aim: 0 };
  }
}
