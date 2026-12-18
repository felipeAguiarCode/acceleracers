/** Procedural flame shared by the tyre trails and the short exhaust jets. */
export const ARCADE_FLAME_FRAGMENT = /* glsl */`
uniform vec3 uFlame;
uniform float uJet;
varying vec2 vUv;
varying float vOpacity;
varying float vPhase;
varying float vAge;
#ifdef EXHAUST_JET
  varying float vJetDepth;
#endif
#ifdef TYRE_FLAME
  varying float vTyreDepth;
#endif

float pulse(float value) {
  return 1.0 - abs(fract(value) * 2.0 - 1.0);
}

void main() {
  float along = clamp(vUv.y, 0.0, 1.0);
  float phase = vPhase * 7.0 + vAge * 1.8;
  float curl = sin(along * 9.0 - phase) * along * mix(0.24, 0.09, uJet);
  float x = vUv.x - curl;

  // The jet opens just beyond the contact point, then breaks into two narrow tongues.
  float shoulder = mix(0.44, 0.74, smoothstep(0.0, 0.14, along));
  float taper = 1.0 - smoothstep(0.12, 1.0, along);
  float cell = pulse(along * mix(4.0, 5.3, uJet) - phase * 0.6);
  float width = shoulder * taper * (0.83 + cell * 0.17) + 0.012;
  float centre = abs(x);
  float body = 1.0 - smoothstep(width * 0.88, width, centre);
  float fork = abs(x + (vPhase < 0.5 ? -1.0 : 1.0) * (0.13 + along * 0.38));
  float tongue = (1.0 - smoothstep(0.052, 0.15, fork)) * smoothstep(0.20, 0.53, along) * (1.0 - smoothstep(0.70, 0.96, along));
  float halo = (1.0 - smoothstep(width * 0.4, width + 0.22, centre)) * 0.43;
  float envelope = smoothstep(0.0, 0.055, along) * (1.0 - smoothstep(0.80, 1.0, along));
  float alpha = max(max(body * 0.91, tongue * 0.83), halo) * envelope * vOpacity;
  #ifdef EXHAUST_JET
    // Fade each fragment so the middle of a jet cannot fill the lens as a flame plane crosses it.
    alpha *= smoothstep(2.05, 4.25, vJetDepth);
  #endif
  #ifdef TYRE_FLAME
    alpha *= smoothstep(1.35, 3.8, vTyreDepth);
  #endif
  if (alpha < 0.007) discard;

  vec3 violet = vec3(0.25, 0.022, 1.0);
  vec3 edge = mix(uFlame, violet, mix(0.25, 0.68, uJet)) * (0.76 + 0.4 * cell);
  float band = 1.0 - smoothstep(width * 0.32, width * 0.78, centre);
  vec3 middle = mix(uFlame, vec3(0.19, 0.60, 1.40), mix(0.22, 0.82, uJet)) * 1.45;
  float coreWidth = width * mix(0.38, 0.29 + 0.23 * cell, uJet);
  float core = (1.0 - smoothstep(coreWidth * 0.54, coreWidth, centre)) * (1.0 - smoothstep(0.34, 0.80, along));
  vec3 color = mix(edge, middle, band * body);
  color = mix(color, vec3(1.65, 1.82, 2.15), core);
  #ifdef TYRE_FLAME
    vec3 ember = mix(vec3(0.85, 0.105, 0.024), vec3(1.38, 0.53, 0.095), band);
    ember = mix(ember, vec3(1.8, 1.35, 0.67), core);
    color = mix(ember, color, 0.21 * (1.0 - core));
  #endif
  #ifdef EXHAUST_JET
    vec3 hotTip = mix(vec3(1.18, 0.21, 0.046), vec3(1.48, 0.96, 0.53), core);
    float root = 1.0 - smoothstep(0.06, 0.36, along);
    color = mix(hotTip, min(color, vec3(1.6, 1.52, 1.48)), root * 0.78);
  #endif
  gl_FragColor = vec4(color, alpha);
  #include <colorspace_fragment>
}`;
