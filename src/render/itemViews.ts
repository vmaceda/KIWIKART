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

function parachuteGeo(): THREE.BufferGeometry {
  const k = new MeshKit();
  // Chilly bin payload
  k.box(0.85, 0.55, 0.58, '#1e88e5', [0, 0, 0]);
  k.box(0.92, 0.14, 0.64, '#f5f5f5', [0, 0.3, 0]);
  // Parachute cords + red-and-white canopy
  k.cyl(0.02, 0.02, 1.5, '#eeeeee', [-0.38, 1.05, 0], [0, 0, 0.25]);
  k.cyl(0.02, 0.02, 1.5, '#eeeeee', [0.38, 1.05, 0], [0, 0, -0.25]);
  k.sphere(1.15, '#e53935', [0, 1.85, 0], [1.1, 0.55, 1.1]);
  k.sphere(0.75, '#ffffff', [0, 2.02, 0], [1.0, 0.45, 1.0]);
  return k.build();
}

function coneGeo(): THREE.BufferGeometry {
  const k = new MeshKit();
  k.box(1.1, 0.12, 1.1, '#263238', [0, 0.06, 0]);
  k.cone(0.42, 1.15, '#ff6f00', [0, 0.65, 0]);
  k.cyl(0.24, 0.3, 0.22, '#ffffff', [0, 0.68, 0]);
  return k.build();
}

function jandalGeo(): THREE.BufferGeometry {
  const k = new MeshKit();
  k.box(0.55, 0.14, 1.15, '#0288d1', [0, 0.12, 0]);
  k.torus(0.22, 0.05, '#ffd54f', [0, 0.22, 0.12], [Math.PI / 2, 0, 0]);
  return k.build();
}

function stampedeGeo(): THREE.BufferGeometry {
  const k = new MeshKit();
  k.sphere(0.62, '#f5f5f0', [0, 0.55, 0], [0.9, 0.85, 1.25]);
  k.sphere(0.32, '#2a2238', [0, 0.68, 0.68]);
  return k.build();
}

export class ItemViews {
  readonly group = new THREE.Group();
  private bins: Pool;
  private kiwis: Pool;
  private pavs: Pool;
  private boots: Pool;
  private birds: Pool;
  private parachutes: Pool;
  private cones: Pool;
  private jandals: Pool;
  private stampedes: Pool;
  private bubbles: THREE.Group[] = [];
  private cyclones: THREE.Mesh[] = [];
  private shields: THREE.Mesh[] = [];
  private reflectors: THREE.Mesh[] = [];
  private magnets: THREE.Mesh[] = [];
  private t = 0;

