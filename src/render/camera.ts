/**
 * Chase camera (look-ahead along the spline, speed-based FOV, drift swing, smooth easing, stays inside the
 * fences) and an intro fly-over camera. Only the chase camera applies speed effects; other modes reset them.
 */
import * as THREE from 'three';
import { clamp, damp, lerp, wrapAngle } from '../core/mathx';
import type { KartState } from '../physics/kartController';
import type { TrackSpace } from '../physics/trackSpace';

export type CameraMode = 'chase' | 'intro' | 'orbit' | 'free';

export class ChaseCamera {
  mode: CameraMode = 'chase';
  private pos = new THREE.Vector3();
  private look = new THREE.Vector3();
  private yaw = 0;
  private fovWide = 64;
  /** Vertical FOV: 64 degrees on landscape screens, widened on tall (portrait) screens so the road still fits. */
  private get fovBase(): number {
    const a = this.cam.aspect;
    if (a >= 1.2) return this.fovWide;
    const minH = (74 * Math.PI) / 180; // keep at least ~74 degrees horizontally
    const v = (2 * Math.atan(Math.tan(minH / 2) / a) * 180) / Math.PI;
    return Math.min(100, Math.max(this.fovWide, v));
  }
  private initialised = false;
  introT = 0;
  introDuration = 5.5;
  reducedMotion = false;
  private shakeT = 0;
  private shakeAmp = 0;

  constructor(
    readonly cam: THREE.PerspectiveCamera,
    private track: TrackSpace,
  ) {}

  snap(): void {
    this.initialised = false;
  }

  impulse(amp: number, duration = 0.22): void {
    if (this.reducedMotion) return;
    this.shakeAmp = Math.max(this.shakeAmp, amp);
    this.shakeT = Math.max(this.shakeT, duration);
  }

