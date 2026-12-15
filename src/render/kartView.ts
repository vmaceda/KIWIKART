/**
 * Visual kart: kart body + axles + driver (body, head, optional extra part) with rigid-part animation:
 * idle bob, lean into turns, look back, boost squash and stretch, hit spin, drift sparks anchor.
 */
import * as THREE from 'three';
import { buildCharacter } from '../characters/builders';
import { CHARACTERS, type CharacterId } from '../characters/registry';
import { buildAxle, buildKartBody, buildWheel, type KartBodyId } from '../karts/bodies';
import { outlineMaterial, toonVC } from './toonMaterials';
import { lerp, wrapAngle } from '../core/mathx';
import type { KartState } from '../physics/kartController';

const geoCache = new Map<string, THREE.BufferGeometry>();
function cached(key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry {
  let g = geoCache.get(key);
  if (!g) geoCache.set(key, (g = make()));
  return g;
}

export interface KartViewFlags {
  lookBack: boolean;
  victory: boolean;
  defeat: boolean;
  stuntSpin?: number;
  bounty?: boolean;
  headlights?: boolean;
  trim?: 'standard' | 'gold' | 'neon';
}

export class KartView {
  readonly root = new THREE.Group();
  private chassis = new THREE.Group();
  private driver = new THREE.Group();
  private head = new THREE.Group();
  private extra: THREE.Group | null = null;
  private extraBaseY = 0;
  private eyelids: THREE.Mesh[] = [];
  private trimMesh: THREE.Mesh | null = null;
  private frontSteerL = new THREE.Group();
  private frontSteerR = new THREE.Group();
  private frontL: THREE.Mesh;
  private frontR: THREE.Mesh;
  private rear: THREE.Mesh;
  private time = 0;
  private wheelSpin = 0;
  private motion: string | undefined;
  /** Spark anchors (world-space positions of the rear wheels). */
  readonly sparkL = new THREE.Object3D();
  readonly sparkR = new THREE.Object3D();
  readonly exhaust = new THREE.Object3D();
  readonly shadow: THREE.Mesh;
  private slipCone: THREE.Group;
  private bountyMarker: THREE.Mesh;
  private headlightPods = new THREE.Group();
  private headlightBeams = new THREE.Group();
  private spotLight: THREE.SpotLight | null = null;
  private spotTarget = new THREE.Object3D();
  private headlightOpen = 0;

  constructor(readonly character: CharacterId, bodyId: KartBodyId = 'farmUte', withSpotLight = false) {
    const parts = buildCharacter(character);
    const paint = CHARACTERS[character].colour;
    const mat = toonVC();
    const outline = outlineMaterial(0.03);
    const bodyGeo = cached(`${bodyId}:${paint}`, () => buildKartBody(bodyId, paint).build());
    const kartMesh = new THREE.Mesh(bodyGeo, mat);
    const kartOl = new THREE.Mesh(bodyGeo, outline);
    const wheelGeo = cached('wheelF', () => buildWheel(0.3).build());
    const wheelOlGeo = wheelGeo;
    this.frontL = new THREE.Mesh(wheelGeo, mat);
    this.frontR = new THREE.Mesh(wheelGeo, mat);
    this.frontSteerL.position.set(-0.78, 0.3, 0.85);
    this.frontSteerR.position.set(0.78, 0.3, 0.85);
    this.frontSteerL.add(this.frontL, new THREE.Mesh(wheelOlGeo, outline));
    this.frontSteerR.add(this.frontR, new THREE.Mesh(wheelOlGeo, outline));
    const rearGeo = cached('axleR', () => buildAxle(0.8, 0.36).build());
    this.rear = new THREE.Mesh(rearGeo, mat);
    this.rear.position.set(0, 0.36, -0.78);
    const rearOl = new THREE.Mesh(rearGeo, outline);
    rearOl.position.copy(this.rear.position);
    this.chassis.add(kartMesh, kartOl, this.frontSteerL, this.frontSteerR, this.rear, rearOl);
    const s = parts.scale;
    const body = new THREE.Mesh(
      cached(`${character}:body`, () => parts.body.build()),
      mat,
    );
    const bodyOl = new THREE.Mesh(body.geometry, outline);
    this.driver.add(body, bodyOl);
    const head = new THREE.Mesh(
      cached(`${character}:head`, () => parts.head.build()),
      mat,
    );
    const headOl = new THREE.Mesh(head.geometry, outline);
    this.head.add(head, headOl);
    this.head.position.set(...parts.headPivot);
    // Expressive blinking/squinting eyelids
    const lidGeo = new THREE.BoxGeometry(0.14, 0.08, 0.04);
    const lidMat = new THREE.MeshBasicMaterial({ color: paint });
    for (const side of [1, -1]) {
      const lid = new THREE.Mesh(lidGeo, lidMat);
      lid.position.set(0.14 * side, 0.09, 0.41);
      lid.visible = false;
      this.eyelids.push(lid);
      this.head.add(lid);
    }
    this.driver.add(this.head);
    if (parts.extra) {
      this.extra = new THREE.Group();
      const ex = new THREE.Mesh(
        cached(`${character}:extra`, () => parts.extra!.build()),
        mat,
      );
      const exOl = new THREE.Mesh(ex.geometry, outline);
      this.extra.add(ex, exOl);
      this.extra.position.set(...(parts.extraPivot ?? [0, 0.5, 0]));
      this.extraBaseY = this.extra.position.y;
      this.motion = parts.extraMotion;
      this.driver.add(this.extra);
    }
    this.driver.scale.setScalar(s * 0.95);
    this.driver.position.set(0, 0.55, -0.12);
    this.chassis.add(this.driver);
    this.sparkL.position.set(0.78, 0.05, -0.78);
    this.sparkR.position.set(-0.78, 0.05, -0.78);
    this.exhaust.position.set(0.4, 0.85, -1.1);
    this.chassis.add(this.sparkL, this.sparkR, this.exhaust);
    // Optional Garage trim highlight strip under floor pan
    this.trimMesh = new THREE.Mesh(
      new THREE.BoxGeometry(1.24, 0.05, 2.08),
      new THREE.MeshBasicMaterial({ color: 0xffd54f, transparent: true, opacity: 0.78 }),
    );
    this.trimMesh.position.set(0, 0.16, 0.02);
    this.trimMesh.visible = false;
    this.chassis.add(this.trimMesh);
    this.root.add(this.chassis);
    this.shadow = new THREE.Mesh(
      new THREE.CircleGeometry(1.15, 14).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false }),
    );
    // 3D aerodynamic air-slipstream cone & shock rings shown while boosting.
    this.slipCone = new THREE.Group();
    const coneMat = new THREE.MeshBasicMaterial({
      color: 0x80f3ff,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const cone = new THREE.Mesh(new THREE.ConeGeometry(1.35, 3.6, 16, 1, true), coneMat);
    cone.rotation.x = Math.PI / 2;
    cone.position.set(0, 0.72, 0.35);
    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.04, 6, 20), coneMat);
    ring1.position.set(0, 0.72, 0.85);
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.035, 6, 20), coneMat);
    ring2.position.set(0, 0.72, -0.35);
    this.slipCone.add(cone, ring1, ring2);
    this.slipCone.visible = false;
    this.chassis.add(this.slipCone);
    this.bountyMarker = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.32, 0),
      new THREE.MeshBasicMaterial({ color: 0xffd700 }),
    );
    this.bountyMarker.position.set(0, 2.35, 0);
    this.bountyMarker.visible = false;
    this.root.add(this.bountyMarker);
    // Pop-up headlight pods + translucent light beams
    const podMat = new THREE.MeshBasicMaterial({ color: 0x252630 });
    const lensMat = new THREE.MeshBasicMaterial({ color: 0xfff8cc });
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xfff5b8,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    for (const s of [1, -1]) {
      const pod = new THREE.Group();
      pod.position.set(0.42 * s, 0.44, 0.86);
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.24), podMat);
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.04, 10).rotateX(Math.PI / 2), lensMat);
      lens.position.set(0, 0, 0.12);
      pod.add(box, lens);
      this.headlightPods.add(pod);

      const beam = new THREE.Mesh(new THREE.ConeGeometry(1.6, 11, 14, 1, true), beamMat);
      beam.rotation.x = -Math.PI / 2;
      beam.position.set(0.42 * s, 0.42, 6.4);
      this.headlightBeams.add(beam);
    }
    this.headlightPods.scale.set(1, 0.01, 1);
    this.headlightPods.visible = false;
    this.headlightBeams.visible = false;
    this.chassis.add(this.headlightPods, this.headlightBeams);
    if (withSpotLight) {
      this.spotLight = new THREE.SpotLight(0xfff5cc, 48, 75, 0.58, 0.65, 1.15);
      this.spotLight.position.set(0, 0.85, 1.0);
      this.spotTarget.position.set(0, 0.1, 24);
      this.spotLight.target = this.spotTarget;
      this.spotLight.visible = false;
      this.chassis.add(this.spotLight, this.spotTarget);
    }
    this.chassis.traverse((o) => {
      if (o instanceof THREE.Mesh && o.parent !== this.slipCone && o.material !== outline) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
  }

  /** Interpolated pose plus animation. */
  update(k: KartState, alpha: number, dt: number, flags: KartViewFlags, bank: number, groundY?: number, slope = 0): void {
    this.time += dt;
    const x = lerp(k.prevX, k.x, alpha);
    const y = lerp(k.prevY, k.y, alpha);
    const z = lerp(k.prevZ, k.z, alpha);
    const h = k.prevHeading + wrapAngle(k.heading - k.prevHeading) * alpha;
    const slip = k.prevSlip + wrapAngle(k.slip - k.prevSlip) * alpha;
    this.root.position.set(x, y + (k.loopIndex < 0 ? 0.08 : 0), z);
    this.root.rotation.set(0, h + slip, 0);
    if (k.flattenT > 0.45) {
      this.root.scale.set(1.38, 0.24, 1.32);
    } else if (k.flattenT > 0) {
      const p = 1 - k.flattenT / 0.45;
      const sy = 0.24 + 0.76 * (1 + Math.sin(p * Math.PI * 2.5) * 0.28 * (1 - p));
      const sxz = 1 + (1 - sy) * 0.35;
      this.root.scale.set(sxz, sy, sxz);
    } else {
      this.root.scale.set(1, 1, 1);
    }
    if (groundY !== undefined && k.loopIndex < 0) {
      this.shadow.visible = true;
      const alt = Math.max(0, y - groundY);
      const sc = Math.max(0.35, 1 - alt * 0.055);
      this.shadow.position.set(x, groundY + 0.065, z);
      this.shadow.scale.set(sc, 1, sc * 1.25);
      (this.shadow.material as THREE.MeshBasicMaterial).opacity = Math.max(0.1, 0.35 - alt * 0.02);
    } else {
      this.shadow.visible = false;
    }
    // Body roll from bank and steering lean; pitch on jumps; soft suspension bounce.
    const speedNorm = Math.min(1, Math.abs(k.speed) / 28);
    const suspBounce = Math.sin(this.time * (k.speed > 1 ? 16 : 4.2)) * (k.speed > 1 ? 0.018 : 0.01);
    this.chassis.position.y = suspBounce;
    const lean = -k.steer * Math.min(1, Math.abs(k.speed) / 12) * 0.08;
    this.chassis.rotation.z = lerp(this.chassis.rotation.z, lean + bank * 0.8, Math.min(1, dt * 10));
    const loopPitch = lerp(k.prevPitch, k.pitch, alpha);
    if (flags.stuntSpin && flags.stuntSpin > 0) {
      this.chassis.rotation.x = -flags.stuntSpin * Math.PI * 2;
    } else if (k.loopIndex >= 0 || Math.abs(k.pitch) > 0.01) {
      this.chassis.rotation.x = -loopPitch;
    } else {
      this.chassis.rotation.x = lerp(
        this.chassis.rotation.x,
        k.grounded ? -slope : -Math.max(-0.3, Math.min(0.3, k.vy * 0.04)),
        Math.min(1, dt * 10),
      );
    }
    this.bountyMarker.visible = !!flags.bounty;
    if (flags.bounty) {
      this.bountyMarker.rotation.y = this.time * 3.5;
      this.bountyMarker.position.y = 2.35 + Math.sin(this.time * 5) * 0.14;
    }
    const wantLights = !!flags.headlights;
    this.headlightOpen = lerp(this.headlightOpen, wantLights ? 1 : 0, Math.min(1, dt * 10));
    this.headlightPods.visible = this.headlightOpen > 0.04;
    this.headlightPods.scale.set(1, Math.max(0.02, this.headlightOpen), 1);
    this.headlightBeams.visible = this.headlightOpen > 0.6;
    if (this.spotLight) this.spotLight.visible = this.headlightOpen > 0.5;
    this.wheelSpin += (k.speed / 0.33) * dt;
    this.frontL.rotation.x = this.wheelSpin;
    this.frontR.rotation.x = this.wheelSpin;
    this.rear.rotation.x = this.wheelSpin;
    const steerAng = k.steer * 0.42;
    this.frontSteerL.rotation.y = steerAng;
    this.frontSteerR.rotation.y = steerAng;
    const rearOl = this.chassis.children.find((c) => c !== this.rear && c instanceof THREE.Mesh && c.geometry === this.rear.geometry);
    this.rear.rotation.x = this.wheelSpin;
    if (rearOl) rearOl.rotation.x = this.wheelSpin;
    if (this.trimMesh) {
      const trim = flags.trim ?? 'standard';
      this.trimMesh.visible = trim !== 'standard';
      if (trim === 'gold') (this.trimMesh.material as THREE.MeshBasicMaterial).color.setHex(0xffd54f);
      else if (trim === 'neon') (this.trimMesh.material as THREE.MeshBasicMaterial).color.setHex(0x00e5ff);
    }
    if (k.boostT > 0) {
      this.slipCone.visible = true;
      const pulse = 1 + Math.sin(this.time * 28) * 0.08;
      this.slipCone.scale.set(pulse, pulse, 1 + Math.sin(this.time * 20) * 0.12);
      this.slipCone.rotation.z = this.time * 7;
    } else {
      this.slipCone.visible = false;
    }
    // Driver: soft breathing bob, wind-lean, turn tilt, and boost squash & stretch.
    const bob =
      Math.sin(this.time * 2.6) * 0.022 +
      Math.sin(this.time * (k.speed > 1 ? 13 : 5.2)) * (k.speed > 1 ? 0.016 : 0.012);
    this.driver.position.y = 0.55 + bob;
    this.driver.rotation.x = lerp(
      this.driver.rotation.x,
      speedNorm * 0.14 + (k.boostT > 0 ? 0.12 : 0) + Math.sin(this.time * 3.4) * 0.03,
      Math.min(1, dt * 8),
    );
    this.driver.rotation.z = lerp(
      this.driver.rotation.z,
      -k.steer * 0.24 + (k.drift.active ? -k.drift.dir * 0.16 : 0),
      Math.min(1, dt * 8),
    );
    const stretch = k.boostT > 0 ? 1 + Math.sin(this.time * 28) * 0.045 + 0.07 : 1 + Math.sin(this.time * 2.6) * 0.015;
    this.driver.scale.y = lerp(this.driver.scale.y, this.driver.scale.x * stretch, Math.min(1, dt * 12));
    // Head: look back when an item is incoming, spin when hit, cheer on victory.
    let headYaw = flags.lookBack ? 2.2 : -k.steer * 0.35;
    let headPitch = 0;
    if (k.spinT > 0) headYaw = Math.sin(this.time * 18) * 0.5;
    if (k.flattenT > 0 && k.flattenT <= 0.45) headYaw = Math.sin(this.time * 34) * 0.68;
    if (flags.victory) headPitch = -0.25 + Math.sin(this.time * 8) * 0.12;
    if (flags.defeat) headPitch = 0.3;
    this.head.rotation.y = lerp(this.head.rotation.y, headYaw, Math.min(1, dt * 9));
    this.head.rotation.x = lerp(this.head.rotation.x, headPitch, Math.min(1, dt * 6));
    if (flags.victory) this.driver.position.y += Math.abs(Math.sin(this.time * 6)) * 0.25;
    // Blink & expression eyelids
    const blinking = (this.time % 3.4) < 0.12;
    const happySquint = k.boostT > 0 || flags.victory;
    for (const lid of this.eyelids) {
      lid.visible = blinking || happySquint;
      lid.scale.y = blinking ? 1.5 : 0.65;
    }
    if (this.extra) {
      const t = this.time;
      const windAmp = 0.7 + speedNorm * 0.7 + (k.boostT > 0 ? 0.45 : 0);
      if (this.motion === 'flick') {
        this.extra.rotation.y = (Math.sin(t * 9) * 0.35 + Math.sin(t * 21) * 0.12) * windAmp;
        this.extra.rotation.x = -speedNorm * 0.22;
      } else if (this.motion === 'flap') {
        const open = k.boostT > 0 ? 0.92 : 0.08 + Math.sin(t * (4 + speedNorm * 6)) * (0.06 + speedNorm * 0.08);
        this.extra.rotation.z = lerp(this.extra.rotation.z, open, Math.min(1, dt * 10));
        this.extra.scale.x = 1 + this.extra.rotation.z * 0.6;
      } else if (this.motion === 'wag') {
        this.extra.rotation.z = Math.sin(t * (7 + speedNorm * 8)) * (0.14 * windAmp) + speedNorm * 0.25;
      } else if (this.motion === 'bounce') {
        this.extra.position.y = this.extraBaseY + Math.abs(Math.sin(t * (6 + speedNorm * 6))) * 0.065;
      }
    }
  }

  dispose(): void {
    const owned = new Set<THREE.Object3D>([
      this.shadow,
      this.slipCone,
      this.bountyMarker,
      this.headlightPods,
      this.headlightBeams,
      ...this.eyelids,
      ...(this.trimMesh ? [this.trimMesh] : []),
    ]);
    for (const obj of owned) {
      obj.traverse((c) => {
        if (c instanceof THREE.Mesh) {
          c.geometry.dispose();
          if (Array.isArray(c.material)) c.material.forEach((m) => m.dispose());
          else c.material.dispose();
        }
      });
    }
  }
}
