/** Minimap path: every few samples, normalised into a unit square (aspect preserved, centred). */
export function buildMinimap(x: ArrayLike<number>, z: ArrayLike<number>, n: number, step = 3): Float32Array {
  let minX = Infinity,
    maxX = -Infinity,
    minZ = Infinity,
    maxZ = -Infinity;
  for (let i = 0; i < n; i++) {
    minX = Math.min(minX, x[i]);
    maxX = Math.max(maxX, x[i]);
    minZ = Math.min(minZ, z[i]);
    maxZ = Math.max(maxZ, z[i]);
  }
  const size = Math.max(maxX - minX, maxZ - minZ) || 1;
  const ox = (size - (maxX - minX)) / 2;
  const oz = (size - (maxZ - minZ)) / 2;
  const m = Math.ceil(n / step);
  const out = new Float32Array(m * 2 + 4);
  for (let k = 0; k < m; k++) {
    const i = k * step;
    out[k * 2] = (x[i] - minX + ox) / size;
    out[k * 2 + 1] = (z[i] - minZ + oz) / size;
  }
  // Trailer: transform so world positions can be mapped (minX - ox, minZ - oz, size, step).
  out[m * 2] = minX - ox;
  out[m * 2 + 1] = minZ - oz;
  out[m * 2 + 2] = size;
  out[m * 2 + 3] = step;
  return out;
}
