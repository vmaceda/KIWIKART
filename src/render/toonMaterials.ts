/**
 * Toon shading with a soft outline. One shared gradient ramp; materials are cached by key so every
 * variant can be warmed up at load (no shader compiles mid-race).
 */
import * as THREE from 'three';

let ramp: THREE.DataTexture | null = null;

export function toonRamp(): THREE.DataTexture {
  if (ramp) return ramp;
  // Warm, luminous 4-band storybook cel ramp (cool-plum shadow to creamy highlight).
  const data = new Uint8Array([105, 100, 118, 255, 168, 162, 174, 255, 232, 226, 218, 255, 255, 250, 240, 255]);
  ramp = new THREE.DataTexture(data, 4, 1, THREE.RGBAFormat);
  ramp.minFilter = THREE.NearestFilter;
  ramp.magFilter = THREE.NearestFilter;
  ramp.needsUpdate = true;
  return ramp;
}

/** Adds soft sunlit Fresnel rim light so karts and characters pop with a warm storybook glow. */
function addRimLight(mat: THREE.MeshToonMaterial): THREE.MeshToonMaterial {
  mat.customProgramCacheKey = () => 'toon-rim-v2';
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      /* glsl */ `
      float rim = pow(1.0 - max(dot(normalize(vNormal), normalize(vViewPosition)), 0.0), 2.8);
      outgoingLight += (diffuseColor.rgb * 0.65 + vec3(0.35, 0.31, 0.24)) * (rim * 0.32);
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

/** Inverted-hull outline material: warm sepia-plum ink pushed out along normals. */
export function outlineMaterial(thickness = 0.03, color = 0x3a2b36): THREE.ShaderMaterial {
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
  const data = new Uint8Array([
    115, 110, 128, 255,
    162, 158, 168, 255,
    206, 202, 198, 255,
    238, 234, 226, 255,
    255, 252, 244, 255,
  ]);
  sceneryRamp = new THREE.DataTexture(data, 5, 1, THREE.RGBAFormat);
  sceneryRamp.minFilter = THREE.LinearFilter;
  sceneryRamp.magFilter = THREE.LinearFilter;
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

const texCache = new Map<string, THREE.Texture>();
export function loadTileTexture(url: string, repeatX = 1, repeatY = 1): THREE.Texture | null {
  if (typeof document === 'undefined') return null;
  const key = `${url}:${repeatX}:${repeatY}`;
  let tex = texCache.get(key);
  if (!tex) {
    tex = new THREE.TextureLoader().load(url);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.colorSpace = THREE.SRGBColorSpace;
    texCache.set(key, tex);
  }
  return tex;
}

export function roadTexturedVC(biome: string): THREE.MeshToonMaterial {
  const texName =
    biome === 'beach'
      ? 'boardwalk_wood.png'
      : biome === 'alpine'
        ? 'snow_packed.png'
        : biome === 'volcanic'
          ? 'volcanic_basalt.png'
          : 'road_chipseal.png';
  const key = `roadVC:${texName}`;
  let m = cache.get(key) as THREE.MeshToonMaterial | undefined;
  if (!m) {
    const map = loadTileTexture(`textures/${texName}`, 1, 1);
    m = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: softSceneryRamp(), ...(map ? { map } : {}) });
    cache.set(key, m);
  }
  return m;
}

export function terrainTexturedVC(biome: string): THREE.MeshToonMaterial {
  const texName =
    biome === 'alpine'
      ? 'snow_packed.png'
      : biome === 'volcanic'
        ? 'volcanic_basalt.png'
        : 'terrain_grass.png';
  const key = `terrainVC:${texName}`;
  let m = cache.get(key) as THREE.MeshToonMaterial | undefined;
  if (!m) {
    const map = loadTileTexture(`textures/${texName}`, 48, 48);
    m = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: softSceneryRamp(), ...(map ? { map } : {}) });
    cache.set(key, m);
  }
  return m;
}

export function allCachedMaterials(): THREE.Material[] {
  return [...cache.values()];
}
