/**
 * The sky dome (R283): gradient, horizon glow and light pollution, two star layers (thicker along the Milky Way),
 * the Milky Way glow, the textured moon with halo, corona and haze, a drifting cloud layer lit by the moon and from
 * below by the city, horizon haze and far lightning.
 *
 * Each circuit's night sky (render/skies.ts) blends with the time of day (render/atmosphere.ts) in `apply`.
 * The moon and the Milky Way come from the Solar System Scope
 * textures (CC BY 4.0) in assets/sky/; the rest is drawn here.
 */
import * as THREE from 'three';
import type { CircuitId } from '../circuits';
import { content, type EnvironmentEdit } from '../content/catalog';
import type { HeartWeather, NightEvent } from '../heartRoads';
import type { Atmosphere } from './atmosphere';
import { AURORA_GLSL } from '../procedural/aurora';
import { mountainRidges } from '../procedural/mountainDepth';
import { MOON_RADIUS, SKIES, cloudNoise, createSkyLook, galaxyMatrix, lightningAt, moonDirection, skyDirection, skyLookAt } from './skies';

export const SKY_TEXTURES = { moon: './assets/sky/moon.jpg', milkyWay: './assets/sky/milkyway.jpg' } as const;

export interface SkyDome {
  readonly mesh: THREE.Mesh;
  readonly material: THREE.ShaderMaterial;
  /** The moon of the current circuit (glare and sea glitter follow it). */
  readonly moonDirection: THREE.Vector3;
  readonly eclipse: number;
  readonly reflection: NonNullable<Atmosphere['waterSky']>;
  /** Sets every uniform for the circuit, course distance, time of day and clock. */
  apply(circuit: CircuitId, distance: number, atmosphere: Atmosphere, time: number, inTunnel: number, weather?: HeartWeather, heading?: number, editedSky?: EnvironmentEdit, rain?: number, mountainDepth?: number, roadHeight?: number): void;
  setQuality(quality: 'high' | 'low'): void;
  /** Tests only: the values the dome shows now. */
  state(): SkyState;
}

export interface SkyState {
  circuit: CircuitId | null;
  moon: [number, number, number];
  moonRadius: number;
  stars: number;
  milkyWay: number;
  cloudCover: number;
  cityGlow: number;
  haze: number;
  mountainDepth: number;
  aurora: number;
  flash: number;
  flashDirection: [number, number, number];
  top: [number, number, number];
  event: NightEvent;
  eventIntensity: number;
}

