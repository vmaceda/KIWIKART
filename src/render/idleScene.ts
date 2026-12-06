/** Title-screen backdrop: Kiri on a little paddock, gently orbiting. Disposed when a race starts. */
import * as THREE from 'three';
import { BIOMES } from '../biomes/registry';
import { KartView } from './kartView';
import { MeshKit } from './meshKit';
import type { SceneBundle } from './scene';
import { toonVC } from './toonMaterials';
import { Rng } from '../core/rng';
import { makeKartState } from '../physics/kartController';

export interface IdleScene {
  dispose(): void;
}

export function buildIdleScene(gfx: SceneBundle): IdleScene {
  gfx.setPalette(BIOMES.farm.palette);
  const group = new THREE.Group();
  const k = new MeshKit();
  k.add(new THREE.CircleGeometry(320, 48).rotateX(-Math.PI / 2), BIOMES.farm.palette.ground);
  k.add(new THREE.RingGeometry(5, 8.5, 48).rotateX(-Math.PI / 2), BIOMES.farm.palette.road, [0, 0.02, 0]);
  const rng = new Rng('idle');
  // Distant rolling hills so the paddock blends smoothly into the fog horizon.
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + rng.range(-0.15, 0.15);
    const r = rng.range(95, 165);
    const rad = rng.range(30, 52);
    k.sphere(rad, BIOMES.farm.palette.groundFar, [Math.cos(a) * r, -rad * 0.45, Math.sin(a) * r], [1.6, 0.55, 1.3], 10);
  }
  for (let i = 0; i < 26; i++) {
    const a = rng.range(0, Math.PI * 2);
    const r = rng.range(14, 50);
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (rng.chance(0.6))
      k.cyl(0.3, 0.4, 2.4, '#6d4c41', [x, 1.2, z]).sphere(2.2, '#4f8f3a', [x, 3.8, z], [1, 0.85, 1], 10);
    else k.sphere(0.55, '#f5f5f5', [x, 0.75, z], [1.3, 1, 1], 10).sphere(0.25, '#3e3e3e', [x, 0.85, z + 0.7]);
  }
  const paddock = new THREE.Mesh(k.build(), toonVC());
  paddock.castShadow = true;
  paddock.receiveShadow = true;
  group.add(paddock);
  const view = new KartView('kiri');
  group.add(view.root);
  gfx.scene.add(group);
  let raf = 0;
  let last = performance.now();
  let t = 0;
  // A fake kart state for the view's animation.
  const fake = makeKartStateStub();
  const tick = (now: number) => {
    raf = requestAnimationFrame(tick);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    t += dt;
    const a = t * 0.35;
    fake.x = fake.prevX = Math.cos(a) * 6.8;
    fake.z = fake.prevZ = Math.sin(a) * 6.8;
    fake.heading = fake.prevHeading = Math.atan2(-Math.sin(a), Math.cos(a));
    fake.speed = 8;
    fake.steer = 0.3;
    view.update(fake, 1, dt, { lookBack: false, victory: false, defeat: false }, 0);
    gfx.camera.position.set(Math.cos(a + 0.75) * 10, 3.6, Math.sin(a + 0.75) * 10);
    gfx.camera.lookAt(fake.x * 0.6, 1, fake.z * 0.6);
    gfx.camera.fov = 55;
    gfx.camera.updateProjectionMatrix();
    gfx.render(view.root.position);
  };
  raf = requestAnimationFrame(tick);
  return {
    dispose() {
      cancelAnimationFrame(raf);
      gfx.scene.remove(group);
    },
  };
}

function makeKartStateStub() {
  const trackStub = {
    wrap: (i: number) => i,
    pointAt: () => ({ x: 0, y: 0, z: 0, heading: 0 }),
    project: (_x: number, _z: number, _h: number, out: { i: number }) => out,
  };
  return makeKartState(trackStub as never, 0, 0);
}
