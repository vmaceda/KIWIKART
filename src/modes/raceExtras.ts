/**
 * Optional race systems with their visuals and sounds: track features (pads, cattle stops) and items.
 * Keeps RaceSession small.
 */
import * as THREE from 'three';
import { ITEM_NAMES } from '../config/items';
import { uiRandom } from '../core/rng';
import { ITEM_ORDER, ItemsModule } from '../items/itemSystem';
import { ENABLED_ITEMS } from '../config/items';
import type { KartInput } from '../physics/kartController';
import type { Kart, RaceEvent, RaceSim } from '../race/raceSim';
import { TrackFeaturesModule } from '../race/trackFeatures';
import { HazardsModule } from '../race/hazards';
import { HazardViews } from '../render/hazardViews';
import type { Effects } from '../render/effects';
import { ItemViews } from '../render/itemViews';
import { drawItemBox } from '../ui/hud/itemIcons';
import type { SessionContext } from './raceSession';

export interface RaceExtras {
  step(dt: number, input: KartInput): void;
  onEvent(e: RaceEvent): void;
  render(alpha: number, dt: number): void;
  lookBack(k: Kart): boolean;
  incomingWarning(): boolean;
  readonly items: ItemsModule;
  dispose(): void;
}

const HIT_LINES: Record<string, string> = {
  pavSplat: 'Splat! Pav everywhere',
  gumboot: 'Gumbooted!',
  kereru: 'Kererū dive!',
};

