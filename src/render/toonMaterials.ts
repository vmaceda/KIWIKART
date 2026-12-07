/**
 * Toon shading with a soft outline. One shared gradient ramp; materials are cached by key so every
 * variant can be warmed up at load (no shader compiles mid-race).
 */
import * as THREE from 'three';

let ramp: THREE.DataTexture | null = null;

export function toonRamp(): THREE.DataTexture {
  if (ramp) return ramp;
  // Crisp 4-band arcade cel ramp for deeper shadows and brighter highlights.
  const data = new Uint8Array([75, 75, 75, 255, 145, 145, 145, 255, 225, 225, 225, 255, 255, 255, 255, 255]);
  ramp = new THREE.DataTexture(data, 4, 1, THREE.RGBAFormat);
  ramp.minFilter = THREE.NearestFilter;
  ramp.magFilter = THREE.NearestFilter;
  ramp.needsUpdate = true;
  return ramp;
}

/** Adds subtle cel-shaded Fresnel rim light so karts and props pop from the background. */
function addRimLight(mat: THREE.MeshToonMaterial): THREE.MeshToonMaterial {
  mat.customProgramCacheKey = () => 'toon-rim-v1';
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      /* glsl */ `
      float rim = pow(1.0 - max(dot(normalize(vNormal), normalize(vViewPosition)), 0.0), 3.0);
      outgoingLight += diffuseColor.rgb * (rim * 0.28);
      #include <opaque_fragment>`,
    );
  };
  return mat;
}

const cache = new Map<string, THREE.Material>();

/** Toon material using vertex colours (for merged procedural meshes). */
export function toonVC(): THREE.MeshToonMaterial {
  const key = 'toonVC';
  let m = cache.get(key) as THREE.MeshToonMaterial | undefined;
  if (!m) {
    m = addRimLight(new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp() }));
    cache.set(key, m);
  }
  return m;
}

export function toon(
  color: string | number,
  opts: { emissive?: string | number; transparent?: boolean; opacity?: number } = {},
): THREE.MeshToonMaterial {
  const key = `toon:${color}:${opts.emissive ?? ''}:${opts.transparent ? opts.opacity : ''}`;
  let m = cache.get(key) as THREE.MeshToonMaterial | undefined;
  if (!m) {
    m = addRimLight(
      new THREE.MeshToonMaterial({
        color,
        gradientMap: toonRamp(),
        emissive: opts.emissive ?? 0x000000,
        transparent: !!opts.transparent,
        opacity: opts.opacity ?? 1,
      }),
    );
    cache.set(key, m);
  }
  return m;
}

/** Inverted-hull outline material: back faces pushed out along normals in the vertex shader. */
export function outlineMaterial(thickness = 0.035, color = 0x2a2238): THREE.ShaderMaterial {
  const key = `outline:${thickness}:${color}`;
  let m = cache.get(key) as THREE.ShaderMaterial | undefined;
  if (!m) {
    m = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([
        THREE.UniformsLib.fog,
        { thickness: { value: thickness }, color: { value: new THREE.Color(color) } },
      ]),
      vertexShader: /* glsl */ `
        uniform float thickness;
        #include <common>
        #include <fog_pars_vertex>
        void main() {
          vec3 p = position + normal * thickness;
          vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 color;
        #include <common>
        #include <fog_pars_fragment>
        void main() {
          gl_FragColor = vec4(color, 1.0);
          #include <fog_fragment>
        }`,
      side: THREE.BackSide,
      fog: true,
    });
    cache.set(key, m);
  }
  return m;
}

let sceneryRamp: THREE.DataTexture | null = null;
function softSceneryRamp(): THREE.DataTexture {
  if (sceneryRamp) return sceneryRamp;
  const data = new Uint8Array([95, 95, 95, 255, 145, 145, 145, 255, 195, 195, 195, 255, 235, 235, 235, 255, 255, 255, 255, 255]);
  sceneryRamp = new THREE.DataTexture(data, 5, 1, THREE.RGBAFormat);
  sceneryRamp.minFilter = THREE.NearestFilter;
  sceneryRamp.magFilter = THREE.NearestFilter;
  sceneryRamp.needsUpdate = true;
  return sceneryRamp;
}

/** Soft 5-band toon shading with vertex colours for roads, terrain and props so the world pops. */
export function sceneryVC(): THREE.MeshToonMaterial {
  const key = 'sceneryVC';
  let m = cache.get(key) as THREE.MeshToonMaterial | undefined;
  if (!m) {
    m = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: softSceneryRamp() });
    cache.set(key, m);
  }
  return m;
}

export function allCachedMaterials(): THREE.Material[] {
  return [...cache.values()];
}
