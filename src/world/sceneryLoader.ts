/**
 * The loader of the scenery models (R357): a GLTFLoader with the Draco decoder the cars use (./assets/draco/), so a
 * theme's models can be Draco-compressed (the wagons of the Ghost Line). One decoder for every load.
 */
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

let draco: DRACOLoader | null = null;

export function sceneryLoader(): GLTFLoader {
  const loader = new GLTFLoader();
  if (!draco) {
    draco = new DRACOLoader();
    draco.setDecoderPath('./assets/draco/');
  }
  loader.setDRACOLoader(draco);
  return loader;
}
