/**
 * R329/R330: textures seen at a grazing angle stay sharp on the high quality. The asphalt running away from the
 * camera, the tunnel walls and a car's flanks seen from the chase camera are sampled at a steep angle, where plain
 * mipmapping smears them (on the high quality it read as "compressed"). Anisotropic filtering takes more samples
 * along the slope: the high quality uses the GPU's best (up to 16×), the light one stays at 4× as before.
 *
 * The textures that matter register here (`sharpTexture`): the asphalt and the walls of the circuits, every map of the
 * car models (player, rival and traffic). The renderer sets the level from the quality (`setTextureSharpness`), and a
 * change re-uploads the registered textures once. A disposed texture leaves the registry by itself.
 */
import type * as THREE from 'three';

/** Anisotropy of the light quality (as before R329) and the most the high quality asks for. */
export const SHARPNESS = { low: 4, high: 16 };

const registered = new Set<THREE.Texture>();
let level = SHARPNESS.low;

function forget(this: THREE.Texture): void {
  registered.delete(this);
}

/** Keeps the texture at the quality's anisotropy from now on. */
export function sharpTexture<T extends THREE.Texture>(texture: T): T {
  if (registered.has(texture)) return texture;
  registered.add(texture);
  texture.addEventListener('dispose', forget);
  if (texture.anisotropy !== level) { texture.anisotropy = level; texture.needsUpdate = true; }
  return texture;
}

/** Every map a car model's materials draw (colour, emissive, normal, alpha), registered. */
export function sharpenModel(root: THREE.Object3D): void {
  root.traverse(object => {
    const material = (object as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
    if (!material) return;
    for (const each of Array.isArray(material) ? material : [material]) {
      const maps = each as THREE.Material & Partial<Record<'map' | 'emissiveMap' | 'normalMap' | 'alphaMap', THREE.Texture | null>>;
      for (const map of [maps.map, maps.emissiveMap, maps.normalMap, maps.alphaMap]) if (map) sharpTexture(map);
    }
  });
}

/** The quality's anisotropy, capped by the GPU; re-uploads the registered textures when it changes. */
export function setTextureSharpness(quality: 'high' | 'low', maxAnisotropy: number): number {
  const next = Math.max(1, Math.min(quality === 'high' ? SHARPNESS.high : SHARPNESS.low, maxAnisotropy || 1));
  if (next === level) return level;
  level = next;
  for (const texture of registered) { texture.anisotropy = level; texture.needsUpdate = true; }
  return level;
}

/** For tests and the debug state: the level now and how many textures follow it. */
export function textureSharpness(): { level: number; textures: number } {
  return { level, textures: registered.size };
}
