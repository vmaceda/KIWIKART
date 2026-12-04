/**
 * Farm Country hazards in the sim: sheep crossings (soft, slow you down) and a slow tractor that drives
 * a stretch of road in the left lane. Positions are pure functions of race time, so they are
 * deterministic and need no saved state. Cattle stops and boost pads live in trackFeatures.ts.
 */
import { HAZARDS } from '../config/hazards';
import type { Feature } from '../track/types';
import type { Kart, RaceSim, SimModule } from './raceSim';

export interface SheepPos {
  s: number;
  lateral: number;
  facing: 1 | -1;
  walking: boolean;
}

export interface TractorPos {
  s: number;
  lateral: number;
  onRoad: boolean;
  /** 0..1 progress of the pull-in / pull-out to the paddock gate (for visuals). */
  gate: number;
}

export class HazardsModule implements SimModule {
  readonly crossings: Feature[];
  readonly tractors: { f: Feature; route: number; speed: number }[] = [];
  private lastHit = new Map<string, number>();
  private wasActive: boolean[] = [];

  constructor(private sim: RaceSim) {
    const t = sim.track.t;
    this.crossings = t.features.filter((f) => f.type === 'sheepCrossing');
    const blockers = t.features.filter(
      (f) =>
        f.type === 'jump' || f.type === 'oneLaneBridge' || f.type === 'sheepCrossing' || f.type === 'bridge',
    );
    for (const f of t.features) {
      if (f.type !== 'tractor') continue;
      let route: number = HAZARDS.tractor.route;
      for (const b of blockers) {
        const ahead =
          sim.track.delta(f.s, b.s - (b.type === 'oneLaneBridge' ? b.len / 2 + 20 : 0)) * t.spacing;
        if (ahead > 0) route = Math.min(route, ahead - HAZARDS.tractor.clearBefore);
      }
      // Never drive through the start line.
      const toStart = sim.track.delta(f.s, 0) * t.spacing;
      if (toStart > 0) route = Math.min(route, toStart - 40);
      if (route > 40) this.tractors.push({ f, route, speed: f.data[0] ?? 7 });
    }
    this.wasActive = this.crossings.map(() => false);
  }

  /** Sheep positions for a crossing at race time t. Empty when the flock is off the road. */
  sheep(f: Feature, t: number): SheepPos[] {
    const [cycle, cross, phase] = f.data;
    const u = (((t + phase) % cycle) + cycle) % cycle;
    if (u > cross) return [];
    const H = HAZARDS.sheep;
    const i = this.sim.track.wrap(f.s);
    const from = -(this.sim.track.t.wR[i] + H.margin);
    const to = this.sim.track.t.wL[i] + H.margin;
    // Alternate direction each cycle.
    const dir: 1 | -1 = Math.floor((t + phase) / cycle) % 2 === 0 ? 1 : -1;
    const out: SheepPos[] = [];
    for (let j = 0; j < H.count; j++) {
      const stagger = j * 0.14;
      const p = Math.min(1, Math.max(0, (u - stagger) / (cross - H.count * 0.14)));
      const lat = dir > 0 ? from + (to - from) * p : to + (from - to) * p;
      out.push({
        s: this.sim.track.wrap(f.s + ((j % 3) - 1) * H.spacing + (j > 2 ? 1 : 0)),
        lateral: lat + ((j * 0.7) % 1) - 0.5,
        facing: dir,
        walking: p > 0 && p < 1,
      });
    }
    return out;
  }

  /** True while a crossing is on the road (or about to be, within `lead` seconds). */
  crossingActive(f: Feature, t: number, lead = 0): boolean {
    const [cycle, cross, phase] = f.data;
    const u = (((t + phase + lead) % cycle) + cycle) % cycle;
    return u <= cross;
  }

