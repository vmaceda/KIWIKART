/** 2D driver portraits rendered from the 3D models at runtime (no external art). */
import * as THREE from 'three';
import type { CharacterId } from '../characters/registry';
import { KartView } from '../render/kartView';

export function renderPortraits(
  renderer: THREE.WebGLRenderer,
  ids: CharacterId[],
  size = 160,
): Map<CharacterId, string> {
  const out = new Map<CharacterId, string>();
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x88aa66, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 2);
  sun.position.set(2, 4, 5);
  scene.add(sun);
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  const target = new THREE.WebGLRenderTarget(size, size, { samples: 4 });
  target.texture.colorSpace = THREE.SRGBColorSpace;
  const pixels = new Uint8Array(size * size * 4);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const prevClear = renderer.getClearColor(new THREE.Color());
  const prevAlpha = renderer.getClearAlpha();
  renderer.setClearColor(0x000000, 0);
  for (const id of ids) {
    const v = new KartView(id);
    v.root.rotation.y = Math.PI + 0.5;
    scene.add(v.root);
    cam.position.set(1.4, 1.9, -4.2);
    cam.lookAt(0, 1.5, 0);
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(scene, cam);
    renderer.readRenderTargetPixels(target, 0, 0, size, size, pixels);
    const img = ctx.createImageData(size, size);
    for (let y = 0; y < size; y++)
      img.data.set(pixels.subarray((size - 1 - y) * size * 4, (size - y) * size * 4), y * size * 4);
    ctx.clearRect(0, 0, size, size);
    ctx.putImageData(img, 0, 0);
    out.set(id, canvas.toDataURL());
    scene.remove(v.root);
  }
  renderer.setRenderTarget(null);
  renderer.setClearColor(prevClear, prevAlpha);
  target.dispose();
  return out;
}
