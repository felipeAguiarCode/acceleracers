import * as THREE from 'three';
import type { RoadSample } from '../track';
import type { Quality } from './quality';

const REFLECTION_LAYER = 5;
const FIXTURE_COUNT = 3;
const CAR_LAMP_COUNT = 8;

export function reflectRoadside(...objects: (THREE.Object3D | null)[]): void {
  for (const object of objects) object?.layers.enable(REFLECTION_LAYER);
}

// Two independent scales of seamless variation, sampled in world metres by all asphalt meshes.
function pavementVariation() {
  const size = 128;
  const data = new Uint8Array(size * size * 4);
  let seed = 509281;
  const noise = (cells: number) => {
    const grid = Array.from({ length: cells * cells }, () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    });
    return (u: number, v: number) => {
      const x = u * cells, y = v * cells;
      const ix = Math.floor(x), iy = Math.floor(y);
      const a = THREE.MathUtils.smoothstep(x - ix, 0, 1), b = THREE.MathUtils.smoothstep(y - iy, 0, 1);
      const at = (i: number, j: number) => grid[(i % cells) + (j % cells) * cells];
      return THREE.MathUtils.lerp(THREE.MathUtils.lerp(at(ix, iy), at(ix + 1, iy), a),
        THREE.MathUtils.lerp(at(ix, iy + 1), at(ix + 1, iy + 1), a), b);
    };
  };
  const large = noise(5), small = noise(28);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size, v = y / size;
    const i = (y * size + x) * 4;
    data[i] = Math.round(255 * (0.8 * large(u, v) + 0.2 * small(u, v)));
    data[i + 1] = Math.round(255 * small(u, v));
    data[i + 2] = Math.round(255 * small(v, u));
    data[i + 3] = 255;
  }
  const map = new THREE.DataTexture(data, size, size);
  map.name = 'Asphalt variation';
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return map;
}

