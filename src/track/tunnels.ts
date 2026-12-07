/**
 * Creative tunnel builders: Underwater Glass Aquarium (with animated sharks & fish),
 * Molten Lava Tube (with glowing magma & rising embers), and High-Speed Railway (with passing bullet train).
 */
import * as THREE from 'three';
import type { BiomeId } from '../biomes/registry';
import { Rng } from '../core/rng';
import type { TrackSpace } from '../physics/trackSpace';
import { MeshKit } from '../render/meshKit';
import { toon, toonVC } from '../render/toonMaterials';
import type { TrackData } from './types';

export type TunnelTheme = 'underwater' | 'lava' | 'railway' | 'glowworm';
type TrackFeature = TrackData['features'][number];

export function pickTunnelTheme(seedCode: string, biome: BiomeId, startSample: number): TunnelTheme {
  const rng = new Rng(`${seedCode}|tunnel|${startSample}`);
  const r = rng.range(0, 1);
  if (biome === 'beach') return r < 0.6 ? 'underwater' : r < 0.8 ? 'glowworm' : 'railway';
  if (biome === 'volcanic') return r < 0.6 ? 'lava' : r < 0.8 ? 'glowworm' : 'railway';
  if (r < 0.35) return 'railway';
  if (r < 0.6) return 'underwater';
  return r < 0.85 ? 'glowworm' : 'lava';
}

type PointFn = (i: number, lat: number, lift?: number) => THREE.Vector3;

function buildSharkMesh(): THREE.Mesh {
  const k = new MeshKit();
  const grey = '#546e7a';
  const belly = '#eceff1';
  // Sleek shark body + white underbelly
  k.capsule(0.45, 2.2, grey, [0, 0, 0], [Math.PI / 2, 0, 0]);
  k.capsule(0.36, 1.8, belly, [0, -0.14, 0.05], [Math.PI / 2, 0, 0]);
  // Dorsal fin + tail fin + pectoral fins
  k.cone(0.28, 0.9, grey, [0, 0.62, -0.1], [-0.35, 0, 0], 4);
  k.cone(0.32, 0.95, grey, [0, 0.15, -1.55], [-Math.PI / 2 - 0.35, 0, 0], 4);
  for (const s of [1, -1]) {
    k.box(0.85, 0.06, 0.42, grey, [0.55 * s, -0.08, 0.25], [0, -0.35 * s, -0.2 * s]);
    k.sphere(0.08, '#111111', [0.28 * s, 0.12, 1.05]);
  }
  return new THREE.Mesh(k.build(), toonVC());
}

function buildFishMesh(color: string): THREE.Mesh {
  const k = new MeshKit();
  k.sphere(0.26, color, [0, 0, 0], [0.65, 0.9, 1.45], 8);
  k.cone(0.18, 0.32, '#fff59d', [0, 0, -0.42], [-Math.PI / 2, 0, 0], 4);
  for (const s of [1, -1]) k.sphere(0.05, '#111111', [0.14 * s, 0.06, 0.2]);
  return new THREE.Mesh(k.build(), toonVC());
}

function buildTrainGroup(): THREE.Group {
  const k = new MeshKit();
  const body = '#eceff1';
  const stripe = '#0288d1';
  const dark = '#263238';
  // 3-car sleek bullet train
  for (let c = -1; c <= 1; c++) {
    const zOff = c * 6.8;
    k.box(2.1, 2.3, 6.2, body, [0, 1.45, zOff]);
    k.box(2.14, 0.42, 6.22, stripe, [0, 1.15, zOff]);
    k.box(2.14, 0.65, 5.4, dark, [0, 1.82, zOff]);
  }
  // Aerodynamic front nosecone + glowing headlights
  k.cone(1.15, 2.8, body, [0, 1.2, 11.2], [Math.PI / 2, 0, 0], 10);
  k.box(1.5, 0.45, 1.1, dark, [0, 1.72, 10.2], [0.4, 0, 0]);
  for (const s of [1, -1]) k.sphere(0.22, '#fff59d', [0.6 * s, 1.0, 11.6], [1, 1, 0.6], 8);
  const g = new THREE.Group();
  g.add(new THREE.Mesh(k.build(), toonVC()));
  return g;
}

