/**
 * Procedural mesh kit: build smooth primitives, colour them per vertex, transform, and merge into a single
 * geometry (one draw call per character or prop group).
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export type V3 = [number, number, number];

export class MeshKit {
  private parts: THREE.BufferGeometry[] = [];

  add(
    geo: THREE.BufferGeometry,
    color: string | number,
    pos: V3 = [0, 0, 0],
    rot: V3 = [0, 0, 0],
    scale: V3 = [1, 1, 1],
  ): this {
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.deleteAttribute('uv');
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(...pos),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rot[0], rot[1], rot[2], 'YXZ')),
      new THREE.Vector3(...scale),
    );
    g.applyMatrix4(m);
    const c = new THREE.Color(color);
    const n = g.attributes.position.count;
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      col[i * 3] = c.r;
      col[i * 3 + 1] = c.g;
      col[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.parts.push(g);
    return this;
  }

  sphere(
    r: number,
    color: string | number,
    pos: V3,
    scale: V3 = [1, 1, 1],
    seg = 14,
    rot: V3 = [0, 0, 0],
  ): this {
    return this.add(
      new THREE.SphereGeometry(r, seg, Math.max(6, Math.round(seg * 0.7))),
      color,
      pos,
      rot,
      scale,
    );
  }

  box(w: number, h: number, d: number, color: string | number, pos: V3, rot: V3 = [0, 0, 0]): this {
    return this.add(new THREE.BoxGeometry(w, h, d), color, pos, rot);
  }

  cyl(
    rTop: number,
    rBot: number,
    h: number,
    color: string | number,
    pos: V3,
    rot: V3 = [0, 0, 0],
    seg = 12,
  ): this {
    return this.add(new THREE.CylinderGeometry(rTop, rBot, h, seg), color, pos, rot);
  }

  cone(r: number, h: number, color: string | number, pos: V3, rot: V3 = [0, 0, 0], seg = 10): this {
    return this.add(new THREE.ConeGeometry(r, h, seg), color, pos, rot);
  }

  capsule(r: number, len: number, color: string | number, pos: V3, rot: V3 = [0, 0, 0]): this {
    return this.add(new THREE.CapsuleGeometry(r, len, 4, 10), color, pos, rot);
  }

  torus(
    r: number,
    tube: number,
    color: string | number,
    pos: V3,
    rot: V3 = [0, 0, 0],
    arc = Math.PI * 2,
  ): this {
    return this.add(new THREE.TorusGeometry(r, tube, 8, 16, arc), color, pos, rot);
  }

  /** Mirror the last `count` parts across x (for symmetric limbs). */
  mirrorLast(count = 1): this {
    const last = this.parts.slice(-count);
    for (const g of last) {
      const m = g.clone();
      m.applyMatrix4(new THREE.Matrix4().makeScale(-1, 1, 1));
      // Fix winding after a negative scale.
      const pos = m.attributes.position;
      const nor = m.attributes.normal;
      const col = m.attributes.color;
      for (let i = 0; i < pos.count; i += 3) {
        for (const attr of [pos, nor, col]) {
          const a = attr.array as Float32Array;
          for (let c = 0; c < 3; c++) {
            const t = a[(i + 1) * 3 + c];
            a[(i + 1) * 3 + c] = a[(i + 2) * 3 + c];
            a[(i + 2) * 3 + c] = t;
          }
        }
      }
      this.parts.push(m);
    }
    return this;
  }

  get count(): number {
    return this.parts.length;
  }

  build(): THREE.BufferGeometry {
    const g = mergeGeometries(this.parts, false);
    if (!g) throw new Error('merge failed');
    g.computeBoundingSphere();
    return g;
  }
}
