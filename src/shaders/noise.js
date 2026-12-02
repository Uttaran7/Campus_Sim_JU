import * as THREE from 'three';

/**
 * Generates a deterministic 512x512 RGBA value-noise lattice texture on CPU once.
 * Shaders sample this via texelFetch to avoid expensive sin() hashes per fragment.
 */
export function createValueNoiseTexture(size = 512) {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let h = (x * 374761393 + y * 668265263) | 0;
      h = Math.imul(h ^ (h >>> 13), 1274126177);
      h = h ^ (h >>> 16);

      const idx = (y * size + x) * 4;
      data[idx] = h & 255;
      data[idx + 1] = (h >>> 8) & 255;
      data[idx + 2] = (h >>> 16) & 255;
      data[idx + 3] = (h >>> 24) & 255;
    }
  }

  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}