export function buildSpecialTunnel(
  f: TrackFeature,
  t: TrackData,
  ts: TrackSpace,
  P: PointFn,
  supports: MeshKit,
  group: THREE.Group,
  updaters: ((dt: number) => void)[],
): void {
  const theme = pickTunnelTheme(t.seedCode, t.biome, f.s);

  if (theme === 'underwater') {
    const glassMat = toon('#38bdf8', { emissive: '#0369a1', transparent: true, opacity: 0.32 });
    const glassKit = new MeshKit();
    for (let k = 0; k <= f.len; k += 4) {
      const i = ts.wrap(f.s + k);
      const h = ts.headingAt(i);
      const span = t.wL[i] + t.wR[i] + 3.4;
      const midLat = (t.wL[i] - t.wR[i]) / 2;
      const c = P(i, midLat);
      const leftP = P(i, t.wL[i] + 1.4);
      const rightP = P(i, -t.wR[i] - 1.4);
      // Steel aquarium arch ribs & glowing cyan floor strips
      supports.box(0.55, 6.2, 0.6, '#37474f', [leftP.x, leftP.y + 3.0, leftP.z], [0, h, 0]);
      supports.box(0.55, 6.2, 0.6, '#37474f', [rightP.x, rightP.y + 3.0, rightP.z], [0, h, 0]);
      supports.box(span + 0.6, 0.45, 0.6, '#455a64', [c.x, c.y + 6.2, c.z], [0, h, 0]);
      // Translucent glass dome panels
      glassKit.box(span + 0.4, 0.18, 4.1, '#7dd3fc', [c.x, c.y + 6.05, c.z], [0, h, 0]);
      glassKit.box(0.18, 5.8, 4.1, '#7dd3fc', [leftP.x, leftP.y + 2.9, leftP.z], [0, h, 0]);
      glassKit.box(0.18, 5.8, 4.1, '#7dd3fc', [rightP.x, rightP.y + 2.9, rightP.z], [0, h, 0]);
      if (k % 8 === 0) {
        supports.box(2.2, 0.16, 0.6, '#7dd3fc', [c.x, c.y + 5.85, c.z], [0, h, 0]);
      }
    }
    group.add(new THREE.Mesh(glassKit.build(), glassMat));

    // Animated sharks & tropical fish swimming around/above the glass dome!
    const rng = new Rng(`${t.seedCode}|sea|${f.s}`);
    const swimmers: { mesh: THREE.Object3D; baseIdx: number; phase: number; speed: number; lat: number; alt: number }[] = [];
    for (let s = 0; s < 3; s++) {
      const shark = buildSharkMesh();
      group.add(shark);
      swimmers.push({
        mesh: shark,
        baseIdx: f.s + Math.floor((s + 0.5) * (f.len / 3)),
        phase: rng.range(0, Math.PI * 2),
        speed: rng.range(0.55, 0.9),
        lat: rng.range(-5, 5),
        alt: rng.range(7.8, 10.5),
      });
    }
    const fishCols = ['#ff7043', '#ffca28', '#26c6da', '#ec407a', '#ab47bc', '#ffee58'];
    for (let fi = 0; fi < 10; fi++) {
      const fish = buildFishMesh(fishCols[fi % fishCols.length]);
      group.add(fish);
      swimmers.push({
        mesh: fish,
        baseIdx: f.s + Math.floor((fi / 10) * f.len),
        phase: rng.range(0, Math.PI * 2),
        speed: rng.range(0.9, 1.5),
        lat: rng.range(-8, 8),
        alt: rng.range(4.0, 9.2),
      });
    }
    let elapsed = 0;
    updaters.push((dt) => {
      elapsed += dt;
      for (const sw of swimmers) {
        const u = elapsed * sw.speed + sw.phase;
        const idx = ts.wrap(sw.baseIdx + Math.round(Math.sin(u) * 6));
        const p = P(idx, sw.lat + Math.cos(u * 0.7) * 3.5);
        const h = ts.headingAt(idx);
        sw.mesh.position.set(p.x, p.y + sw.alt + Math.sin(u * 1.4) * 0.8, p.z);
        sw.mesh.rotation.y = h + (Math.cos(u) >= 0 ? 0 : Math.PI) + Math.sin(u * 2) * 0.15;
      }
    });
    return;
  }

  if (theme === 'lava') {
    const lavaGlow = new MeshKit();
    const embers: { mesh: THREE.Object3D; basePos: THREE.Vector3; phase: number }[] = [];
    for (let k = 0; k <= f.len; k += 4) {
      const i = ts.wrap(f.s + k);
      const h = ts.headingAt(i);
      const span = t.wL[i] + t.wR[i] + 3.4;
      const midLat = (t.wL[i] - t.wR[i]) / 2;
      const c = P(i, midLat);
      const leftP = P(i, t.wL[i] + 1.3);
      const rightP = P(i, -t.wR[i] - 1.3);
      // Dark volcanic basalt pillars & roof
      supports.box(2.0, 6.4, 4.2, '#2b2226', [leftP.x, leftP.y + 3.1, leftP.z], [0, h, 0]);
      supports.box(2.0, 6.4, 4.2, '#2b2226', [rightP.x, rightP.y + 3.1, rightP.z], [0, h, 0]);
      supports.box(span + 2.8, 1.8, 4.2, '#3b2420', [c.x, c.y + 6.5, c.z], [0, h, 0]);
      // Molten lava channels along both sides
      const lavaL = P(i, t.wL[i] + 0.35, 0.08);
      const lavaR = P(i, -t.wR[i] - 0.35, 0.08);
      lavaGlow.box(0.8, 0.14, 4.1, '#ff5722', [lavaL.x, lavaL.y, lavaL.z], [0, h, 0]);
      lavaGlow.box(0.8, 0.14, 4.1, '#ff5722', [lavaR.x, lavaR.y, lavaR.z], [0, h, 0]);
      if (k % 8 === 0) {
        lavaGlow.box(2.2, 0.2, 0.7, '#ffab00', [c.x, c.y + 5.45, c.z], [0, h, 0]);
        const em = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.22, 0),
          new THREE.MeshBasicMaterial({ color: 0xffab00 }),
        );
        group.add(em);
        embers.push({ mesh: em, basePos: new THREE.Vector3(c.x, c.y + 2.5, c.z), phase: k * 0.4 });
      }
    }
    group.add(new THREE.Mesh(lavaGlow.build(), new THREE.MeshBasicMaterial({ vertexColors: true })));
    let elapsed = 0;
    updaters.push((dt) => {
      elapsed += dt;
      for (const em of embers) {
        const yOff = ((elapsed * 1.4 + em.phase) % 3.2);
        em.mesh.position.set(em.basePos.x + Math.sin(elapsed * 2 + em.phase) * 2.2, em.basePos.y + yOff, em.basePos.z);
        em.mesh.rotation.y = elapsed * 3;
      }
    });
    return;
  }

  if (theme === 'glowworm') {
    const rng = new Rng(`${t.seedCode}|glowworm|${f.s}`);
    const wormPos: number[] = [];
    for (let k = 0; k <= f.len; k += 4) {
      const i = ts.wrap(f.s + k);
      const h = ts.headingAt(i);
      const span = t.wL[i] + t.wR[i] + 3.4;
      const midLat = (t.wL[i] - t.wR[i]) / 2;
      const c = P(i, midLat);
      const leftP = P(i, t.wL[i] + 1.3);
      const rightP = P(i, -t.wR[i] - 1.3);
      // Dark Waitomo limestone cave walls & ceiling
      supports.box(2.0, 6.4, 4.2, '#262432', [leftP.x, leftP.y + 3.1, leftP.z], [0, h, 0]);
      supports.box(2.0, 6.4, 4.2, '#262432', [rightP.x, rightP.y + 3.1, rightP.z], [0, h, 0]);
      supports.box(span + 2.8, 1.8, 4.2, '#1e1c28', [c.x, c.y + 6.5, c.z], [0, h, 0]);
      // Bioluminescent stalactites & clustered ceiling glowworms
      for (let g = 0; g < 6; g++) {
        const gp = P(i, rng.range(-t.wR[i], t.wL[i]));
        wormPos.push(gp.x, gp.y + rng.range(4.4, 5.5), gp.z);
      }
      if (k % 8 === 0) {
        const st = P(i, rng.range(-t.wR[i] + 1, t.wL[i] - 1));
        supports.cone(0.28, 1.1, '#3b374d', [st.x, st.y + 5.1, st.z], [Math.PI, 0, 0], 5);
      }
    }
    const wormGeo = new THREE.BufferGeometry();
    wormGeo.setAttribute('position', new THREE.Float32BufferAttribute(wormPos, 3));
    const wormMat = new THREE.PointsMaterial({ color: 0x34f5c5, size: 0.48, transparent: true, opacity: 0.9 });
    group.add(new THREE.Points(wormGeo, wormMat));
    let elapsed = 0;
    updaters.push((dt) => {
      elapsed += dt;
      wormMat.opacity = 0.65 + 0.35 * Math.sin(elapsed * 3.5);
    });
    return;
  }

  // High-Speed Railway / Subway Tunnel + parallel track + passing Bullet Train!
  for (let k = 0; k <= f.len; k += 4) {
    const i = ts.wrap(f.s + k);
    const h = ts.headingAt(i);
    const span = t.wL[i] + t.wR[i] + 5.8;
    const midLat = (t.wL[i] - t.wR[i]) / 2 + 1.4;
    const c = P(i, midLat);
    const leftP = P(i, t.wL[i] + 4.2);
    const rightP = P(i, -t.wR[i] - 1.2);
    // Sleek steel metro tunnel walls & ceiling
    supports.box(1.4, 6.4, 4.2, '#455a64', [leftP.x, leftP.y + 3.1, leftP.z], [0, h, 0]);
    supports.box(1.4, 6.4, 4.2, '#455a64', [rightP.x, rightP.y + 3.1, rightP.z], [0, h, 0]);
    supports.box(span + 1.8, 1.3, 4.2, '#37474f', [c.x, c.y + 6.4, c.z], [0, h, 0]);
    // Parallel railway track bed & twin steel rails on the left side
    const railC = P(i, t.wL[i] + 2.1, 0.05);
    supports.box(2.4, 0.14, 4.1, '#5d4037', [railC.x, railC.y, railC.z], [0, h, 0]);
    for (const s of [1, -1]) {
      const rp = P(i, t.wL[i] + 2.1 + s * 0.7, 0.16);
      supports.box(0.14, 0.14, 4.1, '#cfd8dc', [rp.x, rp.y, rp.z], [0, h, 0]);
    }
    if (k % 8 === 0) {
      supports.box(2.6, 0.16, 0.7, '#80deea', [c.x, c.y + 5.65, c.z], [0, h, 0]);
    }
  }
  const train = buildTrainGroup();
  group.add(train);
  let trainU = 0;
  updaters.push((dt) => {
    trainU = (trainU + dt * 18) % Math.max(20, f.len);
    const idx = ts.wrap(f.s + Math.floor(trainU));
    const p = P(idx, t.wL[idx] + 2.1, 0.18);
    train.position.copy(p);
    train.rotation.y = ts.headingAt(idx);
  });
}
