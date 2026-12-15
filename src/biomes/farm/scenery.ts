/**
 * Farm Country scenery: landmarks (woolshed, windmill water pump, corner dairy, hay barn, water tank),
 * shelter belts, cabbage trees, round trees, grazing sheep and hay bales. Landmarks first, quantity
 * second; nothing is placed on or near the racing surface.
 */
import * as THREE from 'three';
import { Rng } from '../../core/rng';
import type { TrackSpace } from '../../physics/trackSpace';
import { MeshKit } from '../../render/meshKit';
import { toonVC } from '../../render/toonMaterials';
import { footprintClear } from '../../track/placement';
import type { TrackData } from '../../track/types';
import { sampleGrid } from '../../track/validate';

function woolshed(k: MeshKit, x: number, y: number, z: number, r: number): void {
  const rot = (_a: number, px: number, pz: number): [number, number, number] => [
    x + px * Math.cos(r) + pz * Math.sin(r),
    0,
    z - px * Math.sin(r) + pz * Math.cos(r),
  ];
  const at = (px: number, py: number, pz: number): [number, number, number] => {
    const p = rot(0, px, pz);
    return [p[0], y + py, p[2]];
  };
  // Raised timber shed on piles, red corrugated roof, ramp for the sheep.
  k.box(14, 4.2, 9, '#c9b28a', at(0, 3.1, 0), [0, r, 0]);
  for (let i = -6; i <= 6; i += 3)
    for (const s of [-1, 1]) k.box(0.4, 1.2, 0.4, '#6d5a45', at(i, 0.6, s * 4), [0, r, 0]);
  k.box(15.4, 0.3, 6.2, '#c62828', at(0, 6.3, 2.4), [0.55, r, 0]);
  k.box(15.4, 0.3, 6.2, '#c62828', at(0, 6.3, -2.4), [-0.55, r, 0]);
  for (let i = -6; i <= 6; i += 2) k.box(0.5, 2, 0.1, '#8d6e4a', at(i, 3, 4.55), [0, r, 0]);
  k.box(1.5, 0.15, 5, '#8d6e4a', at(8, 1.2, 1), [0, r, 0.35]);
  k.box(2.4, 2.6, 0.2, '#5d4037', at(-3, 2.6, 4.6), [0, r, 0]);
}

function windmill(k: MeshKit, x: number, y: number, z: number, r: number): void {
  for (const [dx, dz] of [
    [1, 1],
    [1, -1],
    [-1, 1],
    [-1, -1],
  ])
    k.cyl(0.08, 0.12, 12, '#9e9e9e', [x + dx * 0.9, y + 6, z + dz * 0.9], [dz * 0.07, 0, -dx * 0.07], 5);
  for (let h = 2; h < 12; h += 2.5) k.box(1.8 - h * 0.08, 0.08, 0.08, '#9e9e9e', [x, y + h, z], [0, r, 0]);
  const hubX = x + Math.sin(r) * 0.8;
  const hubZ = z + Math.cos(r) * 0.8;
  k.sphere(0.35, '#eeeeee', [hubX, y + 12.4, hubZ]);
  for (let b = 0; b < 12; b++) {
    const a = (b / 12) * Math.PI * 2;
    k.box(
      0.35,
      2.4,
      0.05,
      '#e0e0e0',
      [
        hubX + Math.cos(a) * 1.4 * Math.cos(r),
        y + 12.4 + Math.sin(a) * 1.4,
        hubZ - Math.cos(a) * 1.4 * Math.sin(r),
      ],
      [0, r, a - Math.PI / 2],
    );
  }
  k.box(0.1, 0.8, 2.6, '#e53935', [x - Math.sin(r) * 1.4, y + 12.4, z - Math.cos(r) * 1.4], [0, r, 0]);
  k.cyl(1.6, 1.6, 1.4, '#78909c', [x + 3, y + 0.7, z + 1], [0, 0, 0], 12);
}