  tractor(i: number, t: number): TractorPos {
    const tr = this.tractors[i];
    const drive = tr.route / tr.speed;
    const period = drive + HAZARDS.tractor.pause;
    const u = ((t % period) + period) % period;
    const onRoad = u < drive;
    const d = onRoad ? u * tr.speed : tr.route;
    const gate = onRoad ? Math.min(1, u / 1.5, (drive - u) / 1.5) : 0;
    return { s: this.sim.track.wrap(tr.f.s + d / this.sim.track.sp), lateral: tr.f.lateral, onRoad, gate };
  }

  step(sim: RaceSim, _dt: number): void {
    const t = sim.time;
    sim.obstacles.length = 0;
    this.crossings.forEach((f, ci) => {
      const active = this.crossingActive(f, t);
      if (active && !this.wasActive[ci])
        sim.emit({ type: 'custom', name: 'sheepCross', kart: -1, data: f.s });
      this.wasActive[ci] = active;
      const flock = this.sheep(f, t);
      for (const sh of flock) {
        sim.obstacles.push({ s: sh.s, lateral: sh.lateral, speed: 0 });
        for (const k of sim.karts) this.touch(k, sh.s, sh.lateral, HAZARDS.sheep.radius, 0, `sheep${ci}`);
      }
    });
    this.tractors.forEach((_, ti) => {
      const p = this.tractor(ti, t);
      if (!p.onRoad) return;
      sim.obstacles.push({ s: p.s, lateral: p.lateral, speed: this.tractors[ti].speed });
      for (const k of sim.karts) this.touchTractor(k, p, this.tractors[ti].speed, ti);
    });
  }

  private touch(k: Kart, s: number, lateral: number, r: number, _speed: number, key: string): void {
    if (k.rescueT > 0 || !k.st.grounded) return;
    const tr = this.sim.track;
    const ds = tr.delta(k.st.proj.s, s) * tr.sp;
    const dl = lateral - k.st.proj.lateral;
    if (Math.hypot(ds, dl) > r) return;
    const id = `${key}|${k.index}`;
    const last = this.lastHit.get(id) ?? -99;
    if (this.sim.time - last < HAZARDS.sheep.cooldown) return;
    this.lastHit.set(id, this.sim.time);
    k.st.speed *= HAZARDS.sheep.slow;
    this.knockSideways(k, dl > 0 ? -1 : 1, HAZARDS.sheep.knock);
    this.sim.emit({ type: 'custom', name: 'sheepBump', kart: k.index });
  }

  private touchTractor(k: Kart, p: TractorPos, speed: number, ti: number): void {
    if (k.rescueT > 0) return;
    const tr = this.sim.track;
    const T = HAZARDS.tractor;
    const ds = tr.delta(k.st.proj.s, p.s) * tr.sp; // + when tractor is ahead
    const dl = p.lateral - k.st.proj.lateral;
    if (Math.abs(ds) > T.halfLength + 1 || Math.abs(dl) > T.halfWidth + 0.9) return;
    // Push the kart out along the shallower axis.
    const id = `tractor${ti}|${k.index}`;
    const last = this.lastHit.get(id) ?? -99;
    if (Math.abs(dl) > T.halfWidth + 0.3) {
      this.knockSideways(k, dl > 0 ? -1 : 1, T.knock);
    } else if (ds > 0) {
      // Ran into the back of it: drop to tractor speed and bounce back a touch.
      k.st.speed = Math.min(k.st.speed, speed - 2);
    } else {
      k.st.speed = Math.max(k.st.speed, speed + 2);
    }
    if (this.sim.time - last > 0.6) {
      this.lastHit.set(id, this.sim.time);
      this.sim.emit({ type: 'custom', name: 'tractorBump', kart: k.index });
    }
  }

  /** Knock a kart towards its left (+1) or right (-1) in world space. */
  private knockSideways(k: Kart, side: 1 | -1, v: number): void {
    const i = k.st.proj.i;
    const t = this.sim.track.t;
    // Left normal = (tz, -tx).
    k.st.knockX += t.tz[i] * side * v;
    k.st.knockZ += -t.tx[i] * side * v;
  }
}
