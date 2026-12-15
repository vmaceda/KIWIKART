/**
 * Pooled particle effects in one draw call: drift sparks (fern / kōwhai / pōhutukawa), boost puffs, dust,
 * steam, petals, dizzy stars. Purely visual: uses UI randomness, never touches the simulation.
 */
import * as THREE from 'three';
import { uiRandom } from '../core/rng';

const MAX = 900;
const MAX_SKIDS = 240;

export const TIER_COLOURS = ['#ffffff', '#7ed957', '#ffd23f', '#ff3b3b'];

export class Effects {
  readonly points: THREE.Points;
  readonly skids: THREE.InstancedMesh;
  private skidIdx = 0;
  private skidM = new THREE.Matrix4();
  private skidQ = new THREE.Quaternion();
  private skidS = new THREE.Vector3(1, 1, 1);
  private skidP = new THREE.Vector3();
  private pos = new Float32Array(MAX * 3);
  private col = new Float32Array(MAX * 3);
  private size = new Float32Array(MAX);
  private vel = new Float32Array(MAX * 3);
  private life = new Float32Array(MAX);
  private maxLife = new Float32Array(MAX);
  private grav = new Float32Array(MAX);
  private baseSize = new Float32Array(MAX);
  private next = 0;
  reducedMotion = false;

  constructor() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('size', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    const m = new THREE.ShaderMaterial({
      uniforms: { scale: { value: 600 } },
      vertexShader: /* glsl */ `
        attribute float size;
        varying vec3 vCol;
        uniform float scale;
        void main() {
          vCol = color;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = size * scale / -mv.z;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vCol;
        void main() {
          vec2 d = gl_PointCoord - 0.5;
          float r = dot(d, d);
          if (r > 0.25) discard;
          float a = smoothstep(0.25, 0.06, r) * 0.88;
          gl_FragColor = vec4(vCol, a);
        }`,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });
    this.points = new THREE.Points(g, m);
    this.points.frustumCulled = false;

    const skidGeo = new THREE.PlaneGeometry(0.32, 0.85).rotateX(-Math.PI / 2);
    const skidMat = new THREE.MeshBasicMaterial({
      color: 0x1c1c1c,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    this.skids = new THREE.InstancedMesh(skidGeo, skidMat, MAX_SKIDS);
    this.skids.frustumCulled = false;
    this.skids.count = 0;
  }

  addSkid(x: number, y: number, z: number, heading: number): void {
    this.skidP.set(x, y + 0.03, z);
    this.skidQ.setFromAxisAngle(new THREE.Vector3(0, 1, 0), heading);
    this.skidM.compose(this.skidP, this.skidQ, this.skidS);
    this.skids.setMatrixAt(this.skidIdx, this.skidM);
    this.skidIdx = (this.skidIdx + 1) % MAX_SKIDS;
    this.skids.count = Math.min(MAX_SKIDS, this.skids.count + 1);
    this.skids.instanceMatrix.needsUpdate = true;
  }

  windStreak(x: number, y: number, z: number, heading: number, boost: boolean): void {
    const side = (uiRandom() - 0.5) * 3.8;
    const fwd = 4 + uiRandom() * 6;
    const rx = Math.cos(heading);
    const rz = -Math.sin(heading);
    const p = new THREE.Vector3(
      x + Math.sin(heading) * fwd + rx * side,
      y + 0.6 + uiRandom() * 1.4,
      z + Math.cos(heading) * fwd + rz * side,
    );
    this.emit(p, boost ? '#00e5ff' : '#ffffff', { speed: 1.5, up: 0, life: 0.16, size: 0.22, gravity: 0 });
  }

  emit(
    p: THREE.Vector3,
    colour: string,
    opts: {
      speed?: number;
      up?: number;
      life?: number;
      size?: number;
      gravity?: number;
      spread?: number;
    } = {},
  ): void {
    const i = this.next;
    this.next = (this.next + 1) % MAX;
    const c = new THREE.Color(colour);
    const sp = opts.speed ?? 3;
    const spread = opts.spread ?? 1;
    this.pos.set([p.x, p.y, p.z], i * 3);
    this.vel.set(
      [
        (uiRandom() - 0.5) * sp * spread,
        (opts.up ?? 1) * (0.5 + uiRandom()) * sp * 0.6,
        (uiRandom() - 0.5) * sp * spread,
      ],
      i * 3,
    );
    this.col.set([c.r, c.g, c.b], i * 3);
    this.life[i] = this.maxLife[i] = (opts.life ?? 0.4) * (0.7 + uiRandom() * 0.6);
    this.baseSize[i] = (opts.size ?? 0.25) * (this.reducedMotion ? 0.7 : 1);
    this.grav[i] = opts.gravity ?? 9;
  }

  sparks(p: THREE.Vector3, tier: number): void {
    const n = tier >= 3 ? 3 : 2;
    for (let k = 0; k < n; k++)
      this.emit(p, TIER_COLOURS[tier], { speed: 4, up: 1, life: 0.3, size: 0.22 + tier * 0.04 });
  }

  puff(p: THREE.Vector3, colour = '#dddddd', size = 0.6): void {
    this.emit(p, colour, { speed: 1.2, up: 1.2, life: 0.6, size, gravity: -1 });
  }

  /** Floating atmospheric particles around the player tailored to each biome. */
  ambientBiome(x: number, y: number, z: number, biome: string): void {
    const px = x + (uiRandom() - 0.5) * 42;
    const pz = z + (uiRandom() - 0.5) * 42;
    if (biome === 'alpine') {
      this.emit(new THREE.Vector3(px, y + 10 + uiRandom() * 6, pz), '#ffffff', {
        speed: 1.2,
        up: -2.2,
        life: 2.2,
        size: 0.24,
        gravity: 0,
      });
    } else if (biome === 'volcanic') {
      this.emit(new THREE.Vector3(px, y + 0.3, pz), uiRandom() < 0.5 ? '#ff6d00' : '#ffd54f', {
        speed: 1.5,
        up: 2.6,
        life: 1.5,
        size: 0.26,
        gravity: -0.4,
      });
    } else if (biome === 'beach') {
      this.emit(new THREE.Vector3(px, y + 0.6 + uiRandom() * 3, pz), '#b2ebf2', {
        speed: 1.4,
        up: 0.9,
        life: 1.3,
        size: 0.22,
        gravity: 0.4,
      });
    } else {
      this.emit(new THREE.Vector3(px, y + 1.5 + uiRandom() * 4, pz), uiRandom() < 0.5 ? '#ffe082' : '#aed581', {
        speed: 0.8,
        up: 0.4,
        life: 1.8,
        size: 0.2,
        gravity: 0.1,
      });
    }
  }

  update(dt: number): void {
    for (let i = 0; i < MAX; i++) {
      if (this.life[i] <= 0) {
        this.size[i] = 0;
        continue;
      }
      this.life[i] -= dt;
      const k = i * 3;
      this.vel[k + 1] -= this.grav[i] * dt;
      this.pos[k] += this.vel[k] * dt;
      this.pos[k + 1] += this.vel[k + 1] * dt;
      this.pos[k + 2] += this.vel[k + 2] * dt;
      const f = Math.max(0, this.life[i] / this.maxLife[i]);
      this.size[i] = this.baseSize[i] * (0.4 + 0.6 * f);
    }
    const g = this.points.geometry;
    g.attributes.position.needsUpdate = true;
    g.attributes.color.needsUpdate = true;
    g.attributes.size.needsUpdate = true;
  }

  clear(): void {
    this.life.fill(0);
    this.size.fill(0);
  }
}