function cornerDairy(k: MeshKit, x: number, y: number, z: number, r: number): void {
  const off = (px: number, pz: number): [number, number] => [
    x + px * Math.cos(r) + pz * Math.sin(r),
    z - px * Math.sin(r) + pz * Math.cos(r),
  ];
  const [ax, az] = off(0, 0);
  k.box(9, 4, 7, '#f5f0e1', [ax, y + 2, az], [0, r, 0]);
  k.box(9.6, 0.4, 7.6, '#1565c0', [ax, y + 4.2, az], [0, r, 0]);
  const [sx, sz] = off(0, 3.7);
  k.box(6, 1.1, 0.3, '#ffeb3b', [sx, y + 3.4, sz], [0, r, 0]); // generic sign board
  k.box(5, 2.2, 0.15, '#90caf9', [sx, y + 1.5, sz], [0, r, 0]); // shop window
  const [cx, cz] = off(5.4, 3.4);
  // A giant ice cream cone on a pole (no brand, just fun).
  k.cyl(0.1, 0.1, 3, '#757575', [cx, y + 1.5, cz]);
  k.cone(0.6, 1.4, '#d7a86e', [cx, y + 3.3, cz], [Math.PI, 0, 0]);
  k.sphere(0.65, '#fff8e1', [cx, y + 4.2, cz]);
  k.sphere(0.25, '#6d4c41', [cx + 0.2, y + 4.4, cz + 0.4]);
}

function hayBarn(k: MeshKit, x: number, y: number, z: number, r: number): void {
  const off = (px: number, pz: number): [number, number] => [
    x + px * Math.cos(r) + pz * Math.sin(r),
    z - px * Math.sin(r) + pz * Math.cos(r),
  ];
  for (const px of [-6, 0, 6])
    for (const pz of [-3.5, 3.5]) {
      const [a, b] = off(px, pz);
      k.cyl(0.18, 0.2, 6, '#6d5a45', [a, y + 3, b]);
    }
  const [cx, cz] = off(0, 0);
  k.box(14, 0.3, 8.4, '#9e9e9e', [cx, y + 6.2, cz], [0, r, 0.06]);
  for (let px = -5; px <= 5; px += 1.6)
    for (let h = 0; h < 3; h++) {
      const [a, b] = off(px, 0);
      k.box(1.4, 0.9, 6, h % 2 ? '#e8c766' : '#d9b84f', [a, y + 0.45 + h * 0.9, b], [0, r, 0]);
    }
}

function waterTank(k: MeshKit, x: number, y: number, z: number): void {
  k.cyl(2.2, 2.2, 3, '#90a4ae', [x, y + 1.5, z], [0, 0, 0], 16);
  k.cone(2.3, 0.6, '#78909c', [x, y + 3.3, z], [0, 0, 0], 16);
  for (let h = 0.4; h < 3; h += 0.5) k.torus(2.22, 0.04, '#b0bec5', [x, y + h, z], [Math.PI / 2, 0, 0]);
}

