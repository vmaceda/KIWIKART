/** Run a whole race headless (all karts AI-driven) and summarise. Used by tests and tools/sim-races.ts. */
import { STARTERS, type CharacterId } from '../characters/registry';
import type { LicenceId } from '../config/classes';
import { SIM_DT } from '../core/loop';
import { emptyInput } from '../physics/kartController';
import { generateTrack } from '../track/generator';
import { RaceSim, type SimModule } from './raceSim';
import { ItemsModule } from '../items/itemSystem';
import { TrackFeaturesModule } from './trackFeatures';
import { HazardsModule } from './hazards';

export interface HeadlessResult {
  seedCode: string;
  finished: number;
  times: number[];
  spread: number;
  aiRescues: number;
  stuck: number;
  nan: boolean;
  bestLap: number;
  simSeconds: number;
  events: Record<string, number>;
  /** Items used by id (when items are on). */
  itemsUsed: Record<string, number>;
  hits: number;
}

export function runHeadless(
  seedCode: string,
  licence: LicenceId = 'restricted',
  opts: {
    maxTime?: number;
    modules?: (sim: RaceSim) => SimModule[];
    player?: CharacterId;
    items?: boolean;
  } = {},
): HeadlessResult {
  const { track } = generateTrack(seedCode);
  const player = opts.player ?? 'kiri';
  const rivals = STARTERS.filter((c) => c !== player);
  const sim = new RaceSim({
    track,
    licence,
    player,
    rivals,
    laps: 3,
    pace: 'mild',
    autopilot: true,
    seed: seedCode,
  });
  sim.modules.push(new TrackFeaturesModule(), new HazardsModule(sim));
  const items = opts.items === false ? null : new ItemsModule(sim);
  if (items) sim.modules.push(items);
  if (opts.modules) sim.modules.push(...opts.modules(sim));
  const input = emptyInput();
  const maxTime = opts.maxTime ?? 260;
  let nan = false;
  const events: Record<string, number> = {};
  while (sim.phase !== 'done' && sim.time < maxTime) {
    sim.step(SIM_DT, input);
    for (const e of sim.drainEvents()) {
      const key = e.type === 'custom' ? `custom:${e.name}` : e.type;
      events[key] = (events[key] ?? 0) + 1;
    }
    if (sim.stepCount % 120 === 0)
      for (const k of sim.karts)
        if (!Number.isFinite(k.st.x + k.st.y + k.st.z + k.st.speed + k.st.heading)) nan = true;
  }
  const times = sim.karts.filter((k) => k.finished).map((k) => k.finishTime);
  const laps = sim.karts.flatMap((k) => k.lapTimes);
  return {
    seedCode,
    finished: times.length,
    times,
    spread: times.length ? Math.max(...times) - Math.min(...times) : Infinity,
    aiRescues: sim.karts.reduce((a, k) => a + k.rescues, 0),
    stuck: sim.karts.reduce((a, k) => a + k.stuckEvents, 0),
    nan,
    bestLap: laps.length ? Math.min(...laps) : 0,
    simSeconds: sim.time,
    events,
    itemsUsed: { ...(items?.used ?? {}) },
    hits: sim.karts.reduce((a, k) => a + k.hits, 0),
  };
}
