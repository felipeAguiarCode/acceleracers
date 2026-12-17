/**
 * Cel shading for the whole scene (Auto Modellista look): every MeshStandard/Physical material becomes a
 * MeshToonMaterial with a hard three-tone ramp, keeping its colour, maps, vertex colours, emissive and
 * transparency. Car paint and glass also get an anime highlight — a hard specular band toward the sun and a
 * thin rim light — injected into the toon shader.
 * The ink outline itself is a post effect (see post.ts), so instanced scenery needs no duplicated hulls.
 */
import * as THREE from 'three';
import { addCarSurface } from './carSurface';
import type { VehicleReflections } from './vehicleReflections';
import { ROAD_ALBEDO, ROAD_FRAGMENT, ROAD_VERTEX, type RoadSurfaceRenderer } from './roadSurface';

let ramp: THREE.DataTexture | null = null;
const tones = [92, 168, 236, 255] as const;

// The same nearest-filtered texels as the scene ramp, evaluated directly so the coat can use its sampler slot.
const paintedDiffuseRamp = /* glsl */`
  vec3 getGradientIrradiance(vec3 n, vec3 direction) {
    float cosine = dot(n, direction);
    float feather = clamp(fwidth(cosine) * 0.7, .002, .027);
    vec3 thresholds = vec3(-.28, .20, .66);
    vec3 bands = smoothstep(thresholds - feather, thresholds + feather, vec3(cosine));
    return vec3(.23 + dot(bands, vec3(.25, .32, .20)));
  }`;

