import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CARS, TRAFFIC_CARS, type CarConfig, type GameEvent, type GameState } from './game';
import { createWorld } from './world';
import { CIRCUIT, tunnelAt } from './circuits';
import { getRoadSample, roadPoint, type RoadSample } from './track';
import { type TrafficState } from './traffic';
import { MAX_TRAFFIC } from './courses';
import { TOTAL_DISTANCE } from './stages';
import { createChaseRig, CAMERA_PRESETS, coverShotFor, type CoverShot } from './render/camera';
import { createDriftEffects, type EffectsFrame } from './render/effects';
import { createImpactEffects } from './render/impact';
import { createSkidMarks } from './render/skidMarks';
import { HIGHLIGHTS, toonify, type Highlight } from './render/toon';
import { createPost } from './render/post';
import { collectResources, disposeResources, forgetToon } from './render/dispose';
import { createSunFlare } from './render/sunFlare';
import { createLightTrails } from './render/lightTrails';
import { DEFAULT_TIME_OF_DAY, MOON_DIRECTION, createAtmosphere, getDayPhase, type Atmosphere, type TimeOfDay } from './render/atmosphere';

export type ViewMode = 'garage' | 'countdown' | 'race' | 'paused' | 'result';

export interface RaceRenderer {
  ready: Promise<void>;
  setCar(id: string): Promise<void>;
  /** Paint colour of a car (null: factory colour); applied at once when the car is on show. */
  setPaint(id: string, color: string | null): void;
  /** Draw a frame. `state` must already be interpolated for this frame; `alpha` interpolates traffic. */
  render(state: GameState, traffic: TrafficState, mode: ViewMode, dt: number, time: number, cameraMode: number, alpha: number): void;
  /** Visual reactions to simulation events (sparks, shake, FOV punch). */
  handleEvents(events: GameEvent[]): void;
  /** Driver pedals, for throttle-dependent smoke and lock-up smoke. */
  setDriverInput(throttle: number, brake: number): void;
  /** Style rank (−1..6, D..SSS) for the wheel effect tiers. */
  setStyleRank(rank: number): void;
  setQuality(quality: 'high' | 'low'): void;
  /** NFS Nitro-style drift camera (see DRIFT_CINEMATIC); on by default. */
  setCinematic(enabled: boolean): void;
  /** Night (default), day, or day → night across the stages. */
  setTimeOfDay(time: TimeOfDay): void;
  /** Headlights on/off (only lit at night). */
  setHeadlights(on: boolean): void;
  /** Road markings for a two-way course (double yellow centre line). */
  setTwoWay(twoWay: boolean): void;
  /** Rebuild the scenery for the selected circuit (no-op if it is already built). */
  setCircuit(): Promise<void>;
  /** Menu framing: where the car is parked and how the camera shoots it (title, turntable showroom, course preview). */
  setGarageView(view: GarageView): void;
  /**
   * Magazine cover at the goal: the car and its effects frozen exactly as the player left them, shot from a
   * random angle (`seed` in [0, 1), see coverShotFor), or null to go back to the result view.
   */
  setCover(seed: number | null): void;
  /** The next rendered frame as a JPEG data URL (the cover photo); empty if the canvas cannot be read. */
  capturePhoto(): Promise<string>;
  /** Top of a rear tyre on screen (fractions of the view; side +1 = right tyre), null when the car is out of sight. */
  rearTyreOnScreen(side: number): { x: number; y: number } | null;
  /** Car select thumbnails (PNG data URLs, 3/4 view of each car in its colour), once the models are loaded. */
  readonly thumbnails: Promise<Record<string, string>>;
  resize(): void;
  resetView(): void;
  getStats(): {
    calls: number; triangles: number; programs: number;
    memory: { geometries: number; textures: number; hiResCars: number; toonMaterials: number };
    effects: { smoke: number; sparks: number; flames: number; wind: number; build: number; heat: number; marks: number };
    impact: { debris: number; light: number };
  };
  dispose(): void;
}

export interface GarageView {
  /** title: parked beauty shot; battle: two cars drifting in tandem (title screen); showroom: the car select run
   *  (the chosen car accelerating down the circuit's longest straight); course: high view down a stage. */
  shot: 'title' | 'scenery' | 'battle' | 'showroom' | 'course';
  /** Track distance where the car is parked (course preview shows each stage's start). */
  distance?: number;
}

interface TrafficBatch {
  mesh: THREE.InstancedMesh;
  /** Indices into TrafficState.cars drawn by this batch, in instance order. */
  vehicles: number[];
  localMatrix: THREE.Matrix4;
}

/**
 * Body paint material per car. The newer models were renamed to `rc_paint` by the asset pipeline; the F430,
 * 812 Superfast and F1 LM have their paint baked into texture atlases, so they keep their factory colours.
 */
const PAINT_MATERIAL: Record<string, string> = { f40: 'material', '458': 'Body_Color', aventador: 'Body' };
const paintMaterialOf = (car: CarConfig) => PAINT_MATERIAL[car.id] ?? 'rc_paint';
/** Paint whose texture is a livery (white base with stripes): tinted instead of replaced. */
const PAINT_KEEPS_MAP = new Set(['ferrari-488']);
/** Yaw that turns each source model's nose to +Z (see docs/assets.md). */
const MODEL_YAW: Record<string, number> = { '458': Math.PI, 'ferrari-812': Math.PI, 'lamborghini-huracan': Math.PI, 'lamborghini-temerario': Math.PI / 2 };
const TRAFFIC_COLORS = ['#f24533', '#ffdf5b', '#f3f1df', '#427cba', '#a3df63', '#d7dce2', '#42464a', '#f87c37'];
const UP = new THREE.Vector3(0, 1, 0);
const SUN_OFFSET = new THREE.Vector3(-42, 74, -35);
/** Direction of the sun disc drawn in the sky (glare, lens flare). */
const SKY_SUN = new THREE.Vector3(-0.5, 0.28, -0.65).normalize();
const LIGHT_DIRECTION = SUN_OFFSET.clone().normalize();
/** Anime highlight per car material name (paint, glass, chrome). */
function highlightFor(material: THREE.Material): Highlight | null {
  if (material.name === 'rc_paint' || Object.values(PAINT_MATERIAL).includes(material.name)) return HIGHLIGHTS.paint;
  if (/glass|window/i.test(material.name)) return HIGHLIGHTS.glass;
  if (/chrome|metal|rim|wheel/i.test(material.name)) return HIGHLIGHTS.chrome;
  return null;
}
const SHADOW_EXTENT = 37;
const SHADOW_MAP_SIZE = 2048;
const TRAFFIC_INSTANCES = MAX_TRAFFIC;
const clamp = THREE.MathUtils.clamp;
/** Tyre contact points as (along × axle offset, across × half track): rear-left, rear-right, front-left, front-right. */
const WHEEL_LAYOUT = [[-1, -1], [-1, 1], [1, -1], [1, 1]] as const;

/** What the car on show is doing this frame: the race state, or the menu's scripted drive. */
interface Drive { active: boolean; speedKmh: number; slip: number; drifting: boolean; multiplier: number; steering: number }
interface DrivePose { distance: number; lateral: number; slip: number; steering: number }
interface MenuDrive extends DrivePose { speed: number; drifting: boolean; rival: DrivePose | null }

/** Car select run: launch speed, acceleration and top speed (m/s), and the length of the straight (m). */
const RUN = { launch: 14, accel: 9, top: 58, length: 700, fade: 0.3 };
/** Title screen: glide speed down the empty road (m/s). */
const SCENERY_SPEED = 13;
/** Title battle: speed (m/s), gap between the cars (m), swing period (s), peak drift angle (rad) and lateral swing (m). */
const BATTLE = { speed: 26, gap: 12, period: 3.6, angle: 0.62, sway: 2.3 };

/** Car lights: tail-light and headlight glow colours (HDR, they bloom), traffic tail lights. */
const LIGHTS = {
  tail: new THREE.Color('#ff1a22').multiplyScalar(1.6),
  brake: new THREE.Color('#ff2a1a').multiplyScalar(2.8),
  head: new THREE.Color('#fff4e2').multiplyScalar(1.1),
  trafficTail: new THREE.Color('#ff2420').multiplyScalar(1.5),
  /** Oncoming traffic shows its headlights. */
  trafficHead: new THREE.Color('#fff1d6').multiplyScalar(1.35),
  /** With linear falloff (decay 1): even light from a few metres ahead to ~40 m. */
  headlightIntensity: 10,
};

function getTexture(kind: 'smoke' | 'shadow' | 'cloud'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = kind === 'cloud' ? 512 : 128;
  canvas.height = kind === 'cloud' ? 256 : 128;
  const ctx = canvas.getContext('2d')!;
  if (kind === 'shadow') {
    const gradient = ctx.createRadialGradient(64, 64, 10, 64, 64, 64);
    gradient.addColorStop(0, 'rgba(8,17,20,.8)');
    gradient.addColorStop(0.5, 'rgba(8,17,20,.5)');
    gradient.addColorStop(1, 'rgba(8,17,20,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
  } else if (kind === 'smoke') {
    const gradient = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    gradient.addColorStop(0, 'rgba(255,255,255,.92)');
    gradient.addColorStop(0.4, 'rgba(255,255,255,.57)');
    gradient.addColorStop(0.75, 'rgba(255,255,255,.16)');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
  } else {
    for (let i = 0; i < 17; i++) {
      const x = 70 + i * 23;
      const y = 125 + Math.sin(i * 1.7) * 25;
      const radius = 35 + Math.sin(i * 0.8) * 13;
      const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius * 1.7);
      gradient.addColorStop(0, 'rgba(255,255,255,.52)');
      gradient.addColorStop(0.45, 'rgba(255,255,255,.27)');
      gradient.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = gradient;
      ctx.fillRect(x - radius * 1.7, y - radius * 1.7, radius * 3.4, radius * 3.4);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createSky(scene: THREE.Scene): { sky: THREE.Mesh; clouds: THREE.Group; material: THREE.ShaderMaterial } {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTop: { value: new THREE.Color() },
      uHorizon: { value: new THREE.Color() },
      uGlowColor: { value: new THREE.Color() },
      uGlow: { value: 0 },
      uSunDir: { value: SKY_SUN.clone() },
      uMoonDir: { value: MOON_DIRECTION.clone() },
      uSun: { value: 1 },
      uMoon: { value: 0 },
      uStars: { value: 0 },
      uTime: { value: 0 },
    },
    vertexShader: `varying vec3 vDirection;void main(){vDirection=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader: /* glsl */`
      varying vec3 vDirection;
      uniform vec3 uTop; uniform vec3 uHorizon; uniform vec3 uGlowColor; uniform vec3 uSunDir; uniform vec3 uMoonDir;
      uniform float uGlow; uniform float uSun; uniform float uMoon; uniform float uStars; uniform float uTime;
      float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      void main() {
        vec3 d = normalize(vDirection);
        float h = max(d.y, 0.0);
        vec3 color = mix(uHorizon, uTop, pow(h, 0.45));
        // Low glow band over the horizon, stronger on the sun/moon side.
        vec2 planar = normalize(d.xz + 1e-5);
        float side = max(dot(planar, normalize(mix(uSunDir.xz, uMoonDir.xz, uMoon) + 1e-5)), 0.0);
        color += uGlowColor * exp(-h * 11.0) * uGlow * (0.45 + 0.55 * side);
        // Sun.
        float sd = dot(d, uSunDir);
        color += vec3(1.0, 0.83, 0.56) * pow(max(sd, 0.0), 95.0) * 0.20 * uSun;
        color = mix(color, vec3(1.0, 0.96, 0.80), smoothstep(0.99945, 0.9997, sd) * uSun);
        // Moon: halo and a crisp, slightly mottled disc.
        float md = dot(d, uMoonDir);
        color += vec3(0.5, 0.58, 0.95) * (pow(max(md, 0.0), 40.0) * 0.16 + pow(max(md, 0.0), 900.0) * 0.5) * uMoon;
        float disc = smoothstep(0.99955, 0.99968, md);
        float mottled = 0.86 + 0.14 * hash(floor(d * 700.0));
        color = mix(color, vec3(0.94, 0.95, 1.0) * mottled * 1.6, disc * uMoon);
        // Stars (fade toward the horizon haze), gently twinkling.
        if (uStars > 0.001) {
          vec3 grid = d * 150.0;
          vec3 cell = floor(grid);
          float seed = hash(cell);
          float star = step(0.9962, seed);
          float point = smoothstep(0.3, 0.0, length(fract(grid) - 0.5));
          float twinkle = 0.65 + 0.35 * sin(uTime * (1.3 + seed * 3.0) + seed * 50.0);
          color += vec3(0.86, 0.9, 1.0) * star * point * twinkle * uStars * smoothstep(0.03, 0.2, h) * 1.4;
        }
        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(16000, 32, 18), material);
  sky.renderOrder = -100;
  scene.add(sky);
  const clouds = new THREE.Group();
  const texture = getTexture('cloud');
  for (let i = 0; i < 14; i++) {
    const cloud = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, color: 0xfffaf0, transparent: true, opacity: 0.64, depthWrite: false, fog: false }));
    const angle = i / 14 * Math.PI * 2;
    cloud.position.set(Math.cos(angle) * (1450 + Math.sin(i * 3) * 500), 200 + Math.sin(i * 1.7) * 90, Math.sin(angle) * 1800);
    cloud.scale.set(700 + Math.sin(i) * 220, 290, 1);
    clouds.add(cloud);
  }
  scene.add(clouds);
  return { sky, clouds, material };
}

