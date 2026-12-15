/**
 * Static track meshes: road ribbon with verge, edge lines, dashed centre line and kerbs; themed barriers;
 * terrain shaped flat near the road and rising away; bridge supports; start gantry; jump ramps; boost pads.
 * Everything is merged vertex-coloured geometry (few draw calls).
 */
import * as THREE from 'three';
import { BIOMES } from '../biomes/registry';
import { Rng } from '../core/rng';
import { smoothstep } from '../core/mathx';
import { TrackSpace } from '../physics/trackSpace';
import { MeshKit } from '../render/meshKit';
import { roadTexturedVC, sceneryVC, terrainTexturedVC, toonVC } from '../render/toonMaterials';
import type { TrackData } from './types';
import { buildSpecialTunnel } from './tunnels';
import { buildFarmScenery } from '../biomes/farm/scenery';

class Builder {
  pos: number[] = [];
  col: number[] = [];
  uv: number[] = [];
  quad(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3, color: THREE.Color): void {
    // a-b along the road at the left station, c-d at the right station.
    for (const v of [a, b, c, b, d, c]) {
      this.pos.push(v.x, v.y, v.z);
      this.col.push(color.r, color.g, color.b);
      this.uv.push(v.x * 0.14, v.z * 0.14);
    }
  }
  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.computeVertexNormals();
    return g;
  }
}

export interface TrackMeshes {
  group: THREE.Group;
  /** Terrain height lookup for placing dynamic things off-road. */
  terrainHeight(x: number, z: number): number;
  update?(dt: number): void;
  dispose(): void;
}

