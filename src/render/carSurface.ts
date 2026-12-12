import type * as THREE from 'three';

type CarSurface = 'paint' | 'glass' | 'carbon';

export const sharedBodyAtlas: Readonly<Record<string, string | undefined>> = {
  'porsche-911': 'Porsche911',
  'lamborghini-diablo': 'Body_01_MAT',
  'traffic-ambulance': 'initialShadingGroup',
};

/** Several factory liveries share one atlas across the body, trim and wheels. Keep the atlas
 * and use the same ink treatment as editable paint, without changing the factory colour. */
export function carSurface(name: string, paintName: string, atlas: string | undefined): CarSurface | undefined {
  if (name === paintName || name === atlas) return 'paint';
  if (/carbon/i.test(name)) return 'carbon';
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
  float shade = 1.0 - smoothstep(0.20, 1.35, exposure);
  float hatch = stroke * line * (1.0 - smoothstep(0.25, 0.62, pixel));
  outgoingLight -= diffuseLight * shade * (vec3(0.14, 0.10, 0.04) + 0.39 * hatch);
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

function skyRibbon(glass: boolean): string {
  return /* glsl */`
    #if NUM_HEMI_LIGHTS > 0
      // Reflect the lit sky as two cut shapes, a broad ribbon with a narrow glint above it.
      vec3 eye = normalize(vViewPosition);
      float height = dot(reflect(-eye, normal), hemisphereLights[0].direction);
      float edge = max(0.012, fwidth(height));
      float ribbon = smoothstep(-0.10 - edge, -0.10 + edge, height)
                   - smoothstep(0.17 - edge, 0.17 + edge, height);
      float glint = 1.0 - smoothstep(0.018, 0.018 + edge, abs(height - 0.24));
      float grazing = 1.0 - saturate(dot(normal, eye));
      float strength = ${glass ? '0.10 + 0.25 * grazing' : '0.014 + 0.064 * grazing'};
      outgoingLight += hemisphereLights[0].skyColor * strength * (0.60 * ribbon + glint);
    #endif
  `;
}

/** Layer detail over the existing toon lighting. Material variants share programs across models. */
export function addCarSurface(material: THREE.MeshToonMaterial, surface: CarSurface): void {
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
      shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>',
        (surface === 'paint' ? paintInk : '') + skyRibbon(surface === 'glass') + '\n#include <opaque_fragment>');
    }
  };
}