export function createRoadSurface(renderer: THREE.WebGLRenderer, scene: THREE.Scene) {
  const variation = pavementVariation();
  const mirror = new THREE.PerspectiveCamera();
  mirror.layers.set(REFLECTION_LAYER);
  const normal = new THREE.Vector3(), direction = new THREE.Vector3(), drawingSize = new THREE.Vector2();
  const plane = new THREE.Plane(), clip = new THREE.Vector4(), farCorner = new THREE.Vector4();
  const clearColor = new THREE.Color();
  const uniforms = {
    roadVariation: { value: variation },
    roadWet: { value: 0 },
    roadRain: { value: 0 },
    roadRainClock: { value: 0 },
    roadHalfWidth: { value: 4 },
    roadMirror: { value: null as THREE.Texture | null },
    roadMirrorMatrix: { value: new THREE.Matrix4() },
    roadMirrorPlane: { value: new THREE.Vector4() },
    roadMirrorStrength: { value: 0 },
    roadFixturePositions: { value: Array.from({ length: FIXTURE_COUNT }, () => new THREE.Vector4()) },
    roadFixtureColors: { value: Array.from({ length: FIXTURE_COUNT }, () => new THREE.Color()) },
    roadCarPositions: { value: Array.from({ length: CAR_LAMP_COUNT }, () => new THREE.Vector4()) },
    roadCarColors: { value: Array.from({ length: CAR_LAMP_COUNT }, () => new THREE.Color()) },
  };
  let target: THREE.WebGLRenderTarget | null = null;
  let carLamp = 0;

  return {
    uniforms,
    prepare(wetness: number, width: number, rain: number, dt: number) {
      uniforms.roadWet.value = wetness;
      uniforms.roadRain.value = rain;
      uniforms.roadRainClock.value = (uniforms.roadRainClock.value + dt) % 320;
      uniforms.roadHalfWidth.value = width;
      uniforms.roadMirrorStrength.value = 0;
      carLamp = 0;
      return uniforms.roadWet.value > 0;
    },
    fixtureLights(lamps: readonly THREE.PointLight[]) {
      for (let i = 0; i < FIXTURE_COUNT; i++) {
        const light = lamps[i];
        const position = uniforms.roadFixturePositions.value[i];
        position.set(light.position.x, light.position.y, light.position.z, Math.min(1, light.intensity / 90));
        uniforms.roadFixtureColors.value[i].copy(light.color);
      }
    },
    carLights(lights: readonly THREE.Sprite[], rear: boolean, beam?: number) {
      let remaining = 2;
      for (const sprite of lights) {
        const strength = beam === undefined ? sprite.material.opacity : Math.min(1, beam);
        if (!sprite.visible || strength < 0.025 || carLamp === CAR_LAMP_COUNT) continue;
        sprite.getWorldPosition(direction);
        uniforms.roadCarPositions.value[carLamp].set(direction.x, direction.y, direction.z, strength);
        uniforms.roadCarColors.value[carLamp].copy(sprite.material.color).multiplyScalar(rear ? 0.85 : 0.55);
        carLamp++;
        if (--remaining === 0) break;
      }
    },
    capture(camera: THREE.PerspectiveCamera, road: RoadSample, quality: Quality, reach: number, exterior: number, enabled: boolean) {
      for (let i = carLamp; i < CAR_LAMP_COUNT; i++) uniforms.roadCarPositions.value[i].w = 0;
      if (!enabled || exterior <= 0 || quality === 'low' || reach < 0.9) return;
      normal.crossVectors(road.right, road.forward).normalize();
      if (direction.subVectors(camera.position, road.position).dot(normal) <= 0.12) return;
      mirror.position.copy(direction).reflect(normal).add(road.position);
      mirror.up.set(0, 1, 0).applyQuaternion(camera.quaternion).reflect(normal);
      camera.getWorldDirection(direction).reflect(normal);
      mirror.lookAt(direction.add(mirror.position));
      mirror.fov = camera.fov;
      mirror.aspect = camera.aspect;
      mirror.zoom = camera.zoom;
      mirror.near = camera.near;
      mirror.far = 90;
      mirror.updateProjectionMatrix();
      mirror.updateMatrixWorld();
      uniforms.roadMirrorMatrix.value.multiplyMatrices(mirror.projectionMatrix, mirror.matrixWorldInverse);
      plane.setFromNormalAndCoplanarPoint(normal, road.position);
      uniforms.roadMirrorPlane.value.set(normal.x, normal.y, normal.z, plane.constant);

      // Oblique near-plane clipping keeps the terrain below the local road plane out of the mirror.
      plane.constant += 0.08;
      plane.applyMatrix4(mirror.matrixWorldInverse);
      clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
      farCorner.set(Math.sign(clip.x), Math.sign(clip.y), 1, 1).applyMatrix4(mirror.projectionMatrixInverse);
      const denominator = clip.dot(farCorner);
      if (denominator < 0.01) return;
      clip.multiplyScalar(2 / denominator);
      const projection = mirror.projectionMatrix.elements;
      projection[2] = clip.x;
      projection[6] = clip.y;
      projection[10] = clip.z + 1;
      projection[14] = clip.w;
      mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert();

      renderer.getDrawingBufferSize(drawingSize);
      const cap = quality === 'ultra' ? 640 : 512;
      const scale = Math.min(0.4, cap / Math.max(1, drawingSize.x, drawingSize.y));
      target ??= new THREE.WebGLRenderTarget(1, 1);
      target.setSize(Math.max(1, Math.round(drawingSize.x * scale)), Math.max(1, Math.round(drawingSize.y * scale)));
      uniforms.roadMirror.value = target.texture;
      const previousTarget = renderer.getRenderTarget();
      const cubeFace = renderer.getActiveCubeFace(), mip = renderer.getActiveMipmapLevel();
      const shadow = renderer.shadowMap.enabled, background = scene.background;
      const autoClear = renderer.autoClear, alpha = renderer.getClearAlpha();
      renderer.getClearColor(clearColor);
      try {
        renderer.shadowMap.enabled = false;
        scene.background = null;
        renderer.autoClear = true;
        renderer.setClearColor(0, 0);
        renderer.setRenderTarget(target);
        renderer.render(scene, mirror);
        uniforms.roadMirrorStrength.value = exterior;
      } finally {
        renderer.setRenderTarget(previousTarget, cubeFace, mip);
        renderer.setClearColor(clearColor, alpha);
        renderer.autoClear = autoClear;
        renderer.shadowMap.enabled = shadow;
        scene.background = background;
      }
    },
    stats() { return { wet: uniforms.roadWet.value > 0, wetness: uniforms.roadWet.value, reflected: uniforms.roadMirrorStrength.value > 0, size: target ? [target.width, target.height] : null }; },
    dispose() { variation.dispose(); target?.dispose(); },
  };
}

