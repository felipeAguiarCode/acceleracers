import * as THREE from 'three';

/** Tileable terrain grain on top of the route's grass, stone and snow vertex colours. */
export function alpineGroundMaterial() {
  const size = 128;
  const pixels = new Uint8Array(size * size * 4);
  let seed = 26071;
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const u = 2 * Math.PI * i / size, v = 2 * Math.PI * j / size;
    const noise = seed / 4294967296;
    const bands = .5 + .5 * Math.sin(u * 5 + .7 * Math.cos(v * 4)) * Math.sin(v * 7 + .6 * Math.sin(u));
    const grain = Math.round(224 + 20 * bands + 11 * noise - (noise < .13 ? 29 * bands : 0));
    pixels.set([grain, grain, grain, 255], (j * size + i) * 4);
  }
  const texture = new THREE.DataTexture(pixels, size, size);
  texture.name = 'Procedural alpine grass and snow grain';
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return new THREE.MeshStandardMaterial({ map: texture, vertexColors: true, roughness: 1, flatShading: true });
}