/** Soft round glow for lamps (tail lights, headlights, traffic). */
function getGlowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, 'rgba(255,255,255,1)');
  gradient.addColorStop(0.18, 'rgba(255,255,255,.85)');
  gradient.addColorStop(0.45, 'rgba(255,255,255,.22)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function normalizeModel(source: THREE.Group, car: CarConfig): THREE.Group {
  const object = source.clone(true);
  object.rotation.y += MODEL_YAW[car.id] ?? 0;
  object.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(object);
  const size = bounds.getSize(new THREE.Vector3());
  const scale = car.length / size.z;
  object.scale.multiplyScalar(scale);
  object.updateMatrixWorld(true);
  bounds.setFromObject(object);
  const center = bounds.getCenter(new THREE.Vector3());
  object.position.x -= center.x;
  object.position.z -= center.z;
  object.position.y -= bounds.min.y;
  const container = new THREE.Group();
  container.name = `${car.brand} ${car.name}`;
  container.userData.size = bounds.getSize(new THREE.Vector3());
  container.add(object);
  container.updateMatrixWorld(true);
  return container;
}

function setModelMaterials(object: THREE.Group, car: CarConfig, color: string, player: boolean): THREE.MeshStandardMaterial[] {
  const brakeMaterials: THREE.MeshStandardMaterial[] = [];
  const materials = new Map<THREE.Material, THREE.Material>();
  const prepare = (original: THREE.Material): THREE.Material => {
    if (materials.has(original)) return materials.get(original)!;
    const material = original.clone();
    materials.set(original, material);
    if (!(material instanceof THREE.MeshStandardMaterial)) return material;
    material.envMapIntensity = player ? 0.95 : 0.65;
    if (material.name === paintMaterialOf(car)) {
      material.color.set(color);
      if (!PAINT_KEEPS_MAP.has(car.id)) material.map = null;
      material.metalness = 0.48;
      material.roughness = 0.23;
      if (material instanceof THREE.MeshPhysicalMaterial) {
        material.clearcoat = 1;
        material.clearcoatRoughness = 0.12;
      }
    }
    if (/glass_gray|window_glass|F40_Window|F40_Glass/i.test(material.name)) {
      material.color.set('#223f46');
      material.transparent = true;
      material.opacity = 0.62;
      material.depthWrite = false;
      material.roughness = 0.12;
      material.metalness = 0.17;
      material.side = THREE.DoubleSide;
    }
    if (/Projector_Glass/i.test(material.name)) {
      material.transparent = true;
      material.opacity = 0.42;
      material.depthWrite = false;
      material.roughness = 0.1;
    }
    if (/super_brakelight|Red_Lights|Taillight_Glass/i.test(material.name)) {
      material.emissive.set('#ff2413');
      material.emissiveIntensity = 0.34;
      if (player) brakeMaterials.push(material);
    }
    if (/Tire|F40_Skin/i.test(material.name)) material.roughness = 0.9;
    return material;
  };
  object.traverse(child => {
    if (!(child instanceof THREE.Mesh)) return;
    child.castShadow = true;
    child.receiveShadow = true;
    child.material = Array.isArray(child.material) ? child.material.map(prepare) : prepare(child.material);
  });
  return brakeMaterials;
}

