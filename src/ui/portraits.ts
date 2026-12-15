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
  const ss = size * 2; // 2x supersampling without MSAA renderbuffers (which break readRenderTargetPixels on many GPUs)
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xfff8e7, 0x7ca655, 1.85));
  const sun = new THREE.DirectionalLight(0xfff6dc, 2.25);
  sun.position.set(2, 4, 5);
  const rim = new THREE.DirectionalLight(0xffe8b3, 1.35);
  rim.position.set(-2.5, 2.5, -4);
  scene.add(sun, rim);
  const cam = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
  const target = new THREE.WebGLRenderTarget(ss, ss, { samples: 0 });
  target.texture.colorSpace = THREE.SRGBColorSpace;
  const pixels = new Uint8Array(ss * ss * 4);

  const hi = document.createElement('canvas');
  hi.width = hi.height = ss;
  const hiCtx = hi.getContext('2d')!;

  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const prevClear = renderer.getClearColor(new THREE.Color());
  const prevAlpha = renderer.getClearAlpha();
  renderer.setClearColor(0x000000, 0);

  for (const id of ids) {
    const v = new KartView(id);
    v.root.rotation.y = Math.PI + 0.42;
    scene.add(v.root);
    cam.position.set(0.62, 1.48, -2.25);
    cam.lookAt(0, 1.32, 0);
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(scene, cam);
    renderer.readRenderTargetPixels(target, 0, 0, ss, ss, pixels);

    const img = hiCtx.createImageData(ss, ss);
    for (let y = 0; y < ss; y++) {
      img.data.set(pixels.subarray((ss - 1 - y) * ss * 4, (ss - y) * ss * 4), y * ss * 4);
    }
    hiCtx.clearRect(0, 0, ss, ss);
    hiCtx.putImageData(img, 0, 0);

    ctx.clearRect(0, 0, size, size);
    ctx.drawImage(hi, 0, 0, size, size);
    out.set(id, canvas.toDataURL());
    scene.remove(v.root);
    v.dispose();
  }
  renderer.setRenderTarget(null);
  renderer.setClearColor(prevClear, prevAlpha);
  target.dispose();
  return out;
}
