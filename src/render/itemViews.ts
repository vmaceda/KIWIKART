/**
 * Visuals for the items module: chilly bins (fern decal), kiwifruit, pavlova splats, gumboots,
 * kererū and the No. 8 Wire shield. Instanced pools, built once at load. Reads sim state only.
 */
import * as THREE from 'three';
import type { ItemsModule } from '../items/itemSystem';
import type { RaceSim } from '../race/raceSim';
import { MeshKit } from './meshKit';
import { toonVC } from './toonMaterials';

function chillyBinGeo(): THREE.BufferGeometry {
  const k = new MeshKit();
  k.box(1.1, 0.7, 0.75, '#2f7fd8', [0, 0.35, 0]);
  k.box(1.18, 0.16, 0.83, '#f4f4f4', [0, 0.78, 0]);
  k.box(0.5, 0.08, 0.12, '#f4f4f4', [0, 0.9, 0]);
  // Fern decal on both long sides: a stem with paired fronds.
  for (const z of [0.38, -0.38]) {
    k.box(0.05, 0.42, 0.02, '#2e9b4a', [0, 0.38, z]);
    for (let i = 0; i < 4; i++) {
      const y = 0.22 + i * 0.1;
      const w = 0.3 - i * 0.06;
      k.box(w, 0.04, 0.02, '#2e9b4a', [-w / 2, y, z], [0, 0, 0.5]);
      k.box(w, 0.04, 0.02, '#2e9b4a', [w / 2, y, z], [0, 0, -0.5]);
    }
  }
  return k.build();
}

function kiwifruitGeo(): THREE.BufferGeometry {
  const k = new MeshKit();
  k.sphere(0.3, '#8a6a3b', [0, 0, 0], [1, 1.25, 1], 10);
  k.cyl(0.24, 0.24, 0.05, '#7fbf3f', [0, 0, 0.27], [Math.PI / 2, 0, 0], 12);
  k.cyl(0.08, 0.08, 0.06, '#f5f0c8', [0, 0, 0.29], [Math.PI / 2, 0, 0], 8);
  return k.build();
}

function pavGeo(): THREE.BufferGeometry {
  const k = new MeshKit();
  k.cyl(0.85, 1.0, 0.18, '#fff6e6', [0, 0.09, 0], [0, 0, 0], 14);
  k.sphere(0.55, '#ffffff', [0, 0.2, 0], [1, 0.45, 1], 12);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    k.sphere(
      0.13,
      i % 2 ? '#e2384f' : '#6bbf59',
      [Math.cos(a) * 0.35, 0.38, Math.sin(a) * 0.35],
      [1, 0.7, 1],
      8,
    );
  }
  k.sphere(0.12, '#f2c14e', [0, 0.42, 0], [1, 0.7, 1], 8);
  return k.build();
}

function gumbootGeo(): THREE.BufferGeometry {
  const k = new MeshKit();
  k.box(0.32, 0.22, 0.62, '#1d1d1d', [0, 0.11, 0.08]);
  k.cyl(0.17, 0.17, 0.62, '#1d1d1d', [0, 0.5, -0.1]);
  k.cyl(0.18, 0.18, 0.06, '#d64532', [0, 0.82, -0.1]);
  return k.build();
}

function kereruGeo(): THREE.BufferGeometry {
  const k = new MeshKit();
  k.sphere(0.32, '#f2f2f2', [0, 0, 0.05], [1, 0.9, 1.3], 12); // white breast
  k.sphere(0.3, '#3f7f52', [0, 0.12, -0.05], [1, 0.85, 1.35], 12); // green-bronze back
  k.sphere(0.2, '#3f7f52', [0, 0.25, 0.38], [1, 1, 1], 10);
  k.cone(0.06, 0.16, '#d2442e', [0, 0.23, 0.6], [Math.PI / 2, 0, 0], 8);
  k.box(0.9, 0.05, 0.35, '#4b7d5c', [0.55, 0.15, 0], [0, 0, 0.2]);
  k.box(0.9, 0.05, 0.35, '#4b7d5c', [-0.55, 0.15, 0], [0, 0, -0.2]);
  k.box(0.25, 0.05, 0.4, '#5a3c7a', [0, 0.1, -0.5]);
  return k.build();
}

const UP = new THREE.Vector3(0, 1, 0);