const FRAGMENT = /* glsl */`
  varying vec3 vDirection;
  uniform vec3 uTop; uniform vec3 uMid; uniform vec3 uHorizon; uniform vec3 uGlowColor; uniform float uGlow; uniform float uGlowHeight;
  uniform vec3 uCity; uniform float uCityGlow;
  uniform vec3 uSunDir; uniform vec3 uMoonDir; uniform vec3 uMoonRight; uniform vec3 uMoonUp;
  uniform float uSun; uniform float uMoon; uniform float uMoonRadius; uniform vec3 uMoonColor;
  uniform float uMoonHalo; uniform float uMoonCorona; uniform float uMoonHaze;
  uniform float uStars; uniform float uStarDensity; uniform float uTime; uniform float uDetail;
  uniform vec3 uMeteors[3]; uniform vec2 uMeteorAxis; uniform float uEclipse;
  uniform float uMilky; uniform vec3 uMilkyTint; uniform float uMilkyCut; uniform mat3 uGalaxy;
  uniform sampler2D tMilky; uniform sampler2D tMoon; uniform sampler2D tNoise;
  uniform float uCloudCover; uniform float uCloudOpacity; uniform vec3 uCloudLit; uniform vec3 uCloudShade; uniform vec3 uCloudUnder;
  uniform float uCloudScale; uniform vec2 uCloudWind;
  uniform float uHaze; uniform vec3 uHazeColor; uniform float uFlash; uniform vec3 uFlashDir;
  uniform sampler2D tRidges;
  uniform vec3 uMountains;
  uniform vec3 uAurora;
  ${AURORA_GLSL}
  float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  // One star field: a star in some cells of a lattice around the sky, jittered, never smaller than about a pixel.
  vec3 starField(vec3 d, float scale, float chance, float size, float pixel) {
    vec3 grid = d * scale;
    vec3 cell = floor(grid);
    float seed = hash(cell);
    if (seed > chance) return vec3(0.0);
    vec3 spot = vec3(hash(cell + 7.1), hash(cell + 3.3), hash(cell + 5.9)) * 0.5 + 0.25;
    float radius = max(size, pixel * scale * 0.9);
    float energy = (size * size) / (radius * radius);
    float point = smoothstep(radius, 0.0, length(fract(grid) - spot)) * energy;
    float twinkle = 0.7 + 0.3 * sin(uTime * (1.1 + seed * 40.0) + seed * 300.0);
    vec3 tint = mix(vec3(0.7, 0.8, 1.0), vec3(1.0, 0.86, 0.68), hash(cell + 11.0));
    return tint * point * twinkle * (0.55 + 0.9 * hash(cell + 2.0));
  }
  void main() {
    vec3 d = normalize(vDirection);
    float h = max(d.y, 0.0);
    float pixel = length(fwidth(d));
    // Gradient: horizon, middle of the sky, zenith.
    float t = pow(h, 0.45);
    vec3 color = mix(mix(uHorizon, uMid, smoothstep(0.0, 0.55, t)), uTop, smoothstep(0.45, 1.0, t));
    // Clouds first: how much of the sky behind them they hide.
    float md = dot(d, uMoonDir);
    float cloud = 0.0;
    vec3 cloudColor = vec3(0.0);
    if (uCloudCover > 0.001 && d.y > 0.0) {
      vec2 p = d.xz / (d.y + 0.1) * uCloudScale + uCloudWind;
      vec4 n1 = texture2D(tNoise, p);
      vec4 n2 = texture2D(tNoise, p * 2.3 + vec2(0.31, 0.17));
      float relief = n1.r - n1.g;
      float f = mix(n1.r * 0.8 + n1.g * 0.2, n1.r * 0.66 + n2.g * 0.22 + n2.b * 0.12, uDetail);
      float edge = 1.0 - uCloudCover;
      float dense = smoothstep(edge, edge + 0.22, f);
      // High streaks above a lower cumulus bank. Both use channels already read for the clouds.
      float cirrus = smoothstep(0.46, 0.75, n2.r + 0.16 * n1.b)
        * smoothstep(0.05, 0.32, h) * (1.0 - dense) * 0.32;
      cloud = (dense + cirrus) * smoothstep(0.012, 0.13, d.y) * uCloudOpacity;
      float thin = 1.0 - smoothstep(edge, edge + 0.4, f);
      float moonSide = pow(max(md, 0.0), 6.0) * uMoon;
      cloudColor = mix(uCloudShade, uCloudLit, 0.3 + 0.7 * moonSide);
      float sunSide = pow(max(dot(d, uSunDir), 0.0), 12.0) * uSun;
      cloudColor += vec3(0.55, 0.36, 0.16) * thin * sunSide;
      float lightFace = smoothstep(-0.12, 0.23, relief + 0.14 * dot(d, uSunDir));
      float rim = (1.0 - smoothstep(0.02, 0.23, abs(f - edge - 0.07))) * lightFace;
      cloudColor = mix(cloudColor, uCloudLit, uSun * (0.42 * lightFace + 0.27 * rim));
      cloudColor += uMoonColor * moonSide * rim * 0.23;
      cloudColor += uMoonColor * pow(max(md, 0.0), 40.0) * thin * 1.4 * uMoon;
      cloudColor += uCloudUnder * (1.0 - smoothstep(0.0, 0.45, h));
      cloudColor += vec3(0.75, 0.8, 1.0) * uFlash * pow(max(dot(d, uFlashDir), 0.0), 10.0) * 3.0 * (0.4 + dense);
    }
    float open = 1.0 - cloud;
    // Light pollution and haze wash the faint sky out toward the horizon.
    float washed = clamp(uCityGlow * exp(-h * 3.0) * 1.5 + uHaze * exp(-h * 4.0), 0.0, 1.0);
    // Milky Way, looked up by galactic longitude and latitude.
    vec3 g = uGalaxy * d;
    vec2 muv = vec2(0.5 + atan(g.x, g.z) * 0.15915494, 0.5 + asin(clamp(g.y, -1.0, 1.0)) * 0.31830989);
    float milky = pow(smoothstep(uMilkyCut, 1.0, texture2D(tMilky, muv).r), 1.4);
    if (uMilky > 0.001) {
      // Grain, projected three ways in the galactic frame (no seam, no streaks): the band reads as countless faint
      // stars, not as a cloud.
      vec3 w = abs(g);
      w /= (w.x + w.y + w.z);
      float grain = texture2D(tNoise, g.yz * 5.0).b * w.x + texture2D(tNoise, g.xz * 5.0).b * w.y + texture2D(tNoise, g.xy * 5.0).b * w.z;
      color += uMilkyTint * milky * (0.4 + 1.3 * grain * grain) * uMilky * smoothstep(0.03, 0.3, h) * open * (1.0 - washed);
    }
    // Stars: a sparse bright field and a dense faint one, both thicker along the Milky Way.
    if (uStars > 0.001) {
      float fade = uStars * smoothstep(0.03, 0.25, h) * open * (1.0 - washed);
      vec3 field = starField(d, 110.0, 0.005 * uStarDensity * (1.0 + 1.5 * milky), 0.2, pixel) * 1.5;
      if (uDetail > 0.5) field += starField(d, 260.0, 0.016 * uStarDensity * (1.0 + 6.0 * milky * uMilky), 0.18, pixel) * 0.75;
      color += field * fade;
    }
    float meteorDepth = dot(d.xz, uMeteorAxis);
    if (meteorDepth > 0.55) for (int i = 0; i < 3; i++) if (uMeteors[i].z > 0.001) {
      vec2 direction = vec2(0.89, -0.46);
      vec2 mark = vec2(dot(d.xz, vec2(uMeteorAxis.y, -uMeteorAxis.x)), d.y) / meteorDepth - uMeteors[i].xy;
      float along = dot(mark, direction);
      float across = abs(dot(mark, vec2(-direction.y, direction.x)));
      float trail = exp(-across * 900.0) * smoothstep(-0.14, -0.008, along) * (1.0 - smoothstep(0.0, 0.006, along));
      float head = exp(-length(mark) * 490.0);
      color += vec3(0.64, 0.82, 1.0) * (trail * 1.35 + head * 2.8) * uMeteors[i].z * open;
    }
    // Horizon glow (stronger on the sun/moon side) and the city's glow all around.
    vec2 planar = normalize(d.xz + 1e-5);
    float side = max(dot(planar, normalize(mix(uSunDir.xz, uMoonDir.xz, uMoon) + 1e-5)), 0.0);
    color += uGlowColor * exp(-h * uGlowHeight) * uGlow * (0.45 + 0.55 * side);
    color += uCity * uCityGlow * exp(-h * 5.0);
    // Sun.
    float sd = dot(d, uSunDir);
    color += vec3(1.0, 0.83, 0.56) * pow(max(sd, 0.0), 95.0) * 0.20 * uSun;
    color = mix(color, vec3(1.0, 0.96, 0.80), smoothstep(0.99945, 0.9997, sd) * uSun * open);
    // Moon: halo, corona (a coloured ring in spring haze), then the textured disc, veiled by haze and cloud.
    float moonSeen = uMoon * (1.0 - 0.85 * cloud);
    float glowNear = pow(max(md, 0.0), 60.0) * 0.1 + pow(max(md, 0.0), 1500.0) * 0.22;
    color += uMoonColor * glowNear * uMoonHalo * moonSeen * (1.0 - uEclipse * 0.82);
    float angle = acos(clamp(md, -1.0, 1.0));
    float ring = exp(-pow((angle - uMoonRadius * 3.2) / (uMoonRadius * 1.1), 2.0));
    float veil = exp(-angle / (uMoonRadius * 5.0));
    color += uMoonColor * (vec3(1.0, 0.72, 0.86) * ring * 0.2 + veil * 0.12) * uMoonCorona * moonSeen;
    vec2 q = vec2(dot(d, uMoonRight), dot(d, uMoonUp)) / uMoonRadius;
    float r = length(q);
    float rim = max(fwidth(r), 0.02) + uMoonHaze * 0.08;
    float disc = (1.0 - smoothstep(1.0 - rim, 1.0 + rim * 0.5, r)) * step(0.0, md);
    float surface = texture2D(tMoon, clamp(q * 0.5 + 0.5, 0.0, 1.0)).r;
    surface = mix(pow(surface, 1.7), 0.5, uMoonHaze * 0.7);
    float limb = mix(0.62, 1.0, sqrt(max(0.0, 1.0 - r * r)));
    // Kept below the bloom threshold so the maria and craters read; the halo carries the glow.
    vec3 moonSurface = uMoonColor * (0.08 + surface) * limb * 1.1;
    if (uEclipse > 0.001 && disc > 0.001) {
      float shadow = 1.0 - smoothstep(1.13, 1.39, length(q - vec2((1.0 - uEclipse) * 2.65, 0.13)));
      vec3 copper = vec3(0.49, 0.072, 0.032) * (0.22 + surface * 0.84) * limb;
      moonSurface = mix(moonSurface, copper, shadow);
    }
    color = mix(color, moonSurface, disc * moonSeen * (1.0 - 0.35 * uMoonHaze));
    vec3 aurora = auroraLight(d, uAurora.yz, uAurora.x, uTime, uDetail);
    color += aurora;
    cloudColor += .10 * aurora;
    // Clouds over everything behind them, then the haze low over the horizon, then far lightning.
    color = mix(color, cloudColor, cloud);
    float ridgeY = d.y - uMountains.y;
    if (uMountains.x > 0. && ridgeY > -.18 && ridgeY < .138) {
      float edge = max(.0015, 1.25 * pixel);
      vec2 mask = vec2(1.);
      // Below the lowest crest both ridges are solid. The base dissolves into the sky haze behind the terrain.
      if (ridgeY > .012 - edge) {
        float azimuth = .5 + atan(d.x, d.z) * .15915494;
        vec2 crest = texture2D(tRidges, vec2(azimuth, .5)).rg * .135;
        mask = 1. - smoothstep(crest - edge, crest + edge, vec2(ridgeY));
      }
      float ridgeVisibility = uMountains.x * smoothstep(-.18, .035, ridgeY);
      // At the waterline the ridge base meets the same haze that colours the distant water.
      ridgeVisibility *= mix(1., smoothstep(-.012, .048, d.y), uMountains.z);
      vec3 hazeTint = mix(uHorizon, uHazeColor, .42);
      vec3 farRidge = mix(hazeTint, uMid, .14) * mix(.89, .78, uMoon);
      vec3 nearRidge = mix(hazeTint, uMid, .30) * mix(.72, .51, uMoon);
      color = mix(color, farRidge, mask.x * ridgeVisibility);
      color = mix(color, nearRidge, mask.y * ridgeVisibility);
    }
    float airGlow = exp(-h * 12.0) * (0.16 * uSun + 0.20 * uCityGlow);
    color = mix(color, uHazeColor, clamp(uHaze * exp(-h * 7.0) * 0.8 + airGlow, 0.0, 1.0));
    color += vec3(0.6, 0.65, 1.0) * uFlash * pow(max(dot(d, uFlashDir), 0.0), 6.0) * exp(-h * 5.0) * 0.5;
    gl_FragColor = vec4(color, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

const UP = new THREE.Vector3(0, 1, 0);
const WHITE = new THREE.Color(1, 1, 1);
const SEEDS: Record<CircuitId, number> = { coast: 1, touge: 2, sakura: 3, miami: 4, highway: 5, shiosai: 6, underground: 7, ghostline: 8, 'lunar-coast': 9, 'night-observatory': 10, 'cassino-laguna': 11, kurotake: 12, 'autumn-ring-mini': 13, 'nurburgring-gp': 14, monaco: 15, suzuka: 16, 'c1-inner': 17, 'wangan-west': 18, 'yokohane-down': 19, 'hanshin-run': 20, 'kasumi-expressway': 21, 'aonami-crossway': 22, yukimine: 23, valbrume: 24, 'forja-solar': 25 };

export function createSkyDome(scene: THREE.Scene, sunDirection: THREE.Vector3): SkyDome {
  const blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
  blank.needsUpdate = true;
  const noise = new THREE.DataTexture(cloudNoise(256), 256, 256, THREE.RGBAFormat);
  noise.wrapS = noise.wrapT = THREE.RepeatWrapping;
  noise.magFilter = THREE.LinearFilter;
  noise.minFilter = THREE.LinearMipmapLinearFilter;
  noise.generateMipmaps = true;
  noise.needsUpdate = true;
  const uniforms = {
    uMeteors: { value: Array.from({ length: 3 }, () => new THREE.Vector3()) },
    uMeteorAxis: { value: new THREE.Vector2(0, 1) }, uEclipse: { value: 0 },
    uTop: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() },
    uGlowColor: { value: new THREE.Color() }, uGlow: { value: 0 }, uGlowHeight: { value: 11 },
    uCity: { value: new THREE.Color() }, uCityGlow: { value: 0 },
    uSunDir: { value: sunDirection.clone() }, uMoonDir: { value: new THREE.Vector3(0, 0.2, 1).normalize() },
    uMoonRight: { value: new THREE.Vector3(1, 0, 0) }, uMoonUp: { value: new THREE.Vector3(0, 1, 0) },
    uSun: { value: 1 }, uMoon: { value: 0 }, uMoonRadius: { value: MOON_RADIUS }, uMoonColor: { value: new THREE.Color(1, 1, 1) },
    uMoonHalo: { value: 1 }, uMoonCorona: { value: 0 }, uMoonHaze: { value: 0 },
    uStars: { value: 0 }, uStarDensity: { value: 1 }, uTime: { value: 0 }, uDetail: { value: 1 },
    uMilky: { value: 0 }, uMilkyTint: { value: new THREE.Color() }, uMilkyCut: { value: 0.2 }, uGalaxy: { value: new THREE.Matrix3() },
    tMilky: { value: blank as THREE.Texture }, tMoon: { value: blank as THREE.Texture }, tNoise: { value: noise as THREE.Texture },
    uCloudCover: { value: 0 }, uCloudOpacity: { value: 0 }, uCloudLit: { value: new THREE.Color() }, uCloudShade: { value: new THREE.Color() },
    uCloudUnder: { value: new THREE.Color() }, uCloudScale: { value: 0.32 }, uCloudWind: { value: new THREE.Vector2() },
    uHaze: { value: 0 }, uHazeColor: { value: new THREE.Color() }, uFlash: { value: 0 }, uFlashDir: { value: new THREE.Vector3(1, 0.1, 0) },
    tRidges: { value: blank as THREE.Texture }, uMountains: { value: new THREE.Vector3() },
    uAurora: { value: new THREE.Vector3(0, 0, 1) },
  };
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms,
    vertexShader: `varying vec3 vDirection;void main(){vDirection=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader: FRAGMENT,
  });
  let ridges: THREE.DataTexture | undefined;
  material.addEventListener('dispose', () => ridges?.dispose());
  const loader = new THREE.TextureLoader();
  loader.load(SKY_TEXTURES.milkyWay, texture => {
    texture.colorSpace = THREE.NoColorSpace;
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.ClampToEdgeWrapping;
    texture.minFilter = THREE.LinearFilter;
    texture.generateMipmaps = false;
    texture.needsUpdate = true;
    uniforms.tMilky.value = texture;
  });
  loader.load(SKY_TEXTURES.moon, texture => {
    texture.colorSpace = THREE.NoColorSpace;
    texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
    texture.needsUpdate = true;
    uniforms.tMoon.value = texture;
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(16000, 48, 24), material);
  mesh.renderOrder = -100;
  mesh.frustumCulled = false;
  scene.add(mesh);

  const look = createSkyLook();
  const moon = uniforms.uMoonDir.value;
  const wind = new THREE.Vector2();
  const reflection = { top: uniforms.uTop.value, horizon: new THREE.Color() };
  let placed: CircuitId | null = null;
  let lastTime = 0;
  let detail = 1;
  let auroraIntensity = 0;
  let event: NightEvent = 'clear';
  let eventIntensity = 0;
  const place = (circuit: CircuitId) => {
    if (placed === circuit) return;
    placed = circuit;
    const base = (content.tracks[circuit]?.base ?? circuit) as CircuitId;
    const { placement: sky, aurora } = SKIES[base];
    auroraIntensity = aurora?.intensity ?? 0;
    const azimuth = THREE.MathUtils.degToRad(aurora?.azimuth ?? 0);
    uniforms.uAurora.value.set(0, Math.sin(azimuth), Math.cos(azimuth));
    moonDirection(circuit, moon);
    uniforms.uMoonRight.value.crossVectors(moon, UP).normalize();
    uniforms.uMoonUp.value.crossVectors(uniforms.uMoonRight.value, moon).normalize();
    uniforms.uMoonRadius.value = MOON_RADIUS * sky.moon.size;
    galaxyMatrix(circuit, uniforms.uGalaxy.value);
    uniforms.uCloudScale.value = sky.cloudScale;
    const a = THREE.MathUtils.degToRad(sky.wind);
    wind.set(Math.sin(a), Math.cos(a));
  };
  const lerp = THREE.MathUtils.lerp;

  const dome: SkyDome = {
    mesh,
    material,
    moonDirection: moon,
    reflection,
    get eclipse() { return uniforms.uEclipse.value; },
    apply(circuit, distance, atmo, time, inTunnel, weather, heading = 0, editedSky, rain = 0, mountainDepth = 0, roadHeight = 0) {
      place(circuit);
      if (mountainDepth > 0 && !ridges) uniforms.tRidges.value = ridges = mountainRidges();
      const waterline = circuit === 'touge' || circuit === 'sakura';
      uniforms.uMountains.value.set(mountainDepth, -THREE.MathUtils.clamp((roadHeight - 120) * .000038, 0, .038), waterline ? 1 : 0);
      skyLookAt(circuit, distance, look);
      // The circuit's look is a night look: the time of day blends it in (moonDisk is 1 at night, 0 by day).
      const night = THREE.MathUtils.clamp(atmo.moonDisk, 0, 1);
      const skyNight = night * (1 - 0.68 * rain);
      uniforms.uAurora.value.x = auroraIntensity * THREE.MathUtils.smoothstep(skyNight, .19, .85) * (1 - inTunnel);
      event = weather?.event ?? 'clear';
      eventIntensity = (weather?.intensity ?? 0) * (1 - inTunnel);
      uniforms.uEclipse.value = (weather?.eclipse ?? 0) * (1 - inTunnel) * night;
      const axis = uniforms.uMeteorAxis.value;
      const blend = 1 - Math.exp(-3 * Math.max(0, Math.min(0.1, time - lastTime)));
      axis.x = lerp(axis.x, Math.sin(heading), blend);
      axis.y = lerp(axis.y, Math.cos(heading), blend);
      axis.normalize();
      for (const [i, meteor] of uniforms.uMeteors.value.entries()) {
        if (event !== 'meteors' || eventIntensity <= 0) { meteor.z = 0; continue; }
        const clock = time + i * 0.68;
        const period = 2.15 + i * 0.29;
        const cycle = Math.floor(clock / period);
        const life = (clock - cycle * period) / (0.88 + i * 0.12);
        const brightness = life < 1 ? Math.sin(Math.PI * life) * eventIntensity * night * (1 - rain) : 0;
        meteor.set(-0.46 + 0.51 * Math.sin(cycle * 1.7 + i * 2.5) + life * 0.52,
          0.37 + 0.15 * Math.cos(cycle * 2.1 + i) - life * 0.26, brightness);
      }
      uniforms.uTop.value.copy(atmo.skyTop).lerp(look.top, skyNight);
      uniforms.uMid.value.copy(atmo.skyHorizon).lerp(atmo.skyTop, 0.5).lerp(look.mid, skyNight);
      uniforms.uHorizon.value.copy(atmo.skyHorizon).lerp(look.horizon, skyNight);
      if (editedSky?.skyTop) uniforms.uTop.value.copy(atmo.skyTop);
      if (editedSky?.skyHorizon) uniforms.uHorizon.value.copy(atmo.skyHorizon);
      if (editedSky?.skyTop || editedSky?.skyHorizon) uniforms.uMid.value.copy(atmo.skyTop).lerp(atmo.skyHorizon, 0.5);
      uniforms.uGlowColor.value.copy(atmo.skyGlow).lerp(look.glow, night);
      uniforms.uGlow.value = lerp(atmo.glow, look.glowStrength, skyNight);
      uniforms.uGlowHeight.value = lerp(11, look.glowHeight, night);
      uniforms.uCity.value.copy(look.city);
      uniforms.uCityGlow.value = look.cityGlow * night;
      uniforms.uSun.value = atmo.sunDisk;
      uniforms.uMoon.value = atmo.moonDisk * (1 - 0.9 * rain);
      uniforms.uMoonColor.value.copy(WHITE).lerp(look.moonColor, night);
      uniforms.uMoonHalo.value = lerp(1, look.moonHalo, night);
      uniforms.uMoonCorona.value = look.moonCorona * night;
      uniforms.uMoonHaze.value = look.moonHaze * night;
      uniforms.uStars.value = atmo.stars * look.stars;
      uniforms.uStarDensity.value = look.starDensity;
      uniforms.uMilky.value = look.milkyWay * night * (1 - rain);
      uniforms.uMilkyTint.value.copy(look.milkyTint);
      uniforms.uMilkyCut.value = look.milkyCut;
      uniforms.uCloudCover.value = lerp(0.35, look.cloudCover, night);
      uniforms.uCloudOpacity.value = lerp(atmo.cloudOpacity, look.cloudOpacity, night);
      uniforms.uCloudLit.value.copy(atmo.cloud).lerp(look.cloudLit, night);
      uniforms.uCloudShade.value.copy(atmo.cloud).multiplyScalar(0.72).lerp(look.cloudShade, night);
      uniforms.uCloudUnder.value.copy(look.cloudUnder).multiplyScalar(night);
      const dt = THREE.MathUtils.clamp(time - lastTime, 0, 0.1);
      lastTime = time;
      uniforms.uCloudWind.value.addScaledVector(wind, look.cloudSpeed * dt);
      uniforms.uHaze.value = look.haze * night + (event === 'fog' ? 0.85 * eventIntensity : 0);
      uniforms.uHazeColor.value.copy(look.hazeColor);
      reflection.horizon.copy(uniforms.uHorizon.value)
        .lerp(uniforms.uGlowColor.value, Math.min(.24, uniforms.uGlow.value * .18))
        .lerp(uniforms.uHazeColor.value, Math.min(.78, uniforms.uHaze.value * .8));
      const flash = lightningAt(time, look.lightning * night, SEEDS[(content.tracks[circuit]?.base ?? circuit) as CircuitId]);
      uniforms.uFlash.value = flash.amount * (1 - inTunnel);
      if (flash.amount > 0) skyDirection(flash.azimuth, 5, uniforms.uFlashDir.value);
      uniforms.uTime.value = time;
      uniforms.uDetail.value = detail;
    },
    setQuality(quality) { detail = quality === 'high' ? 1 : 0; },
    state() {
      return {
        circuit: placed, moon: moon.toArray() as [number, number, number], moonRadius: uniforms.uMoonRadius.value,
        stars: uniforms.uStars.value, milkyWay: uniforms.uMilky.value, cloudCover: uniforms.uCloudCover.value,
        cityGlow: uniforms.uCityGlow.value, haze: uniforms.uHaze.value, mountainDepth: uniforms.uMountains.value.x, flash: uniforms.uFlash.value,
        aurora: uniforms.uAurora.value.x,
        flashDirection: uniforms.uFlashDir.value.toArray() as [number, number, number],
        top: uniforms.uTop.value.toArray() as [number, number, number],
        event, eventIntensity,
      };
    },
  };
  return dome;
}
