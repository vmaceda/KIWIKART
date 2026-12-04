/** Static track features in the sim: boost pads and cattle stops. */
import { KART } from '../config/kart';
import { boost } from '../physics/kartController';
import type { RaceSim, SimModule } from './raceSim';

export class TrackFeaturesModule implements SimModule {
  private lastPad = new Map<number, number>();
  private lastCattle = new Map<number, number>();

  step(sim: RaceSim, _dt: number): void {
    const tr = sim.track;
    for (const f of tr.t.features) {
      if (f.type !== 'boostPad' && f.type !== 'cattleStop') continue;
      for (const k of sim.karts) {
        if (k.rescueT > 0 || !k.st.grounded) continue;
        const ds = tr.delta(f.s, k.st.proj.s);
        if (ds < 0 || ds > (f.type === 'boostPad' ? f.len / tr.sp : 4)) continue;
        if (f.type === 'boostPad') {
          if (Math.abs(k.st.proj.lateral - f.lateral) > 1.9) continue;
          if (this.lastPad.get(k.index) === f.s) continue;
          this.lastPad.set(k.index, f.s);
          boost(k.st, KART.boost.padTime);
          sim.emit({ type: 'custom', name: 'pad', kart: k.index });
        } else {
          if (this.lastCattle.get(k.index) === f.s) continue;
          this.lastCattle.set(k.index, f.s);
          sim.emit({ type: 'custom', name: 'cattleStop', kart: k.index });
        }
      }
    }
    // Forget pads once a kart is well past them so the next lap counts.
    for (const k of sim.karts) {
      const p = this.lastPad.get(k.index);
      if (p !== undefined && Math.abs(tr.delta(p, k.st.proj.s)) > 40) this.lastPad.delete(k.index);
      const c = this.lastCattle.get(k.index);
      if (c !== undefined && Math.abs(tr.delta(c, k.st.proj.s)) > 40) this.lastCattle.delete(k.index);
    }
  }
}
