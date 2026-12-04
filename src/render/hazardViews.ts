/** Visuals for sim hazards: crossing sheep, the farm tractor and warning signs. Reads sim state only. */
import * as THREE from 'three';
import type { HazardsModule } from '../race/hazards';
import type { RaceSim } from '../race/raceSim';
import { MeshKit } from './meshKit';
import { toonVC } from './toonMaterials';

function sheepGeo(): THREE.BufferGeometry {
  return new MeshKit()
    .sphere(0.6, '#f5f5f5', [0, 0.8, 0], [1.1, 1, 1.35], 10)
    .sphere(0.27, '#3e3e3e', [0, 0.95, 0.8], [0.9, 1, 1.1], 8)
    .sphere(0.1, '#3e3e3e', [0.24, 1.05, 0.72], [1.4, 0.6, 0.8], 6)
    .sphere(0.1, '#3e3e3e', [-0.24, 1.05, 0.72], [1.4, 0.6, 0.8], 6)
    .cyl(0.07, 0.07, 0.55, '#3e3e3e', [0.3, 0.27, 0.35])
    .cyl(0.07, 0.07, 0.55, '#3e3e3e', [-0.3, 0.27, 0.35])
    .cyl(0.07, 0.07, 0.55, '#3e3e3e', [0.3, 0.27, -0.35])
    .cyl(0.07, 0.07, 0.55, '#3e3e3e', [-0.3, 0.27, -0.35])
    .build();
}

function tractorGeo(): THREE.BufferGeometry {
  const k = new MeshKit();
  k.box(1.3, 0.9, 2.6, '#c8342b', [0, 1.0, 0.3]); // body and bonnet
  k.box(1.5, 0.25, 1.2, '#2a2a2a', [0, 0.62, -0.6]);
  k.box(1.4, 1.3, 1.1, '#c8342b', [0, 2.0, -0.6]); // cab
  k.box(1.2, 0.8, 0.05, '#bfe3f2', [0, 2.1, -0.04]); // windscreen
  k.box(1.6, 0.1, 1.4, '#e8e2d0', [0, 2.7, -0.6]); // roof
  k.cyl(0.08, 0.08, 1.0, '#555', [0.45, 2.0, 1.2]); // exhaust
  for (const x of [1.0, -1.0]) {
    k.cyl(0.75, 0.75, 0.5, '#222', [x, 0.75, -0.8], [0, 0, Math.PI / 2], 16);
    k.cyl(0.35, 0.35, 0.52, '#f2c14e', [x, 0.75, -0.8], [0, 0, Math.PI / 2], 10);
    k.cyl(0.42, 0.42, 0.35, '#222', [x * 0.85, 0.42, 1.25], [0, 0, Math.PI / 2], 12);
    k.cyl(0.2, 0.2, 0.37, '#f2c14e', [x * 0.85, 0.42, 1.25], [0, 0, Math.PI / 2], 8);
  }
  k.sphere(0.12, '#ffb300', [0, 2.82, -0.6], [1, 0.8, 1], 8); // beacon
  return k.build();
}

function signGeo(): THREE.BufferGeometry {
  const k = new MeshKit();
  k.cyl(0.06, 0.06, 2.2, '#9e9e9e', [0, 1.1, 0]);
  k.box(1.0, 1.0, 0.06, '#f2c230', [0, 2.3, 0], [0, 0, Math.PI / 4]);
  k.box(1.1, 1.1, 0.04, '#222', [0, 2.3, -0.02], [0, 0, Math.PI / 4]);
  k.sphere(0.22, '#222', [-0.05, 2.28, 0.05], [1.4, 0.9, 0.3], 8); // sheep silhouette
  k.sphere(0.09, '#222', [0.26, 2.36, 0.05], [1, 1, 0.3], 6);
  return k.build();
}

export class HazardViews {
  readonly group = new THREE.Group();
  private sheep: THREE.InstancedMesh;
  private tractors: THREE.Mesh[] = [];
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler(0, 0, 0, 'YXZ');
  private v = new THREE.Vector3();
  private one = new THREE.Vector3(1, 1, 1);
  private t = 0;

  constructor(
    private sim: RaceSim,
    private hz: HazardsModule,
  ) {
    const mat = toonVC();
    this.sheep = new THREE.InstancedMesh(sheepGeo(), mat, Math.max(1, hz.crossings.length * 8));
    this.sheep.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.sheep.frustumCulled = false;
    this.sheep.count = 0;
    this.group.add(this.sheep);
    const tg = tractorGeo();
    for (let i = 0; i < hz.tractors.length; i++) {
      const m = new THREE.Mesh(tg, mat);
      this.tractors.push(m);
      this.group.add(m);
    }
    // Warning signs 70 m before each crossing, on the left verge.
    const sg = signGeo();
    const tr = sim.track;
    for (const f of hz.crossings) {
      const s = tr.wrap(f.s - 70);
      const p = tr.pointAt(s, tr.t.wL[s] + 1.6);
      const m = new THREE.Mesh(sg, mat);
      m.position.set(p.x, tr.t.py[s], p.z);
      m.rotation.y = p.heading + Math.PI;
      this.group.add(m);
    }
  }

  render(dt: number): void {
    this.t += dt;
    const tr = this.sim.track;
    let n = 0;
    for (const f of this.hz.crossings) {
      for (const sh of this.hz.sheep(f, this.sim.time)) {
        const p = tr.pointAt(sh.s, sh.lateral);
        const bob = sh.walking ? Math.abs(Math.sin(this.t * 10 + sh.s)) * 0.12 : 0;
        this.e.set(
          0,
          p.heading + (sh.facing > 0 ? Math.PI / 2 : -Math.PI / 2),
          sh.walking ? Math.sin(this.t * 10 + sh.s) * 0.08 : 0,
        );
        this.m.compose(this.v.set(p.x, p.y + bob, p.z), this.q.setFromEuler(this.e), this.one);
        this.sheep.setMatrixAt(n++, this.m);
      }
    }
    this.sheep.count = n;
    this.sheep.instanceMatrix.needsUpdate = true;
    this.tractors.forEach((m, i) => {
      const p = this.hz.tractor(i, this.sim.time);
      m.visible = p.onRoad;
      if (!p.onRoad) return;
      const w = tr.pointAt(p.s, p.lateral + (1 - p.gate) * 4);
      m.position.set(w.x, w.y + Math.sin(this.t * 14) * 0.03, w.z);
      m.rotation.y = w.heading + (1 - p.gate) * 0.6;
    });
  }

  dispose(): void {
    this.group.traverse((o) => {
      if (o instanceof THREE.Mesh) o.geometry.dispose();
    });
  }
}
