/** Renderer, scene, lights, sky dome and fog. */
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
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
  render(focus?: THREE.Vector3): void;
}

export function createScene(canvas: HTMLCanvasElement): SceneBundle {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(62, 1, 0.3, 2200);
  const hemi = new THREE.HemisphereLight(0xcfe9ff, 0x5b7a3a, 1.4);
  const sun = new THREE.DirectionalLight(0xfff4dc, 2.35);
  sun.position.set(120, 220, 80);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.near = 10;
  sun.shadow.camera.far = 360;
  sun.shadow.camera.left = -75;
  sun.shadow.camera.right = 75;
  sun.shadow.camera.top = 75;
  sun.shadow.camera.bottom = -75;
  sun.shadow.bias = -0.0008;
  sun.shadow.normalBias = 0.04;
  scene.add(hemi, sun, sun.target);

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

  const rt = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType,
    samples: 4,
  });
  const composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.3, 0.4, 0.9);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  const resize = () => {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  window.addEventListener('resize', resize);
  resize();

  const render = (focus?: THREE.Vector3) => {
    const f = focus ?? camera.position;
    sun.position.set(f.x + 80, f.y + 135, f.z + 55);
    sun.target.position.copy(f);
    sun.target.updateMatrixWorld();
    composer.render();
  };

  return { renderer, scene, camera, sun, hemi, sky, setPalette, resize, render };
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