export function attachRaceExtras(
  sim: RaceSim,
  root: THREE.Group,
  ctx: SessionContext,
  vis: { effects: Effects; kartPos: (i: number) => THREE.Vector3 },
): RaceExtras {
  const hazards = new HazardsModule(sim);
  sim.modules.push(new TrackFeaturesModule(), hazards);
  const items = new ItemsModule(sim);
  sim.modules.push(items);
  const views = new ItemViews(sim, items);
  root.add(views.group);
  const hzViews = new HazardViews(sim, hazards);
  root.add(hzViews.group);
  const pi = sim.player.index;
  const player = sim.player;
  const box = ctx.hud.itemBox;
  let shownKey = '';
  let rouletteTick = 0;
  let rouletteShow = 0;
  let flash = 0;
  let warnWas = false;

  const drawBox = (dt: number) => {
    if (player.rouletteT > 0) {
      rouletteTick -= dt;
      if (rouletteTick <= 0) {
        rouletteTick = 0.08;
        rouletteShow =
          (rouletteShow + 1 + Math.floor(uiRandom() * (ENABLED_ITEMS.length - 1))) % ENABLED_ITEMS.length;
        drawItemBox(box, ENABLED_ITEMS[rouletteShow]);
        shownKey = '';
        ctx.audio.play('roulette');
      }
      return;
    }
    if (flash > 0) flash -= dt;
    const trailing = items.isTrailing(player);
    const key = `${player.item}|${player.itemCount}|${trailing}|${flash > 0 ? Math.ceil(flash * 10) : 0}`;
    if (key === shownKey) return;
    shownKey = key;
    drawItemBox(box, player.item, { trailing, flash, count: player.itemCount });
  };
  drawItemBox(box, null);

  return {
    items,
    step() {},
    onEvent(e) {
      if (e.type === 'spin') {
        const p = vis.kartPos(e.kart);
        for (let i = 0; i < 6; i++)
          vis.effects.emit(p, e.cause === 'pavSplat' ? '#fff6e6' : '#ffd23f', {
            speed: 3,
            up: 3,
            life: 0.6,
            size: 0.35,
            gravity: 6,
          });
        if (e.kart === pi) {
          ctx.audio.play('spin');
          ctx.hud.say(HIT_LINES[e.cause] ?? 'Aue!', 1.2);
        } else if (e.by === pi) ctx.hud.say('Got em!', 0.9);
        if (e.cause === 'pavSplat') ctx.audio.play('splat');
        return;
      }
      if (e.type !== 'custom') return;
      const mine = e.kart === pi;
      switch (e.name) {
        case 'pad':
          if (mine) ctx.audio.turbo(1);
          break;
        case 'draft':
          if (mine) {
            ctx.audio.turbo(1);
            ctx.hud.say('Slipstream!');
          }
          break;
        case 'cattleStop':
          if (mine) {
            ctx.audio.play('rattle');
            ctx.hud.captionText('Cattle stop rattle', 1.2);
          }
          break;
        case 'kiwi':
          if (mine) ctx.audio.play('pickup');
          vis.effects.emit(vis.kartPos(e.kart), '#7fbf3f', { speed: 2, up: 2, life: 0.4, size: 0.3 });
          break;
        case 'kiwiLost':
          if (mine) ctx.hud.captionText(`Dropped ${e.data} kiwifruit`, 1.2);
          break;
        case 'bin':
          vis.effects.emit(vis.kartPos(e.kart), '#2f7fd8', { speed: 3, up: 2, life: 0.4, size: 0.4 });
          break;
        case 'itemGet':
          if (mine) {
            ctx.audio.play('itemGot');
            flash = 0.3;
            const id = ITEM_ORDER[e.data ?? 0];
            ctx.hud.captionText(ITEM_NAMES[id], 1.2);
          }
          break;
        case 'itemUse': {
          const id = ITEM_ORDER[e.data ?? 0];
          const p = vis.kartPos(e.kart);
          if (id === 'flatWhite') for (let i = 0; i < 8; i++) vis.effects.puff(p, '#f4f1e6', 0.7);
          if (id === 'no8Wire') {
            for (let i = 0; i < 8; i++)
              vis.effects.emit(p, '#b9c2c9', { speed: 3, up: 1, life: 0.4, size: 0.25 });
            if (mine) ctx.audio.play('shield');
          }
          if (id === 'mudBomb') for (let i = 0; i < 8; i++) vis.effects.emit(p, '#6d4c41', { speed: 4, up: 3, life: 0.5, size: 0.35 });
          if (id === 'southernCross') {
            for (let i = 0; i < 12; i++) vis.effects.emit(p, '#ffd54f', { speed: 6, up: 5, life: 0.6, size: 0.4 });
            if (mine) ctx.hud.say('Southern Cross!', 1.1);
          }
          if (id === 'polarBlast') {
            for (let i = 0; i < 12; i++) vis.effects.emit(p, '#80f3ff', { speed: 7, up: 2, life: 0.55, size: 0.42 });
            if (mine) ctx.hud.say('Polar Blast!', 1.1);
          }
          if (id === 'sandflies') for (let i = 0; i < 10; i++) vis.effects.emit(p, '#263238', { speed: 4, up: 3, life: 0.55, size: 0.24 });
          if (id === 'keaRaid') for (let i = 0; i < 8; i++) vis.effects.emit(p, '#43a047', { speed: 5, up: 4, life: 0.5, size: 0.32 });
          if (id === 'hokeyPokey') for (let i = 0; i < 10; i++) vis.effects.emit(p, '#ffb300', { speed: 4, up: 3, life: 0.5, size: 0.32 });
          if (id === 'jetBoat') for (let i = 0; i < 10; i++) vis.effects.emit(p, '#38bdf8', { speed: 5, up: 2, life: 0.45, size: 0.36 });
          if (mine && (id === 'gumboot' || id === 'pavSplat' || id === 'mudBomb')) ctx.audio.play('throw');
          if (id === 'kereru') {
            ctx.audio.play('coo');
            if (mine) ctx.hud.captionText('Kererū away', 1.2);
          }
          if (mine && id === 'flatWhite') ctx.audio.turbo(2);
          break;
        }
        case 'shieldPop':
        case 'blocked':
          vis.effects.emit(vis.kartPos(e.kart), '#ffffff', { speed: 4, up: 2, life: 0.4, size: 0.3 });
          if (mine) {
            ctx.audio.play('shieldPop');
            ctx.hud.say('Blocked!', 0.9);
          }
          break;
        case 'bootBounce':
          break;
        case 'bubbleFlatten':
          vis.effects.emit(vis.kartPos(e.kart), '#7dd3fc', { speed: 5, up: 3, life: 0.6, size: 0.45 });
          if (mine || e.data === pi) ctx.audio.play('bubbleFlatten');
          if (mine) ctx.hud.say('Squashed by a Bubble!', 1.4);
          break;
        case 'reflected':
          vis.effects.emit(vis.kartPos(e.kart), '#f472b6', { speed: 6, up: 3, life: 0.6, size: 0.45 });
          if (mine || e.data === pi) ctx.audio.play('reflect');
          if (mine) ctx.hud.say('Bounced Back!', 1.3);
          break;
        case 'warpSwap':
          vis.effects.emit(vis.kartPos(e.kart), '#a78bfa', { speed: 6, up: 4, life: 0.6, size: 0.45 });
          if (mine || e.data === pi) ctx.audio.play('warp');
          if (mine) ctx.hud.say('Warp Swap!', 1.3);
          break;
        case 'sheepCross': {
          // Only worth hearing if the player is coming up to it.
          const ahead = sim.track.delta(player.st.proj.s, e.data ?? 0) * sim.track.sp;
          if (ahead > -10 && ahead < 160) {
            ctx.audio.play('baa');
            ctx.audio.play('bark');
            ctx.hud.captionText('Sheep crossing: baa, and a huntaway barking', 1.8);
          }
          break;
        }
        case 'sheepBump':
          if (mine) {
            ctx.audio.play('baa');
            ctx.hud.say('Mind the sheep!', 1);
          }
          break;
        case 'tractorBump':
          if (mine) {
            ctx.audio.thud(4);
            ctx.hud.captionText('Tractor bump', 1);
          }
          break;
      }
    },
    render(_alpha, dt) {
      views.render(dt, vis.kartPos);
      hzViews.render(dt);
      drawBox(dt);
      const warn = items.incoming(player);
      if (warn && !warnWas) {
        ctx.audio.play('alarm');
        ctx.hud.captionText('Kererū incoming!', 1.5);
      }
      warnWas = warn;
    },
    lookBack: () => false,
    incomingWarning: () => items.incoming(player),
    dispose() {
      views.dispose();
      hzViews.dispose();
    },
  };
}
