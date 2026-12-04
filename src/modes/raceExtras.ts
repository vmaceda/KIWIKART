/**
 * Optional race systems with their visuals: track features (pads, cattle stops), and later items and
 * hazards. Keeps RaceSession small.
 */
import type * as THREE from 'three';
import type { KartInput } from '../physics/kartController';
import type { Kart, RaceEvent, RaceSim } from '../race/raceSim';
import { TrackFeaturesModule } from '../race/trackFeatures';
import type { SessionContext } from './raceSession';

export interface RaceExtras {
  step(dt: number, input: KartInput): void;
  onEvent(e: RaceEvent): void;
  render(alpha: number, dt: number): void;
  lookBack(k: Kart): boolean;
  incomingWarning(): boolean;
  dispose(): void;
}

export function attachRaceExtras(sim: RaceSim, _root: THREE.Group, ctx: SessionContext): RaceExtras {
  sim.modules.push(new TrackFeaturesModule());
  const pi = sim.player.index;
  return {
    step() {},
    onEvent(e) {
      if (e.type !== 'custom' || e.kart !== pi) return;
      if (e.name === 'pad') ctx.audio.turbo(1);
      if (e.name === 'cattleStop') {
        ctx.audio.play('rattle');
        ctx.hud.captionText('Cattle stop rattle', 1.2);
      }
    },
    render() {},
    lookBack: () => false,
    incomingWarning: () => false,
    dispose() {},
  };
}