  update(k: KartState, alpha: number, dt: number, topSpeed: number): void {
    const x = lerp(k.prevX, k.x, alpha);
    const y = lerp(k.prevY, k.y, alpha);
    const z = lerp(k.prevZ, k.z, alpha);
    const h = k.prevHeading + wrapAngle(k.heading - k.prevHeading) * alpha;
    if (this.mode === 'intro') return this.intro(dt, x, y, z);
    if (this.mode === 'orbit') return this.orbit(dt, x, y, z);
    if (k.loopIndex >= 0) {
      const pose = this.track.loopPose(k.loopIndex, k.loopU, k.proj.lateral * 0.5);
      // Strictly orthonormal 3D basis (never singular when climbing straight up or diving down).
      const right = new THREE.Vector3(Math.cos(h), 0, -Math.sin(h)).normalize();
      const upVec = new THREE.Vector3(pose.upX, pose.upY, pose.upZ).normalize();
      const back = new THREE.Vector3().crossVectors(right, upVec).normalize();
      const trueUp = new THREE.Vector3().crossVectors(back, right).normalize();
      const fwd = back.clone().negate();

      const want = new THREE.Vector3(x, y, z).addScaledVector(back, 5.8).addScaledVector(trueUp, 2.5);
      this.pos.lerp(want, damp(16, dt));
      this.cam.position.copy(this.pos);

      const basis = new THREE.Matrix4().makeBasis(right, trueUp, back);
      const targetQ = new THREE.Quaternion().setFromRotationMatrix(basis);
      this.cam.quaternion.slerp(targetQ, damp(16, dt));
      this.look.set(x, y, z).addScaledVector(fwd, 6.0);
      this.cam.up.set(0, 1, 0);
      this.cam.updateProjectionMatrix();
      return;
    }
    this.cam.up.set(0, 1, 0);
    const speedShare = clamp(Math.abs(k.speed) / topSpeed, 0, 1.4);
    // Yaw follows travel direction with a drift swing.
    const targetYaw = h + k.slip * 0.45 + (k.speed < -1 ? 0 : 0);
    if (!this.initialised) this.yaw = targetYaw;
    this.yaw += wrapAngle(targetYaw - this.yaw) * damp(7, dt);
    const dist = 6.4 + speedShare * 1.4;
    const height = 2.7 + speedShare * 0.3;
    const want = new THREE.Vector3(x - Math.sin(this.yaw) * dist, y + height, z - Math.cos(this.yaw) * dist);
    // Keep the camera inside the fences (wall avoidance).
    const p = { i: k.proj.i, t: 0, s: 0, lateral: 0 };
    this.track.project(want.x, want.z, k.proj.i, p);
    const bl = this.track.barrierLeft(p.i, p.t) + 1.5;
    const br = this.track.barrierRight(p.i, p.t) + 1.5;
    if (p.lateral > bl || p.lateral < -br) {
      const lim = p.lateral > bl ? bl : -br;
      const push = lim - p.lateral;
      want.x += this.track.t.tz[p.i] * push;
      want.z += -this.track.t.tx[p.i] * push;
    }
    const groundH = this.track.height(p.i, p.t, clamp(p.lateral, -br, bl));
    want.y = Math.max(want.y, groundH + 1.6);
    // Look ahead along the spline.
    const ahead = this.track.pointAt(k.proj.s + 6 + Math.max(0, k.speed) * 0.25, k.proj.lateral * 0.6);
    const lookWant = new THREE.Vector3(lerp(x, ahead.x, 0.35), y + 1.1, lerp(z, ahead.z, 0.35));
    if (!this.initialised) {
      this.pos.copy(want);
      this.look.copy(lookWant);
      this.initialised = true;
    }
    this.pos.lerp(want, damp(10, dt));
    this.look.lerp(lookWant, damp(14, dt));
    this.cam.position.copy(this.pos);
    if (this.shakeT > 0 && !this.reducedMotion) {
      this.shakeT = Math.max(0, this.shakeT - dt);
      const s = this.shakeAmp * (this.shakeT / 0.25);
      this.cam.position.x += Math.sin(performance.now() * 0.09) * s;
      this.cam.position.y += Math.cos(performance.now() * 0.11) * s * 0.7;
      if (this.shakeT === 0) this.shakeAmp = 0;
    }
    this.cam.lookAt(this.look);
    const boostFov = k.boostT > 0 ? 7 : 0;
    const fov = this.reducedMotion ? this.fovBase : this.fovBase + speedShare * 10 + boostFov;
    this.cam.fov = lerp(this.cam.fov, fov, damp(4, dt));
    this.cam.updateProjectionMatrix();
  }

  /** Fly-over: sweeps along the road toward the grid at roughly race speed, ending behind the player. */
  private intro(dt: number, x: number, y: number, z: number): void {
    this.introT += dt;
    const u = clamp(this.introT / this.introDuration, 0, 1);
    const e = u * u * (3 - 2 * u);
    const sFrom = 220;
    const sAt = this.track.n - 30 + (1 - e) * sFrom;
    const p = this.track.pointAt(sAt, 0);
    const h = lerp(18, 3.2, e);
    const pos = new THREE.Vector3(p.x, p.y + h, p.z);
    const look = new THREE.Vector3(lerp(p.x, x, e), lerp(p.y, y + 1, e), lerp(p.z, z, e));
    const ahead = this.track.pointAt(sAt - 25, 0);
    look.lerp(new THREE.Vector3(ahead.x, ahead.y + 1, ahead.z), 1 - e);
    this.cam.position.copy(pos);
    this.cam.lookAt(look);
    this.cam.fov = this.fovBase;
    this.cam.updateProjectionMatrix();
    this.initialised = false;
  }

  private orbit(dt: number, x: number, y: number, z: number): void {
    this.introT += dt;
    const a = this.introT * 0.4;
    this.cam.position.set(x + Math.sin(a) * 7, y + 2.6, z + Math.cos(a) * 7);
    this.cam.lookAt(x, y + 1, z);
    this.cam.fov = this.fovBase;
    this.cam.updateProjectionMatrix();
    this.initialised = false;
  }
}