export type RoadSurfaceRenderer = ReturnType<typeof createRoadSurface>;

export const ROAD_VERTEX = /* glsl */ `
  varying vec3 vAsphaltWorld;
  varying float vAsphaltLateral;
`;

export const ROAD_FRAGMENT = /* glsl */ `
  varying vec3 vAsphaltWorld;
  varying float vAsphaltLateral;
  uniform sampler2D roadVariation, roadMirror;
  uniform float roadWet, roadHalfWidth, roadMirrorStrength, roadRain, roadRainClock;
  uniform mat4 roadMirrorMatrix;
  uniform vec4 roadMirrorPlane;
  uniform vec4 roadFixturePositions[${FIXTURE_COUNT}], roadCarPositions[${CAR_LAMP_COUNT}];
  uniform vec3 roadFixtureColors[${FIXTURE_COUNT}], roadCarColors[${CAR_LAMP_COUNT}];
  float asphaltFilm;
  float asphaltGrain;
  vec4 asphaltVariation;

  // An elongated lobe between the eye and the actual light source, broken up by the aggregate.
  float asphaltStreak(vec4 source, float width, float reach, float breakup) {
    vec2 ray = cameraPosition.xz - source.xz;
    float span = length(ray);
    vec2 axis = ray / max(span, 0.01);
    vec2 delta = vAsphaltWorld.xz - source.xz;
    float along = dot(delta, axis);
    float across = dot(delta, vec2(-axis.y, axis.x));
    float height = source.y - vAsphaltWorld.y;
    float focus = max(0.35, span * clamp(height / max(1.0, cameraPosition.y - vAsphaltWorld.y + height), 0.04, 0.8));
    float shape = 1.0 - smoothstep(width * 0.22, width + 0.035 * max(along, 0.0), abs(across + breakup * width));
    float end = max(focus * 0.62 + 0.01, min(focus + reach, span + 0.2));
    float lengthMask = smoothstep(-0.4, min(2.8, focus), along) * (1.0 - smoothstep(focus * 0.62, end, along));
    float vertical = smoothstep(-0.2, 0.25, height) * (1.0 - smoothstep(10.0, 16.0, height));
    return source.w * shape * lengthMask * vertical * (1.0 - smoothstep(0.6 * reach, reach, length(delta)));
  }

  vec2 asphaltRipple(vec2 world) {
    vec2 grid = world * 3.1;
    vec2 id = floor(grid);
    float seed = fract(sin(dot(id, vec2(93.31, 137.71))) * 4163.16);
    vec2 centre = .33 + .34 * fract(seed * vec2(7.19, 14.43));
    vec2 delta = fract(grid) - centre;
    float radius = length(delta);
    float age = fract(roadRainClock * 1.7 + 4.32 * seed);
    float wave = radius - age * .32;
    float envelope = 1.0 - smoothstep(.018, .057, abs(wave));
    return delta / max(radius, .01) * sin(wave * 96.0) * envelope * (1.0 - age);
  }

  vec3 wetAsphaltLight(vec3 normal, vec3 viewDirection) {
    if (roadWet == 0.0) return vec3(0.0);
    float grazing = 1.0 - clamp(dot(normal, viewDirection), 0.0, 1.0);
    float breakup = asphaltVariation.g - 0.5;
    vec3 lights = vec3(0.0);
    for (int i = 0; i < ${FIXTURE_COUNT}; i++) {
      if (roadFixturePositions[i].w > 0.0) lights += roadFixtureColors[i] * asphaltStreak(roadFixturePositions[i], 0.54, 39.0, breakup);
    }
    for (int i = 0; i < ${CAR_LAMP_COUNT}; i++) {
      if (roadCarPositions[i].w > 0.0) lights += roadCarColors[i] * asphaltStreak(roadCarPositions[i], 0.25, 16.0, breakup);
    }
    vec3 bounce = lights * (0.13 * roadWet + 0.33 * asphaltFilm) * (0.48 + 0.52 * grazing) * (0.58 + 0.7 * asphaltGrain);
    if (roadMirrorStrength <= 0.0) return bounce;
    vec4 projected = roadMirrorMatrix * vec4(vAsphaltWorld, 1.0);
    vec2 uv = projected.xy / max(0.001, projected.w) * 0.5 + 0.5;
    float edge = min(min(uv.x, 1.0 - uv.x), min(uv.y, 1.0 - uv.y));
    float flatness = 1.0 - smoothstep(0.15, 1.15, abs(dot(roadMirrorPlane, vec4(vAsphaltWorld, 1.0))));
    float weight = smoothstep(0.0, 0.06, edge) * flatness * (1.0 - smoothstep(42.0, 69.0, length(cameraPosition - vAsphaltWorld)));
    if (weight <= 0.0 || projected.w <= 0.0) return bounce;
    uv += (asphaltVariation.gb - 0.5) * vec2(0.016, 0.028) * (1.1 - 0.7 * asphaltFilm);
    if (roadRain > 0.0) {
      vec2 metres = vAsphaltWorld.xz;
      float nearRipple = 1.0 - smoothstep(6.0, 26.0, length(cameraPosition - vAsphaltWorld));
      uv += .006 * roadRain * nearRipple * asphaltFilm * (asphaltRipple(metres) + asphaltRipple(metres + vec2(.15, .45)));
    }
    vec2 stretch = vec2(0.0016, 0.011) * (1.1 - 0.68 * asphaltFilm);
    vec3 reflection = texture2D(roadMirror, uv).rgb * 0.5
      + (texture2D(roadMirror, uv - stretch).rgb + texture2D(roadMirror, uv + stretch).rgb) * 0.25;
    return bounce + reflection * weight * roadMirrorStrength * (0.12 + 0.68 * asphaltFilm) * (0.4 + 0.6 * grazing);
  }
`;

export const ROAD_ALBEDO = /* glsl */ `
  asphaltVariation = texture2D(roadVariation, vAsphaltWorld.xz * vec2(0.024, 0.033));
  asphaltGrain = clamp(diffuseColor.g * 3.0, 0.0, 1.0);
  float acrossRoad = abs(vAsphaltLateral) / max(1.0, roadHalfWidth);
  float wheelPaths = 1.0 - smoothstep(0.045, 0.17, min(abs(acrossRoad - 0.28), abs(acrossRoad - 0.71)));
  float wearing = (0.045 + 0.05 * asphaltVariation.g) * wheelPaths * (1.0 - smoothstep(70.0, 165.0, vViewPosition.z));
  diffuseColor.rgb *= 0.86 + 0.27 * asphaltVariation.r - wearing;
  asphaltFilm = roadWet * (0.14 + 0.86 * smoothstep(0.37, 0.69, asphaltVariation.r + 0.14 * asphaltVariation.g - 0.11 * wheelPaths));
  diffuseColor.rgb *= mix(vec3(1.0), vec3(0.59, 0.66, 0.72), roadWet * (0.65 + 0.35 * asphaltFilm));
`;
