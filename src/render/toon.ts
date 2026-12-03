/**
 * Cel shading for the whole scene (Auto Modellista look): every MeshStandard/Physical material becomes a
 * MeshToonMaterial with a hard three-tone ramp, keeping its colour, maps, vertex colours, emissive and
 * transparency. Car paint and glass also get an anime highlight — a hard specular band toward the sun and a
 * thin rim light — injected into the toon shader.
 * The ink outline itself is a post effect (see post.ts), so instanced scenery needs no duplicated hulls.
 */
import * as THREE from 'three';

let ramp: THREE.DataTexture | null = null;

/** Three tones: shadow, mid, lit (nearest filtering keeps the steps hard). */
export function getToonRamp(): THREE.DataTexture {
  if (ramp) return ramp;
  const tones = [92, 168, 236, 255];
  const data = new Uint8Array(tones.length * 4);
  tones.forEach((tone, index) => data.set([tone, tone, tone, 255], index * 4));
  ramp = new THREE.DataTexture(data, tones.length, 1, THREE.RGBAFormat);
  ramp.minFilter = THREE.NearestFilter;
  ramp.magFilter = THREE.NearestFilter;
  ramp.generateMipmaps = false;
  ramp.needsUpdate = true;
  return ramp;
}

export interface Highlight {
  /** Specular band strength and width (dot(N, H) threshold). */
  specular: number;
  threshold: number;
  /** Rim light strength and colour. */
  rim: number;
  rimColor: THREE.ColorRepresentation;
}

export const HIGHLIGHTS: Record<'paint' | 'glass' | 'chrome', Highlight> = {
  paint: { specular: 0.42, threshold: 0.94, rim: 0.2, rimColor: '#ffe9c4' },
  glass: { specular: 0.6, threshold: 0.91, rim: 0.16, rimColor: '#bfefff' },
  chrome: { specular: 0.38, threshold: 0.87, rim: 0.18, rimColor: '#ffffff' },
};

function addHighlight(material: THREE.MeshToonMaterial, highlight: Highlight): void {
  const rimColor = new THREE.Color(highlight.rimColor);
  material.onBeforeCompile = shader => {
    shader.uniforms.uSpec = { value: highlight.specular };
    shader.uniforms.uSpecThreshold = { value: highlight.threshold };
    shader.uniforms.uRim = { value: highlight.rim };
    shader.uniforms.uRimColor = { value: rimColor };
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', 'uniform float uSpec;\nuniform float uSpecThreshold;\nuniform float uRim;\nuniform vec3 uRimColor;\nvoid main() {')
      .replace('#include <opaque_fragment>', `
        #if NUM_DIR_LIGHTS > 0
        {
          vec3 viewDirection = normalize(vViewPosition);
          vec3 halfDirection = normalize(directionalLights[0].direction + viewDirection);
          float band = smoothstep(uSpecThreshold, uSpecThreshold + 0.012, dot(normal, halfDirection));
          float facing = 1.0 - max(dot(normal, viewDirection), 0.0);
          float rim = smoothstep(0.66, 0.7, facing) * max(dot(normal, directionalLights[0].direction) * 0.5 + 0.5, 0.25);
          // Scaled by the key light (sun by day, moon at night) so highlights never glow on their own.
          vec3 keyLight = min(directionalLights[0].color / 2.6, vec3(1.0));
          outgoingLight += (vec3(band * uSpec) + uRimColor * rim * uRim) * keyLight;
        }
        #endif
        #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => `toon-highlight-${highlight.specular}-${highlight.threshold}-${highlight.rim}`;
}

export interface ToonOptions {
  /** Which highlight, if any, a material gets (by its name). */
  highlight?: (material: THREE.Material) => Highlight | null;
}

/** Converts one material (cached per source material so shared materials stay shared). */
export function toToon(source: THREE.Material, cache: Map<THREE.Material, THREE.Material>, options: ToonOptions = {}): THREE.Material {
  const cached = cache.get(source);
  if (cached) return cached;
  if (!(source instanceof THREE.MeshStandardMaterial)) { cache.set(source, source); return source; }
  const toon = new THREE.MeshToonMaterial({
    name: source.name,
    color: source.color,
    map: source.map,
    gradientMap: getToonRamp(),
    emissive: source.emissive,
    emissiveIntensity: source.emissiveIntensity,
    emissiveMap: source.emissiveMap,
    alphaMap: source.alphaMap,
    normalMap: source.normalMap,
    transparent: source.transparent,
    opacity: source.opacity,
    side: source.side,
    depthWrite: source.depthWrite,
    vertexColors: source.vertexColors,
    alphaTest: source.alphaTest,
    polygonOffset: source.polygonOffset,
    polygonOffsetFactor: source.polygonOffsetFactor,
    polygonOffsetUnits: source.polygonOffsetUnits,
    fog: source.fog,
  });
  toon.userData = { ...source.userData, toonSource: source.uuid };
  const highlight = options.highlight?.(source);
  if (highlight) addHighlight(toon, highlight);
  cache.set(source, toon);
  cache.set(toon, toon);
  return toon;
}

/** Converts every mesh under `root` in place. */
export function toonify(root: THREE.Object3D, cache: Map<THREE.Material, THREE.Material>, options: ToonOptions = {}): void {
  root.traverse(object => {
    if (!(object instanceof THREE.Mesh)) return;
    object.material = Array.isArray(object.material)
      ? object.material.map(material => toToon(material, cache, options))
      : toToon(object.material, cache, options);
  });
}
