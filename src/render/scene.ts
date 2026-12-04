/** Renderer, scene, lights, sky dome and fog. */
import * as THREE from 'three';
import type { BiomePalette } from '../biomes/registry';
import { MeshKit } from './meshKit';
import { Rng } from '../core/rng';

export interface SceneBundle {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  sun: THREE.DirectionalLight;
  hemi: THREE.HemisphereLight;
  sky: THREE.Mesh;
  setPalette(p: BiomePalette): void;
  resize(): void;
}

export function createScene(canvas: HTMLCanvasElement): SceneBundle {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(62, 1, 0.3, 2200);
  const hemi = new THREE.HemisphereLight(0xcfe9ff, 0x5b7a3a, 1.35);
  const sun = new THREE.DirectionalLight(0xfff4dc, 2.1);
  sun.position.set(120, 220, 80);
  scene.add(hemi, sun);

  // Sky dome with a vertical gradient (vertex colours) and a few puffy clouds.
  const skyGeo = new THREE.SphereGeometry(1500, 24, 12);
  const skyMat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    side: THREE.BackSide,
    fog: false,
    depthWrite: false,
  });
  const sky = new THREE.Mesh(skyGeo, skyMat);
  sky.renderOrder = -1;
  scene.add(sky);
  const clouds = buildClouds();
  scene.add(clouds);

  const setPalette = (p: BiomePalette) => {
    const top = new THREE.Color(p.sky[0]);
    const hor = new THREE.Color(p.sky[1]);
    const pos = skyGeo.attributes.position;
    const col = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i) / 1500;
      const t = Math.max(0, Math.min(1, y * 1.6));
      const c = hor.clone().lerp(top, Math.pow(t, 0.7));
      col[i * 3] = c.r;
      col[i * 3 + 1] = c.g;
      col[i * 3 + 2] = c.b;
    }
    skyGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    scene.fog = new THREE.Fog(p.fog, p.fogNear, p.fogFar);
    scene.background = new THREE.Color(p.sky[1]);
    sun.color.set(p.sun);
    hemi.color.set(p.ambientSky);
    hemi.groundColor.set(p.ambientGround);
  };

  const resize = () => {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  window.addEventListener('resize', resize);
  resize();
  return { renderer, scene, camera, sun, hemi, sky, setPalette, resize };
}

function buildClouds(): THREE.Mesh {
  const rng = new Rng('clouds');
  const k = new MeshKit();
  for (let c = 0; c < 14; c++) {
    const a = rng.range(0, Math.PI * 2);
    const r = rng.range(700, 1100);
    const y = rng.range(220, 420);
    const cx = Math.cos(a) * r;
    const cz = Math.sin(a) * r;
    const puffs = rng.int(4, 7);
    for (let p = 0; p < puffs; p++)
      k.sphere(
        rng.range(25, 50),
        '#ffffff',
        [cx + rng.range(-60, 60), y + rng.range(-10, 15), cz + rng.range(-30, 30)],
        [1.4, 0.7, 1],
        8,
      );
  }
  const mesh = new THREE.Mesh(
    k.build(),
    new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, transparent: true, opacity: 0.92 }),
  );
  return mesh;
}