/** Three tones: shadow, mid, lit (nearest filtering keeps the steps hard). */
export function getToonRamp(): THREE.DataTexture {
  if (ramp) return ramp;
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

export const HIGHLIGHTS: Record<'paint' | 'livery' | 'glass' | 'chrome', Highlight> = {
  paint: { specular: 0.42, threshold: 0.94, rim: 0.2, rimColor: '#ffe9c4' },
  livery: { specular: 0.16, threshold: 0.94, rim: 0.09, rimColor: '#ffe9c4' },
  glass: { specular: 0.6, threshold: 0.91, rim: 0.16, rimColor: '#bfefff' },
  chrome: { specular: 0.38, threshold: 0.87, rim: 0.18, rimColor: '#ffffff' },
};

const halfVectorDot = /* glsl */`
  float halfVectorDot(vec3 normal, vec3 light, vec3 view) {
    vec3 halfDirection = light + view;
    return saturate(dot(normal, halfDirection) * inversesqrt(max(dot(halfDirection, halfDirection), 1e-8)));
  }`;

function addHighlight(material: THREE.MeshToonMaterial, highlight: Highlight, coated: boolean): void {
  const rimColor = new THREE.Color(highlight.rimColor);
  if (coated) material.gradientMap = null;
  material.onBeforeCompile = shader => {
    if (coated) shader.fragmentShader = shader.fragmentShader.replace('#include <gradientmap_pars_fragment>', paintedDiffuseRamp);
    shader.uniforms.uSpec = { value: highlight.specular };
    shader.uniforms.uSpecThreshold = { value: highlight.threshold };
    shader.uniforms.uRim = { value: highlight.rim };
    shader.uniforms.uRimColor = { value: rimColor };
    shader.fragmentShader = shader.fragmentShader.replace('#include <lights_toon_pars_fragment>', `
      #include <lights_toon_pars_fragment>
      ${halfVectorDot}
      uniform float uSpec, uSpecThreshold, uRim;
      uniform vec3 uRimColor;
      void vehicleLight(IncidentLight light, vec3 position, vec3 n, vec3 view, vec3 coat, ToonMaterial surface, inout ReflectedLight result) {
        RE_Direct_Toon(light, position, n, view, coat, surface, result);
        float nl = saturate(dot(n, light.direction));
        float nh = halfVectorDot(n, light.direction, view);
        float edge = 1.0 - saturate(dot(n, view));
        edge = edge * edge * edge;
        float band = smoothstep(uSpecThreshold - 0.06, uSpecThreshold + 0.01, nh);
        float gloss = ${coated ? '0.20 * smoothstep(.944, .957, nh) + 0.95 * smoothstep(.978, .984, nh)' : '0.30 * band + 1.35 * pow(nh, 88.0)'};
        result.directSpecular += light.color * nl * (
          uSpec * gloss * (0.72 + 0.65 * edge) + uRimColor * uRim * edge * 0.28);
      }
      #undef RE_Direct
      #define RE_Direct vehicleLight
    `).replace('#include <opaque_fragment>', `
      outgoingLight += reflectedLight.directSpecular;
      ${coated ? '' : `#if NUM_HEMI_LIGHTS > 0
        // Uncoated trim keeps the simple sky and ground reflection.
        vec3 reflection = reflect(-normalize(vViewPosition), normal);
        float sky = smoothstep(-0.18, 0.36, dot(reflection, hemisphereLights[0].direction));
        float fresnel = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 2.5);
        outgoingLight += mix(hemisphereLights[0].groundColor, hemisphereLights[0].skyColor, sky)
          * uRim * (0.06 + 0.62 * fresnel);
      #endif`}
      #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => `toon-highlight-${highlight.specular}-${highlight.threshold}-${highlight.rim}-${coated}`;
}

/** One clock for the moving patches of light over near and distant leaf clusters. */
export const foliageTime = { value: 0 };
function addFoliage(material: THREE.MeshToonMaterial): void {
  const barkMap = material.userData.barkMap as THREE.Texture | undefined;
  const layered = !!material.userData.layerLeaves, fringe = !!material.userData.needleFringe;
  material.customProgramCacheKey = () => 'toon-foliage-' + !!barkMap + '-' + layered + '-' + fringe;
  material.onBeforeCompile = shader => {
    shader.uniforms.uFoliageTime = foliageTime;
    if (barkMap || fringe) {
      shader.vertexShader = 'attribute vec3 treeGrain; varying vec3 vTreeGrain;\n' +
        shader.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n vTreeGrain = treeGrain;');
      shader.fragmentShader = 'varying vec3 vTreeGrain;\n' + shader.fragmentShader;
    }
    shader.vertexShader = 'varying vec2 vLeafPatch;\n' + shader.vertexShader.replace('#include <project_vertex>', `
      #include <project_vertex>
      vec4 leaf = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        leaf = instanceMatrix * leaf;
      #endif
      vLeafPatch = leaf.xz * 0.64 + vec2(leaf.y * 0.46, -leaf.y * 0.31);
    `);
    if (barkMap) {
      // These GLBs combine trunk and foliage in a single draw. The author baked the species'
      // bark and leaf colours into each vertex when the original materials were merged.
      shader.uniforms.uBark = { value: barkMap };
      shader.fragmentShader = 'uniform sampler2D uBark;\n' + shader.fragmentShader.replace('#include <map_fragment>', `
        vec4 beforeLeaves = diffuseColor;
        #include <map_fragment>
        float green = smoothstep(.94, 1.20, vColor.g / max(.001, vColor.r));
        vec3 bark = beforeLeaves.rgb * (.52 + .82 * texture2D(uBark, vTreeGrain.xy).rgb);
        diffuseColor.rgb = mix(bark, diffuseColor.rgb, green);
      `);
    }
    shader.fragmentShader = 'uniform float uFoliageTime; varying vec2 vLeafPatch;\n' + shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      ${fringe ? `// Break up the flat lower outline of simple conifers into sprays of needles.
        float twig = .57 * sin(vLeafPatch.x * 8.2 + vLeafPatch.y * 2.6)
                   + .43 * sin(vLeafPatch.y * 13.4 - vLeafPatch.x * 4.6);
        float closeUp = 1. - smoothstep(.08, .45, max(fwidth(vLeafPatch.x), fwidth(vLeafPatch.y)));
        // A flat underside can share all its vertices with the lip. Only notch the
        // sloping faces that interpolate from an edge towards the solid crown.
        if (fwidth(vTreeGrain.z) > .0001 && vTreeGrain.z + .006 < twig * .065 * closeUp ${barkMap ? '* green' : ''}) discard;
        diffuseColor.rgb *= 1. + closeUp * (.16 * twig + .09 * (1. - vTreeGrain.z));
      ` : ''}
      ${layered ? 'diffuseColor.rgb *= .77 + .45 * texture2D(bumpMap, vBumpMapUv).r;' : ''}
      vec2 gust = vLeafPatch * .63 + vec2(.36, -.19) * uFoliageTime;
      float shade = sin(gust.x + .8 * sin(gust.y * .47)) * sin(gust.y + .64 * sin(gust.x * .61));
      float glade = smoothstep(-.46, .66, shade);
      diffuseColor.rgb *= mix(vec3(.82, .88, .96), vec3(1.19, 1.12, 1.01), glade);
    `);
  };
}

export interface ToonOptions {
  /** Which highlight, if any, a material gets (by its name). */
  highlight?: (material: THREE.Material) => Highlight | null;
  vehicleReflections?: VehicleReflections;
  roadSurface?: RoadSurfaceRenderer;
}

/** Keep the stepped diffuse shading. Each real light contributes a reflection with its own colour,
 * shadow and falloff, including the sun, headlamps and roadside fixtures. */
function addSurfaceReflection(material: THREE.MeshToonMaterial, finish: 'asphalt' | 'metal', road?: RoadSurfaceRenderer): void {
  const compile = material.onBeforeCompile.bind(material);
  const baseKey = material.customProgramCacheKey();
  material.customProgramCacheKey = () => baseKey + '-' + finish + (road ? '-road-finish' : '');
  material.onBeforeCompile = (shader, renderer) => {
    compile(shader, renderer);
    if (road) {
      Object.assign(shader.uniforms, road.uniforms);
      shader.vertexShader = ROAD_VERTEX + shader.vertexShader.replace('#include <begin_vertex>', `
        #include <begin_vertex>
        vAsphaltWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vAsphaltLateral = uv.x * 7.0;
      `);
      shader.fragmentShader = ROAD_FRAGMENT + shader.fragmentShader.replace('#include <alphamap_fragment>', `
        #include <alphamap_fragment>
        ${ROAD_ALBEDO}
      `);
    }
    shader.fragmentShader = shader.fragmentShader.replace('#include <lights_toon_pars_fragment>', `
      #include <lights_toon_pars_fragment>
      ${halfVectorDot}
      void surfaceLight(IncidentLight light, vec3 position, vec3 n, vec3 view, vec3 coat, ToonMaterial surface, inout ReflectedLight result) {
        RE_Direct_Toon(light, position, n, view, coat, surface, result);
        float ndh = halfVectorDot(n, light.direction, view);
        float grazing = 1.0 - saturate(dot(n, view));
        float facing = saturate(dot(n, light.direction));
        float sheen = ${finish === 'metal'
          ? 'pow(ndh, 58.0) * (0.28 + 0.55 * grazing)'
          : road
            ? 'pow(ndh, mix(17.0, 54.0, asphaltFilm)) * (0.035 + (0.2 + 0.36 * asphaltFilm) * grazing * grazing) * (0.55 + 0.65 * asphaltGrain)'
            : 'pow(ndh, 20.0) * (0.025 + 0.17 * grazing * grazing) * (0.55 + 2.0 * min(surface.diffuseColor.g, 0.35))'};
        result.directSpecular += light.color * facing * sheen;
      }
      #undef RE_Direct
      #define RE_Direct surfaceLight
    `).replace('#include <opaque_fragment>', `
      outgoingLight += reflectedLight.directSpecular;
      ${road ? 'outgoingLight += wetAsphaltLight(normal, normalize(vViewPosition));' : ''}
      #include <opaque_fragment>
    `);
  };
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
    bumpMap: source.bumpMap,
    bumpScale: source.bumpScale,
    normalMap: source.normalMap,
    normalScale: source.normalScale,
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
  const finish = source.userData.surfaceFinish;
  const highlight = !finish && options.highlight?.(source);
  if (source.userData.foliage) addFoliage(toon);
  else if (highlight) addHighlight(toon, highlight, !!options.vehicleReflections && (source.userData.carSurface === 'paint' || source.userData.carSurface === 'glass'));
  if (source.userData.carSurface && options.vehicleReflections) addCarSurface(toon, source.userData.carSurface, options.vehicleReflections);
  if (source.userData.raceWear) {
    toon.customProgramCacheKey = () => 'toon-race-asphalt';
    toon.onBeforeCompile = shader => {
      shader.vertexShader = 'attribute vec2 raceWear; varying vec2 vRaceWear;\n' + shader.vertexShader.replace(
        '#include <uv_vertex>', '#include <uv_vertex>\n vRaceWear = raceWear;');
      shader.fragmentShader = 'varying vec2 vRaceWear;\n' + shader.fragmentShader.replace('#include <map_fragment>', `
        #include <map_fragment>
        float path = 1.0 - smoothstep(0.6, 3.5, abs(vRaceWear.x));
        float tyres = 1.0 - smoothstep(0.08, 0.56, abs(abs(vRaceWear.x) - 0.82));
        diffuseColor.rgb *= 1.0 - (0.075 + 0.17 * vRaceWear.y) * path - 0.075 * tyres * path;
      `);
    };
  }
  if (finish) addSurfaceReflection(toon, finish, finish === 'asphalt' ? options.roadSurface : undefined);
  // The GT atlas uses red for the repaintable panels. Keep the printed white stripes
  // and the grille at their original colour, reusing the map sample of the toon material.
  if (source.userData.redPaintAtlas && source.map) {
    const baseKey = toon.customProgramCacheKey();
    const compile = toon.onBeforeCompile.bind(toon);
    toon.customProgramCacheKey = () => baseKey + '-red-paint-atlas';
    toon.onBeforeCompile = (shader, renderer) => {
      compile(shader, renderer);
      shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
        #include <map_fragment>
        float paintMask = smoothstep(0.035, 0.19, sampledDiffuseColor.r - max(sampledDiffuseColor.g, sampledDiffuseColor.b));
        diffuseColor.rgb = mix(sampledDiffuseColor.rgb, diffuse * min(1.2, sampledDiffuseColor.r / 0.45), paintMask);
      `);
    };
  }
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