export function buildFarmScenery(
  t: TrackData,
  ts: TrackSpace,
  height: (x: number, z: number) => number,
): THREE.Group {
  const group = new THREE.Group();
  const rng = new Rng(`${t.decorSeed}|farm`);
  const k = new MeshKit();
  if (t.biome === 'farm') {
    for (const l of t.landmarks) {
      const y = height(l.x, l.z);
      if (l.kind === 'woolshed') woolshed(k, l.x, y, l.z, l.rot);
      else if (l.kind === 'windmill') windmill(k, l.x, y, l.z, l.rot);
      else if (l.kind === 'cornerDairy') cornerDairy(k, l.x, y, l.z, l.rot);
      else if (l.kind === 'hayBarn') hayBarn(k, l.x, y, l.z, l.rot);
      else if (l.kind === 'waterTank') waterTank(k, l.x, y, l.z);
    }
  }
  // One-lane bridge: timber deck sides, railings, Give Way sign and a creek underneath.
  for (const f of t.features) {
    if (f.type !== 'oneLaneBridge') continue;
    for (let ds = -f.len / 2; ds <= f.len / 2; ds += 2) {
      const i = ts.wrap(f.s + Math.round(ds));
      for (const side of [1, -1]) {
        const p = ts.pointAt(i, side * (t.wL[i] + 0.4));
        k.box(0.25, 1.1, 0.25, '#795548', [p.x, p.y + 0.55, p.z]);
        const q = ts.pointAt(i, side * (t.wL[i] + 0.4));
        k.box(0.15, 0.15, 2.1, '#a1887f', [q.x, q.y + 1.05, q.z], [0, ts.headingAt(i), 0]);
      }
    }
    for (const dir of [-1, 1]) {
      const i = ts.wrap(f.s - dir * (f.len / 2 + 26));
      const side = 1;
      const p = ts.pointAt(i, side * (t.bL[i] + 0.8));
      k.cyl(0.06, 0.06, 2.4, '#9e9e9e', [p.x, p.y + 1.2, p.z]);
      k.add(
        new THREE.CircleGeometry(0.7, 3).rotateZ(-Math.PI / 2),
        '#d32f2f',
        [p.x, p.y + 2.6, p.z],
        [0, ts.headingAt(i) + (dir > 0 ? Math.PI : 0), 0],
      );
      k.add(
        new THREE.CircleGeometry(0.5, 3).rotateZ(-Math.PI / 2),
        '#ffffff',
        [p.x, p.y + 2.6, p.z],
        [0, ts.headingAt(i) + (dir > 0 ? Math.PI : 0) + 0.01, 0],
      );
    }
    // Creek under the bridge, crossing at right angles.
    const c = ts.pointAt(f.s, 0);
    k.box(10, 0.05, 70, '#4fa3d1', [c.x, c.y - 1.2, c.z], [0, ts.headingAt(f.s) + Math.PI / 2, 0]);
  }
  group.add(new THREE.Mesh(k.build(), toonVC()));

  // Vegetation and animals, instanced. Every footprint is checked clear of the barriers.
  const grid = sampleGrid({ n: t.n, x: t.px, z: t.pz }, 16);
  const tt = { n: t.n, x: t.px, z: t.pz, bL: t.bL, bR: t.bR };
  const clear = (x: number, z: number, r: number) =>
    footprintClear(tt, grid, x, z, r, 2) &&
    !t.landmarks.some((l) => Math.hypot(l.x - x, l.z - z) < l.radius + r + 2);
  const near = (x: number, z: number, r: number) => !footprintClear(tt, grid, x, z, r, 80);
  const spots = (count: number, r: number, onlyNear = true) => {
    const out: { x: number; z: number; y: number; s: number; rot: number }[] = [];
    for (let tries = 0; tries < count * 6 && out.length < count; tries++) {
      const i = rng.int(0, t.n - 1);
      const side = rng.sign();
      const d = (side > 0 ? t.bL[i] : t.bR[i]) + rng.range(4, onlyNear ? 70 : 220);
      const x = t.px[i] + t.tz[i] * d * side + rng.range(-5, 5);
      const z = t.pz[i] - t.tx[i] * d * side + rng.range(-5, 5);
      if (!clear(x, z, r) || (onlyNear && !near(x, z, r))) continue;
      out.push({ x, z, y: height(x, z), s: rng.range(0.8, 1.3), rot: rng.range(0, Math.PI * 2) });
    }
    return out;
  };
  const inst = (kit: MeshKit, list: { x: number; z: number; y: number; s: number; rot: number }[]) => {
    const mesh = new THREE.InstancedMesh(kit.build(), toonVC(), Math.max(1, list.length));
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    list.forEach((p, idx) => {
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), p.rot);
      mesh.setMatrixAt(idx, m.compose(new THREE.Vector3(p.x, p.y, p.z), q, new THREE.Vector3(p.s, p.s, p.s)));
    });
    mesh.count = list.length;
    group.add(mesh);
  };
  if (t.biome === 'farm') {
    // Shelter belts: rows of tall dark conifers along a few lines.
    const belt = new MeshKit()
      .cyl(0.4, 0.5, 2, '#5d4037', [0, 1, 0])
      .cone(2.6, 9, '#2e5e2e', [0, 6, 0], [0, 0, 0], 8)
      .cone(2.1, 6, '#357a38', [0, 8.5, 0], [0, 0, 0], 8);
    const beltList: { x: number; z: number; y: number; s: number; rot: number }[] = [];
    for (let b = 0; b < 5; b++) {
      const start = spots(1, 3, false)[0];
      if (!start) continue;
      const dir = rng.range(0, Math.PI * 2);
      for (let j = 0; j < 14; j++) {
        const x = start.x + Math.cos(dir) * j * 4.5;
        const z = start.z + Math.sin(dir) * j * 4.5;
        if (!clear(x, z, 3)) break;
        beltList.push({ x, z, y: height(x, z), s: rng.range(0.9, 1.15), rot: rng.range(0, 6) });
      }
    }
    inst(belt, beltList);
    // Cabbage trees (tī kōuka-style silhouette): slim trunk with a spiky pom-pom.
    const cabbage = new MeshKit().cyl(0.15, 0.22, 4, '#8d7b68', [0, 2, 0]);
    for (let s = 0; s < 9; s++) {
      const a = (s / 9) * Math.PI * 2;
      cabbage.cone(
        0.12,
        1.6,
        '#6a8f3a',
        [Math.cos(a) * 0.4, 4.3, Math.sin(a) * 0.4],
        [Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9],
        4,
      );
    }
    cabbage.sphere(0.35, '#7fa24a', [0, 4.2, 0]);
    inst(cabbage, spots(40, 1.5));
    // Round paddock trees.
    const round = new MeshKit()
      .cyl(0.3, 0.4, 2.4, '#6d4c41', [0, 1.2, 0])
      .sphere(2.2, '#4f8f3a', [0, 3.8, 0], [1, 0.85, 1], 10)
      .sphere(1.4, '#5aa142', [0.9, 4.6, 0.4], [1, 1, 1], 8);
    inst(round, spots(60, 2.5));
    inst(round, spots(80, 2.5, false));
    // Grazing sheep (soft and happy).
    const sheep = new MeshKit()
      .sphere(0.55, '#f5f5f5', [0, 0.75, 0], [1.3, 1, 1], 10)
      .sphere(0.25, '#3e3e3e', [0, 0.85, 0.72], [0.9, 1, 1.1], 8)
      .cyl(0.07, 0.07, 0.5, '#3e3e3e', [0.3, 0.25, 0.3])
      .cyl(0.07, 0.07, 0.5, '#3e3e3e', [-0.3, 0.25, 0.3])
      .cyl(0.07, 0.07, 0.5, '#3e3e3e', [0.3, 0.25, -0.3])
      .cyl(0.07, 0.07, 0.5, '#3e3e3e', [-0.3, 0.25, -0.3]);
    const flock: { x: number; z: number; y: number; s: number; rot: number }[] = [];
    for (const c of spots(8, 6)) {
      for (let j = 0; j < rng.int(5, 9); j++) {
        const x = c.x + rng.range(-8, 8);
        const z = c.z + rng.range(-8, 8);
        if (clear(x, z, 1))
          flock.push({ x, z, y: height(x, z), s: rng.range(0.85, 1.1), rot: rng.range(0, 6.28) });
      }
    }
    inst(sheep, flock);
    // Round hay bales dotted about.
    const roll = new MeshKit()
      .cyl(0.9, 0.9, 1.2, '#e2c15b', [0, 0.9, 0], [0, 0, Math.PI / 2], 12)
      .torus(0.6, 0.05, '#c9a646', [0.61, 0.9, 0], [0, Math.PI / 2, 0]);
    inst(roll, spots(25, 1.5));
  } else if (t.biome === 'beach') {
    const palm = new MeshKit().cyl(0.22, 0.34, 5.2, '#8d6e63', [0, 2.6, 0], [0.1, 0, 0.08]);
    for (let f = 0; f < 6; f++) {
      const a = (f / 6) * Math.PI * 2;
      palm.cone(0.55, 2.4, '#43a047', [Math.cos(a) * 1.1, 5.1, Math.sin(a) * 1.1], [Math.sin(a) * 1.1, 0, -Math.cos(a) * 1.1], 5);
    }
    inst(palm, spots(55, 2.0));
    inst(palm, spots(45, 2.0, false));
    const umbrella = new MeshKit()
      .cyl(0.06, 0.06, 2.8, '#fff8e1', [0, 1.4, 0])
      .cone(1.8, 0.7, '#ff5252', [0, 2.8, 0], [0, 0, 0], 8);
    inst(umbrella, spots(26, 2.5));
    const bach = new MeshKit()
      .box(5.5, 3.2, 4.2, '#fff8e1', [0, 1.6, 0])
      .box(6.2, 0.4, 4.8, '#0288d1', [0, 3.3, 0]);
    inst(bach, spots(8, 5.0));
  } else if (t.biome === 'alpine') {
    const snowPine = new MeshKit()
      .cyl(0.35, 0.45, 2.2, '#5d4037', [0, 1.1, 0])
      .cone(2.5, 6.5, '#2e5e4e', [0, 5.2, 0], [0, 0, 0], 8)
      .cone(1.8, 3.8, '#ffffff', [0, 7.6, 0], [0, 0, 0], 8);
    inst(snowPine, spots(65, 2.5));
    inst(snowPine, spots(60, 2.5, false));
    const snowman = new MeshKit()
      .sphere(0.65, '#ffffff', [0, 0.65, 0], [1, 1, 1], 10)
      .sphere(0.45, '#ffffff', [0, 1.55, 0], [1, 1, 1], 10)
      .cone(0.08, 0.35, '#ff7043', [0, 1.58, 0.48], [Math.PI / 2, 0, 0], 6)
      .torus(0.32, 0.08, '#e53935', [0, 1.18, 0], [Math.PI / 2, 0, 0]);
    inst(snowman, spots(18, 2.0));
    const chalet = new MeshKit()
      .box(7, 3.8, 6, '#8d6e63', [0, 1.9, 0])
      .cone(5.5, 3.4, '#ffffff', [0, 5.4, 0], [0, Math.PI / 4, 0], 4);
    inst(chalet, spots(6, 5.5));
  } else if (t.biome === 'volcanic') {
    const lavaVent = new MeshKit()
      .cone(2.6, 3.2, '#3e2723', [0, 1.6, 0], [0, 0, 0], 7)
      .sphere(0.95, '#ff5722', [0, 3.1, 0], [1, 0.4, 1], 8);
    inst(lavaVent, spots(32, 3.5));
    const spire = new MeshKit().cone(1.6, 7.5, '#261e22', [0, 3.7, 0], [0, 0, 0], 5);
    inst(spire, spots(45, 3.0));
    inst(spire, spots(50, 3.0, false));
    const crystal = new MeshKit().cone(0.65, 2.6, '#ffab00', [0, 1.3, 0], [0.15, 0, -0.1], 5);
    inst(crystal, spots(24, 2.0));
  }

  // Spinning windmills (4-6 per track): tall countryside wind turbines & farm windmills.
  const spinners: { hub: THREE.Object3D; speed: number }[] = [];
  const turbineTowerGeo = new MeshKit()
    .cyl(0.45, 0.9, 22, '#f5f5f5', [0, 11, 0], [0, 0, 0], 10)
    .box(1.4, 1.2, 2.6, '#eceff1', [0, 22.2, -0.3])
    .build();
  const turbineRotorGeo = (() => {
    const rk = new MeshKit();
    rk.sphere(0.65, '#d32f2f', [0, 0, 0.25]);
    for (let b = 0; b < 3; b++) {
      const a = (b / 3) * Math.PI * 2;
      rk.box(0.55, 8.5, 0.14, '#ffffff', [Math.sin(a) * 4.4, Math.cos(a) * 4.4, 0.25], [0, 0, -a]);
    }
    return rk.build();
  })();
  const farmTowerGeo = (() => {
    const fk = new MeshKit();
    windmill(fk, 0, 0, 0, 0);
    return fk.build();
  })();
  const farmWheelGeo = (() => {
    const wk = new MeshKit();
    wk.sphere(0.38, '#eeeeee', [0, 0, 0]);
    for (let b = 0; b < 12; b++) {
      const a = (b / 12) * Math.PI * 2;
      wk.box(0.32, 2.2, 0.06, b % 3 === 0 ? '#d32f2f' : '#cfd8dc', [Math.sin(a) * 1.4, Math.cos(a) * 1.4, 0], [0, 0, -a]);
    }
    return wk.build();
  })();

  const wmCount = rng.int(4, 6);
  const wmSpots = spots(wmCount, 6, false);
  for (let w = 0; w < wmSpots.length; w++) {
    const sp = wmSpots[w];
    const isTurbine = w % 2 === 0;
    const base = new THREE.Group();
    base.position.set(sp.x, sp.y, sp.z);
    base.rotation.y = sp.rot;
    if (isTurbine) {
      base.add(new THREE.Mesh(turbineTowerGeo, toonVC()));
      const hub = new THREE.Mesh(turbineRotorGeo, toonVC());
      hub.position.set(0, 22.2, 1.1);
      base.add(hub);
      spinners.push({ hub, speed: rng.range(1.1, 1.9) });
    } else {
      base.add(new THREE.Mesh(farmTowerGeo, toonVC()));
      const hub = new THREE.Mesh(farmWheelGeo, toonVC());
      hub.position.set(0, 12.4, 1.0);
      base.add(hub);
      spinners.push({ hub, speed: rng.range(2.0, 3.2) });
    }
    group.add(base);
  }
  group.userData.spinners = spinners;
  return group;
}