export function buildTrackMeshes(t: TrackData): TrackMeshes {
  const ts = new TrackSpace(t);
  const pal = BIOMES[t.biome].palette;
  const group = new THREE.Group();
  const C = (c: string) => new THREE.Color(c);
  const road = C(pal.road);
  const road2 = C(pal.road).multiplyScalar(0.94);
  const edge = C(pal.roadEdge);
  const verge = C(pal.verge);
  const kerbA = C(pal.kerbA);
  const kerbB = C(pal.kerbB);
  const n = t.n;
  const P = (i: number, lat: number, lift = 0) => {
    const p = new THREE.Vector3(
      t.px[i] + t.tz[i] * lat,
      ts.height(i, 0, lat) + lift,
      t.pz[i] - t.tx[i] * lat,
    );
    return p;
  };
  const isBridge = (i: number) =>
    t.features.some((f) => f.type === 'oneLaneBridge' && Math.abs(ts.delta(f.s, i)) <= f.len / 2 + 2);
  const inLoop = (i: number) =>
    ts.verticalLoops.some((vl) => {
      const d = ts.delta(vl.s, i);
      return d >= 0 && d < vl.len;
    });

  // --- Road ribbon ---
  const rb = new Builder();
  for (let i = 0; i < n; i++) {
    if (inLoop(i)) continue;
    const j = (i + 1) % n;
    const kerb = Math.abs(t.curvature[i]) > 1 / 70;
    const stripe = Math.floor(i / 3) % 2 === 0;
    const vergeCol = isBridge(i) ? C('#8d6e63') : verge;
    type St = (k: number) => number;
    const kw = kerb ? 0.9 : 0;
    const L =
      (off: number): St =>
      (k) =>
        t.wL[k] + off;
    const R =
      (off: number): St =>
      (k) =>
        -t.wR[k] - off;
    const F =
      (v: number): St =>
      () =>
        v;
    const roadCol = i % 40 < 20 ? road : road2;
    const strips: [St, St, THREE.Color, number][] = [
      [(k) => -t.bR[k], R(kw), vergeCol, 0],
      ...(kerb ? ([[R(kw), R(0), stripe ? kerbA : kerbB, 0.04]] as [St, St, THREE.Color, number][]) : []),
      [R(0), R(-0.25), edge, 0.01],
      [R(-0.25), F(-0.12), roadCol, 0],
      [F(-0.12), F(0.12), i % 8 < 4 && !isBridge(i) ? edge : roadCol, 0.01],
      [F(0.12), L(-0.25), roadCol, 0],
      [L(-0.25), L(0), edge, 0.01],
      ...(kerb ? ([[L(0), L(kw), stripe ? kerbA : kerbB, 0.04]] as [St, St, THREE.Color, number][]) : []),
      [L(kw), (k) => t.bL[k], vergeCol, 0],
    ];
    for (const [a, b, col, lift] of strips)
      rb.quad(
        P(i, a(i), lift + 0.02),
        P(j, a(j), lift + 0.02),
        P(i, b(i), lift + 0.02),
        P(j, b(j), lift + 0.02),
        col,
      );
  }
  const roadMesh = new THREE.Mesh(rb.build(), roadTexturedVC(t.biome));
  roadMesh.receiveShadow = true;
  group.add(roadMesh);

  // --- Reflective road-edge cat's-eye markers so road curves stay crystal clear at night & in tunnels ---
  const markerKit = new MeshKit();
  for (let i = 0; i < n; i += 8) {
    if (inLoop(i)) continue;
    const h = ts.headingAt(i);
    const ml = P(i, t.wL[i] - 0.15, 0.08);
    const mr = P(i, -t.wR[i] + 0.15, 0.08);
    markerKit.box(0.22, 0.08, 0.45, '#fff59d', [ml.x, ml.y, ml.z], [0, h, 0]);
    markerKit.box(0.22, 0.08, 0.45, '#fff59d', [mr.x, mr.y, mr.z], [0, h, 0]);
  }
  group.add(new THREE.Mesh(markerKit.build(), new THREE.MeshBasicMaterial({ vertexColors: true })));

  // --- Road skirt (sides down to the terrain) for raised sections ---
  const sk = new Builder();
  const skirtCol = C('#6d5a45');
  for (let i = 0; i < n; i++) {
    if (inLoop(i)) continue;
    const j = (i + 1) % n;
    for (const side of [1, -1]) {
      const bi = side > 0 ? t.bL[i] : -t.bR[i];
      const bj = side > 0 ? t.bL[j] : -t.bR[j];
      const a = P(i, bi, 0.02);
      const b = P(j, bj, 0.02);
      const depth = 2.5;
      const c = a.clone().setY(a.y - depth);
      const d = b.clone().setY(b.y - depth);
      if (side > 0) sk.quad(a, b, c, d, skirtCol);
      else sk.quad(c, d, a, b, skirtCol);
    }
  }
  group.add(
    new THREE.Mesh(sk.build(), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })),
  );

  // --- Barriers: post-and-wire fences with hay bales on the outside of tight bends ---
  const rng = new Rng(t.decorSeed);
  const posts: THREE.Vector3[] = [];
  const bales: { p: THREE.Vector3; h: number }[] = [];
  const wire = new Builder();
  const wireCol = C('#cfd8dc');
  for (let i = 0; i < n; i++) {
    if (inLoop(i)) continue;
    const j = (i + 1) % n;
    const tight = Math.abs(t.curvature[i]) > 1 / 45;
    for (const side of [1, -1]) {
      const b = (k: number) => (side > 0 ? t.bL[k] : -t.bR[k]) + side * 0.15;
      const outside = Math.sign(t.curvature[i]) === -side; // outside of the bend
      if (tight && outside) {
        if (i % 3 === 0) bales.push({ p: P(i, b(i) + side * 0.4), h: ts.headingAt(i) });
        continue;
      }
      if (i % 4 === 0) posts.push(P(i, b(i)));
      for (const hgt of [0.45, 0.8]) {
        const a = P(i, b(i), hgt);
        const c = P(j, b(j), hgt);
        const a2 = a.clone().setY(a.y + 0.04);
        const c2 = c.clone().setY(c.y + 0.04);
        wire.quad(a, c, a2, c2, wireCol);
        wire.quad(a2, c2, a, c, wireCol);
      }
    }
  }
  group.add(
    new THREE.Mesh(wire.build(), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })),
  );
  const postGeo = new THREE.CylinderGeometry(0.07, 0.08, 1.1, 5);
  postGeo.translate(0, 0.55, 0);
  const postMesh = new THREE.InstancedMesh(
    postGeo,
    new THREE.MeshLambertMaterial({ color: '#7b5e45' }),
    posts.length,
  );
  const m4 = new THREE.Matrix4();
  posts.forEach((p, k) => postMesh.setMatrixAt(k, m4.makeTranslation(p.x, p.y, p.z)));
  group.add(postMesh);
  const baleKit = new MeshKit()
    .box(1.3, 0.9, 1.0, '#e8c766', [0, 0.45, 0])
    .box(1.32, 0.08, 1.02, '#c9a646', [0, 0.6, 0])
    .box(1.32, 0.08, 1.02, '#c9a646', [0, 0.3, 0]);
  const baleMesh = new THREE.InstancedMesh(baleKit.build(), toonVC(), Math.max(1, bales.length));
  const q = new THREE.Quaternion();
  bales.forEach((b, k) => {
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), b.h + Math.PI / 2 + rng.range(-0.1, 0.1));
    baleMesh.setMatrixAt(k, m4.compose(b.p, q, new THREE.Vector3(1, 1, 1)));
  });
  baleMesh.count = bales.length;
  group.add(baleMesh);

  // --- Bridge supports where the road is high above the ground below ---
  const supports = new MeshKit();
  for (const c of t.crossings) {
    for (let ds = -60; ds <= 60; ds += 12) {
      const i = ts.wrap(c.upper + ds);
      if (Math.abs(ts.delta(i, c.upper)) < 14) continue; // keep the crossing clear
      for (const side of [1, -1]) {
        const p = P(i, side > 0 ? t.bL[i] - 0.5 : -t.bR[i] + 0.5);
        const h = p.y + 2;
        supports.cyl(0.6, 0.7, h, '#b0a99f', [p.x, p.y - h / 2, p.z], [0, 0, 0], 8);
      }
    }
    // Abutments either side of the crossing.
    for (const ds of [-18, 18]) {
      const i = ts.wrap(c.upper + ds);
      const p = P(i, 0);
      supports.box(
        t.wL[i] + t.wR[i] + 6,
        p.y,
        2,
        '#a1998f',
        [p.x, p.y / 2 - 0.3, p.z],
        [0, ts.headingAt(i), 0],
      );
    }
  }
  const tunnelUpdaters: ((dt: number) => void)[] = [];
  const flags: THREE.Mesh[] = [];
  // Start gantry: two posts, waving flags, and a red banner with a fern-green stripe.
  {
    const i = 0;
    const h = ts.headingAt(i);
    for (const side of [1, -1]) {
      const p = P(i, side > 0 ? t.bL[i] - 0.3 : -t.bR[i] + 0.3);
      supports.cyl(0.25, 0.25, 6.8, '#eeeeee', [p.x, p.y + 3.4, p.z]);
      const flag = new THREE.Mesh(
        new THREE.BoxGeometry(1.1, 0.7, 0.06),
        new THREE.MeshBasicMaterial({ color: side > 0 ? 0xff3b3b : 0xffd54f }),
      );
      flag.position.set(p.x + 0.55, p.y + 6.45, p.z);
      group.add(flag);
      flags.push(flag);
    }
    const c = P(i, (t.bL[i] - t.bR[i]) / 2, 5.6);
    const w = t.bL[i] + t.bR[i];
    supports.box(w, 1.2, 0.3, '#d32f2f', [c.x, c.y, c.z], [0, h, 0]);
    supports.box(w, 0.25, 0.34, '#43a047', [c.x, c.y - 0.45, c.z], [0, h, 0]);
    // Chequered start line on the road.
    for (let r = 0; r < 2; r++)
      for (let k = -8; k < 8; k++) {
        const lat = (k + 0.5) * ((t.wL[i] + t.wR[i]) / 16) + (t.wL[i] - t.wR[i]) / 2;
        const p = P(ts.wrap(i + r), lat, 0.035);
        supports.box(
          (t.wL[i] + t.wR[i]) / 16,
          0.02,
          1,
          (k + r) % 2 ? '#ffffff' : '#222222',
          [p.x, p.y, p.z],
          [0, h, 0],
        );
      }
  }
  // Jump ramps (kickers) and boost pads.
  for (const f of t.features) {
    if (f.type === 'jump') {
      const i = f.s;
      const h = ts.headingAt(i);
      const len = f.len;
      const hgt = len * 0.17;
      const w = t.wL[i] + t.wR[i] - 1;
      const mid = P(ts.wrap(i + Math.round(len / 2)), (t.wL[i] - t.wR[i]) / 2);
      const pitch = -Math.atan(0.17);
      supports.add(
        new THREE.BoxGeometry(w, 0.2, len).rotateX(pitch),
        '#ff8f00',
        [mid.x, mid.y + hgt / 2, mid.z],
        [0, h, 0],
      );
      for (let st = -2; st <= 2; st++)
        supports.add(
          new THREE.BoxGeometry(w * 0.9, 0.05, 0.5).translate(0, 0.12, st * 1.2).rotateX(pitch),
          '#212121',
          [mid.x, mid.y + hgt / 2, mid.z],
          [0, h, 0],
        );
    }
    if (f.type === 'boostPad') {
      const i = f.s;
      const h = ts.headingAt(i);
      const midP = P(ts.wrap(i + 2), f.lateral, 0.04);
      const basePad = new THREE.Mesh(
        new THREE.BoxGeometry(3.4, 0.05, 6.2),
        new THREE.MeshBasicMaterial({ color: 0xe53935 }),
      );
      basePad.position.set(midP.x, midP.y, midP.z);
      basePad.rotation.y = h;
      group.add(basePad);

      const arrowMat = new THREE.MeshBasicMaterial({ color: 0xffeb3b });
      for (let c = 0; c < 3; c++) {
        const p = P(ts.wrap(i + c * 2), f.lateral, 0.08);
        const chev = new THREE.Mesh(
          new THREE.ConeGeometry(1.3, 1.5, 3).rotateX(Math.PI / 2).scale(1, 0.05, 1),
          arrowMat,
        );
        chev.position.set(p.x, p.y, p.z);
        chev.rotation.y = h;
        group.add(chev);
      }
      let padT = i * 0.3;
      tunnelUpdaters.push((dt) => {
        padT += dt * 7;
        const pulse = 0.5 + 0.5 * Math.sin(padT);
        arrowMat.color.setRGB(1.0, 0.85 + pulse * 0.15, 0.15 + pulse * 0.65);
      });
      const p = P(ts.wrap(i + 2), f.lateral, 0.03);
      supports.box(3.4, 0.02, f.len, '#4fc3f7', [p.x, p.y, p.z], [0, h, 0]);
    }
    if (f.type === 'skyDrop') {
      const len = f.len;
      const peak = f.data[0] ?? 11;
      const rbSky = new Builder();
      for (let k = 0; k < len; k++) {
        const i = ts.wrap(f.s + k);
        const j = ts.wrap(f.s + k + 1);
        const u0 = k / len;
        const u1 = (k + 1) / len;
        const h0 = u0 * u0 * peak;
        const h1 = u1 * u1 * peak;
        const hw0 = Math.min(t.wL[i], t.wR[i]) - 0.5;
        const hw1 = Math.min(t.wL[j], t.wR[j]) - 0.5;
        const p0L = new THREE.Vector3(t.px[i] + t.tz[i] * hw0, t.py[i] + h0 + 0.05, t.pz[i] - t.tx[i] * hw0);
        const p0R = new THREE.Vector3(t.px[i] - t.tz[i] * hw0, t.py[i] + h0 + 0.05, t.pz[i] + t.tx[i] * hw0);
        const p1L = new THREE.Vector3(t.px[j] + t.tz[j] * hw1, t.py[j] + h1 + 0.05, t.pz[j] - t.tx[j] * hw1);
        const p1R = new THREE.Vector3(t.px[j] - t.tz[j] * hw1, t.py[j] + h1 + 0.05, t.pz[j] + t.tx[j] * hw1);
        const col = k >= len - 4 ? C('#ff8f00') : k % 4 < 2 ? road : road2;
        rbSky.quad(p0R, p1R, p0L, p1L, col);
        if (k % 6 === 0 && h0 > 0.5) {
          supports.cyl(0.28, 0.35, h0, '#78909c', [p0L.x, t.py[i] + h0 / 2, p0L.z]);
          supports.cyl(0.28, 0.35, h0, '#78909c', [p0R.x, t.py[i] + h0 / 2, p0R.z]);
        }
      }
      group.add(
        new THREE.Mesh(rbSky.build(), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })),
      );
    }
    if (f.type === 'tunnel') {
      buildSpecialTunnel(f, t, ts, P, supports, group, tunnelUpdaters);
    }
    if (f.type === 'medianSplit') {
      const medHalf = f.data[0] ?? 1.6;
      const medRb = new Builder();
      for (let k = 1; k < f.len - 1; k++) {
        const i = ts.wrap(f.s + k);
        const j = ts.wrap(f.s + k + 1);
        const t0 = Math.min(1, k / 6, (f.len - k) / 6);
        const t1 = Math.min(1, (k + 1) / 6, (f.len - k - 1) / 6);
        const w0 = medHalf * t0;
        const w1 = medHalf * t1;
        const kCol = Math.floor(k / 3) % 2 === 0 ? kerbA : kerbB;
        medRb.quad(P(i, -w0 - 0.32, 0.03), P(j, -w1 - 0.32, 0.03), P(i, -w0, 0.42), P(j, -w1, 0.42), kCol);
        medRb.quad(P(i, -w0, 0.42), P(j, -w1, 0.42), P(i, w0, 0.42), P(j, w1, 0.42), verge);
        medRb.quad(P(i, w0, 0.42), P(j, w1, 0.42), P(i, w0 + 0.32, 0.03), P(j, w1 + 0.32, 0.03), kCol);
      }
      group.add(new THREE.Mesh(medRb.build(), sceneryVC()));
      // Split-direction chevron sign at the island nose
      const noseI = ts.wrap(f.s + 3);
      const noseH = ts.headingAt(noseI);
      const noseP = P(noseI, 0, 0.42);
      supports.cyl(0.11, 0.13, 1.3, '#5d4037', [noseP.x, noseP.y + 0.65, noseP.z]);
      supports.box(1.5, 0.65, 0.14, '#ffb300', [noseP.x, noseP.y + 1.35, noseP.z], [0, noseH, 0]);
      supports.box(0.55, 0.42, 0.18, '#263238', [noseP.x, noseP.y + 1.35, noseP.z], [0, noseH, 0]);
    }
  }

  // --- Roller-Coaster Vertical 360° (Single & Double) Stunt Loops ---
  if (ts.verticalLoops.length > 0) {
    const lb = new Builder();
    const loopStruct = new MeshKit();
    const spineCol = C('#90a4ae');
    const trussCol = C('#b0bec5');
    const coasterRed = C('#d32f2f');
    const coasterGold = C('#ffb300');
    const neonCyan = C('#00e5ff');
    const neonYellow = C('#ffea00');
    for (let li = 0; li < ts.verticalLoops.length; li++) {
      const vl = ts.verticalLoops[li];
      const segs = 64 * vl.loops;
      const hw = vl.halfW;
      const baseY = t.py[ts.wrap(vl.s)];
      for (let s = 0; s < segs; s++) {
        const u0 = s / segs;
        const u1 = (s + 1) / segs;
        const p0L = ts.loopPose(li, u0, hw);
        const p0R = ts.loopPose(li, u0, -hw);
        const p1L = ts.loopPose(li, u1, hw);
        const p1R = ts.loopPose(li, u1, -hw);
        const V = (p: typeof p0L, upOff: number) =>
          new THREE.Vector3(p.x + p.upX * upOff, p.y + p.upY * upOff, p.z + p.upZ * upOff);

        // Bright red-and-gold striped coaster deck + glowing cyan edges + centre chevrons
        const v0L = V(p0L, 0.04);
        const v0R = V(p0R, 0.04);
        const v1L = V(p1L, 0.04);
        const v1R = V(p1R, 0.04);
        const b0L = V(p0L, -0.65);
        const b0R = V(p0R, -0.65);
        const b1L = V(p1L, -0.65);
        const b1R = V(p1R, -0.65);
        const col = s % 4 < 2 ? coasterRed : coasterGold;
        lb.quad(v0R, v1R, v0L, v1L, col);
        const e0L = V(ts.loopPose(li, u0, hw - 0.5), 0.07);
        const e1L = V(ts.loopPose(li, u1, hw - 0.5), 0.07);
        const e0R = V(ts.loopPose(li, u0, -hw + 0.5), 0.07);
        const e1R = V(ts.loopPose(li, u1, -hw + 0.5), 0.07);
        lb.quad(e0L, e1L, v0L, v1L, neonCyan);
        lb.quad(v0R, v1R, e0R, e1R, neonCyan);
        if (s % 4 < 2) {
          const c0L = V(ts.loopPose(li, u0, 1.2), 0.07);
          const c1L = V(ts.loopPose(li, u1, 0.25), 0.07);
          const c0R = V(ts.loopPose(li, u0, -1.2), 0.07);
          const c1R = V(ts.loopPose(li, u1, -0.25), 0.07);
          lb.quad(c0R, c1R, c0L, c1L, neonYellow);
        }
        lb.quad(b0L, b1L, b0R, b1R, spineCol);
        lb.quad(b0L, b1L, v0L, v1L, trussCol);
        lb.quad(v0R, v1R, b0R, b1R, trussCol);

        // Tall glowing coaster rails + open lattice cross-ties + bright beacon lights
        const r0L = V(p0L, 0.95);
        const r1L = V(p1L, 0.95);
        const r0R = V(p0R, 0.95);
        const r1R = V(p1R, 0.95);
        const railCol = s % 2 === 0 ? neonCyan : C('#ffffff');
        lb.quad(v0L, v1L, r0L, r1L, railCol);
        lb.quad(r0R, r1R, v0R, v1R, railCol);

        if (s % 4 === 0) {
          const mid0 = ts.loopPose(li, u0, 0);
          loopStruct.box(
            hw * 2 + 0.8,
            0.3,
            0.3,
            '#b0bec5',
            [mid0.x - mid0.upX * 0.4, mid0.y - mid0.upY * 0.4, mid0.z - mid0.upZ * 0.4],
          );
        }
        if (s % 5 === 0) {
          loopStruct.box(0.45, 0.45, 0.45, '#ffea00', [r0L.x, r0L.y + 0.15, r0L.z]);
          loopStruct.box(0.45, 0.45, 0.45, '#ffea00', [r0R.x, r0R.y + 0.15, r0R.z]);
        }
      }
      // A-frame steel support towers anchored to the ground for each loop
      for (let k = 0; k < vl.loops; k++) {
        for (const frac of [0.25, 0.5, 0.75]) {
          const u = (k + frac) / vl.loops;
          const pL = ts.loopPose(li, u, hw + 0.6);
          const pR = ts.loopPose(li, u, -hw - 0.6);
          const hL = Math.max(1, pL.y - baseY);
          const hR = Math.max(1, pR.y - baseY);
          loopStruct.cyl(0.32, 0.48, hL, '#78909c', [pL.x, baseY + hL / 2, pL.z]);
          loopStruct.cyl(0.32, 0.48, hR, '#78909c', [pR.x, baseY + hR / 2, pR.z]);
        }
      }
      // Glowing neon entry & exit arch gates so the loop is unmistakable from down the road
      for (const gateS of [vl.s - 1, vl.s + vl.len + 1]) {
        const gi = ts.wrap(gateS);
        const gh = ts.headingAt(gi);
        const gL = P(gi, hw + 0.4);
        const gR = P(gi, -hw - 0.4);
        const gC = P(gi, 0, 6.4);
        supports.cyl(0.35, 0.4, 6.6, '#00e5ff', [gL.x, gL.y + 3.3, gL.z]);
        supports.cyl(0.35, 0.4, 6.6, '#00e5ff', [gR.x, gR.y + 3.3, gR.z]);
        supports.box(hw * 2 + 1.6, 1.3, 0.55, '#d32f2f', [gC.x, gC.y, gC.z], [0, gh, 0]);
        supports.box(hw * 2 + 1.2, 0.45, 0.62, '#ffea00', [gC.x, gC.y, gC.z], [0, gh, 0]);
      }
      // Entry boost chevrons on the approach
      const h = ts.headingAt(ts.wrap(vl.s));
      const ep = P(ts.wrap(vl.s + 1), 0, 0.05);
      supports.box(4.8, 0.06, 5.0, '#00e5ff', [ep.x, ep.y, ep.z], [0, h, 0]);
      supports.box(3.2, 0.08, 2.8, '#ffea00', [ep.x, ep.y + 0.02, ep.z], [0, h, 0]);
    }
    group.add(
      new THREE.Mesh(lb.build(), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })),
      new THREE.Mesh(loopStruct.build(), toonVC()),
    );
  }

  // --- Diverging Fork-Split Branches ---
  if (t.branches && t.branches.length > 0) {
    const brBuilder = new Builder();
    for (const br of t.branches) {
      const PB = (i: number, lat: number, lift = 0) =>
        new THREE.Vector3(br.px[i] + br.tz[i] * lat, br.py[i] + lift, br.pz[i] - br.tx[i] * lat);
      for (let i = 0; i < br.n - 1; i++) {
        const j = i + 1;
        const rCol = i % 24 < 12 ? road : road2;
        const l0 = 0.02 + Math.min(1, i / 4, (br.n - 1 - i) / 4) * 0.035;
        const l1 = 0.02 + Math.min(1, j / 4, (br.n - 1 - j) / 4) * 0.035;
        brBuilder.quad(PB(i, -br.bR[i], l0), PB(j, -br.bR[j], l1), PB(i, -br.wR[i] - 0.35, l0), PB(j, -br.wR[j] - 0.35, l1), verge);
        brBuilder.quad(PB(i, -br.wR[i] - 0.35, l0), PB(j, -br.wR[j] - 0.35, l1), PB(i, -br.wR[i], l0), PB(j, -br.wR[j], l1), edge);
        brBuilder.quad(PB(i, -br.wR[i], l0), PB(j, -br.wR[j], l1), PB(i, br.wL[i], l0), PB(j, br.wL[j], l1), rCol);
        brBuilder.quad(PB(i, br.wL[i], l0), PB(j, br.wL[j], l1), PB(i, br.wL[i] + 0.35, l0), PB(j, br.wL[j] + 0.35, l1), edge);
        brBuilder.quad(PB(i, br.wL[i] + 0.35, l0), PB(j, br.wL[j] + 0.35, l1), PB(i, br.bL[i], l0), PB(j, br.bL[j], l1), verge);
        if (i % 6 < 3) {
          brBuilder.quad(PB(i, -0.15, l0 + 0.015), PB(j, -0.15, l1 + 0.015), PB(i, 0.15, l0 + 0.015), PB(j, 0.15, l1 + 0.015), edge);
        }
      }
      // Fork entry guide posts
      if (br.n > 6) {
        const gP = PB(3, br.wL[3] + 0.8, 0.05);
        const gH = Math.atan2(br.tx[3], br.tz[3]);
        supports.cyl(0.11, 0.13, 1.4, '#5d4037', [gP.x, gP.y + 0.7, gP.z]);
        supports.box(0.85, 0.5, 0.14, '#ffb300', [gP.x, gP.y + 1.4, gP.z], [0, gH, 0]);
      }
    }
    group.add(new THREE.Mesh(brBuilder.build(), sceneryVC()));
  }
  const supportMesh = new THREE.Mesh(supports.build(), toonVC());
  group.add(supportMesh);

  // --- Terrain ---
  const terrain = buildTerrain(t, ts, pal.ground, pal.groundFar);
  terrain.mesh.receiveShadow = true;
  group.add(terrain.mesh);

  // --- Biome scenery (landmarks, vegetation, animals) ---
  const scenery = buildFarmScenery(t, ts, terrain.height);
  scenery.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  group.add(scenery);

  const spinners = (scenery.userData.spinners ?? []) as { hub: THREE.Object3D; speed: number }[];

  let animT = 0;
  return {
    group,
    terrainHeight: terrain.height,
    update(dt: number) {
      animT += dt;
      for (const s of spinners) s.hub.rotation.z += s.speed * dt;
      for (let fi = 0; fi < flags.length; fi++) {
        flags[fi].rotation.y = Math.sin(animT * 6 + fi) * 0.35;
      }
      for (const u of tunnelUpdaters) u(dt);
    },
    dispose() {
      group.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
      });
    },
  };
}

