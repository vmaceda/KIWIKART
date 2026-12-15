/** Renderer, scene, lights, sky dome and fog. */
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import type { BiomePalette } from '../biomes/registry';
import { MeshKit } from './meshKit';
import { Rng } from '../core/rng';

export type TimeOfDay = 'day' | 'sunset' | 'night';

export interface SceneBundle {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  sun: THREE.DirectionalLight;
  hemi: THREE.HemisphereLight;
  sky: THREE.Mesh;
  setPalette(p: BiomePalette, tod?: TimeOfDay, biome?: string): void;
  resize(): void;
  render(focus?: THREE.Vector3): void;
  trimMemory(): void;
}

export function createScene(canvas: HTMLCanvasElement): SceneBundle {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.14;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(62, 1, 0.3, 2200);
  const hemi = new THREE.HemisphereLight(0xd6eeff, 0x688542, 1.42);
  const sun = new THREE.DirectionalLight(0xfff2d2, 2.28);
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
  const clouds = buildClouds(700, 1100, 220, 360, 14, 'clouds');
  const cloudsHigh = buildClouds(900, 1250, 360, 500, 10, 'cloudsHigh');
  scene.add(clouds, cloudsHigh);
  const horizonMat = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0.88,
    side: THREE.BackSide,
    fog: false,
    depthWrite: false,
  });
  const horizonRing = new THREE.Mesh(new THREE.CylinderGeometry(1260, 1260, 340, 48, 1, true), horizonMat);
  horizonRing.position.y = 105;
  horizonRing.renderOrder = -1;
  scene.add(horizonRing);
  const horizonTextures = new Map<string, THREE.Texture>();
  const stars = buildStars();
  stars.visible = false;
  scene.add(stars);
  const sunDisc = new THREE.Mesh(
    new THREE.SphereGeometry(52, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0xfff4a3, fog: false, depthWrite: false }),
  );
  const sunHalo = new THREE.Mesh(
    new THREE.SphereGeometry(95, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0xfff4a3, fog: false, depthWrite: false, transparent: true, opacity: 0.22 }),
  );
  sunDisc.position.set(720, 480, 460);
  sunHalo.position.copy(sunDisc.position);
  scene.add(sunHalo, sunDisc);

  const setPalette = (p: BiomePalette, tod: TimeOfDay = 'day', biome = 'farm') => {
    const top = new THREE.Color(tod === 'night' ? '#080d26' : tod === 'sunset' ? '#2c225a' : p.sky[0]);
    const hor = new THREE.Color(tod === 'night' ? '#1b2959' : tod === 'sunset' ? '#ff8b47' : p.sky[1]);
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
    const fogCol = tod === 'night' ? '#151f46' : tod === 'sunset' ? '#eb7a54' : p.fog;
    scene.fog = new THREE.Fog(fogCol, p.fogNear, p.fogFar);
    scene.background = new THREE.Color(hor);
    sun.color.set(tod === 'night' ? '#b0d0ff' : tod === 'sunset' ? '#ffbe73' : p.sun);
    sun.intensity = tod === 'night' ? 1.65 : tod === 'sunset' ? 2.1 : 2.35;
    hemi.color.set(tod === 'night' ? '#4f6eb8' : tod === 'sunset' ? '#ffad78' : p.ambientSky);
    hemi.groundColor.set(tod === 'night' ? '#25304d' : tod === 'sunset' ? '#5c394a' : p.ambientGround);
    hemi.intensity = tod === 'night' ? 1.25 : tod === 'sunset' ? 1.25 : 1.4;
    stars.visible = tod !== 'day';
    const discCol = tod === 'night' ? '#dceeff' : tod === 'sunset' ? '#ff9e44' : '#fff4a3';
    (sunDisc.material as THREE.MeshBasicMaterial).color.set(discCol);
    (sunHalo.material as THREE.MeshBasicMaterial).color.set(discCol);
    sunDisc.position.set(720, tod === 'sunset' ? 210 : 480, 460);
    sunHalo.position.copy(sunDisc.position);
    if (typeof document !== 'undefined') {
      const bKey = ['farm', 'beach', 'alpine', 'volcanic'].includes(biome) ? biome : 'farm';
      let hTex = horizonTextures.get(bKey);
      if (!hTex) {
        hTex = new THREE.TextureLoader().load(`textures/parallax/${bKey}_horizon.png`);
        hTex.wrapS = THREE.RepeatWrapping;
        hTex.colorSpace = THREE.SRGBColorSpace;
        horizonTextures.set(bKey, hTex);
      }
      horizonMat.map = hTex;
      horizonMat.color.set(tod === 'night' ? '#4a5a82' : tod === 'sunset' ? '#ffbc8a' : '#ffffff');
      horizonMat.needsUpdate = true;
    }
  };

  const rt = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType,
    samples: 4,
  });
  const composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.38, 0.58, 0.82);
  composer.addPass(bloom);
  composer.addPass(
    new ShaderPass({
      uniforms: { tDiffuse: { value: null }, saturation: { value: 1.24 }, contrast: { value: 1.03 } },
      vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D tDiffuse;
        uniform float saturation;
        uniform float contrast;
        varying vec2 vUv;
        void main() {
          vec4 c = texture2D(tDiffuse, vUv);
          float l = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722));
          vec3 sat = mix(vec3(l), c.rgb, saturation);
          vec3 con = (sat - 0.5) * contrast + 0.5;
          gl_FragColor = vec4(max(con, 0.0), c.a);
        }`,
    }),
  );
  composer.addPass(new OutputPass());

  const resize = () => {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    if (w <= 0 || h <= 0) return;
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  window.addEventListener('resize', resize);
  resize();

  const render = (focus?: THREE.Vector3) => {
    const f = focus ?? camera.position;
    clouds.rotation.y += 0.00022;
    cloudsHigh.rotation.y += 0.00042;
    horizonRing.position.x = f.x * 0.12;
    horizonRing.position.z = f.z * 0.12;
    sun.position.set(f.x + 80, f.y + 135, f.z + 55);
    sun.target.position.copy(f);
    sun.target.updateMatrixWorld();
    composer.render();
  };

  const trimMemory = () => {
    renderer.renderLists.dispose();
  };

  return { renderer, scene, camera, sun, hemi, sky, setPalette, resize, render, trimMemory };
}

function buildClouds(rMin = 700, rMax = 1100, yMin = 220, yMax = 420, count = 14, seed = 'clouds'): THREE.Mesh {
  const rng = new Rng(seed);
  const k = new MeshKit();
  for (let c = 0; c < count; c++) {
    const a = rng.range(0, Math.PI * 2);
    const r = rng.range(rMin, rMax);
    const y = rng.range(yMin, yMax);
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

function buildStars(): THREE.Points {
  const rng = new Rng('stars');
  const pos = new Float32Array(220 * 3);
  for (let i = 0; i < 220; i++) {
    const theta = rng.range(0, Math.PI * 2);
    const phi = rng.range(0.15, Math.PI * 0.48);
    const r = 1420;
    pos[i * 3] = Math.cos(theta) * Math.cos(phi) * r;
    pos[i * 3 + 1] = Math.sin(phi) * r;
    pos[i * 3 + 2] = Math.sin(theta) * Math.cos(phi) * r;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  return new THREE.Points(
    geo,
    new THREE.PointsMaterial({ color: 0xffffff, size: 7, fog: false, transparent: true, opacity: 0.85 }),
  );
}