  constructor(
    private sim: RaceSim,
    private items: ItemsModule,
  ) {
    const mat = toonVC();
    this.bins = new Pool(chillyBinGeo(), Math.max(1, items.bins.length + 12), mat);
    this.kiwis = new Pool(kiwifruitGeo(), items.kiwis.length + 64, mat);
    this.pavs = new Pool(pavGeo(), 24, mat);
    this.boots = new Pool(gumbootGeo(), 24, mat);
    this.birds = new Pool(kereruGeo(), 12, mat);
    this.parachutes = new Pool(parachuteGeo(), 6, mat);
    this.cones = new Pool(coneGeo(), 14, mat);
    this.jandals = new Pool(jandalGeo(), 12, mat);
    this.stampedes = new Pool(stampedeGeo(), 24, mat);
    for (const p of [
      this.bins,
      this.kiwis,
      this.pavs,
      this.boots,
      this.birds,
      this.parachutes,
      this.cones,
      this.jandals,
      this.stampedes,
    ])
      this.group.add(p.mesh);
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
    const bubbleOuterMat = new THREE.MeshToonMaterial({
      color: 0x7dd3fc,
      emissive: 0x0284c7,
      transparent: true,
      opacity: 0.42,
    });
    const bubbleInnerMat = new THREE.MeshBasicMaterial({ color: 0xa3e635, wireframe: true });
    const bubbleOuterGeo = new THREE.SphereGeometry(2.1, 18, 14);
    const bubbleInnerGeo = new THREE.IcosahedronGeometry(1.5, 1);
    for (let i = 0; i < 6; i++) {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(bubbleOuterGeo, bubbleOuterMat), new THREE.Mesh(bubbleInnerGeo, bubbleInnerMat));
      g.visible = false;
      this.bubbles.push(g);
      this.group.add(g);
    }
    const reflectMat = new THREE.MeshBasicMaterial({
      color: 0xffd54f,
      wireframe: true,
      transparent: true,
      opacity: 0.8,
    });
    const reflectGeo = new THREE.OctahedronGeometry(1.75, 1);
    const magnetMat = new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.75 });
    const magnetGeo = new THREE.TorusGeometry(1.45, 0.08, 6, 20);
    for (let i = 0; i < sim.karts.length; i++) {
      const r = new THREE.Mesh(reflectGeo, reflectMat);
      r.visible = false;
      this.reflectors.push(r);
      const mg = new THREE.Mesh(magnetGeo, magnetMat);
      mg.rotation.x = Math.PI / 2;
      mg.visible = false;
      this.magnets.push(mg);
      this.group.add(r, mg);
    }
    const cycMat = new THREE.MeshToonMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      transparent: true,
      opacity: 0.65,
    });
    const cycGeo = new THREE.ConeGeometry(2.1, 4.4, 12, 1, true);
    cycGeo.rotateX(Math.PI);
    for (let i = 0; i < 6; i++) {
      const cyc = new THREE.Mesh(cycGeo, cycMat);
      cyc.visible = false;
      this.cyclones.push(cyc);
      this.group.add(cyc);
    }
  }

  /** Make every pool draw once (used for the load-time shader warm-up). */
  warm(): void {
    for (const p of [
      this.bins,
      this.kiwis,
      this.pavs,
      this.boots,
      this.birds,
      this.parachutes,
      this.cones,
      this.jandals,
      this.stampedes,
    ]) {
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
      if (h.id !== 'gumboot' && h.id !== 'tripleGumboots') continue;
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

    this.parachutes.begin();
    for (const ch of this.items.parachutes) {
      const p = tr.pointAt(ch.s, ch.lateral);
      const sway = ch.height > 0.2 ? Math.sin(this.t * 2.5 + ch.phase) * 0.2 : 0;
      this.parachutes.put(p.x, p.y + 0.5 + ch.height, p.z, spin * 0.6, 1.1, 0, sway);
    }
    this.parachutes.end();

    this.cones.begin();
    for (const c of this.items.cones) {
      const p = tr.pointAt(c.s, c.lateral);
      this.cones.put(p.x, p.y, p.z, p.heading, 1.1);
    }
    this.cones.end();

    this.jandals.begin();
    for (const j of this.items.jandals) {
      const p = tr.pointAt(j.s, j.lateral);
      this.jandals.put(p.x, p.y + 0.65, p.z, j.age * 16, 1.3);
    }
    this.jandals.end();

    this.stampedes.begin();
    for (const sh of this.items.stampedes) {
      const p = tr.pointAt(sh.s, sh.lateral);
      const hop = Math.abs(Math.sin(sh.age * 14)) * 0.35;
      this.stampedes.put(p.x, p.y + hop, p.z, p.heading, 1.1);
    }
    this.stampedes.end();

    this.sim.karts.forEach((k, i) => {
      const m = this.shields[i];
      m.visible = k.shieldT > 0 && (k.shieldT > 2 || Math.floor(k.shieldT * 8) % 2 === 0);
      if (m.visible) {
        m.position.copy(kartPos(i)).addScaledVector(UP, 0.7);
        m.rotation.y = this.t * 1.5;
      }
    });
    for (let i = 0; i < this.bubbles.length; i++) {
      const g = this.bubbles[i];
      const b = this.items.bubbles[i];
      g.visible = !!b;
      if (b) {
        const p = tr.pointAt(b.s, b.lateral);
        g.position.set(p.x, p.y + 2.1 + b.yOffset, p.z);
        g.rotation.y = p.heading;
        g.children[0].rotation.x = b.age * 10;
        g.children[1].rotation.x = b.age * 10;
        g.children[1].rotation.z = b.age * 5;
      }
    }
    this.sim.karts.forEach((_, i) => {
      const r = this.reflectors[i];
      const rt = this.items.reflectT[i] ?? 0;
      r.visible = rt > 0 && (rt > 2 || Math.floor(rt * 8) % 2 === 0);
      if (r.visible) {
        r.position.copy(kartPos(i)).addScaledVector(UP, 0.75);
        r.rotation.y = -this.t * 2.5;
        r.rotation.x = this.t * 1.2;
      }
      const mg = this.magnets[i];
      const mt = this.items.magnetT[i] ?? 0;
      mg.visible = mt > 0;
      if (mg.visible) {
        mg.position.copy(kartPos(i)).addScaledVector(UP, 0.35);
        mg.rotation.z = this.t * 4;
      }
    });
    for (let i = 0; i < this.cyclones.length; i++) {
      const cyc = this.cyclones[i];
      const c = this.items.cyclones[i];
      cyc.visible = !!c;
      if (c) {
        const p = tr.pointAt(c.s, c.lateral);
        cyc.position.set(p.x, p.y + 2.2, p.z);
        cyc.rotation.y = this.t * 14;
      }
    }
  }

  dispose(): void {
    this.group.traverse((o) => {
      if (o instanceof THREE.Mesh) o.geometry.dispose();
    });
  }
}
