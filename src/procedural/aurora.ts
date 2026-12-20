/** Analytic curtains within the existing sky pass. Angular folds and filaments move in world space. */
export const AURORA_GLSL = /* glsl */ `
  vec3 auroraCurtain(float x, float height, float time, float phase, float altitude) {
    float sweep = 6.6 * x + phase;
    float folds = sin(sweep + .65 * sin(x * 3.1 - time * .07) + time * .13);
    float scallop = sin(19.0 * x + 1.3 * folds - time * .18 + phase);
    float base = altitude + .049 * folds + .013 * scallop - .044 * x * x;
    float y = height - base;
    float extent = .129 + .028 * sin(10.0 * x + phase - time * .10);
    float sheet = smoothstep(-.010, .022, y) * (1.0 - smoothstep(.035, extent, y));
    float rim = 1.0 - smoothstep(.004, .038, abs(y - .008));
    float pleats = .5 + .5 * sin(45.0 * x + 2.7 * folds + 3.8 * y + phase);
    float threads = .5 + .5 * sin(137.0 * x + 2.5 * scallop + 5.6 * y - time * .20);
    float core = sheet * (.25 + .35 * pleats * pleats + .18 * threads) + rim * (.12 + .16 * pleats);
    float pulse = .81 + .19 * sin(9.0 * x + phase + time * .29);
    float heightMix = clamp(y / extent, 0.0, 1.0);
    vec3 tint = mix(vec3(.043, .75, .25), vec3(.078, .53, .80), smoothstep(.10, .62, heightMix));
    tint = mix(tint, vec3(.37, .13, .57), smoothstep(.52, 1.0, heightMix));
    return tint * core * pulse;
  }

  vec3 auroraLight(vec3 ray, vec2 axis, float strength, float time, float detail) {
    if (strength <= .001 || ray.y < .045 || ray.y > .46) return vec3(0.0);
    float front = dot(ray.xz, axis);
    if (front <= .07) return vec3(0.0);
    float x = dot(ray.xz, vec2(axis.y, -axis.x));
    vec3 curtains = auroraCurtain(x, ray.y, time, .2, .177);
    if (detail > .5)
      curtains += .57 * auroraCurtain(x, ray.y, time, 2.25, .253);
    return curtains * strength * smoothstep(.07, .52, front);
  }
`;