/** Terrain heightfield: road level near the road, gentle hills away from it. */
function buildTerrain(t: TrackData, ts: TrackSpace, near: string, far: string) {
  let minX = Infinity,
    maxX = -Infinity,
    minZ = Infinity,
    maxZ = -Infinity;
  for (let i = 0; i < t.n; i++) {
    minX = Math.min(minX, t.px[i]);
    maxX = Math.max(maxX, t.px[i]);
    minZ = Math.min(minZ, t.pz[i]);
    maxZ = Math.max(maxZ, t.pz[i]);
  }
  const pad = 420;
  minX -= pad;
  maxX += pad;
  minZ -= pad;
  maxZ += pad;
  const cell = 7;
  const nx = Math.ceil((maxX - minX) / cell) + 1;
  const nz = Math.ceil((maxZ - minZ) / cell) + 1;
  const rng = new Rng(`${t.decorSeed}|terrain`);
  const waves = Array.from({ length: 6 }, (_, k) => ({
    fx: rng.range(0.004, 0.012) * (k + 1) * 0.6,
    fz: rng.range(0.004, 0.012) * (k + 1) * 0.6,
    ph: rng.range(0, 6.28),
    a: rng.range(4, 9) / (k + 1),
  }));
  const hills = (x: number, z: number) => {
    let h = 0;
    for (const w of waves) h += Math.sin(x * w.fx + w.ph) * Math.cos(z * w.fz - w.ph) * w.a;
    return h + 6;
  };
  // Nearest road sample per vertex via a coarse spatial hash.
  const cellH = 24;
  const hash = new Map<number, number[]>();
  const key = (a: number, b: number) => a * 92821 + b;
  for (let i = 0; i < t.n; i += 2) {
    const k = key(Math.floor(t.px[i] / cellH), Math.floor(t.pz[i] / cellH));
    let a = hash.get(k);
    if (!a) hash.set(k, (a = []));
    a.push(i);
  }
  const nearest = (x: number, z: number) => {
    const cx = Math.floor(x / cellH);
    const cz = Math.floor(z / cellH);
    let best = Infinity;
    let yLow = Infinity;
    let bw = 12;
    for (let r = 1; r <= 3; r++) {
      for (let gx = cx - r; gx <= cx + r; gx++)
        for (let gz = cz - r; gz <= cz + r; gz++) {
          const a = hash.get(key(gx, gz));
          if (!a) continue;
          for (const i of a) {
            const d = Math.hypot(x - t.px[i], z - t.pz[i]) - Math.max(t.bL[i], t.bR[i]);
            if (d < best) {
              best = d;
              bw = Math.max(t.bL[i], t.bR[i]);
            }
            // Lowest road within reach (so the ground under a bridge follows the lower road).
            if (d < 6) yLow = Math.min(yLow, t.py[i] - Math.abs(Math.tan(t.bank[i])) * bw);
          }
        }
      if (best < Infinity) break;
    }
    return { d: best, y: yLow === Infinity ? null : yLow };
  };
  const heights = new Float32Array(nx * nz);
  const roadY = new Float32Array(nx * nz).fill(NaN);
  // First pass: distances and local road heights.
  const dist = new Float32Array(nx * nz);
  for (let zi = 0; zi < nz; zi++)
    for (let xi = 0; xi < nx; xi++) {
      const x = minX + xi * cell;
      const z = minZ + zi * cell;
      const r = nearest(x, z);
      dist[zi * nx + xi] = r.d;
      if (r.y !== null) roadY[zi * nx + xi] = r.y;
    }
  // Base level from the nearest road height (spread outward by a few relaxation passes).
  const base = Float32Array.from(roadY);
  let mean = 0;
  for (let i = 0; i < t.n; i++) mean += t.py[i];
  mean /= t.n;
  for (let i = 0; i < base.length; i++) if (Number.isNaN(base[i])) base[i] = mean;
  for (let pass = 0; pass < 6; pass++)
    for (let zi = 1; zi < nz - 1; zi++)
      for (let xi = 1; xi < nx - 1; xi++) {
        const k = zi * nx + xi;
        if (!Number.isNaN(roadY[k])) continue;
        base[k] = (base[k - 1] + base[k + 1] + base[k - nx] + base[k + nx]) / 4;
      }
  for (let zi = 0; zi < nz; zi++)
    for (let xi = 0; xi < nx; xi++) {
      const k = zi * nx + xi;
      const d = Math.min(400, dist[k]);
      const x = minX + xi * cell;
      const z = minZ + zi * cell;
      const rise = smoothstep(4, 90, d);
      heights[k] = base[k] - 0.45 + (hills(x, z) + d * 0.04) * rise;
      if (d < 2) heights[k] = Math.min(heights[k], base[k] - 0.6);
    }
  const geo = new THREE.PlaneGeometry(maxX - minX, maxZ - minZ, nx - 1, nz - 1);
  geo.rotateX(-Math.PI / 2);
  geo.translate((minX + maxX) / 2, 0, (minZ + maxZ) / 2);
  const pos = geo.attributes.position;
  const col = new Float32Array(pos.count * 3);
  const cNear = new THREE.Color(near);
  const cFar = new THREE.Color(far);
  const tmp = new THREE.Color();
  for (let v = 0; v < pos.count; v++) {
    const x = pos.getX(v);
    const z = pos.getZ(v);
    const xi = Math.round((x - minX) / cell);
    const zi = Math.round((z - minZ) / cell);
    const k = Math.min(nz - 1, Math.max(0, zi)) * nx + Math.min(nx - 1, Math.max(0, xi));
    pos.setY(v, heights[k]);
    const f = smoothstep(10, 160, Math.min(400, dist[k]));
    const jitter = (Math.sin(x * 0.31) * Math.cos(z * 0.27) + 1) * 0.04;
    tmp
      .copy(cNear)
      .lerp(cFar, f)
      .offsetHSL(0, 0, jitter - 0.04);
    col[v * 3] = tmp.r;
    col[v * 3 + 1] = tmp.g;
    col[v * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, terrainTexturedVC(t.biome));
  const height = (x: number, z: number) => {
    const fx = (x - minX) / cell;
    const fz = (z - minZ) / cell;
    const xi = Math.max(0, Math.min(nx - 2, Math.floor(fx)));
    const zi = Math.max(0, Math.min(nz - 2, Math.floor(fz)));
    const tx = Math.min(1, Math.max(0, fx - xi));
    const tz = Math.min(1, Math.max(0, fz - zi));
    const h00 = heights[zi * nx + xi];
    const h10 = heights[zi * nx + xi + 1];
    const h01 = heights[(zi + 1) * nx + xi];
    const h11 = heights[(zi + 1) * nx + xi + 1];
    return (h00 * (1 - tx) + h10 * tx) * (1 - tz) + (h01 * (1 - tx) + h11 * tx) * tz;
  };
  void ts;
  return { mesh, height };
}
