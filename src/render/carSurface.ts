import type * as THREE from 'three';
import type { VehicleReflections } from './vehicleReflections';

type CarSurface = 'paint' | 'glass' | 'carbon';

export const sharedBodyAtlas: Readonly<Record<string, string | undefined>> = {
  'porsche-911': 'Porsche911',
  'lamborghini-diablo': 'Body_01_MAT',
  'traffic-ambulance': 'initialShadingGroup',
};

// These imports kept the exporter's numbered material names. The same names refer to different parts on other cars.
const cabinGlass: Readonly<Record<string, readonly string[] | undefined>> = {
  'honda-s2000': ['Material.016'],
  'honda-integra-sj': ['wind', 'windfront'],
  'fiat-uno': ['Material.006'],
  'toyota-mr2': ['Material.001'],
  'toyota-soarer': ['Material.005'],
  'toyota-ae86': ['Material.011'],
  'honda-nsx': ['Material.004'],
  'honda-nsx-na2': ['Material.004'],
  'mazda-mx5-na': ['Material.004', 'Material.010'],
  'mazda-rx7-fc': ['Material.002'],
  'nissan-180sx': ['Material.015'],
  'nissan-300zx': ['Material.003'],
  'nissan-fairlady-240z': ['Material'],
  'nissan-sileighty': ['Material.015'],
  'nissan-silvia-s14': ['Material.006'],
  'nissan-skyline-r34': ['Material.006'],
  'porsche-930': ['Material.014'],
  'ruf-ctr': ['Material.014'],
};

/** Several factory liveries share one atlas across the body, trim and wheels. Keep the atlas
 * and use the same ink treatment as editable paint, without changing the factory colour. */
export function carSurface(name: string, paintName: string, model: string): CarSurface | undefined {
  if (name === paintName || name === sharedBodyAtlas[model]) return 'paint';
  if ((model === 'dodge-viper-gts' || model === 'dodge-viper-acr') && name === 'color_2') return 'paint';
  if (model === 'mazda-rx7-veilside') {
    if (name === 'paint') return 'paint';
    if (name === 'ext_glass' || name === 'ext_glass_rear_tinted' || name === 'int_glass') return undefined;
  }
  if (model === 'volkswagen-fusca' && name === 'fusca_ivory') return 'paint';
  if (model === 'toyota-2000gt' && /^(clear|matte)glass$/.test(name)) return undefined;
  if (model === 'ford-gt' && /^(black_glass|glass|detail_glass_clear)$/.test(name)) return undefined;
  if (model === 'toyota-chaser' && name === 'Glass') return undefined; // Lamp covers. The cabin uses Windows.
  if (model === 'toyota-86-gt' && name === 'glass.001') return undefined;
  if (/carbon/i.test(name)) return 'carbon';
  if (cabinGlass[model]?.includes(name)) return 'glass';
  if (model === 'honda-civic-ek9' && name === 'glass') return undefined; // Red taillight, distinct from "Glass".
  if (/window|windscreen|windshield|glass|^Glas_MAT$/i.test(name) && !/light|lamp|projector|red|orange|lens/i.test(name)) return 'glass';
  if (/(?:^|_)body(?:mat|color)?$|carpaint_base|^main_frame$|_ext_rosso_scuderia|_exterior_mm_ext1/i.test(name)) return 'paint';
  return undefined;
}

// Project in metres of panel space. The GLBs range from centimetres to metres and some lack UVs.
// The axes travel with the panel, including when the car turns or an instanced traffic part rolls.
const panelCoordinates = /* glsl */`
  mat4 panelMatrix = modelMatrix;
  #ifdef USE_INSTANCING
    panelMatrix = modelMatrix * instanceMatrix;
  #endif
  vec3 panel = transformed * vec3(length(panelMatrix[0].xyz), length(panelMatrix[1].xyz), length(panelMatrix[2].xyz));
  vPanelGrain = vec2(dot(panel, vec3(13.0, -22.0, 11.0)), dot(panel, vec3(-11.0, 14.0, 17.0)));
`;

const paintInk = /* glsl */`
  // Fine diagonal pen strokes on the unlit side of a fold. Fade before the strokes go subpixel.
  float phase = vPanelGrain.x;
  float pixel = max(fwidth(phase), 0.001);
  // Taper the ends in groups so a shaded door reads as a panel with pen marks, not a striped decal.
  float stroke = smoothstep(-0.72, 0.55, sin(0.51 * vPanelGrain.y + 0.70 * sin(0.18 * phase)));
  float width = 0.10 * stroke;
  float line = 1.0 - smoothstep(width - 0.5 * pixel, width + 0.5 * pixel, abs(fract(phase + 0.5) - 0.5));
  vec3 diffuseLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
  const vec3 luma = vec3(0.2126, 0.7152, 0.0722);
  float exposure = dot(diffuseLight, luma) / max(dot(diffuseColor.rgb, luma), 0.001);
  float shade = 1.0 - smoothstep(0.32, 0.51, exposure);
  float hatch = stroke * line * (1.0 - smoothstep(0.25, 0.62, pixel));
  float facing = saturate(dot(normal, normalize(vViewPosition)));
  float crease = 1.0 - smoothstep(0.047, 0.19, facing);
  outgoingLight -= diffuseLight * (shade * (vec3(0.19, 0.15, 0.055) + 0.10 * hatch) + 0.24 * crease);
`;

