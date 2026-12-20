import { Vector2, type DepthTexture, type PerspectiveCamera } from 'three';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { PHOTO_STYLES, type PhotoSettings } from '../photoMode';

export interface PhotoGrade {
  settings: PhotoSettings;
  distance: number;
  flash: number;
}

export function createPhotoGrade(depth: DepthTexture | null) {
  const pass = new ShaderPass({
    name: 'PhotoGrade',
    uniforms: {
      tDiffuse: { value: null }, tDepth: { value: null }, texel: { value: new Vector2() },
      nearPlane: { value: .1 }, farPlane: { value: 1000 }, focus: { value: 5 }, blur: { value: 0 },
      exposure: { value: 1 }, contrast: { value: 0 }, saturation: { value: 1 }, warmth: { value: 0 }, flash: { value: 0 },
    },
    vertexShader: /* glsl */`
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */`
      #include <packing>
      uniform sampler2D tDiffuse, tDepth;
      uniform vec2 texel;
      uniform float nearPlane, farPlane, focus, blur, exposure, contrast, saturation, warmth, flash;
      varying vec2 vUv;
      float depthAt(vec2 uv) { return -perspectiveDepthToViewZ(texture2D(tDepth, uv).r, nearPlane, farPlane); }
      void main() {
        vec3 color = texture2D(tDiffuse, vUv).rgb;
        if (blur > 0.0 || flash > 0.0) {
          float depth = depthAt(vUv);
          float radius = blur * clamp(abs(depth - focus) / max(max(depth, focus), 1.0), 0.0, 1.0);
          if (radius > 0.35) {
            vec3 sum = color;
            float total = 1.0;
            for (int i = 0; i < 24; ++i) {
              float index = float(i);
              float angle = index * 2.39996323;
              vec2 uv = vUv + vec2(cos(angle), sin(angle)) * radius * sqrt((index + 0.5) / 24.0) * texel;
              float weight = smoothstep(depth * 0.45, depth * 0.9, depthAt(uv));
              sum += texture2D(tDiffuse, uv).rgb * weight;
              total += weight;
            }
            color = sum / total;
          }
          color *= 1.0 + flash * (1.0 - smoothstep(2.0, 18.0, depth)) * 1.45;
        }
        color *= exposure * vec3(1.0 + warmth * 0.36, 1.0, 1.0 - warmth * 0.34);
        color = mix(vec3(dot(color, vec3(0.2126, 0.7152, 0.0722))), color, saturation);
        color = max(vec3(0.0), color + contrast * (color - 0.18) / (1.0 + max(color, vec3(0.0))));
        gl_FragColor = vec4(color, 1.0);
      }
    `,
  });
  pass.enabled = false;
  pass.uniforms.tDepth.value = depth;

  return {
    pass,
    update(grade: PhotoGrade | undefined, camera: PerspectiveCamera, width: number, height: number) {
      pass.enabled = !!grade;
      if (!grade) return;
      const { settings, distance, flash } = grade;
      const style = PHOTO_STYLES[settings.style];
      const u = pass.uniforms;
      u.texel.value.set(1 / width, 1 / height);
      u.nearPlane.value = camera.near;
      u.farPlane.value = camera.far;
      u.focus.value = distance;
      u.blur.value = settings.portrait ? Math.min(22, (1 / settings.aperture - 1 / 16) * 52) * (height / 720) : 0;
      u.exposure.value = 2 ** settings.exposure;
      u.contrast.value = style.contrast * settings.intensity + settings.tone * .32;
      u.saturation.value = 1 + style.saturation * settings.intensity;
      u.warmth.value = style.warmth * settings.intensity + settings.warmth;
      u.flash.value = flash;
    },
  };
}
