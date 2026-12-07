/**
 * Items in the sim: chilly-bin rows with a roulette, kiwifruit pickups, held items, and the Phase 4
 * items (Flat White, Pav Splat, Gumboot, Homing Kererū, No. 8 Wire). Everything lives in track space
 * and uses distance checks. Deterministic: randomness comes from the `items` stream only.
 */
import { ITEMS, ODDS, pickItem, type ItemId } from '../config/items';
import { KART } from '../config/kart';
import { Rng } from '../core/rng';
import { boost, placeKart } from '../physics/kartController';
import type { Kart, RaceSim, SimModule } from '../race/raceSim';
import { aiItemDecision } from './aiTactics';
import type {
  BirdObj,
  Bin,
  BootObj,
  CycloneObj,
  JandalObj,
  KartItemState,
  KiwiPickup,
  ParachuteDrop,
  PavObj,
  StampedeObj,
  BubbleObj,
} from './types';

export const ITEM_ORDER = Object.keys(ODDS) as ItemId[];
export const itemIndex = (id: ItemId): number => ITEM_ORDER.indexOf(id);

const TRAILABLE: ReadonlySet<ItemId> = new Set([
  'pavSplat',
  'gumboot',
  'tripleGumboots',
  'jandal',
  'roadworks',
  'dodgyBin',
]);
const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export class ItemsModule implements SimModule {
  readonly bins: Bin[] = [];
  readonly kiwis: KiwiPickup[] = [];
  readonly pavs: PavObj[] = [];
  readonly boots: BootObj[] = [];
  readonly birds: BirdObj[] = [];
  readonly jandals: JandalObj[] = [];
  readonly stampedes: StampedeObj[] = [];
  readonly bubbles: BubbleObj[] = [];
  readonly cyclones: CycloneObj[] = [];
  readonly cones: PavObj[] = [];
  readonly parachutes: ParachuteDrop[] = [];
  readonly per: KartItemState[] = [];
  readonly reflectT: number[] = [];
  readonly magnetT: number[] = [];
  /** Counts of items used, by id (telemetry for tests and tuning). */
  readonly used: Partial<Record<ItemId, number>> = {};
  private rng: Rng;
  private nextId = 1;
  private parachuteTimer = 6;
  private rushT: number[] = [];

  constructor(private sim: RaceSim) {
    this.rng = new Rng(`${sim.opts.seed}|items`);
    const t = sim.track.t;
    for (const f of t.features) {
      if (f.type === 'itemRow')
        for (const lat of f.data) this.bins.push({ s: f.s, lateral: lat, respawnT: 0, dodgy: false });
      if (f.type === 'kiwiLine')
        f.data.forEach((lat, c) =>
          this.kiwis.push({
            s: sim.track.wrap(f.s + Math.round((c * f.lateral) / t.spacing)),
            lateral: lat,
            respawnT: 0,
            scatter: false,
            life: 0,
            dropper: -1,
            noPickT: 0,
          }),
        );
    }
    for (let i = 0; i < sim.karts.length; i++) {
      this.rushT.push(0);
      this.reflectT.push(0);
      this.magnetT.push(0);
      this.per.push({
        pending: null,
        trailing: false,
        prevBtn: false,
        holdT: 0,
        ai: { delay: 1, holdMax: 6 },
      });
    }
  }

  /** Distance in metres between kart k and a track-space point, plus the signed along-track gap (point minus kart). */
  private sep(k: Kart, s: number, lateral: number): { d: number; ds: number } {
    const ds = this.sim.track.delta(k.st.proj.s, s) * this.sim.track.sp;
    const dl = lateral - k.st.proj.lateral;
    return { d: Math.hypot(ds, dl), ds };
  }

  private active(k: Kart): boolean {
    return k.rescueT <= 0 && !k.finished;
  }

  step(sim: RaceSim, dt: number): void {
    if (sim.phase !== 'racing') return;
    for (const k of sim.karts) {
      if (k.shieldT > 0) k.shieldT = Math.max(0, k.shieldT - dt);
      if (this.reflectT[k.index] > 0) this.reflectT[k.index] = Math.max(0, this.reflectT[k.index] - dt);
      if (this.magnetT[k.index] > 0) {
        this.magnetT[k.index] = Math.max(0, this.magnetT[k.index] - dt);
        for (const p of this.kiwis) {
          if (p.respawnT > 0 || (p.dropper === k.index && p.noPickT > 0)) continue;
          const { d } = this.sep(k, p.s, p.lateral);
          if (d < ITEMS.kiwiMagnet.range && d > 0.5) {
            const ds = this.sim.track.delta(p.s, k.st.proj.s);
            p.s = this.sim.track.wrap(p.s + ds * Math.min(1, dt * 6));
            p.lateral += (k.st.proj.lateral - p.lateral) * Math.min(1, dt * 6);
          }
        }
      }
      if (this.rushT[k.index] > 0) {
        this.rushT[k.index] = Math.max(0, this.rushT[k.index] - dt);
        for (const o of sim.karts) {
          if (o === k || !this.active(o)) continue;
          if (this.sep(o, k.st.proj.s, k.st.proj.lateral).d < 2.5) this.hit(o, k.index, 'hokeyPokey');
        }
      }
      this.pickups(k, dt);
      this.roulette(k, dt);
      this.useItems(k, dt);
    }
    this.stepPickups(dt);
    this.stepParachutes(dt);
    this.stepPavs(dt);
    this.stepCones(dt);
    this.stepBoots(dt);
    this.stepBirds(dt);
    this.stepJandals(dt);
    this.stepStampedes(dt);
    this.stepBubbles(dt);
    this.stepCyclones(dt);
  }

  // --- Pickups ---------------------------------------------------------------------------------

  private pickups(k: Kart, _dt: number): void {
    if (!this.active(k)) return;
    // Parachute chilly bins can be caught mid-air or after landing!
    for (let i = this.parachutes.length - 1; i >= 0; i--) {
      const ch = this.parachutes[i];
      const { d } = this.sep(k, ch.s, ch.lateral);
      const groundY = this.sim.track.height(this.sim.track.wrap(Math.floor(ch.s)), 0, ch.lateral);
      if (d <= ITEMS.parachute.radius && Math.abs(k.st.y - (groundY + ch.height)) <= 3.5) {
        this.parachutes.splice(i, 1);
        this.sim.emit({ type: 'custom', name: 'bin', kart: k.index });
        if (k.st.kiwifruit < KART.kiwifruit.max) {
          k.st.kiwifruit = Math.min(KART.kiwifruit.max, k.st.kiwifruit + 2);
          this.sim.emit({ type: 'custom', name: 'kiwi', kart: k.index, data: k.st.kiwifruit });
        }
        if (k.item === null) {
          const got = pickItem(k.place, this.rng.next(), undefined, this.sim.karts.length);
          this.give(k, got);
          this.sim.emit({ type: 'custom', name: 'itemGet', kart: k.index, data: itemIndex(got) });
        }
      }
    }
    if (!k.st.grounded) return;
    for (let bi = this.bins.length - 1; bi >= 0; bi--) {
      const b = this.bins[bi];
      if (b.respawnT > 0) continue;
      if (this.sep(k, b.s, b.lateral).d > ITEMS.bin.radius) continue;
      if (b.dodgy) {
        this.bins.splice(bi, 1);
        this.hit(k, k.index, 'dodgyBin');
        continue;
      }
      b.respawnT = ITEMS.bin.respawn;
      this.sim.emit({ type: 'custom', name: 'bin', kart: k.index });
      if (k.item === null && k.rouletteT <= 0) {
        k.rouletteT = ITEMS.bin.roulette;
        this.per[k.index].pending = pickItem(k.place, this.rng.next(), undefined, this.sim.karts.length);
        this.sim.emit({ type: 'custom', name: 'roulette', kart: k.index });
      }
    }
    for (const p of this.kiwis) {
      if (p.respawnT > 0 || (p.dropper === k.index && p.noPickT > 0)) continue;
      if (this.sep(k, p.s, p.lateral).d > ITEMS.kiwifruit.radius) continue;
      if (p.scatter) p.life = 0;
      p.respawnT = ITEMS.kiwifruit.respawn;
      if (k.st.kiwifruit < KART.kiwifruit.max) k.st.kiwifruit++;
      this.sim.emit({ type: 'custom', name: 'kiwi', kart: k.index, data: k.st.kiwifruit });
    }
  }

  private stepPickups(dt: number): void {
    for (const b of this.bins) if (b.respawnT > 0) b.respawnT -= dt;
    for (let i = this.kiwis.length - 1; i >= 0; i--) {
      const p = this.kiwis[i];
      if (p.noPickT > 0) p.noPickT -= dt;
      if (p.scatter) {
        p.life -= dt;
        if (p.life <= 0) this.kiwis.splice(i, 1);
      } else if (p.respawnT > 0) p.respawnT -= dt;
    }
  }

  private roulette(k: Kart, dt: number): void {
    if (k.rouletteT <= 0) return;
    k.rouletteT -= dt;
    if (k.rouletteT > 0) return;
    k.rouletteT = 0;
    const st = this.per[k.index];
    k.item = st.pending;
    k.itemCount = k.item === 'tripleShot' || k.item === 'tripleGumboots' ? 3 : 1;
    st.pending = null;
    st.holdT = 0;
    st.ai.delay = this.rng.range(...ITEMS.ai.useDelay);
    st.ai.holdMax = this.rng.range(...ITEMS.ai.holdMax);
    if (k.item) this.sim.emit({ type: 'custom', name: 'itemGet', kart: k.index, data: itemIndex(k.item) });
  }

  /** Give a kart an item directly (tests, debug). */
  give(k: Kart, id: ItemId): void {
    k.item = id;
    k.itemCount = id === 'tripleShot' || id === 'tripleGumboots' ? 3 : 1;
    k.rouletteT = 0;
    this.per[k.index].holdT = 0;
  }

  // --- Using items -----------------------------------------------------------------------------

  private useItems(k: Kart, dt: number): void {
    const st = this.per[k.index];
    if (!k.item || k.rouletteT > 0) {
      st.trailing = false;
      st.prevBtn = k.input.item;
      return;
    }
    st.holdT += dt;
    let press: boolean;
    let release: boolean;
    let aim = k.input.aim;
    if (k.ai) {
      const d = aiItemDecision(this.sim, this, k, st);
      press = d.use && !st.trailing;
      release = d.use && st.trailing;
      if (d.trail && !st.trailing && TRAILABLE.has(k.item)) {
        st.trailing = true;
        this.sim.emit({ type: 'custom', name: 'trail', kart: k.index });
      }
      aim = d.aim;
    } else {
      press = k.input.item && !st.prevBtn;
      release = !k.input.item && st.prevBtn;
      st.prevBtn = k.input.item;
    }
    if (!this.active(k) || k.st.spinT > 0) return;
    if (TRAILABLE.has(k.item)) {
      if (press && !st.trailing && !k.ai) {
        st.trailing = true;
        this.sim.emit({ type: 'custom', name: 'trail', kart: k.index });
        return;
      }
      if ((release && st.trailing) || (k.ai && press)) this.fire(k, aim);
      return;
    }
    if (press) this.fire(k, aim);
  }

  /** Use the held item now. aim: -1 back, 0 default, 1 forward. */
  fire(k: Kart, aim: number): void {
    const id = k.item;
    if (!id) return;
    const st = this.per[k.index];
    const tr = this.sim.track;
    const s = k.st.proj.s;
    switch (id) {
      case 'flatWhite':
      case 'tripleShot':
        boost(k.st, ITEMS.flatWhite.boost, 2);
        break;
      case 'no8Wire':
        k.shieldT = ITEMS.no8Wire.shield;
        break;
      case 'hokeyPokey':
        k.shieldT = Math.max(k.shieldT, ITEMS.hokeyPokey.duration);
        this.rushT[k.index] = ITEMS.hokeyPokey.duration;
        boost(k.st, ITEMS.hokeyPokey.duration, 2);
        break;
      case 'roadworks':
        this.cones.push({
          id: this.nextId++,
          s: tr.wrap(s - ITEMS.roadworks.dropBehind / tr.sp),
          lateral: k.st.proj.lateral,
          owner: k.index,
          age: 0,
          airT: 0,
          vs: 0,
        });
        while (this.cones.length > 10) this.cones.shift();
        break;
      case 'dodgyBin':
        this.bins.push({
          s: tr.wrap(s - ITEMS.dodgyBin.dropBehind / tr.sp),
          lateral: k.st.proj.lateral,
          respawnT: 0,
          dodgy: true,
        });
        break;
      case 'jandal':
        this.jandals.push({
          id: this.nextId++,
          s: tr.wrap(s + 2.2 / tr.sp),
          lateral: k.st.proj.lateral,
          owner: k.index,
          age: 0,
          returning: false,
        });
        break;
      case 'sheepStampede': {
        const count = ITEMS.sheepStampede.count;
        for (let c = 0; c < count; c++) {
          const lat = -4.5 + (c / (count - 1)) * 9;
          this.stampedes.push({
            id: this.nextId++,
            s: tr.wrap(s + (3 + c * 1.5) / tr.sp),
            lateral: lat,
            owner: k.index,
            age: 0,
          });
        }
        break;
      }
      case 'megaBubble':
        this.bubbles.push({
          id: this.nextId++,
          s: tr.wrap(s + 3.2 / tr.sp),
          lateral: k.st.proj.lateral,
          yOffset: 0.4,
          vy: 10,
          owner: k.index,
          age: 0,
          hits: [],
        });
        break;
      case 'mirrorBounce':
        this.reflectT[k.index] = ITEMS.mirrorBounce.duration;
        break;
      case 'kiwiMagnet':
        this.magnetT[k.index] = ITEMS.kiwiMagnet.duration;
        break;
      case 'cyclone':
        this.cyclones.push({
          id: this.nextId++,
          s: tr.wrap(s + 3 / tr.sp),
          lateral: k.st.proj.lateral,
          owner: k.index,
          age: 0,
        });
        break;
      case 'warpSwap': {
        const target = this.targetAhead(k);
        if (target && this.active(target) && target.lap === k.lap) {
          const ks = k.st.proj.s;
          const kl = k.st.proj.lateral;
          const kd = k.dist;
          const kcp = k.nextCp;
          const ts = target.st.proj.s;
          const tl = target.st.proj.lateral;
          const td = target.dist;
          const tcp = target.nextCp;
          placeKart(k.st, tr, ts, tl);
          placeKart(target.st, tr, ks, kl);
          k.dist = td;
          k.nextCp = tcp;
          k.prevS = k.st.proj.s;
          target.dist = kd;
          target.nextCp = kcp;
          target.prevS = target.st.proj.s;
          boost(k.st, 0.9, 2);
          this.sim.emit({ type: 'custom', name: 'warpSwap', kart: k.index, data: target.index });
        } else {
          boost(k.st, 1.4, 2);
          this.sim.emit({ type: 'custom', name: 'warpSwap', kart: k.index, data: k.index });
        }
        break;
      }
      case 'bungy':
        boost(k.st, 2.0, 2);
        break;
      case 'jetBoat':
        k.shieldT = Math.max(k.shieldT, 3.5);
        this.rushT[k.index] = Math.max(this.rushT[k.index], 3.5);
        boost(k.st, 3.5, 2);
        break;
      case 'keaRaid': {
        const target = this.targetAhead(k);
        if (target && target.item) {
          const stolen = target.item;
          target.item = null;
          target.itemCount = 0;
          this.per[target.index].trailing = false;
          k.item = stolen;
          k.itemCount = 2; // Keep 1 extra after decrement below
        } else {
          boost(k.st, 1.3, 2);
        }
        break;
      }
      case 'polarBlast':
        for (const o of this.sim.karts) {
          if (o === k || !this.active(o)) continue;
          const gap = o.dist - k.dist;
          if (gap > 0 && gap < 70) this.hit(o, k.index, 'polarBlast');
        }
        break;
      case 'mudBomb': {
        const P = ITEMS.pavSplat;
        this.addPav({
          s,
          lateral: k.st.proj.lateral,
          owner: k.index,
          airT: P.lobTime,
          vs: (P.lobAhead / P.lobTime + Math.max(0, k.st.speed)) / tr.sp,
        });
        break;
      }
      case 'sandflies':
        for (const o of this.sim.karts) {
          if (o === k || !this.active(o)) continue;
          if (this.sep(o, k.st.proj.s, k.st.proj.lateral).d < 12) this.hit(o, k.index, 'sandflies');
        }
        break;
      case 'southernCross': {
        boost(k.st, 2.2, 2);
        const leader = this.sim.karts.find((o) => o.place === 1 && o !== k && this.active(o));
        if (leader) this.hit(leader, k.index, 'southernCross');
        break;
      }
      case 'pavSplat': {
        if (aim > 0) {
          const P = ITEMS.pavSplat;
          this.addPav({
            s,
            lateral: k.st.proj.lateral,
            owner: k.index,
            airT: P.lobTime,
            vs: (P.lobAhead / P.lobTime + Math.max(0, k.st.speed)) / tr.sp,
          });
        } else
          this.addPav({
            s: tr.wrap(s - ITEMS.pavSplat.dropBehind / tr.sp),
            lateral: k.st.proj.lateral,
            owner: k.index,
            airT: 0,
            vs: 0,
          });
        break;
      }
      case 'gumboot':
      case 'tripleGumboots': {
        const dir: 1 | -1 = aim < 0 ? -1 : 1;
        const rel = Math.max(-0.35, Math.min(0.35, wrapAngle(k.st.heading - tr.headingAt(k.st.proj.i))));
        const vLat = dir > 0 ? ITEMS.gumboot.speed * Math.sin(rel) : 0;
        const start = tr.wrap(s + (dir * 2.2) / tr.sp);
        this.boots.push({
          id: this.nextId++,
          s: start,
          lateral: k.st.proj.lateral,
          vLat,
          dir,
          owner: k.index,
          age: 0,
          bounces: 0,
        });
        break;
      }
      case 'kereru': {
        const target = this.targetAhead(k);
        this.birds.push({
          id: this.nextId++,
          s: tr.wrap(s + 2 / tr.sp),
          lateral: k.st.proj.lateral,
          owner: k.index,
          target: target ? target.index : -1,
          age: 0,
        });
        break;
      }
      default:
        break;
    }
    this.used[id] = (this.used[id] ?? 0) + 1;
    this.sim.emit({ type: 'custom', name: 'itemUse', kart: k.index, data: itemIndex(id) });
    k.itemCount--;
    if (k.itemCount <= 0) {
      k.item = null;
      k.itemCount = 0;
    }
    st.trailing = false;
    st.holdT = 0;
  }

  private addPav(p: Omit<PavObj, 'id' | 'age'>): void {
    this.pavs.push({ ...p, id: this.nextId++, age: 0 });
    while (this.pavs.length > ITEMS.pavSplat.max) this.pavs.shift();
  }

  /** The racer one place ahead (or null when leading). */
  targetAhead(k: Kart): Kart | null {
    let best: Kart | null = null;
    for (const o of this.sim.karts) {
      if (o === k || o.finished || o.dist <= k.dist) continue;
      if (!best || o.dist < best.dist) best = o;
    }
    return best;
  }

  // --- Hits ------------------------------------------------------------------------------------

  /** True if a held item blocked a hit arriving from behind (the item is used up). */
  private blockedFromBehind(k: Kart, ds: number): boolean {
    const st = this.per[k.index];
    if (!st.trailing || !k.item || ds > 0 || ds < -ITEMS.trailBlockBehind) return false;
    k.item = null;
    k.itemCount = 0;
    st.trailing = false;
    this.sim.emit({ type: 'custom', name: 'blocked', kart: k.index });
    return true;
  }

  /** Apply an item hit: spin-out, lose kiwifruit (scattered), drop a held item. */
  hit(k: Kart, by: number, cause: string): boolean {
    if (this.reflectT[k.index] > 0 && cause !== 'reflected') {
      this.reflectT[k.index] = 0;
      const attacker =
        by >= 0 && by !== k.index && this.active(this.sim.karts[by])
          ? this.sim.karts[by]
          : this.sim.karts.find((o) => o !== k && this.active(o)) ?? null;
      this.sim.emit({ type: 'custom', name: 'reflected', kart: k.index, data: attacker?.index ?? -1 });
      if (attacker) this.hit(attacker, k.index, 'reflected');
      return false;
    }
    if (!this.sim.spinOut(k, by, cause)) return false;
    const lose = Math.min(KART.kiwifruit.lostOnHit, k.st.kiwifruit);
    k.st.kiwifruit -= lose;
    for (let i = 0; i < lose; i++) {
      const spread = ITEMS.kiwifruit.scatterSpread;
      this.kiwis.push({
        s: this.sim.track.wrap(k.st.proj.s + this.rng.range(-spread, spread * 2) / this.sim.track.sp),
        lateral: k.st.proj.lateral + this.rng.range(-spread, spread),
        respawnT: 0,
        scatter: true,
        life: ITEMS.kiwifruit.scatterLife,
        dropper: k.index,
        noPickT: 1,
      });
    }
    if (lose > 0) this.sim.emit({ type: 'custom', name: 'kiwiLost', kart: k.index, data: lose });
    if (this.per[k.index].trailing) {
      k.item = null;
      k.itemCount = 0;
      this.per[k.index].trailing = false;
    }
    return true;
  }

  private stepPavs(dt: number): void {
    const tr = this.sim.track;
    for (let i = this.pavs.length - 1; i >= 0; i--) {
      const p = this.pavs[i];
      p.age += dt;
      if (p.airT > 0) {
        p.airT -= dt;
        p.s = tr.wrap(p.s + p.vs * dt);
        if (p.airT <= 0) this.sim.emit({ type: 'custom', name: 'pavLand', kart: p.owner });
        continue;
      }
      for (const k of this.sim.karts) {
        if (!this.active(k) || !k.st.grounded) continue;
        if (k.index === p.owner && p.age < 0.6) continue;
        const { d, ds } = this.sep(k, p.s, p.lateral);
        if (d > ITEMS.pavSplat.radius) continue;
        this.pavs.splice(i, 1);
        if (!this.blockedFromBehind(k, ds)) this.hit(k, p.owner, 'pavSplat');
        break;
      }
    }
  }

  private stepBoots(dt: number): void {
    const tr = this.sim.track;
    const G = ITEMS.gumboot;
    for (let i = this.boots.length - 1; i >= 0; i--) {
      const b = this.boots[i];
      b.age += dt;
      b.s = tr.wrap(b.s + (b.dir * G.speed * dt) / tr.sp);
      b.lateral += b.vLat * dt;
      const j = tr.wrap(Math.floor(b.s));
      const wL = tr.t.wL[j] - 0.6;
      const wR = tr.t.wR[j] - 0.6;
      if (b.lateral > wL || b.lateral < -wR) {
        b.lateral = Math.max(-wR, Math.min(wL, b.lateral));
        b.vLat = -(b.vLat || (b.lateral > 0 ? 6 : -6));
        b.bounces++;
        this.sim.emit({ type: 'custom', name: 'bootBounce', kart: b.owner });
      }
      if (b.age > G.life || b.bounces > G.bounces) {
        this.boots.splice(i, 1);
        continue;
      }
      let gone = false;
      for (const k of this.sim.karts) {
        if (!this.active(k)) continue;
        if (k.index === b.owner && b.age < G.armTime) continue;
        const { d, ds } = this.sep(k, b.s, b.lateral);
        if (d > G.radius) continue;
        this.boots.splice(i, 1);
        if (!this.blockedFromBehind(k, ds)) this.hit(k, b.owner, 'gumboot');
        gone = true;
        break;
      }
      if (gone) continue;
      // Boots knock out pavs they run into.
      for (let q = this.pavs.length - 1; q >= 0; q--) {
        const p = this.pavs[q];
        if (p.airT > 0) continue;
        if (Math.abs(tr.delta(b.s, p.s) * tr.sp) < 1.2 && Math.abs(p.lateral - b.lateral) < 1.2) {
          this.pavs.splice(q, 1);
          this.boots.splice(i, 1);
          break;
        }
      }
    }
  }

  private stepBirds(dt: number): void {
    const tr = this.sim.track;
    const K = ITEMS.kereru;
    for (let i = this.birds.length - 1; i >= 0; i--) {
      const b = this.birds[i];
      b.age += dt;
      let t = b.target >= 0 ? this.sim.karts[b.target] : null;
      if (t && (t.finished || t.rescueT > 0)) {
        const owner = this.sim.karts[b.owner];
        t = this.targetAheadOf(t, owner);
        b.target = t ? t.index : -1;
      }
      if (b.age > K.life) {
        this.birds.splice(i, 1);
        continue;
      }
      b.s = tr.wrap(b.s + (K.speed * dt) / tr.sp);
      if (t) {
        const gap = tr.delta(b.s, t.st.proj.s) * tr.sp;
        // Ease toward the target's lateral position, harder as it closes in.
        const pull = 1 - Math.exp(-K.turn * dt * (gap < 25 ? 2 : 1));
        b.lateral += (t.st.proj.lateral - b.lateral) * pull;
        if (gap < 0) b.s = tr.wrap(t.st.proj.s); // never overshoot the target
        if (gap < 1.5 && Math.abs(t.st.proj.lateral - b.lateral) < K.radius) {
          this.birds.splice(i, 1);
          if (!this.blockedFromBehind(t, -0.1)) this.hit(t, b.owner, 'kereru');
        }
      } else {
        const j = tr.wrap(Math.floor(b.s));
        b.lateral *= 1 - Math.min(1, dt);
        if (Math.abs(b.lateral) > tr.t.wL[j] + 4) this.birds.splice(i, 1);
      }
    }
  }

  private targetAheadOf(t: Kart, owner: Kart): Kart | null {
    let best: Kart | null = null;
    for (const o of this.sim.karts) {
      if (o === owner || o.finished || o.rescueT > 0 || o.dist <= owner.dist) continue;
      if (!best || Math.abs(o.dist - t.dist) < Math.abs(best.dist - t.dist)) best = o;
    }
    return best;
  }

  /** True while a homing item is chasing this kart within warning range. */
  incoming(k: Kart): boolean {
    for (const b of this.birds) {
      if (b.target !== k.index) continue;
      const gap = this.sim.track.delta(b.s, k.st.proj.s) * this.sim.track.sp;
      if (gap > 0 && gap < ITEMS.warnRange) return true;
    }
    return false;
  }

  isTrailing(k: Kart): boolean {
    return this.per[k.index].trailing;
  }

  private stepParachutes(dt: number): void {
    const P = ITEMS.parachute;
    this.parachuteTimer -= dt;
    if (this.parachuteTimer <= 0 && this.parachutes.length < 3) {
      this.parachuteTimer = P.interval;
      const leader = this.sim.karts.reduce((a, b) => (b.dist > a.dist ? b : a), this.sim.karts[0]);
      const dropS = this.sim.track.wrap(leader.st.proj.s + this.rng.range(45, 95) / this.sim.track.sp);
      this.parachutes.push({
        id: this.nextId++,
        s: dropS,
        lateral: this.rng.range(-4, 4),
        height: P.dropHeight,
        life: P.life,
        phase: this.rng.range(0, Math.PI * 2),
      });
    }
    for (let i = this.parachutes.length - 1; i >= 0; i--) {
      const ch = this.parachutes[i];
      ch.height = Math.max(0, ch.height - P.fallSpeed * dt);
      ch.life -= dt;
      if (ch.life <= 0) this.parachutes.splice(i, 1);
    }
  }

  private stepCones(dt: number): void {
    for (let i = this.cones.length - 1; i >= 0; i--) {
      const p = this.cones[i];
      p.age += dt;
      for (const k of this.sim.karts) {
        if (!this.active(k) || !k.st.grounded) continue;
        if (k.index === p.owner && p.age < 0.6) continue;
        const { d, ds } = this.sep(k, p.s, p.lateral);
        if (d > ITEMS.roadworks.radius) continue;
        this.cones.splice(i, 1);
        if (!this.blockedFromBehind(k, ds)) this.hit(k, p.owner, 'roadworks');
        break;
      }
    }
  }

  private stepJandals(dt: number): void {
    const tr = this.sim.track;
    const J = ITEMS.jandal;
    for (let i = this.jandals.length - 1; i >= 0; i--) {
      const j = this.jandals[i];
      j.age += dt;
      if (j.age > J.returnAt) j.returning = true;
      const dir = j.returning ? -1 : 1;
      j.s = tr.wrap(j.s + (dir * J.speed * dt) / tr.sp);
      if (j.returning) {
        const owner = this.sim.karts[j.owner];
        j.lateral += (owner.st.proj.lateral - j.lateral) * Math.min(1, dt * 4);
      }
      if (j.age > J.life) {
        this.jandals.splice(i, 1);
        continue;
      }
      for (const k of this.sim.karts) {
        if (!this.active(k) || k.index === j.owner) continue;
        const { d, ds } = this.sep(k, j.s, j.lateral);
        if (d > J.radius) continue;
        this.jandals.splice(i, 1);
        if (!this.blockedFromBehind(k, ds)) this.hit(k, j.owner, 'jandal');
        break;
      }
    }
  }

  private stepStampedes(dt: number): void {
    const tr = this.sim.track;
    const S = ITEMS.sheepStampede;
    for (let i = this.stampedes.length - 1; i >= 0; i--) {
      const sh = this.stampedes[i];
      sh.age += dt;
      sh.s = tr.wrap(sh.s + (S.speed * dt) / tr.sp);
      if (sh.age > S.life) {
        this.stampedes.splice(i, 1);
        continue;
      }
      for (const k of this.sim.karts) {
        if (!this.active(k) || !k.st.grounded || k.index === sh.owner) continue;
        const { d, ds } = this.sep(k, sh.s, sh.lateral);
        if (d > S.radius) continue;
        this.stampedes.splice(i, 1);
        if (!this.blockedFromBehind(k, ds)) this.hit(k, sh.owner, 'sheepStampede');
        break;
      }
    }
  }

  private stepBubbles(dt: number): void {
    const tr = this.sim.track;
    const B = ITEMS.megaBubble;
    for (let i = this.bubbles.length - 1; i >= 0; i--) {
      const b = this.bubbles[i];
      b.age += dt;
      b.s = tr.wrap(b.s + (B.speed * dt) / tr.sp);
      b.lateral *= 1 - Math.min(1, dt * 1.5);
      b.vy -= 26 * dt;
      b.yOffset += b.vy * dt;
      if (b.yOffset <= 0) {
        b.yOffset = 0;
        b.vy = 10.5;
      }
      if (b.age > B.life) {
        this.bubbles.splice(i, 1);
        continue;
      }
      if (b.yOffset > 3.2) continue;
      for (const k of this.sim.karts) {
        if (!this.active(k) || k.index === b.owner || b.hits.includes(k.index)) continue;
        const { d, ds } = this.sep(k, b.s, b.lateral);
        if (d > B.radius) continue;
        b.hits.push(k.index);
        if (!this.blockedFromBehind(k, ds)) {
          if (this.reflectT[k.index] > 0) {
            this.reflectT[k.index] = 0;
            const attacker =
              b.owner >= 0 && b.owner !== k.index && this.active(this.sim.karts[b.owner])
                ? this.sim.karts[b.owner]
                : null;
            this.sim.emit({ type: 'custom', name: 'reflected', kart: k.index, data: attacker?.index ?? -1 });
            if (attacker) {
              attacker.st.flattenT = B.flattenTime + B.pumpTime;
              attacker.st.boostT = 0;
              attacker.hits++;
              this.sim.emit({ type: 'custom', name: 'bubbleFlatten', kart: attacker.index, data: k.index });
            }
          } else if (k.shieldT > 0) {
            k.shieldT = 0;
            this.sim.emit({ type: 'custom', name: 'blocked', kart: k.index });
          } else {
            k.st.flattenT = B.flattenTime + B.pumpTime;
            k.st.boostT = 0;
            k.hits++;
            this.sim.emit({ type: 'custom', name: 'bubbleFlatten', kart: k.index, data: b.owner });
          }
        }
      }
    }
  }

  private stepCyclones(dt: number): void {
    const tr = this.sim.track;
    const C = ITEMS.cyclone;
    for (let i = this.cyclones.length - 1; i >= 0; i--) {
      const c = this.cyclones[i];
      c.age += dt;
      c.s = tr.wrap(c.s + (C.speed * dt) / tr.sp);
      c.lateral = Math.sin(c.age * 4) * 3.5;
      if (c.age > C.life) {
        this.cyclones.splice(i, 1);
        continue;
      }
      for (const k of this.sim.karts) {
        if (!this.active(k) || k.index === c.owner) continue;
        const { d, ds } = this.sep(k, c.s, c.lateral);
        if (d > C.radius) continue;
        this.cyclones.splice(i, 1);
        if (!this.blockedFromBehind(k, ds)) this.hit(k, c.owner, 'cyclone');
        break;
      }
    }
  }
}