const carbonWeave = /* glsl */`
  // Paired diagonal tows. The crossing alternates along each row of the twill.
  vec2 weave = 1.9 * vPanelGrain;
  vec2 footprint = fwidth(weave);
  float closeUp = 1.0 - smoothstep(0.22, 0.60, max(footprint.x, footprint.y));
  float over = step(2.0, mod(floor(weave.x) + floor(weave.y), 4.0));
  float tow = cos(6.28318 * mix(weave.x, weave.y, over));
  diffuseColor.rgb *= 1.0 + closeUp * (0.28 * tow + 0.18 * (over - 0.5));
`;

function coatReflection(glass: boolean): string {
  return /* glsl */`
    #if NUM_HEMI_LIGHTS > 0
      vec3 eye = normalize(vViewPosition);
      vec3 ray = reflect(-eye, normal) * mat3(viewMatrix);
      // A continuous horizontal projection avoids a longitude seam across windscreens and bonnets.
      vec2 uv = vec2(dot(ray.xz, vec2(.42, .29)) + vCoatTravel, .5 + .5 * ray.y);
      vec4 mask = texture2D(uCoatStrip, uv);
      float horizon = mix(mask.r, mask.g, uCoatLight.x);
      vec3 sky = hemisphereLights[0].skyColor;
      vec3 fill = hemisphereLights[0].groundColor;
      vec3 reflected = uCoatLight.y * (sky * horizon + fill * .09 * (1.0 - horizon));
      vec3 glints = vec3(1.0, .72, .43) * (mask.b * uCoatLight.z);
      glints += (.34 * sky + vec3(.68, .76, .84)) * mask.a * (.24 * uCoatLight.y + .45 * uCoatLight.z + uCoatLight.w);
      float grazing = 1.0 - saturate(dot(normal, eye));
      ${glass ? `
        // The centre stays smoked and lets the cockpit show through. The edges catch the brighter sky.
        outgoingLight *= 1.0 - .34 * uCoatLight.y * (1.0 - horizon);
        outgoingLight += (reflected + glints) * (.095 + .47 * grazing * grazing);
        // Broad panes share a normal and can catch the whole showroom softbox at once.
        float peak = max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b));
        outgoingLight *= mix(vec3(1.0), vec3(.79, .92, 1.0), smoothstep(.18, .85, peak)) / (1.0 + 1.35 * peak);
      ` : `
        float rimBand = smoothstep(.69, .75, grazing) * (1.0 - smoothstep(.9, .96, grazing));
        float coat = .033 + .26 * rimBand;
        #ifdef USE_MAP
          // Protect lettering, tyres and black trim baked onto the same sheet as the bodywork.
          coat *= .19 + .55 * smoothstep(.018, .19, max(max(diffuseColor.r, diffuseColor.g), diffuseColor.b));
        #endif
        outgoingLight += coat * (reflected * mix(vec3(.51), vec3(.88), diffuseColor.rgb) + glints);
      `}
    #endif
  `;
}

/** Layer detail over the existing toon lighting. Material variants share programs across models. */
export function addCarSurface(material: THREE.MeshToonMaterial, surface: CarSurface, reflections: VehicleReflections): void {
  const compile = material.onBeforeCompile.bind(material);
  const baseKey = material.customProgramCacheKey();
  material.customProgramCacheKey = () => baseKey + '-car-' + surface;
  material.onBeforeCompile = (shader, renderer) => {
    compile(shader, renderer);
    if (surface !== 'glass') {
      shader.vertexShader = 'varying vec2 vPanelGrain;\n' + shader.vertexShader.replace(
        '#include <project_vertex>', panelCoordinates + '\n#include <project_vertex>');
      shader.fragmentShader = 'varying vec2 vPanelGrain;\n' + shader.fragmentShader;
    }
    if (surface === 'carbon') {
      shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + carbonWeave);
    } else {
      shader.uniforms.uCoatStrip = { value: reflections.texture };
      shader.uniforms.uCoatTravel = reflections.travel;
      shader.uniforms.uCoatLight = reflections.light;
      shader.vertexShader = 'uniform vec3 uCoatTravel; varying float vCoatTravel;\n' + shader.vertexShader.replace(
        '#include <project_vertex>', `#include <project_vertex>
        vec3 alongRoad = mat3(viewMatrix) * vec3(uCoatTravel.x, 0.0, uCoatTravel.y);
        vCoatTravel = uCoatTravel.z + dot(mvPosition.xyz, alongRoad);`);
      shader.fragmentShader = 'uniform sampler2D uCoatStrip; uniform vec4 uCoatLight; varying float vCoatTravel;\n' + shader.fragmentShader;
      shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>',
        (surface === 'paint' ? paintInk : '') + coatReflection(surface === 'glass') + '\n#include <opaque_fragment>');
    }
  };
}