class Pool {
  readonly mesh: THREE.InstancedMesh;
  private n = 0;
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private v = new THREE.Vector3();
  private sc = new THREE.Vector3();
  constructor(geo: THREE.BufferGeometry, max: number, material: THREE.Material) {
    this.mesh = new THREE.InstancedMesh(geo, material, max);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
  }
  begin(): void {
    this.n = 0;
  }
  put(x: number, y: number, z: number, yaw: number, scale = 1, pitch = 0, roll = 0): void {
    if (this.n >= this.mesh.instanceMatrix.count) return;
    this.q.setFromEuler(new THREE.Euler(pitch, yaw, roll, 'YXZ'));
    this.m.compose(this.v.set(x, y, z), this.q, this.sc.set(scale, scale, scale));
    this.mesh.setMatrixAt(this.n++, this.m);
  }
  end(): void {
    this.mesh.count = this.n;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

export class ItemViews {
  readonly group = new THREE.Group();
  private bins: Pool;
  private kiwis: Pool;
  private pavs: Pool;
  private boots: Pool;
  private birds: Pool;
  private shields: THREE.Mesh[] = [];
  private t = 0;

  constructor(
    private sim: RaceSim,
    private items: ItemsModule,
  ) {
    const mat = toonVC();
    this.bins = new Pool(chillyBinGeo(), Math.max(1, items.bins.length), mat);
    this.kiwis = new Pool(kiwifruitGeo(), items.kiwis.length + 64, mat);
    this.pavs = new Pool(pavGeo(), 24, mat);
    this.boots = new Pool(gumbootGeo(), 24, mat);
    this.birds = new Pool(kereruGeo(), 12, mat);
    for (const p of [this.bins, this.kiwis, this.pavs, this.boots, this.birds]) this.group.add(p.mesh);
    const shieldMat = new THREE.MeshBasicMaterial({
      color: '#b9c2c9',
      wireframe: true,
      transparent: true,
      opacity: 0.7,
    });
    const shieldGeo = new THREE.IcosahedronGeometry(1.6, 1);
    for (let i = 0; i < sim.karts.length; i++) {
      const m = new THREE.Mesh(shieldGeo, shieldMat);
      m.visible = false;
      this.shields.push(m);
      this.group.add(m);
    }
  }

  /** Make every pool draw once (used for the load-time shader warm-up). */
  warm(): void {
    for (const p of [this.bins, this.kiwis, this.pavs, this.boots, this.birds]) {
      p.begin();
      p.put(0, -50, 0, 0);
      p.end();
    }
  }

  render(dt: number, kartPos: (i: number) => THREE.Vector3): void {
    if (dt === 0 && this.t === 0) {
      // Load-time warm-up pass: draw one of everything so shaders compile now.
      this.warm();
      for (const m of this.shields) {
        m.visible = true;
        m.position.set(0, -50, 0);
      }
      return;
    }
    this.t += dt;
    const tr = this.sim.track;
    const spin = this.t * 2.2;
    this.bins.begin();
    for (const b of this.items.bins) {
      if (b.respawnT > 0) {
        if (b.respawnT > 0.35) continue;
      }
      const grow = b.respawnT > 0 ? 1 - b.respawnT / 0.35 : 1;
      const p = tr.pointAt(b.s, b.lateral);
      this.bins.put(p.x, p.y + 0.55 + Math.sin(this.t * 3 + b.s) * 0.12, p.z, spin + b.lateral, grow);
    }
    this.bins.end();
    this.kiwis.begin();
    for (const k of this.items.kiwis) {
      if (k.respawnT > 0) continue;
      if (k.scatter && k.life < 2 && Math.floor(k.life * 8) % 2 === 0) continue; // blink before vanishing
      const p = tr.pointAt(k.s, k.lateral);
      this.kiwis.put(p.x, p.y + 0.8 + Math.sin(this.t * 4 + k.s * 0.3) * 0.1, p.z, spin * 1.4 + k.s, 1.6);
    }
    this.kiwis.end();
    this.pavs.begin();
    for (const v of this.items.pavs) {
      const p = tr.pointAt(v.s, v.lateral);
      const air = v.airT > 0 ? Math.sin((v.airT / 0.7) * Math.PI) * 3 : 0;
      this.pavs.put(p.x, p.y + 0.02 + air, p.z, p.heading + v.id, 1);
    }
    // Items held behind karts as shields.
    const held: { i: number; id: string }[] = [];
    this.sim.karts.forEach((k, i) => {
      if (this.items.isTrailing(k) && k.item) held.push({ i, id: k.item });
    });
    for (const h of held) {
      if (h.id !== 'pavSplat') continue;
      const k = this.sim.karts[h.i];
      const kp = kartPos(h.i);
      this.pavs.put(
        kp.x - Math.sin(k.st.heading) * 1.9,
        kp.y + 0.1,
        kp.z - Math.cos(k.st.heading) * 1.9,
        k.st.heading,
        0.7,
      );
    }
    this.pavs.end();
    this.boots.begin();
    for (const h of held) {
      if (h.id !== 'gumboot') continue;
      const k = this.sim.karts[h.i];
      const kp = kartPos(h.i);
      this.boots.put(
        kp.x - Math.sin(k.st.heading) * 1.9,
        kp.y + 0.15,
        kp.z - Math.cos(k.st.heading) * 1.9,
        k.st.heading,
        1.1,
      );
    }
    for (const b of this.items.boots) {
      const p = tr.pointAt(b.s, b.lateral);
      this.boots.put(p.x, p.y + 0.5, p.z, p.heading + (b.dir < 0 ? Math.PI : 0), 1.3, b.age * 14);
    }
    this.boots.end();
    this.birds.begin();
    for (const b of this.items.birds) {
      const p = tr.pointAt(b.s, b.lateral);
      this.birds.put(
        p.x,
        p.y + 2.2 + Math.sin(b.age * 18) * 0.15,
        p.z,
        p.heading,
        1.4,
        0.15,
        Math.sin(b.age * 18) * 0.25,
      );
    }
    this.birds.end();
    this.sim.karts.forEach((k, i) => {
      const m = this.shields[i];
      m.visible = k.shieldT > 0 && (k.shieldT > 2 || Math.floor(k.shieldT * 8) % 2 === 0);
      if (m.visible) {
        m.position.copy(kartPos(i)).addScaledVector(UP, 0.7);
        m.rotation.y = this.t * 1.5;
      }
    });
  }

  dispose(): void {
    this.group.traverse((o) => {
      if (o instanceof THREE.Mesh) o.geometry.dispose();
    });
  }
}