export function createRaceRenderer(container: HTMLElement, onProgress: (loaded: number, total: number) => void): RaceRenderer {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  // Neutral tone mapping keeps the cel palette saturated and whites white (ACES greys them out).
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.domElement.setAttribute('aria-label', 'Pista 3D de Midnight Miami Drift');
  container.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#aad5de');
  scene.fog = new THREE.Fog('#b5d5d5', 240, 1450);
  const camera = new THREE.PerspectiveCamera(56, 1, 0.12, 18000);
  camera.position.set(-8, 12, -10);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const environment = pmrem.fromScene(room, 0.04);
  scene.environment = environment.texture;
  scene.environmentIntensity = 0.8;
  room.dispose();
  pmrem.dispose();
  const hemi = new THREE.HemisphereLight(0xf3faff, 0x738f85, 2.4);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffedcc, 3.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(SHADOW_MAP_SIZE, SHADOW_MAP_SIZE);
  sun.shadow.camera.near = 0.5;
  sun.shadow.camera.far = 190;
  sun.shadow.camera.left = -SHADOW_EXTENT;
  sun.shadow.camera.right = SHADOW_EXTENT;
  sun.shadow.camera.top = SHADOW_EXTENT;
  sun.shadow.camera.bottom = -SHADOW_EXTENT;
  sun.shadow.bias = -0.00016;
  sun.shadow.normalBias = 0.035;
  sun.shadow.radius = 2;
  scene.add(sun, sun.target);
  let world = createWorld(scene);
  let twoWayRoad = false;
  let circuitBuild: Promise<void> = Promise.resolve();
  const sky = createSky(scene);
  const draco = new DRACOLoader();
  draco.setDecoderPath('./assets/draco/');
  draco.setWorkerLimit(2);
  const loader = new GLTFLoader();
  loader.setDRACOLoader(draco);
  const templates = new Map<string, THREE.Group>();
  const lodTemplates = new Map<string, THREE.Group>();
  const carGroup = new THREE.Group();
  const chassis = new THREE.Group();
  carGroup.add(chassis);
  scene.add(carGroup);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(3.7, 6.0), new THREE.MeshBasicMaterial({ map: getTexture('shadow'), transparent: true, depthWrite: false, opacity: 0.64, polygonOffset: true, polygonOffsetFactor: -1 }));
  shadow.rotation.x = -Math.PI / 2;
  scene.add(shadow);
  const trafficBatches: TrafficBatch[] = [];
  const trafficPoses: THREE.Matrix4[] = [];
  const rig = createChaseRig();
  let currentCarId = CARS[0].id;
  let carRequestSequence = 0;
  let brakeMaterials: { emissiveIntensity: number }[] = [];
  const toonCache = new Map<THREE.Material, THREE.Material>();
  let post: ReturnType<typeof createPost> | null = null;
  /** Daytime lens flare (three's Lensflare addon) and sun glints on the player's car. */
  const sunFlare = createSunFlare();
  const drawingSize = new THREE.Vector2();
  let disposed = false;
  let quality: 'high' | 'low' = 'high';
  let lastMode: ViewMode = 'garage';
  let cameraInitialized = false;
  let previousPlayerDistance = 0;
  let previousCarPosition: THREE.Vector3 | null = null;
  let travelYaw = 0;
  let smoothedAccel = 0;
  let previousSpeed = 0;
  let throttleInput = 0;
  let styleRank = -1;
  let timeOfDay: TimeOfDay = DEFAULT_TIME_OF_DAY;
  const atmosphere = createAtmosphere();
  let atmosphereNow: Atmosphere = atmosphere.get(getDayPhase(timeOfDay, 0));
  const glitterDirection = new THREE.Vector3();
  const glareDirection = new THREE.Vector3();
  const glowTexture = getGlowTexture();
  // Headlights: one wide spot lamp in front of the car (always present so materials never recompile).
  // Linear decay: with inverse-square the patch just ahead of the bumper was ~50× the road at 15 m and
  // showed as a white blob over low roofs (AE86). Linear keeps the far road lit and the near patch tame.
  const headlight = new THREE.SpotLight(0xfff3e4, 0, 80, 0.5, 0.9, 1);
  let headlightsOn = true;
  let garageView: Required<GarageView> = { shot: 'title', distance: 170 };
  /** Menu motion: the car select run and the title battle (the rival is a second car, with its own smoke). */
  let runDistance = 0;
  let runSpeed: number = RUN.launch;
  let runCar = '';
  /** Showroom loop fade (1 = fully visible), applied as the canvas opacity. */
  let runFade = 1;
  let runFadeIn = 1;
  let canvasFade = 1;
  let straight: { start: number; length: number; key: string } | null = null;
  let battleClock = 0;
  let sceneryClock = 0;
  const rivalGroup = new THREE.Group();
  rivalGroup.visible = false;
  scene.add(rivalGroup);
  const rivalShadow = new THREE.Mesh(shadow.geometry, shadow.material);
  rivalShadow.rotation.x = -Math.PI / 2;
  rivalShadow.visible = false;
  scene.add(rivalShadow);
  let rivalId = '';
  let rivalWheels: { node: THREE.Object3D; front: boolean; radius: number }[] = [];
  let rivalWheelAngle = 0;
  let rivalEffects: ReturnType<typeof createDriftEffects> | null = null;
  const rivalWheelPoints = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const rivalForward = new THREE.Vector3();
  const rivalRight = new THREE.Vector3();
  const rivalVelocity = new THREE.Vector3();
  /** Goal photo: pose index, smoke still to puff, own clock, and the pending capture. */
  let coverShot: CoverShot | null = null;
  const coverForward = new THREE.Vector3();
  const coverRight = new THREE.Vector3();
  const coverOffset = new THREE.Vector3();
  const tyrePoint = new THREE.Vector3();
  let pendingCapture: ((url: string) => void) | null = null;
  /** The template on show (hi-res or its LOD stand-in). */
  let shownTemplate: THREE.Group | null = null;
  headlight.position.set(0, 0.8, 2);
  headlight.target.position.set(0, 0, 26);
  carGroup.add(headlight, headlight.target);
  /** Showroom lights for the car select: a soft key from above the front and a cool rim from behind. */
  const showroomKey = new THREE.SpotLight(0xfff4ea, 0, 26, 0.75, 0.8, 1.2);
  const showroomRim = new THREE.SpotLight(0x9fdcff, 0, 26, 0.8, 0.9, 1.2);
  showroomKey.position.set(2.8, 6.5, 4.5);
  showroomRim.position.set(-3.2, 4.2, -5.5);
  showroomKey.target = carGroup;
  showroomRim.target = carGroup;
  carGroup.add(showroomKey, showroomRim);
  let showroomLevel = 0;
  const lampSprite = (color: THREE.Color, scale: number) => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture, color: color.clone(), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    sprite.scale.setScalar(scale);
    carGroup.add(sprite);
    return sprite;
  };
  const tailGlows = [-1, 1].map(() => lampSprite(LIGHTS.tail, 0.9));
  const headGlows = [-1, 1].map(() => lampSprite(LIGHTS.head, 0.55));
  // Traffic lamps: one point per lamp, sized in world units. Tail lights (red) on cars going the player's
  // way, headlights (warm white) on oncoming cars.
  const trafficLightPositions = new Float32Array(TRAFFIC_INSTANCES * 2 * 3);
  const trafficLightColors = new Float32Array(TRAFFIC_INSTANCES * 2 * 3);
  const trafficLightGeometry = new THREE.BufferGeometry();
  trafficLightGeometry.setAttribute('position', new THREE.BufferAttribute(trafficLightPositions, 3).setUsage(THREE.DynamicDrawUsage));
  trafficLightGeometry.setAttribute('color', new THREE.BufferAttribute(trafficLightColors, 3).setUsage(THREE.DynamicDrawUsage));
  const trafficLights = new THREE.Points(trafficLightGeometry, new THREE.PointsMaterial({ map: glowTexture, vertexColors: true, size: 1.25, sizeAttenuation: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  trafficLights.frustumCulled = false;
  scene.add(trafficLights);
  // Tail light trails at very high speed under hard throttle (render/lightTrails.ts).
  const lightTrails = createLightTrails();
  scene.add(lightTrails.object);
  const trailLamps: [THREE.Vector3, THREE.Vector3] = [new THREE.Vector3(), new THREE.Vector3()];
  const lampPoint = new THREE.Vector3();
  let brakeInput = 0;
  let lastMultiplier = 1;
  const pendingBursts: { kind: 'smoke' | 'crash' | 'wall'; amount: number; severity?: number }[] = [];
  const carVelocity = new THREE.Vector3();
  const previousEffectPosition = new THREE.Vector3();
  let hasEffectPosition = false;
  const particleTexture = getTexture('smoke');
  const effects = createDriftEffects(scene);
  const impact = createImpactEffects(scene);
  const impactPoint = new THREE.Vector3();
  const markPoint = new THREE.Vector3();
  const smoothstepRange = (from: number, to: number, value: number) => THREE.MathUtils.smoothstep(value, from, to);
  const impactAway = new THREE.Vector3();
  const WHITE = new THREE.Color('#ffffff');
  const wheelPoints = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const smokeColor = new THREE.Color('#f6f3ec');
  // Initial D-style tyre marks: continuous dark rubber bands that stay on the road.
  const skidMarks = createSkidMarks(scene);
  /** How much rubber the tyres lay now (eased in and out, so bands fade in and taper off). */
  let markLevel = 0;
  const zeroMatrix = new THREE.Matrix4().makeScale(0, 0, 0);
  const exhaust = [-0.28, 0.28].map(x => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: particleTexture, color: 0xffaa42, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    sprite.position.set(x, 0.45, -2.22);
    sprite.scale.set(0.32, 0.4, 1);
    carGroup.add(sprite);
    return sprite;
  });

  /**
   * Wheels that can turn: models prepared with one node per wheel ("rc_wheel_FL/FR/RL/RR", pivot at the hub,
   * axle along local X). Cars whose wheels are merged into the body simply have none.
   */
  type WheelNode = { node: THREE.Object3D; front: boolean; radius: number };
  let wheels: WheelNode[] = [];
  let wheelAngle = 0;
  function findWheels(model: THREE.Object3D): WheelNode[] {
    const found: WheelNode[] = [];
    model.updateMatrixWorld(true);
    model.traverse(node => {
      const match = /^rc_wheel_([FR])([LR])$/.exec(node.name);
      if (!match || /^rc_wheel_/.test(node.parent?.name ?? '')) return;
      const size = new THREE.Box3().setFromObject(node).getSize(new THREE.Vector3());
      node.rotation.order = 'YXZ';
      found.push({ node, front: match[1] === 'F', radius: Math.max(0.2, (size.y + size.z) / 4) });
    });
    return found;
  }
  /** Rolling distance / radius; rear wheels spin up a little more while drifting (wheelspin). Returns the new angle. */
  function spinWheels(list: WheelNode[], angle: number, speedKmh: number, steering: number, drifting: boolean, dt: number): number {
    if (!list.length) return angle;
    const next = (angle + (speedKmh / 3.6) * dt / list[0].radius) % (Math.PI * 2);
    const spinBoost = drifting ? 0.9 : 0;
    for (const wheel of list) {
      wheel.node.rotation.x = wheel.front ? next : next * (1 + spinBoost * 0.35);
      wheel.node.rotation.y = wheel.front ? -steering * 0.42 : 0;
    }
    return next;
  }
  function updateWheels(speedKmh: number, steering: number, drifting: boolean, dt: number): void {
    wheelAngle = spinWheels(wheels, wheelAngle, speedKmh, steering, drifting, dt);
  }

  /** The circuit's straightest stretch (smallest peak curvature over RUN.length), for the car select run. */
  function findStraight(): { start: number; length: number } {
    if (straight?.key === CIRCUIT.id) return straight;
    const length = Math.min(RUN.length, TOTAL_DISTANCE * 0.25);
    let best = 0, bestScore = Infinity;
    for (let start = 60; start + length < TOTAL_DISTANCE - 60; start += 25) {
      let worst = 0;
      for (let d = start; d <= start + length && worst < bestScore; d += 20) worst = Math.max(worst, Math.abs(getRoadSample(d).curvature));
      if (worst < bestScore) { bestScore = worst; best = start; }
    }
    straight = { start: best, length, key: CIRCUIT.id };
    return straight;
  }

  /** Lane for the menu cars: the first lane right of the centre line. */
  function menuLane(): number {
    const lanes = CIRCUIT.lanes.filter(lane => lane > 0);
    return lanes.length ? Math.min(...lanes) : 2;
  }

  /** The rival for the title battle: the AE86, or the Skyline when the AE86 is the car on show. */
  function ensureRival(): void {
    const wanted = currentCarId === 'toyota-ae86' ? 'nissan-skyline-r34' : 'toyota-ae86';
    const car = CARS.find(candidate => candidate.id === wanted) ?? CARS.find(candidate => candidate.id !== currentCarId) ?? CARS[0];
    if (rivalId === car.id) return;
    const template = lodTemplates.get(car.id) ?? templates.get(car.id);
    if (!template) return;
    rivalId = car.id;
    // The old rival's materials were its own clones: forget them so they can be collected (geometry and
    // textures belong to the LOD template, which stays).
    if (rivalGroup.children.length) forgetToon(toonCache, collectResources(rivalGroup).materials);
    rivalGroup.clear();
    const model = template.clone(true);
    setModelMaterials(model, car, paintOverride.get(car.id) ?? car.color, false);
    toonify(model, toonCache, { highlight: highlightFor });
    rivalGroup.add(model);
    rivalWheels = findWheels(model);
  }

  /** Scripted menu drive: null when the car is parked (title beauty shot, course preview). */
  function menuMotion(dt: number): MenuDrive | null {
    if (garageView.shot === 'showroom') {
      const run = findStraight();
      // Fresh launch when the showroom opens; a car change keeps the run going (only the model swaps), or the
      // whole scene would jump back to the start of the straight under the old car for a frame.
      if (!runCar) { runDistance = 0; runSpeed = RUN.launch; runFadeIn = 1; }
      runCar = currentCarId;
      runSpeed = Math.min(RUN.top, runSpeed + RUN.accel * (1 - runSpeed / RUN.top) * dt);
      runDistance += runSpeed * dt;
      // End of the straight: launch again from its start, behind a quick dip to black instead of a hard cut.
      if (runDistance > run.length) { runDistance = 0; runSpeed = RUN.launch; runFadeIn = 0; cameraInitialized = false; }
      runFadeIn = Math.min(1, runFadeIn + dt / RUN.fade);
      runFade = Math.min(runFadeIn, Math.min(1, (run.length - runDistance) / Math.max(1, runSpeed) / RUN.fade));
      return { distance: run.start + runDistance, lateral: menuLane(), slip: 0, steering: 0, speed: runSpeed, drifting: false, rival: null };
    }
    if (garageView.shot === 'scenery') {
      // No cars: an invisible point glides down the road and the camera rides with it.
      sceneryClock += dt;
      let distance = garageView.distance + sceneryClock * SCENERY_SPEED;
      if (distance > TOTAL_DISTANCE - 300) { sceneryClock = 0; distance = garageView.distance; cameraInitialized = false; }
      return { distance, lateral: 0, slip: 0, steering: 0, speed: SCENERY_SPEED, drifting: false, rival: null };
    }
    if (garageView.shot === 'battle') {
      ensureRival();
      battleClock += dt;
      let lead = garageView.distance + BATTLE.gap + battleClock * BATTLE.speed;
      if (lead > TOTAL_DISTANCE - 300) { battleClock = 0; lead = garageView.distance + BATTLE.gap; cameraInitialized = false; }
      // Feint drifts swinging side to side (manji); the chaser follows the leader's line BATTLE.gap behind.
      const omega = (Math.PI * 2) / BATTLE.period;
      const at = (t: number, distance: number): DrivePose => ({
        distance, slip: BATTLE.angle * Math.sin(omega * t), lateral: -BATTLE.sway * Math.cos(omega * t), steering: -0.55 * Math.sin(omega * t),
      });
      const chaser = at(battleClock - BATTLE.gap / BATTLE.speed, lead - BATTLE.gap);
      return { ...chaser, speed: BATTLE.speed, drifting: true, rival: rivalId ? at(battleClock, lead) : null };
    }
    return null;
  }

  /** Rival car: pose on the road, wheels and its own smoke (fades out when the battle is off screen). */
  function updateRival(rival: DrivePose | null, dt: number): void {
    rivalGroup.visible = rivalShadow.visible = !!rival;
    if (rival) {
      const sample = getRoadSample(rival.distance);
      roadPoint(sample, rival.lateral, rivalGroup.position);
      rivalGroup.position.y += 0.045;
      const yaw = sample.heading - rival.slip;
      rivalGroup.rotation.set(-Math.atan2(sample.forward.y, Math.hypot(sample.forward.x, sample.forward.z)), yaw, 0, 'YXZ');
      roadPoint(sample, rival.lateral, rivalShadow.position);
      rivalShadow.position.y += 0.025;
      rivalShadow.rotation.z = yaw;
      rivalWheelAngle = spinWheels(rivalWheels, rivalWheelAngle, BATTLE.speed * 3.6, rival.steering, true, dt);
      rivalForward.set(Math.sin(yaw), 0, Math.cos(yaw));
      rivalRight.set(-Math.cos(yaw), 0, Math.sin(yaw));
      rivalVelocity.set(Math.sin(sample.heading), 0, Math.cos(sample.heading)).multiplyScalar(BATTLE.speed);
      const car = CARS.find(candidate => candidate.id === rivalId) ?? CARS[0];
      const axle = car.length / 2 - 0.82;
      WHEEL_LAYOUT.forEach(([along, across], index) => {
        rivalWheelPoints[index].copy(rivalGroup.position).addScaledVector(rivalForward, along * axle).addScaledVector(rivalRight, across * 0.82);
        rivalWheelPoints[index].y = sample.position.y + 0.05;
      });
    }
    if (!rival && !rivalEffects) return;
    rivalEffects ??= createDriftEffects(scene);
    rivalEffects.setQuality(quality);
    rivalEffects.update(dt, {
      active: !!rival, wheels: rivalWheelPoints, forward: rivalForward, right: rivalRight, velocity: rivalVelocity,
      speedKmh: BATTLE.speed * 3.6, slip: rival?.slip ?? 0, drifting: !!rival, multiplier: 2, styleRank: -1, throttle: 1,
      braking: false, offRoad: false, scraping: false, scrapeSide: 1, smokeColor, sunDirection: LIGHT_DIRECTION, camera,
    });
  }

  /** Chosen paint per car, and the player's paint materials (recoloured in place on a change). */
  const paintOverride = new Map<string, string>();
  let paintMaterials: THREE.MeshToonMaterial[] = [];
  /**
   * The player's model per template, built once (clone + paint + toon) and reused on every return to that car:
   * a car change in the garage is then a swap of ready meshes, not a rebuild, and the material caches stop growing.
   */
  interface PreparedCar { model: THREE.Group; brakes: THREE.MeshToonMaterial[]; paints: THREE.MeshToonMaterial[]; wheels: WheelNode[] }
  const preparedCars = new Map<THREE.Object3D, PreparedCar>();
  function prepareCar(car: CarConfig, template: THREE.Group): PreparedCar {
    let entry = preparedCars.get(template);
    if (entry) return entry;
    const model = template.clone(true);
    const brakes = setModelMaterials(model, car, car.color, true);
    const cache = new Map<THREE.Material, THREE.Material>();
    toonify(model, cache, { highlight: highlightFor });
    const paints: THREE.MeshToonMaterial[] = [];
    model.traverse(part => {
      if (!(part instanceof THREE.Mesh)) return;
      for (const material of Array.isArray(part.material) ? part.material : [part.material]) {
        if (material.name === paintMaterialOf(car) && material instanceof THREE.MeshToonMaterial && !paints.includes(material)) paints.push(material);
      }
    });
    // Wheels measured once, at rest (a spun wheel's bounding box reads a larger radius).
    entry = { model, brakes: brakes.map(material => cache.get(material) as THREE.MeshToonMaterial), paints, wheels: findWheels(model) };
    preparedCars.set(template, entry);
    return entry;
  }
  /**
   * Background GPU warm-up for the cars next to the one on show: build the model, compile its shaders (one mesh
   * per frame) and upload its textures (one per frame), so the first visit to a car is a swap, not a stall.
   * Runs only in the garage, and holds off for a moment after each swap so the swap frame stays light.
   */
  const warmTasks: (() => void)[] = [];
  const warmedCars = new Set<THREE.Object3D>();
  const warmedMaterials = new WeakSet<THREE.Material>();
  const warmedTextures = new WeakSet<THREE.Texture>();
  const WARM_HOLD_MS = 500;
  const WARM_BUDGET_MS = 3;
  let warmHoldUntil = 0;
  /** Stand-in for the post chain's scene buffer while compiling (only its being a render target matters). */
  const warmTarget = new THREE.WebGLRenderTarget(1, 1);
  /** One flat draw into the 1×1 target uploads a mesh's vertex buffers (shared with the real mesh). */
  const warmScene = new THREE.Scene();
  warmScene.overrideMaterial = new THREE.MeshBasicMaterial();
  const warmProxy = new THREE.Mesh();
  warmProxy.frustumCulled = false;
  const warmSun = new THREE.DirectionalLight(0xffffff, 1);
  warmSun.castShadow = true;
  warmSun.shadow.mapSize.set(16, 16);
  warmScene.add(warmProxy, warmSun);
  function compileWarm(mesh: THREE.Mesh, alive: () => boolean): void {
    const known = new Set(renderer.info.programs ?? []);
    // Compile the variant the frame will use: the post chain draws the scene into a linear buffer (no tone
    // mapping), a different program from drawing straight to the screen.
    const previousTarget = renderer.getRenderTarget();
    if (post && quality === 'high') renderer.setRenderTarget(warmTarget);
    try { renderer.compile(mesh, camera, scene); } catch { /* compiled on first draw instead */ }
    renderer.setRenderTarget(previousTarget);
    // A new program's first use reads back its uniforms (a burst of synchronous GL queries): do it a few frames
    // later, once the driver has linked it, instead of on the swap frame.
    for (const program of renderer.info.programs ?? []) {
      if (known.has(program)) continue;
      const linked = program as THREE.WebGLProgram & { isReady?: () => boolean };
      const firstUse = (): void => { if (linked.isReady?.() ?? true) linked.getUniforms(); else warmTasks.push(firstUse); };
      warmTasks.push(firstUse);
    }
    warmTasks.push(() => {
      if (!alive()) return;
      warmProxy.geometry = mesh.geometry;
      warmProxy.material = mesh.material;
      warmProxy.castShadow = true;
      // The warm scene's own tiny shadow light also compiles the part's depth variant (alpha-tested parts get one).
      const target = renderer.getRenderTarget();
      renderer.setRenderTarget(warmTarget);
      renderer.render(warmScene, camera);
      renderer.setRenderTarget(target);
      warmProxy.geometry = emptyGeometry;
      warmProxy.material = warmScene.overrideMaterial as THREE.Material;
    });
  }
  const emptyGeometry = new THREE.BufferGeometry();
  function warmCar(car: CarConfig): void {
    const template = templates.get(car.id);
    if (!template || disposed || warmedCars.has(template)) return;
    warmedCars.add(template);
    const alive = () => templates.get(car.id) === template;
    warmTasks.push(() => {
      if (!alive()) return;
      const { model } = prepareCar(car, template);
      if (model.parent) return;
      const steps: (() => void)[] = [];
      model.traverse(part => {
        if (!(part instanceof THREE.Mesh)) return;
        const materials = (Array.isArray(part.material) ? part.material : [part.material]) as THREE.Material[];
        if (materials.some(material => !warmedMaterials.has(material))) {
          materials.forEach(material => warmedMaterials.add(material));
          steps.push(() => { if (alive()) compileWarm(part, alive); });
        }
        for (const material of materials) {
          for (const value of Object.values(material)) {
            if (!(value instanceof THREE.Texture) || warmedTextures.has(value)) continue;
            warmedTextures.add(value);
            steps.push(() => { if (alive()) renderer.initTexture(value); });
          }
        }
      });
      warmTasks.unshift(...steps);
    });
  }
  function applyCar(carId: string): void {
    const car = CARS.find(candidate => candidate.id === carId) ?? CARS[0];
    const template = templates.get(car.id) ?? lodTemplates.get(car.id);
    if (!template) return;
    shownTemplate = template;
    while (chassis.children.length) chassis.remove(chassis.children[0]);
    const { model, brakes, paints, wheels: carWheels } = prepareCar(car, template);
    brakeMaterials = brakes;
    paintMaterials = paints;
    for (const material of paints) material.color.set(paintOverride.get(car.id) ?? car.color);
    chassis.add(model);
    currentCarId = car.id;
    wheels = carWheels;
    const half = car.length / 2;
    sunFlare.setCarLength(car.length);
    // Just ahead of the bumper: inside the nose it lit the car's own front (the AE86's boxy face bloomed white).
    headlight.position.set(0, 0.75, half + 0.2);
    headlight.target.position.set(0, 0, half + 26);
    tailGlows.forEach((sprite, index) => sprite.position.set((index ? 1 : -1) * 0.62, 0.78, -half - 0.1));
    headGlows.forEach((sprite, index) => sprite.position.set((index ? 1 : -1) * 0.66, 0.68, half + 0.1));
  }

  function resetView(): void {
    previousPlayerDistance = 0;
    previousCarPosition = null;
    cameraInitialized = false;
    rig.reset();
    smoothedAccel = 0;
    pendingBursts.length = 0;
    hasEffectPosition = false;
    lastMultiplier = 1;
    effects.reset();
    impact.reset();
    skidMarks.clear();
    for (let track = 0; track < 4; track++) skidMarks.end(track);
    markLevel = 0;
  }

  /** Traffic batches: one InstancedMesh per model part, vehicle i uses TRAFFIC_CARS[i % TRAFFIC_CARS.length]. */
  function buildTraffic(count: number): void {
    for (let i = 0; i < count; i++) trafficPoses.push(new THREE.Matrix4());
    for (const [carIndex, car] of TRAFFIC_CARS.entries()) {
      const model = (lodTemplates.get(car.id) ?? templates.get(car.id))!.clone(true);
      setModelMaterials(model, car, '#ffffff', false);
      model.updateMatrixWorld(true);
      const vehicles = Array.from({ length: count }, (_, index) => index).filter(index => index % TRAFFIC_CARS.length === carIndex);
      model.traverse(part => {
        if (!(part instanceof THREE.Mesh)) return;
        const instance = new THREE.InstancedMesh(part.geometry, part.material, vehicles.length);
        instance.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        instance.frustumCulled = false;
        instance.castShadow = true;
        instance.receiveShadow = true;
        const materials = Array.isArray(part.material) ? part.material : [part.material];
        const paint = materials.some(material => material.name === paintMaterialOf(car));
        for (const [slot, vehicle] of vehicles.entries()) {
          instance.setMatrixAt(slot, zeroMatrix);
          if (paint) instance.setColorAt(slot, new THREE.Color(TRAFFIC_COLORS[vehicle % TRAFFIC_COLORS.length]));
        }
        if (instance.instanceColor) instance.instanceColor.needsUpdate = true;
        scene.add(instance);
        trafficBatches.push({ mesh: instance, vehicles, localMatrix: part.matrixWorld.clone() });
      });
    }
  }

  /** Offscreen 3/4 renders of every car (its LOD, which is always loaded, in its colour, toon shaded) for the car select list. */
  async function renderThumbnails(): Promise<Record<string, string>> {
    await ready;
    const result: Record<string, string> = {};
    const width = 360;
    const height = 180;
    const target = new THREE.WebGLRenderTarget(width, height, { samples: 4 });
    target.texture.colorSpace = THREE.SRGBColorSpace;
    const stage = new THREE.Scene();
    stage.add(new THREE.HemisphereLight(0xf2f6ff, 0x3a3150, 2.2));
    const key = new THREE.DirectionalLight(0xffffff, 2.6);
    key.position.set(4, 6, 5);
    const rim = new THREE.DirectionalLight(0x9fdcff, 1.6);
    rim.position.set(-5, 3, -4);
    stage.add(key, rim);
    const shot = new THREE.PerspectiveCamera(26, width / height, 0.1, 100);
    const pixels = new Uint8Array(width * height * 4);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d')!;
    const image = context.createImageData(width, height);
    const previousTarget = renderer.getRenderTarget();
    const previousClear = renderer.getClearAlpha();
    const clearColor = renderer.getClearColor(new THREE.Color());
    for (const car of CARS) {
      const template = lodTemplates.get(car.id) ?? templates.get(car.id);
      if (!template) continue;
      const model = template.clone(true);
      setModelMaterials(model, car, car.color, true);
      toonify(model, toonCache, { highlight: highlightFor });
      model.rotation.y = -0.62;
      stage.add(model);
      const radius = car.length * 1.55;
      shot.position.set(Math.sin(0.9) * radius, car.length * 0.3, Math.cos(0.9) * radius);
      shot.lookAt(0, 0.55, 0);
      renderer.setRenderTarget(target);
      renderer.setClearColor(0x000000, 0);
      renderer.clear();
      renderer.render(stage, shot);
      renderer.readRenderTargetPixels(target, 0, 0, width, height, pixels);
      // WebGL rows run bottom-up.
      for (let y = 0; y < height; y++) image.data.set(pixels.subarray((height - 1 - y) * width * 4, (height - y) * width * 4), y * width * 4);
      context.putImageData(image, 0, 0);
      result[car.id] = canvas.toDataURL('image/png');
      stage.remove(model);
      forgetToon(toonCache, collectResources(model).materials);
    }
    renderer.setRenderTarget(previousTarget);
    renderer.setClearColor(clearColor, previousClear);
    target.dispose();
    return result;
  }

  /** Hi-res player/showroom model, loaded once on demand (the LODs cover traffic, thumbnails and the wait). */
  const hiRes = new Map<string, Promise<void>>();
  function loadHiRes(car: CarConfig): Promise<void> {
    let pending = hiRes.get(car.id);
    if (!pending) {
      pending = loader.loadAsync(`./${car.modelPath}`)
        .then(gltf => { if (!disposed) templates.set(car.id, normalizeModel(gltf.scene, car)); })
        .catch(error => { hiRes.delete(car.id); console.warn(`Model ${car.id} unavailable`, error); });
      hiRes.set(car.id, pending);
    }
    return pending;
  }
  /**
   * Hi-res models stay loaded only while they can be shown soon: in the garage the car on show and its
   * neighbours (the ones being warmed up), in a race just the player's car. The others give their vertex buffers
   * and textures back (GPU and decoded images) and every reference to them is dropped, so browsing the whole
   * garage no longer keeps all the cars in memory. Their materials are left to the garbage collector: the
   * compiled shader programs are shared with the other cars and stay ready.
   */
  function releaseHiRes(keep: Set<string>): void {
    for (const [id, template] of [...templates]) {
      if (keep.has(id) || template === shownTemplate) continue;
      templates.delete(id);
      hiRes.delete(id);
      warmedCars.delete(template);
      const resources = collectResources(template);
      const prepared = preparedCars.get(template);
      if (prepared) { collectResources(prepared.model, resources); preparedCars.delete(template); }
      // A scene-wide toon pass may have recorded the car's materials too.
      forgetToon(toonCache, resources.materials);
      disposeResources({ geometries: resources.geometries, materials: new Set(), textures: resources.textures }, { closeImages: true });
    }
  }
  /** Cars in the garage's order (grouped by maker), for warming up the neighbours of the car on show. */
  const GARAGE_ORDER = [...new Set(CARS.map(car => car.brand))].flatMap(brand => CARS.filter(car => car.brand === brand));
  /** How long a car change waits for the hi-res model before showing the LOD (one swap instead of two). */
  const HI_RES_WAIT_MS = 350;
  let lodFallback = 0;
  /** Show the hi-res model (or the LOD if it is slow to arrive), and warm up the neighbours in the garage. */
  function showCar(id: string): void {
    const car = CARS.find(candidate => candidate.id === id) ?? CARS[0];
    window.clearTimeout(lodFallback);
    warmHoldUntil = performance.now() + WARM_HOLD_MS;
    // Only the car select waits: a race must never start on the previous car's model.
    const browsing = lastMode === 'garage' && garageView.shot === 'showroom';
    if (templates.has(car.id) || !shownTemplate || !browsing) applyCar(car.id);
    else lodFallback = window.setTimeout(() => { if (!disposed && currentCarId === car.id && !templates.has(car.id)) applyCar(car.id); }, HI_RES_WAIT_MS);
    const index = GARAGE_ORDER.findIndex(candidate => candidate.id === car.id);
    const neighbours = [1, -1, 2, -2].map(step => GARAGE_ORDER[(index + step + GARAGE_ORDER.length) % GARAGE_ORDER.length]);
    releaseHiRes(new Set([car.id, ...(browsing ? neighbours.map(next => next.id) : [])]));
    void loadHiRes(car).then(() => {
      if (!disposed && currentCarId === car.id && shownTemplate !== templates.get(car.id)) { window.clearTimeout(lodFallback); applyCar(car.id); }
      // Neighbours only while browsing the car select (a race needs just its own car).
      if (lastMode !== 'garage' || garageView.shot !== 'showroom' || currentCarId !== car.id) return;
      for (const next of neighbours) void loadHiRes(next).then(() => { if (lastMode === 'garage') warmCar(next); });
    });
  }

  const ready = (async () => {
    let loaded = 0;
    const total = 8 + CARS.length + 1;
    onProgress(0, total);
    const first = CARS.find(car => car.id === currentCarId) ?? CARS[0];
    await Promise.all([
      world.ready.then(() => { loaded += 8; onProgress(loaded, total); }),
      loadHiRes(first).then(() => onProgress(++loaded, total)),
      ...CARS.map(async car => {
        const gltf = await loader.loadAsync(`./${car.modelPath.replace('.glb', '-lod.glb')}`);
        if (disposed) return;
        lodTemplates.set(car.id, normalizeModel(gltf.scene, car));
        onProgress(++loaded, total);
      }),
    ]);
    if (disposed) return;
    showCar(currentCarId);
    buildTraffic(TRAFFIC_INSTANCES);
    // Cel shading for everything loaded so far (world, scenery, traffic); the player car converts in applyCar.
    toonify(scene, toonCache, { highlight: highlightFor });
  })();


  const effectForward = new THREE.Vector3();
  const effectRight = new THREE.Vector3();
  const effectBackward = new THREE.Vector3();

  let exhaustLit = false;
  let brakesLit = false;
  function updateEffects(state: GameState, mode: ViewMode, dt: number, pose: RoadSample, drive: Drive): void {
    // Emission follows the drive (race, or the title battle); bursts, lamps and exhaust only in a race.
    const active = drive.active;
    const racing = mode === 'race';
    const yaw = carGroup.rotation.y;
    effectForward.set(Math.sin(yaw), 0, Math.cos(yaw));
    effectRight.set(-Math.cos(yaw), 0, Math.sin(yaw));
    effectBackward.copy(effectForward).negate();
    const car = CARS.find(candidate => candidate.id === currentCarId) ?? CARS[0];
    const axle = car.length / 2 - 0.82;
    const groundY = pose.position.y + 0.05;
    WHEEL_LAYOUT.forEach(([along, across], index) => {
      wheelPoints[index].copy(carGroup.position).addScaledVector(effectForward, along * axle).addScaledVector(effectRight, across * 0.82);
      wheelPoints[index].y = groundY;
    });
    // World velocity from the interpolated motion (smoothed), for smoke drift and spark throw.
    if (dt > 0 && mode !== 'paused') {
      if (hasEffectPosition && previousEffectPosition.distanceToSquared(carGroup.position) < 400) {
        const vx = (carGroup.position.x - previousEffectPosition.x) / dt;
        const vz = (carGroup.position.z - previousEffectPosition.z) / dt;
        const k = 1 - Math.exp(-10 * dt);
        carVelocity.x += (vx - carVelocity.x) * k;
        carVelocity.z += (vz - carVelocity.z) * k;
      } else carVelocity.set(effectForward.x * drive.speedKmh / 3.6, 0, effectForward.z * drive.speedKmh / 3.6);
      previousEffectPosition.copy(carGroup.position);
      hasEffectPosition = true;
    }
    smokeColor.copy(atmosphereNow.smoke);
    const frame: EffectsFrame = {
      active,
      wheels: wheelPoints,
      forward: effectForward,
      right: effectRight,
      velocity: carVelocity,
      speedKmh: drive.speedKmh,
      slip: drive.slip,
      drifting: drive.drifting,
      multiplier: drive.multiplier,
      styleRank,
      throttle: racing ? throttleInput : 1,
      braking: racing && brakeInput > 0.6 && state.speed > 80 && !state.drifting,
      offRoad: state.offRoad,
      scraping: state.scraping,
      scrapeSide: state.lateral >= 0 ? 1 : -1,
      // Only the player's own drift in a race heats the tyres up (sparks, then flames, then fire).
      heat: racing,
      smokeColor,
      sunDirection: LIGHT_DIRECTION,
      camera,
    };
    if (racing) {
      // Multiplier up: a puff of smoke from both wheels (the tier effects follow in effects.update).
      if (state.drifting && state.multiplier > lastMultiplier) pendingBursts.push({ kind: 'smoke', amount: 6 + state.multiplier * 2 });
      for (const burst of pendingBursts) {
        if (burst.kind === 'smoke') { effects.smokeBurst(frame, burst.amount); continue; }
        const side = state.lateral >= 0 ? 1 : -1;
        const severity = burst.severity ?? 1;
        const paint = paintMaterials[0]?.color ?? WHITE;
        if (burst.kind === 'wall') {
          // Guard rail: sparks sprayed along the rail, debris, dust, a white-hot flash and a burst of light.
          impactPoint.copy(carGroup.position).addScaledVector(pose.right, side * 0.95);
          impactPoint.y += 0.5;
          impactAway.copy(pose.right).multiplyScalar(-side);
          effects.railShower(impactPoint, carVelocity, impactAway, severity);
          effects.dustBurst(impactPoint, carVelocity, impactAway, Math.round(5 + 7 * severity));
          impact.hit(impactPoint, carVelocity, impactAway, severity, paint);
        } else {
          // Traffic: a radial burst at the side that hit, with a smaller flash and fewer fragments.
          const contact = carGroup.position.clone().addScaledVector(effectRight, side * 0.9);
          contact.y += 0.55;
          effects.sparkBurst(contact, carVelocity, burst.amount);
          impactAway.copy(effectForward).multiplyScalar(-1);
          impact.hit(contact, carVelocity, impactAway, severity * 0.7, paint);
        }
      }
    }
    pendingBursts.length = 0;
    // Rail contact: a flickering grinder light at the contact point.
    if (racing && state.scraping) {
      impactPoint.copy(carGroup.position).addScaledVector(pose.right, (state.lateral >= 0 ? 1 : -1) * 0.95);
      impactPoint.y += 0.45;
      impact.scrape(impactPoint);
    } else impact.scrape(null);
    lastMultiplier = state.drifting ? state.multiplier : 1;
    effects.update(mode === 'paused' ? 0 : dt, frame);
    // Tail light trails: only the player's car in a race, while it is still pulling (no brakes, no crash).
    if (racing || mode === 'paused') {
      tailGlows.forEach((sprite, index) => sprite.getWorldPosition(trailLamps[index]));
      lightTrails.update(mode === 'paused' ? 0 : dt, { lamps: trailLamps, camera, speedKmh: state.speed, throttle: throttleInput, pulling: brakeInput < 0.2 && smoothedAccel > -25 && state.collisionCooldown <= 0 });
    } else lightTrails.update(dt, null);
    impact.update(mode === 'paused' ? 0 : dt);
    // Tyre marks: the rear tyres lay rubber in a drift (darker the longer it lasts), a lock-up or a hard slide; the
    // fronts add fainter bands at big angles. The level eases in and out, so a band fades in and tapers off.
    const slideAngle = Math.abs(drive.slip);
    const laying = active && drive.speedKmh > 45 && (drive.drifting || (racing && brakeInput > 0.6 && state.speed > 80) || slideAngle > 0.18);
    const markTarget = !laying ? 0 : drive.drifting ? 0.45 + 0.55 * effects.levels().build : 0.4;
    markLevel += (markTarget - markLevel) * (1 - Math.exp(-(markTarget > markLevel ? 3 : 5) * dt));
    if (markLevel > 0.03 && dt > 0) {
      // Each tyre's own height on the grade, so the bands neither float nor sink on climbs and descents.
      const flat = Math.max(0.25, pose.forward.x * pose.forward.x + pose.forward.z * pose.forward.z);
      const grade = pose.forward.y / flat;
      const front = drive.drifting && slideAngle > 0.5 ? smoothstepRange(0.5, 0.8, slideAngle) * 0.55 : 0;
      for (let track = 0; track < 4; track++) {
        const share = track < 2 ? 1 : front;
        if (share < 0.05) { skidMarks.end(track); continue; }
        markPoint.copy(wheelPoints[track]);
        markPoint.y = pose.position.y + 0.03 + ((markPoint.x - pose.position.x) * pose.forward.x + (markPoint.z - pose.position.z) * pose.forward.z) * grade;
        skidMarks.lay(track, markPoint, track < 2 ? 0.3 : 0.24, markLevel * share);
      }
    } else if (markLevel <= 0.03) for (let track = 0; track < 4; track++) skidMarks.end(track);
    // The result screen (and its goal photo) keeps the brake lights and exhaust flames of the last race frame.
    if (mode !== 'result') {
      exhaustLit = racing && state.shiftCut > 0 && state.speed > 75;
      brakesLit = racing && state.brakeWasDown;
    }
    for (const sprite of exhaust) sprite.material.opacity = exhaustLit ? 0.75 : 0;
    const lamps = atmosphereNow.lamps;
    const braking = brakesLit;
    for (const material of brakeMaterials) material.emissiveIntensity = braking ? 2.1 + lamps * 1.5 : 0.28 + lamps * 1.1;
    // Car lights at night: headlight beam, tail-light glow (brighter and bigger on the brakes).
    const beams = headlightsOn ? lamps : 0;
    headlight.intensity = LIGHTS.headlightIntensity * beams;
    for (const sprite of tailGlows) {
      sprite.material.color.copy(braking ? LIGHTS.brake : LIGHTS.tail);
      sprite.material.opacity = Math.min(1, lamps * 1.2) * (braking ? 1 : 0.8) + (braking ? 0.25 : 0);
      sprite.scale.setScalar(braking ? 1.35 : 0.9);
    }
    // Lamp glow only when the lamps face the camera (never seen through the roof from the chase view).
    const toCamera = lampPoint.copy(camera.position).sub(carGroup.position).setY(0).normalize();
    const facing = THREE.MathUtils.smoothstep(toCamera.dot(effectForward), 0.15, 0.6);
    for (const sprite of headGlows) sprite.material.opacity = beams * facing * 0.85;
  }

  const trafficPosition = new THREE.Vector3();
  const trafficQuaternion = new THREE.Quaternion();
  const trafficEuler = new THREE.Euler(0, 0, 0, 'YXZ');
  const trafficScale = new THREE.Vector3(1, 1, 1);
  const instanceMatrix = new THREE.Matrix4();

  /** Draw traffic from the simulation state, interpolated between fixed steps. */
  function drawTraffic(traffic: TrafficState, playerDistance: number, alpha: number): void {
    if (trafficPoses.length < traffic.cars.length) return; // models still loading
    const range = quality === 'high' ? 1050 : 750;
    const visible: boolean[] = [];
    let lights = 0;
    const lit = atmosphereNow.lamps > 0.02;
    for (const vehicle of traffic.cars) {
      const distance = vehicle.previousDistance + (vehicle.distance - vehicle.previousDistance) * alpha;
      const delta = distance - playerDistance;
      // Every car the physics can hit is drawn (no per-quality car cap); low quality only shortens the range.
      const show = delta > -35 && delta < range && distance < TOTAL_DISTANCE + 80;
      visible[vehicle.index] = show;
      if (!show) continue;
      const pose = getRoadSample(distance);
      roadPoint(pose, vehicle.lateral, trafficPosition);
      trafficPosition.y += 0.045;
      const oncoming = vehicle.direction < 0;
      const pitch = -Math.atan2(pose.forward.y, Math.hypot(pose.forward.x, pose.forward.z));
      trafficEuler.set(oncoming ? -pitch : pitch, oncoming ? pose.heading + Math.PI : pose.heading, 0, 'YXZ');
      trafficQuaternion.setFromEuler(trafficEuler);
      trafficPoses[vehicle.index].compose(trafficPosition, trafficQuaternion, trafficScale);
      if (lit) {
        // The lamps facing the player: tail lights behind a car going our way, headlights on an oncoming one.
        const color = oncoming ? LIGHTS.trafficHead : LIGHTS.trafficTail;
        for (const across of [-0.6, 0.6]) {
          lampPoint.copy(trafficPosition).addScaledVector(pose.forward, -vehicle.length / 2 - 0.08).addScaledVector(pose.right, across);
          lampPoint.y += oncoming ? 0.62 : 0.78;
          trafficLightPositions.set([lampPoint.x, lampPoint.y, lampPoint.z], lights * 3);
          trafficLightColors.set([color.r, color.g, color.b], lights * 3);
          lights += 1;
        }
      }
    }
    trafficLightGeometry.setDrawRange(0, lights);
    trafficLightGeometry.attributes.position.needsUpdate = true;
    trafficLightGeometry.attributes.color.needsUpdate = true;
    (trafficLights.material as THREE.PointsMaterial).opacity = Math.min(1, atmosphereNow.lamps * 1.2);
    trafficLights.visible = lit && lights > 0;
    for (const batch of trafficBatches) {
      for (const [slot, vehicle] of batch.vehicles.entries()) {
        if (visible[vehicle]) instanceMatrix.multiplyMatrices(trafficPoses[vehicle], batch.localMatrix);
        else instanceMatrix.copy(zeroMatrix);
        batch.mesh.setMatrixAt(slot, instanceMatrix);
      }
      batch.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  const cameraTarget = new THREE.Vector3();
  const cameraPosition = new THREE.Vector3();

  /** Fixed framings for the garage and result screens (eased, not sprung). */
  function updateStaticCamera(mode: ViewMode, dt: number, time: number, pose: RoadSample): void {
    const showroom = mode === 'garage' && garageView.shot === 'showroom' ? 1 : 0;
    showroomLevel += (showroom - showroomLevel) * (1 - Math.exp(-4 * dt));
    // By day the sun already lights the car: the stage lights drop to a fill so the paint never blows out.
    const sunUp = atmosphereNow.sunDisk * (1 - atmosphereNow.moonDisk);
    // Light paints (white, silver, yellow) take less key light, or the AE86's white would bloom into a blob.
    const paint = paintMaterials[0]?.color;
    const luma = paint ? 0.2126 * paint.r + 0.7152 * paint.g + 0.0722 * paint.b : 0.3;
    const tame = 1 - 0.62 * THREE.MathUtils.smoothstep(luma, 0.12, 0.85);
    const stage = showroomLevel * (1 - 0.72 * sunUp) * tame;
    showroomKey.intensity = 44 * stage;
    showroomRim.intensity = 28 * stage;
    const cover = mode === 'result' ? coverShot : null;
    if (cover) {
      // Goal photo: around the car's own body (its drift angle as left), kept inside the guard rails.
      coverForward.set(0, 0, 1).applyQuaternion(carGroup.quaternion).setY(0).normalize();
      coverRight.crossVectors(coverForward, UP).normalize();
      cameraPosition.copy(carGroup.position).addScaledVector(coverForward, cover.along).addScaledVector(coverRight, cover.side);
      const offRoad = coverOffset.copy(cameraPosition).sub(pose.position).dot(pose.right);
      cameraPosition.addScaledVector(pose.right, clamp(offRoad, -8.4, 8.4) - offRoad);
      cameraPosition.y = carGroup.position.y + cover.height;
      cameraTarget.copy(carGroup.position);
      cameraTarget.y += cover.look;
    } else if (mode === 'garage' && garageView.shot === 'battle' && rivalGroup.visible) {
      // Title battle: from ahead of the pair, swinging slowly from side to side, both cars coming at the lens.
      cameraTarget.copy(carGroup.position).add(rivalGroup.position).multiplyScalar(0.5);
      cameraPosition.copy(cameraTarget)
        .addScaledVector(pose.forward, 11 + Math.sin(time * 0.11) * 2.5)
        .addScaledVector(pose.right, Math.sin(time * 0.17 + 1) * 6.5);
      cameraPosition.y += 2.4 + Math.sin(time * 0.09) * 0.6;
      cameraTarget.y += 0.7;
    } else if (mode === 'garage' && garageView.shot === 'scenery') {
      // Title: the empty night road ahead, swaying gently, under the logo.
      cameraPosition.copy(carGroup.position).addScaledVector(pose.right, Math.sin(time * 0.13) * 2.2);
      cameraPosition.y += 3.4 + Math.sin(time * 0.09) * 0.4;
      cameraTarget.copy(carGroup.position).addScaledVector(pose.forward, 45);
      cameraTarget.y += 1.2;
    } else if (mode === 'garage' && garageView.shot === 'showroom') {
      // Car select: the car accelerates down a straight; the camera rides along at its front-right 3/4
      // (nose toward screen right), low, like a tracking car in a magazine shoot.
      const car = CARS.find(candidate => candidate.id === currentCarId) ?? CARS[0];
      // A body taller than a sports car (the cab) backs the lens off so the whole car stays in frame.
      const size = (templates.get(car.id) ?? lodTemplates.get(car.id))?.userData.size as THREE.Vector3 | undefined;
      const range = 4.4 + car.length * 0.42 + (size ? Math.max(0, size.y - 1.4) * 2.8 : 0);
      cameraPosition.copy(carGroup.position)
        .addScaledVector(pose.forward, range * 0.72)
        .addScaledVector(pose.right, range * 0.68 + Math.sin(time * 0.6) * 0.12);
      cameraPosition.y += 1.1 + Math.sin(time * 1.7) * 0.025;
      cameraTarget.copy(carGroup.position).addScaledVector(pose.forward, 0.25);
      cameraTarget.y += 0.5;
    } else if (mode === 'garage' && garageView.shot === 'course') {
      // Course preview: high behind the car, looking down the stage ahead.
      const sway = Math.sin(time * 0.1) * 1.2;
      cameraPosition.copy(carGroup.position).addScaledVector(pose.forward, -10).addScaledVector(pose.right, sway);
      cameraPosition.y += 5.2;
      cameraTarget.copy(carGroup.position).addScaledVector(pose.forward, 34);
      cameraTarget.y += 0.5;
    } else if (mode === 'garage') {
      const sway = Math.sin(time * 0.12) * 0.45;
      cameraPosition.copy(carGroup.position).addScaledVector(pose.forward, -7.8).addScaledVector(pose.right, 7.4 - sway);
      cameraPosition.y += 3.0;
      cameraTarget.copy(carGroup.position).addScaledVector(pose.forward, 0.5);
      cameraTarget.y += 0.9;
    } else {
      cameraPosition.copy(carGroup.position).addScaledVector(pose.forward, -8.5).addScaledVector(pose.right, 6);
      cameraPosition.y += 3.5;
      cameraTarget.copy(carGroup.position).addScaledVector(pose.right, 1.8);
      cameraTarget.y += 0.8;
    }
    const fov = cover ? cover.fov : mode === 'garage' ? (garageView.shot === 'course' ? 58 : garageView.shot === 'showroom' ? 38 : garageView.shot === 'battle' ? 46 : garageView.shot === 'scenery' ? 54 : 45) : 48;
    const jump = !cameraInitialized || mode !== lastMode;
    // Moving shots ride rigidly with the cars (a lagging lerp would trail them by metres).
    const rigid = !!cover || (mode === 'garage' && (garageView.shot === 'showroom' || garageView.shot === 'battle' || garageView.shot === 'scenery'));
    if (jump || rigid) camera.position.copy(cameraPosition);
    else camera.position.lerp(cameraPosition, 1 - Math.exp(-(garageView.shot === 'showroom' && mode === 'garage' ? 8 : 3) * dt));
    camera.up.copy(UP);
    camera.lookAt(cameraTarget);
    camera.fov = jump ? fov : THREE.MathUtils.lerp(camera.fov, fov, 1 - Math.exp(-5 * dt));
    // Shift the framing without turning the view: title/course put the car right of the menu column (~68%
    // of the width); the showroom centres it between the car list and the spec panel, a little high.
    const offsetX = garageView.shot === 'showroom' ? -150 : garageView.shot === 'course' ? -120 : garageView.shot === 'battle' ? -120 : garageView.shot === 'scenery' ? 0 : -200;
    const offsetY = garageView.shot === 'showroom' ? 70 : garageView.shot === 'battle' ? -30 : 0;
    if (mode === 'garage') camera.setViewOffset(1000, 1000 / camera.aspect, offsetX, offsetY, 1000, 1000 / camera.aspect);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    cameraInitialized = true;
  }

  const sunCenter = new THREE.Vector3();
  const lightZ = SUN_OFFSET.clone().normalize();
  const lightX = new THREE.Vector3().crossVectors(UP, lightZ).normalize();
  const lightY = new THREE.Vector3().crossVectors(lightZ, lightX).normalize();

  /** Move the sun with the car but snap the shadow camera to whole texels, so shadows do not swim. */
  /** Sky, fog, lights, clouds and sea for the time of day; returns the glare source (sun or moon). */
  /** Inside a tunnel the roof blocks the sky: less sky light, no moon or sun, a warm sodium cast, no glare. */
  const TUNNEL_LIGHT = { hemi: 0.5, key: 0.9, environment: 0.55, warm: new THREE.Color('#ffb070'), warmShare: 0.45 };

  function applyAtmosphere(atmo: Atmosphere, time: number, inTunnel = 0): { direction: THREE.Vector3; amount: number } {
    const uniforms = sky.material.uniforms;
    uniforms.uTop.value.copy(atmo.skyTop);
    uniforms.uHorizon.value.copy(atmo.skyHorizon);
    uniforms.uGlowColor.value.copy(atmo.skyGlow);
    uniforms.uGlow.value = atmo.glow;
    uniforms.uSun.value = atmo.sunDisk;
    uniforms.uMoon.value = atmo.moonDisk;
    uniforms.uStars.value = atmo.stars;
    uniforms.uTime.value = time;
    const fog = scene.fog as THREE.Fog;
    fog.color.copy(atmo.fog);
    fog.near = atmo.fogNear;
    fog.far = atmo.fogFar;
    (scene.background as THREE.Color).copy(atmo.fog);
    hemi.color.copy(atmo.hemiSky);
    hemi.groundColor.copy(atmo.hemiGround);
    hemi.intensity = atmo.hemi * (1 - TUNNEL_LIGHT.hemi * inTunnel);
    if (inTunnel > 0) hemi.color.lerp(TUNNEL_LIGHT.warm, TUNNEL_LIGHT.warmShare * inTunnel);
    sun.color.copy(atmo.key);
    sun.intensity = atmo.keyIntensity * (1 - TUNNEL_LIGHT.key * inTunnel);
    scene.environmentIntensity = atmo.environment * (1 - TUNNEL_LIGHT.environment * inTunnel);
    for (const cloud of sky.clouds.children as THREE.Sprite[]) {
      cloud.material.color.copy(atmo.cloud);
      cloud.material.opacity = atmo.cloudOpacity;
    }
    const moon = atmo.moonDisk;
    glitterDirection.copy(SKY_SUN).lerp(MOON_DIRECTION, moon).normalize();
    world.setAtmosphere(atmo, glitterDirection);
    glareDirection.copy(moon > 0.5 ? MOON_DIRECTION : SKY_SUN);
    return { direction: glareDirection, amount: atmo.glare * Math.abs(moon - 0.5) * 2 * (1 - inTunnel) };
  }

  function updateSun(pose: RoadSample): void {
    sunCenter.copy(carGroup.position).addScaledVector(pose.forward, 14);
    const texel = (SHADOW_EXTENT * 2) / SHADOW_MAP_SIZE;
    const u = sunCenter.dot(lightX);
    const v = sunCenter.dot(lightY);
    sunCenter.addScaledVector(lightX, Math.round(u / texel) * texel - u).addScaledVector(lightY, Math.round(v / texel) * texel - v);
    sun.target.position.copy(sunCenter);
    sun.position.copy(sunCenter).add(SUN_OFFSET);
    sun.target.updateMatrixWorld();
  }

  function resize(): void {
    const width = Math.max(1, container.clientWidth || window.innerWidth);
    const height = Math.max(1, container.clientHeight || window.innerHeight);
    renderer.setSize(width, height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    post?.setSize(width, height, renderer.getPixelRatio());
  }
  resize();
  try { post = createPost(renderer, scene, camera); }
  catch (error) { console.warn('Post-processing unavailable', error); post = null; }

  return {
    ready,
    thumbnails: renderThumbnails().catch(error => { console.warn('Car thumbnails unavailable', error); return {}; }),
    async setCar(id) {
      const request = ++carRequestSequence;
      currentCarId = id;
      await ready;
      if (!disposed && request === carRequestSequence && currentCarId === id) showCar(id);
    },
    setPaint(id, color) {
      if (color) paintOverride.set(id, color); else paintOverride.delete(id);
      if (id !== currentCarId) return;
      const car = CARS.find(candidate => candidate.id === id);
      for (const material of paintMaterials) material.color.set(color ?? car?.color ?? '#ffffff');
    },
    handleEvents(events) {
      for (const event of events) {
        if (event.type === 'collision') {
          const severity = event.severity ?? 1;
          // Rail hits shake harder the harder they are (Burnout-style); traffic keeps the old jolt.
          rig.addShake(event.kind === 'wall' ? 0.75 + 0.6 * Math.min(1.4, severity) : 0.7);
          pendingBursts.push({ kind: event.kind === 'wall' ? 'wall' : 'crash', amount: 34 + Math.round(severity * 30), severity });
        }
        else if (event.type === 'drift-start' || event.type === 'drift-transfer') {
          rig.addPunch(0.8);
          pendingBursts.push({ kind: 'smoke', amount: event.type === 'drift-start' ? 14 : 20 });
        }
        else if (event.type === 'shift' && event.message !== 'VAI!' && !/^[123]$/.test(event.message ?? '')) {
          // Every gear change kicks the view (NFS arcade); a perfect shift also punches the FOV. Never on the countdown.
          const down = event.message === 'FREIO MOTOR' || event.message === 'REDUÇÃO ALTA';
          const perfect = event.message === 'TROCA PERFEITA';
          rig.addShiftKick(!down, perfect);
          rig.addPunch(perfect ? 0.6 : down ? 0.12 : 0.25);
        }
      }
    },
    render(state, traffic, mode, rawDt, time, cameraMode, alpha) {
      if (disposed) return;
      let dt = clamp(rawDt, 0, 0.05);
      // The goal photo is the frame the player left: the result screen passes dt = 0, so the car, its smoke,
      // sparks and flames all stay exactly where they were.
      const cover = mode === 'result' ? coverShot : null;
      const menu = mode === 'garage' ? menuMotion(dt) : null;
      const fade = mode === 'garage' && garageView.shot === 'showroom' ? runFade : 1;
      if (Math.abs(fade - canvasFade) > 0.004) { canvasFade = fade; renderer.domElement.style.opacity = fade >= 0.996 ? '' : fade.toFixed(3); }
      const distance = menu ? menu.distance : mode === 'garage' ? garageView.distance : state.distance;
      const pose = getRoadSample(distance);
      // Garage: parked on the inland side of the centreline, facing the camera (course preview); the car select
      // run and the title battle drive along the road.
      const lateral = menu ? menu.lateral : mode === 'garage' ? -0.5 : state.lateral;
      roadPoint(pose, lateral, carGroup.position);
      carGroup.position.y += 0.045;
      // Right-positive slip turns the nose right, which is a negative rotation about +Y.
      // Body yaw relative to the road (equals the slip in the legacy model, measured on the Rapier body otherwise).
      const yaw = pose.heading + (menu ? -menu.slip : mode === 'garage' ? Math.PI + 0.15 : -state.yawOffset);
      const drive: Drive = menu
        ? { active: menu.drifting, speedKmh: menu.speed * 3.6, slip: menu.slip, drifting: menu.drifting, multiplier: menu.drifting ? 2 : 1, steering: menu.steering }
        : { active: mode === 'race', speedKmh: state.speed, slip: state.slip, drifting: state.drifting, multiplier: state.multiplier, steering: state.steering };
      carGroup.rotation.set(-Math.atan2(pose.forward.y, Math.hypot(pose.forward.x, pose.forward.z)), yaw, 0, 'YXZ');
      // Body motion from filtered accelerations instead of an artificial vibration.
      const racing = mode === 'race' || mode === 'countdown';
      if (dt > 0) {
        const accel = (state.speed - previousSpeed) / dt;
        smoothedAccel += (clamp(accel, -120, 120) - smoothedAccel) * (1 - Math.exp(-6 * dt));
      }
      previousSpeed = state.speed;
      const roll = mode === 'race' ? -state.steering * state.speed / 350 * 0.025 : 0;
      chassis.rotation.z = THREE.MathUtils.lerp(chassis.rotation.z, roll, 1 - Math.exp(-8 * dt));
      chassis.rotation.x = THREE.MathUtils.lerp(chassis.rotation.x, racing ? clamp(-smoothedAccel * 0.00045, -0.025, 0.025) : 0, 1 - Math.exp(-8 * dt));
      chassis.position.y = 0;
      updateWheels(cover ? 0 : drive.speedKmh, drive.steering, drive.drifting, dt);
      roadPoint(pose, lateral, shadow.position);
      shadow.position.y += 0.025;
      shadow.rotation.z = yaw;
      const preset = CAMERA_PRESETS[cameraMode % CAMERA_PRESETS.length];
      carGroup.visible = mode === 'garage' || mode === 'result' || !preset.mounted;
      // Menu drives keep the road clear (no parked preview traffic in the way).
      drawTraffic(traffic, menu ? -1e6 : distance, mode === 'race' ? alpha : 1);
      atmosphereNow = atmosphere.get(getDayPhase(timeOfDay, distance));
      updateEffects(state, mode, dt, pose, drive);
      // Title screen: no car at all. The model, its shadow and lamp glows hide and the beam goes dark; the lights
      // stay in the scene (at zero) so no material recompiles on the way to the next menu.
      const empty = mode === 'garage' && garageView.shot === 'scenery';
      chassis.visible = shadow.visible = !empty;
      if (empty) {
        headlight.intensity = 0;
        for (const sprite of [...tailGlows, ...headGlows, ...exhaust]) sprite.material.opacity = 0;
      }
      // Car select: no headlight orbs on the car on show (the beam still lights the road ahead).
      if (mode === 'garage' && garageView.shot === 'showroom') for (const sprite of headGlows) sprite.material.opacity = 0;
      updateRival(menu?.rival ?? null, dt);
      if (mode === 'garage' || mode === 'result') updateStaticCamera(mode, dt, time, pose);
      else {
        showroomLevel = 0;
        showroomKey.intensity = showroomRim.intensity = 0;
        if (rig.presetIndex !== cameraMode % CAMERA_PRESETS.length || lastMode === 'garage' || lastMode === 'result' || Math.abs(state.distance - previousPlayerDistance) > 50) {
          rig.setPreset(cameraMode);
          previousCarPosition = null;
        }
        // Direction of travel from the interpolated motion (falls back to the road heading at rest).
        if (previousCarPosition && dt > 0) {
          const dx = carGroup.position.x - previousCarPosition.x;
          const dz = carGroup.position.z - previousCarPosition.z;
          if (dx * dx + dz * dz > 1e-6) {
            const measured = Math.atan2(dx, dz);
            travelYaw += Math.atan2(Math.sin(measured - travelYaw), Math.cos(measured - travelYaw)) * (1 - Math.exp(-12 * dt));
          }
        } else travelYaw = pose.heading;
        previousCarPosition = (previousCarPosition ?? new THREE.Vector3()).copy(carGroup.position);
        camera.clearViewOffset();
        if (mode !== 'paused') {
          rig.update(camera, {
            position: carGroup.position, bodyYaw: yaw, travelYaw, roadYaw: pose.heading, grade: pose.forward.y,
            speedKmh: state.speed, accel: smoothedAccel / 3.6, slip: state.slip, steering: state.steering, drifting: state.drifting, driftTime: state.driftTime,
          }, dt);
        }
        cameraInitialized = true;
      }
      updateSun(pose);
      sky.sky.position.copy(camera.position);
      sky.clouds.position.set(camera.position.x, 0, camera.position.z);
      const glare = applyAtmosphere(atmosphereNow, time, mode === 'garage' ? 0 : tunnelAt(distance));
      world.update(distance, time);
      // Sun flare and car glints by day: full with the sun disc, gone at night.
      // No flare over the car select stage (it would wash out the car on the turntable).
      const day = atmosphereNow.sunDisk * (1 - atmosphereNow.moonDisk) * (mode === 'garage' && garageView.shot === 'showroom' ? 0 : 1);
      const overlayFlare = !!post && quality === 'high';
      renderer.getDrawingBufferSize(drawingSize);
      sunFlare.update({
        sunDirection: SKY_SUN, day, camera, car: carGroup, mainScene: scene, inOverlay: overlayFlare,
        visibility: overlayFlare ? post!.sunVisibility : 1, pixelHeight: drawingSize.y,
      });
      if (post && quality === 'high') {
        post.render({
          speedKmh: mode === 'race' ? state.speed : 0, sunDirection: glare.direction,
          // Dynamic fisheye: full on the chase cameras, gentler from the bumper (the road fills the frame there).
          fisheye: preset.mounted ? 0.55 : 1,
          glare: glare.amount * (mode === 'garage' && garageView.shot === 'showroom' ? 0.35 : 1), glareColor: atmosphereNow.glareColor,
          // On the car select stage only the HDR lamps bloom, never the lit paint.
          bloomStrength: atmosphereNow.bloomStrength,
          bloomThreshold: mode === 'garage' && garageView.shot === 'showroom' ? Math.max(2.4, atmosphereNow.bloomThreshold) : atmosphereNow.bloomThreshold,
        });
        if (day > 0.01) {
          // The flare overlay goes on top of the finished frame (additive, no depth).
          const autoClear = renderer.autoClear;
          renderer.autoClear = false;
          renderer.clearDepth();
          renderer.render(sunFlare.overlay, camera);
          renderer.autoClear = autoClear;
        }
      }
      else renderer.render(scene, camera);
      if (warmTasks.length && mode === 'garage' && performance.now() > warmHoldUntil) {
        // A few milliseconds of warm-up per frame (at least one step).
        const start = performance.now();
        do warmTasks.shift()!(); while (warmTasks.length && performance.now() - start < WARM_BUDGET_MS);
      }
      previousPlayerDistance = state.distance;
      if (mode !== lastMode && (mode === 'countdown' || mode === 'race')) { warmTasks.length = 0; releaseHiRes(new Set([currentCarId])); }
      lastMode = mode;
      if (pendingCapture) {
        // Read the frame just drawn, in the same task (the drawing buffer is not preserved past it).
        const resolve = pendingCapture;
        pendingCapture = null;
        let url = '';
        try { url = renderer.domElement.toDataURL('image/jpeg', 0.92); } catch { /* lost context */ }
        resolve(url);
      }
    },
    setQuality(value) {
      quality = value;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, value === 'high' ? 1.5 : 1));
      renderer.shadowMap.enabled = value === 'high';
      world.setQuality(value);
      effects.setQuality(value);
      impact.setQuality(value);
      rivalEffects?.setQuality(value);
      resize();
    },
    setCinematic(enabled) { rig.setCinematic(enabled); },
    setTimeOfDay(time) { timeOfDay = time; },
    setHeadlights(on) { headlightsOn = on; },
    setTwoWay(twoWay) { twoWayRoad = twoWay; world.setTwoWay(twoWay); },
    setCircuit() {
      if (world.circuit === CIRCUIT.id) return circuitBuild;
      // The toon cache and the render lists would otherwise keep the old circuit's materials and objects alive.
      forgetToon(toonCache, collectResources(world.root).materials);
      world.dispose();
      renderer.renderLists.dispose();
      world = createWorld(scene);
      world.setQuality(quality);
      world.setTwoWay(twoWayRoad);
      const built = world;
      circuitBuild = built.ready.then(() => {
        if (disposed || built !== world) return;
        toonify(built.root, toonCache, { highlight: highlightFor });
      });
      // Convert what exists now too (the GLB props arrive with `ready`).
      toonify(built.root, toonCache, { highlight: highlightFor });
      cameraInitialized = false;
      return circuitBuild;
    },
    setGarageView(view) {
      if (view.shot !== garageView.shot || (view.distance ?? 170) !== garageView.distance) cameraInitialized = false;
      if (view.shot === 'showroom' && garageView.shot !== 'showroom') runCar = '';
      garageView = { shot: view.shot, distance: view.distance ?? 170 };
    },
    setCover(seed) {
      coverShot = seed === null ? null : coverShotFor(seed);
      cameraInitialized = false;
    },
    capturePhoto() {
      return new Promise<string>(resolve => { pendingCapture?.(''); pendingCapture = resolve; });
    },
    rearTyreOnScreen(side) {
      if (!carGroup.visible) return null;
      // wheelPoints: rear left, rear right, front left, front right (on the ground). The word bursts out of the
      // tyre itself: its hub height (~0.3 m), just outside the body on that side.
      const wheel = wheelPoints[side >= 0 ? 1 : 0];
      tyrePoint.copy(wheel).addScaledVector(effectRight, (side >= 0 ? 1 : -1) * 0.3);
      tyrePoint.y = wheel.y + 0.16;
      tyrePoint.project(camera);
      if (tyrePoint.z > 1 || Math.abs(tyrePoint.x) > 1.2 || Math.abs(tyrePoint.y) > 1.2) return null;
      return { x: (tyrePoint.x + 1) / 2, y: (1 - tyrePoint.y) / 2 };
    },
    setDriverInput(throttle, brake) { throttleInput = throttle; brakeInput = brake; },
    setStyleRank(rank) { styleRank = rank; },
    resize,
    resetView,
    getStats() {
      return {
        calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, programs: renderer.info.programs?.length ?? 0,
        // GPU objects alive and the hi-res car models held (checks that unloading frees them).
        memory: { geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures, hiResCars: templates.size, toonMaterials: toonCache.size },
        effects: { ...effects.stats(), marks: skidMarks.laid },
        impact: impact.stats(),
      };
    },
    dispose() {
      disposed = true;
      world.dispose();
      impact.dispose();
      skidMarks.dispose();
      draco.dispose();
      const geometries = new Set<THREE.BufferGeometry>();
      const materials = new Set<THREE.Material>();
      const textures = new Set<THREE.Texture>();
      scene.traverse(object => {
        if (object instanceof THREE.Mesh) {
          geometries.add(object.geometry);
          for (const material of Array.isArray(object.material) ? object.material : [object.material]) materials.add(material);
        } else if (object instanceof THREE.Sprite) materials.add(object.material);
      });
      materials.forEach(material => {
        for (const value of Object.values(material)) if (value instanceof THREE.Texture) textures.add(value);
        material.dispose();
      });
      geometries.forEach(geometry => geometry.dispose());
      textures.forEach(texture => texture.dispose());
      environment.dispose();
      glowTexture.dispose();
      lightTrails.dispose();
      trafficLightGeometry.dispose();
      (trafficLights.material as THREE.Material).dispose();
      post?.dispose();
      warmTarget.dispose();
      (warmScene.overrideMaterial as THREE.Material).dispose();
      warmSun.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
