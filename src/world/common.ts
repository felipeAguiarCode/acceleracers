/**
 * Shared building blocks of the scenery: road ribbons, instanced placements along the road, canvas textures.
 * Every helper samples the selected circuit (`getRoadSample` reads the live centreline), so a world must be built
 * after `selectCircuit`.
 */
import * as THREE from 'three';
import { getRoadSample, sceneryPoint } from '../track';
import type { Atmosphere } from '../render/atmosphere';

export const UP = new THREE.Vector3(0, 1, 0);
export const clamp = THREE.MathUtils.clamp;
export const ease = (a: number, b: number, value: number) => {
  const t = clamp((value - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
export const hash = (value: number) => {
  const n = Math.sin(value * 127.1 + 311.7) * 43758.5453123;
  return n - Math.floor(n);
};

/** A GLB scenery model placed along the road (scenery lateral: positive = screen-left). */
export type Placement = { distance: number; lateral: number; height: number; angle: number; scale: number };

export interface Chunk {
  group: THREE.Group;
  /** Small props, hidden sooner than the chunk itself. */
  detail: THREE.Group;
  start: number;
  end: number;
  placements: Record<string, Placement[]>;
  centreDashes?: THREE.Object3D | null;
  centreLines?: THREE.Object3D[];
}

export type Materials = Record<string, THREE.Material>;

/** What a circuit's look adds to the shared road: background, terrain, props and models. */
export interface WorldTheme {
  /** GLB models in assets/environment/ used by `placements`. */
  models: readonly string[];
  /** Theme materials, merged over the shared ones. */
  materials(): Materials;
  /** Things outside the chunks (sea, far mountains, skyline); returns per-frame and time-of-day hooks. */
  background(root: THREE.Group, materials: Materials): BackgroundHooks;
  /** Terrain and roadside props of one chunk. */
  chunk(chunk: Chunk, materials: Materials): void;
  /** Street lamps every `spacing` m: alternating sides, both sides, or none. */
  lamps: { spacing: number; layout: 'alternate' | 'both' | 'none'; lateralExtra?: number };
  /** Red/white kerbs on both edges (OutRun speed cue). */
  kerbs: boolean;
  /** The centre line is always the solid double yellow (no overtaking on a mountain pass). */
  solidCentre?: boolean;
  /** Draw the shoulder ribbon (gravel/concrete) under the road. */
  shoulderMaterial?: string;
  /** Cat-eye reflectors on the guardrail posts (false: the theme draws its own). */
  reflectors?: boolean;
}

export interface BackgroundHooks {
  update?(elapsed: number, distance: number): void;
  setAtmosphere?(atmosphere: Atmosphere, glitterDirection: THREE.Vector3): void;
}

export function getRibbon(start: number, end: number, left: number, right: number, height = 0, segment = 5): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const steps = Math.ceil((end - start) / segment);
  for (let i = 0; i <= steps; i++) {
    const s = THREE.MathUtils.lerp(start, end, i / steps);
    const sample = getRoadSample(s);
    for (const offset of [left, right]) {
      const p = sceneryPoint(sample, offset);
      positions.push(p.x, p.y + height, p.z);
      uvs.push(offset / 7, s / 7);
    }
    if (i < steps) {
      const p = i * 2;
      indices.push(p, p + 2, p + 1, p + 1, p + 2, p + 3);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * Terrain strip along the road: `offsets` are scenery laterals (sorted left → right in road space, i.e. any
 * order as long as neighbours are adjacent); `shape` gives the height above the road and the colour.
 */
export function getTerrainStrip(start: number, end: number, offsets: readonly number[], shape: (s: number, offset: number, index: number, roadY: number) => { y: number; color: THREE.Color }, step = 10): THREE.BufferGeometry {
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const count = Math.ceil((end - start) / step);
  for (let i = 0; i <= count; i++) {
    const s = THREE.MathUtils.lerp(start, end, i / count);
    const sample = getRoadSample(s);
    for (let j = 0; j < offsets.length; j++) {
      const p = sceneryPoint(sample, offsets[j]);
      const { y, color } = shape(s, offsets[j], j, sample.position.y);
      positions.push(p.x, y, p.z);
      colors.push(color.r, color.g, color.b);
      if (i < count && j < offsets.length - 1) {
        const a = i * offsets.length + j;
        const b = a + offsets.length;
        indices.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function addInstances(group: THREE.Group, geometry: THREE.BufferGeometry, material: THREE.Material, transforms: THREE.Matrix4[], castShadow = false): THREE.InstancedMesh | null {
  if (!transforms.length) return null;
  const mesh = new THREE.InstancedMesh(geometry, material, transforms.length);
  transforms.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  mesh.computeBoundingSphere();
  group.add(mesh);
  return mesh;
}

/**
 * Clear zones: a tunnel and the hill over it. Scenery props a theme places there are dropped (zero scale), so
 * nothing pokes through a tunnel wall or the hill: anything wider than `inner` (just inside the tunnel wall)
 * and narrower than `halfWidth`, or higher than 3 m over the road anywhere in the zone.
 */
export interface ClearZone { start: number; end: number; inner: number; halfWidth: number }
let clearZones: readonly ClearZone[] = [];
let clearing = false;
const NO_SCALE = new THREE.Vector3(0, 0, 0);

export function setClearZones(zones: readonly ClearZone[]): void {
  clearZones = zones;
}

export function isCleared(distance: number, lateral: number, height: number): boolean {
  const side = Math.abs(lateral);
  for (const zone of clearZones) {
    if (distance >= zone.start && distance <= zone.end && side < zone.halfWidth && (side > zone.inner || height > 3)) return true;
  }
  return false;
}

/** Run a theme's prop placement with the clear zones enforced by `getMatrix`. */
export function keepClear<T>(build: () => T): T {
  clearing = true;
  try {
    return build();
  } finally {
    clearing = false;
  }
}

/** Transform at a course distance and scenery lateral, `height` above the road, yawed with the road. */
export function getMatrix(distance: number, lateral: number, height: number, scale: THREE.Vector3, rotation = 0): THREE.Matrix4 {
  const sample = getRoadSample(distance);
  const position = sceneryPoint(sample, lateral);
  position.y += height;
  const quaternion = new THREE.Quaternion().setFromAxisAngle(UP, sample.heading + rotation);
  return new THREE.Matrix4().compose(position, quaternion, clearing && isCleared(distance, lateral, height) ? NO_SCALE : scale);
}

export function canvasTexture(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void, repeat = false): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d')!);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  if (repeat) texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

export function getAsphaltTexture(base = 83, spread = 32): THREE.CanvasTexture {
  const texture = canvasTexture(256, 256, context => {
    const pixels = context.createImageData(256, 256);
    for (let i = 0; i < pixels.data.length; i += 4) {
      const v = base + Math.floor(hash(i) * spread);
      pixels.data[i] = v;
      pixels.data[i + 1] = v + 5;
      pixels.data[i + 2] = v + 7;
      pixels.data[i + 3] = 255;
    }
    context.putImageData(pixels, 0, 0);
  }, true);
  texture.anisotropy = 4;
  return texture;
}

export function getSignTexture(top: string, bottom: string, color = '#fd5b31', size = 1024, background = '#122c35'): THREE.CanvasTexture {
  return canvasTexture(size, Math.round(size * 0.3), context => {
    const { width, height } = context.canvas;
    context.fillStyle = background;
    context.fillRect(0, 0, width, height);
    context.fillStyle = color;
    context.fillRect(0, 0, 18, height);
    context.fillRect(width - 18, 0, 18, height);
    context.textAlign = 'center';
    context.fillStyle = '#fff6e2';
    context.font = `italic 900 ${size * 0.082}px Arial, sans-serif`;
    context.fillText(top, size / 2, height * 0.48);
    context.fillStyle = color;
    context.font = `700 ${size * 0.028}px Arial, sans-serif`;
    context.fillText(bottom, size / 2, height * 0.78);
  });
}

/** Soft pool of light on the asphalt under a street lamp. */
export function getPoolTexture(): THREE.CanvasTexture {
  return canvasTexture(128, 128, ctx => {
    const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    gradient.addColorStop(0, 'rgba(255,255,255,1)');
    gradient.addColorStop(0.35, 'rgba(255,255,255,.55)');
    gradient.addColorStop(0.7, 'rgba(255,255,255,.14)');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
  });
}

export function getChevronTexture(background = '#14333a', stroke = '#fff4d8'): THREE.CanvasTexture {
  return canvasTexture(128, 96, ctx => {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, 128, 96);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 17;
    ctx.beginPath(); ctx.moveTo(40, 15); ctx.lineTo(81, 48); ctx.lineTo(40, 81); ctx.stroke();
  });
}

/** Sea / bay / lake surface with the sun or moon glitter path. */
export function createWater(root: THREE.Group, centre: THREE.Vector3, level: number, size = 44000): THREE.ShaderMaterial {
  const material = new THREE.ShaderMaterial({
    uniforms: {
      time: { value: 0 },
      uDeep: { value: new THREE.Color().setRGB(0.045, 0.47, 0.56) },
      uShallow: { value: new THREE.Color().setRGB(0.075, 0.68, 0.69) },
      uFar: { value: new THREE.Color().setRGB(0.54, 0.77, 0.79) },
      uGlitter: { value: 0.5 },
      uGlitterColor: { value: new THREE.Color(1, 0.95, 0.82) },
      uGlitterDir: { value: new THREE.Vector3(-0.5, 0.28, -0.65).normalize() },
    },
    vertexShader: `varying vec3 vWorld; varying float vDepth;
      void main(){vec4 world=modelMatrix*vec4(position,1.0);vWorld=world.xyz;vec4 mv=viewMatrix*world;vDepth=-mv.z;gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `uniform float time; uniform vec3 uDeep; uniform vec3 uShallow; uniform vec3 uFar;
      uniform float uGlitter; uniform vec3 uGlitterColor; uniform vec3 uGlitterDir;
      varying vec3 vWorld; varying float vDepth;
      void main(){
        vec2 p=vWorld.xz;
        float waves=sin(p.x*.19+p.y*.07+time*.7)*sin(p.y*.27-time*.6);
        float broad=sin(p.x*.007+p.y*.004)*.5+.5;
        vec3 color=mix(uDeep,uShallow,broad*.42+.35);
        float fine=pow(max(0.,sin(p.x*.7+p.y*.09+time*.3)*sin(p.y*.5-time*.3)),22.);
        float level=dot(uShallow,vec3(.33));
        color+=(waves*.014+fine*.09)*clamp(level*1.6,.12,1.);
        // Sun / moon glitter path: reflection of the view ray off a rippled surface.
        vec3 view=normalize(vWorld-cameraPosition);
        vec3 n=normalize(vec3(waves*.07+sin(p.x*1.3+time*1.4)*.035,1.,sin(p.y*1.1-time*1.1)*.035+fine*.05));
        float glint=pow(max(dot(reflect(view,n),uGlitterDir),0.),160.);
        color+=uGlitterColor*glint*uGlitter*2.2;
        color=mix(color,uFar,smoothstep(700.,3400.,vDepth)*.75);
        gl_FragColor=vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(size, size), material);
  water.rotation.x = -Math.PI / 2;
  water.position.set(centre.x, level, centre.z);
  root.add(water);
  return material;
}

/** Copy the time of day into a water material. */
export function setWaterAtmosphere(water: THREE.ShaderMaterial, atmosphere: Atmosphere, glitterDirection: THREE.Vector3): void {
  water.uniforms.uDeep.value.copy(atmosphere.seaDeep);
  water.uniforms.uShallow.value.copy(atmosphere.seaShallow);
  water.uniforms.uFar.value.copy(atmosphere.seaFar);
  water.uniforms.uGlitter.value = atmosphere.glitter;
  water.uniforms.uGlitterColor.value.copy(atmosphere.glitterColor);
  water.uniforms.uGlitterDir.value.copy(glitterDirection);
}

/** Centre of the race (start + finish midpoint), for planes and far scenery. */
export function raceCentre(length: number): THREE.Vector3 {
  const first = getRoadSample(0).position;
  const last = getRoadSample(length).position;
  return first.add(last).multiplyScalar(0.5);
}

/**
 * Night-lit window grid for towers and houses: dark glass with a share of warm and cool lit windows.
 * Used as `map` and `emissiveMap`, so lit windows glow (and bloom) at night.
 */
export function getWindowTexture(seed: number, columns = 8, rows = 16, lit = 0.45, glass = '#0f1a2c'): THREE.CanvasTexture {
  const texture = canvasTexture(256, 512, ctx => {
    ctx.fillStyle = glass;
    ctx.fillRect(0, 0, 256, 512);
    const cw = 256 / columns, rh = 512 / rows;
    for (let r = 0; r < rows; r++) for (let c = 0; c < columns; c++) {
      const n = hash(seed * 31 + r * 17.3 + c * 3.1);
      if (n > lit) { ctx.fillStyle = 'rgba(40,60,90,.55)'; }
      else ctx.fillStyle = n < lit * 0.25 ? '#9fe8ff' : n < lit * 0.7 ? '#ffd98a' : '#fff1c9';
      ctx.fillRect(c * cw + cw * 0.16, r * rh + rh * 0.2, cw * 0.68, rh * 0.6);
    }
  }, true);
  texture.magFilter = THREE.NearestFilter;
  return texture;
}
