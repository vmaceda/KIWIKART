/**
 * Live 3D Podium celebration scene shown during post-race stats & Podium_Drift.mp3.
 */
import * as THREE from 'three';
import { BIOMES } from '../biomes/registry';
import type { CharacterId } from '../characters/registry';
import { uiRandom } from '../core/rng';
import { makeKartState } from '../physics/kartController';
import { Effects } from './effects';
import { KartView } from './kartView';
import { MeshKit } from './meshKit';
import type { SceneBundle } from './scene';
import { toonVC } from './toonMaterials';

export interface PodiumScene {
  dispose(): void;
}

const CONFETTI = ['#ff3b3b', '#ffd23f', '#7ed957', '#00e5ff', '#ff6ec7', '#ffffff'];

export function buildPodiumScene(
  gfx: SceneBundle,
  standings: { character: CharacterId; place: number }[],
): PodiumScene {
  gfx.setPalette(BIOMES.farm.palette);
  const group = new THREE.Group();

  const k = new MeshKit();
  k.add(new THREE.CircleGeometry(45, 48).rotateX(-Math.PI / 2), BIOMES.farm.palette.ground);
  k.add(new THREE.CircleGeometry(10, 32).rotateX(-Math.PI / 2), BIOMES.farm.palette.road, [0, 0.02, 0]);
  // Stepped podium crates (1st centre, 2nd left, 3rd right)
  const slots: { x: number; h: number; col: string }[] = [
    { x: 0, h: 1.4, col: '#ffd23f' },
    { x: -3.6, h: 0.9, col: '#cfd8dc' },
    { x: 3.6, h: 0.55, col: '#d88c51' },
  ];
  for (const s of slots) {
    k.box(3.1, s.h, 3.6, s.col, [s.x, s.h / 2, 0]);
    k.box(3.25, 0.14, 3.75, '#ffffff', [s.x, s.h, 0]);
  }
  group.add(new THREE.Mesh(k.build(), toonVC()));

  const top3 = standings.slice(0, 3);
  const views: { view: KartView; state: ReturnType<typeof makeKartState>; place: number }[] = [];
  const stub = {
    wrap: (i: number) => i,
    pointAt: () => ({ x: 0, y: 0, z: 0, heading: 0 }),
    project: (_x: number, _z: number, _h: number, out: { i: number }) => out,
  };

  top3.forEach((entry, idx) => {
    const slot = slots[idx];
    const view = new KartView(entry.character);
    const st = makeKartState(stub as never, 0, 0);
    st.x = st.prevX = slot.x;
    st.y = st.prevY = slot.h + 0.07;
    st.z = st.prevZ = 0;
    st.heading = st.prevHeading = 0;
    group.add(view.root);
    views.push({ view, state: st, place: entry.place });
  });

  const fx = new Effects();
  group.add(fx.points);
  gfx.scene.add(group);

  let raf = 0;
  let last = performance.now();
  let t = 0;
  const tick = (now: number) => {
    raf = requestAnimationFrame(tick);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    t += dt;
    for (const v of views) {
      v.view.update(v.state, 1, dt, { lookBack: false, victory: true, defeat: false }, 0);
    }
    if (uiRandom() < 0.75) {
      fx.emit(new THREE.Vector3((uiRandom() - 0.5) * 10, 6.5, (uiRandom() - 0.5) * 5), CONFETTI[Math.floor(uiRandom() * CONFETTI.length)], {
        speed: 2.5,
        up: -0.4,
        life: 1.6,
        size: 0.24,
        gravity: 3.2,
      });
    }
    fx.update(dt);
    const ang = Math.sin(t * 0.45) * 0.45;
    gfx.camera.position.set(Math.sin(ang) * 11, 4.2, Math.cos(ang) * 11);
    gfx.camera.lookAt(0, 1.5, 0);
    gfx.camera.fov = 52;
    gfx.camera.updateProjectionMatrix();
    gfx.renderer.render(gfx.scene, gfx.camera);
  };
  raf = requestAnimationFrame(tick);

  return {
    dispose() {
      cancelAnimationFrame(raf);
      gfx.scene.remove(group);
      group.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
      });
    },
  };
}
