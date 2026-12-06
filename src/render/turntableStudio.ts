/**
 * The car select's turntable garage (R311): the chosen car turns slowly on a lit platform in a closed studio,
 * like a showroom bay, instead of driving down the circuit's straight.
 *
 * Everything here is unlit or self-coloured (MeshBasicMaterial, no fog), so the look does not depend on the
 * circuit's hour or sky: a polished concrete floor with a pool of light under the platform, a round wall of dark
 * panels with tall light strips and a red band at waist height, a ring light overhead and the platform itself
 * (brushed metal with tread rings, a teal LED edge and a red floor ring). The platform's top turns with the car.
 *
 * The renderer hides the world, the sky and the petals while the studio is on (see renderer.ts, `turntable`).
 */
import * as THREE from 'three';

export interface TurntableStudio {
  readonly group: THREE.Group;
  /** Put the studio on the road point under the car (y = road surface), facing `heading`; the top turns by `spin`. */
  update(centre: THREE.Vector3, heading: number, spin: number): void;
  dispose(): void;
}

/** Platform radius (m): the longest car (~5.2 m) turns inside it with room to spare. */
export const TURNTABLE_RADIUS = 3.4;
/** Height of the platform above the studio floor (m); its top sits just under the tyres. */
const PLATFORM = 0.12;
/** Top of the platform relative to the road surface under the car (the car rides 0.045 above it). */
const TOP = 0.012;

function canvasTexture(width: number, height: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d')!);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** Polished concrete: a pool of light under the platform fading to the dark edges, with faint tile joints. */
function floorTexture(): THREE.CanvasTexture {
  return canvasTexture(1024, 1024, g => {
    const pool = g.createRadialGradient(512, 512, 40, 512, 512, 512);
    pool.addColorStop(0, '#6b7178');
    pool.addColorStop(0.16, '#4c5157');
    pool.addColorStop(0.45, '#26292e');
    pool.addColorStop(1, '#0b0c0e');
    g.fillStyle = pool;
    g.fillRect(0, 0, 1024, 1024);
    // Tile joints every ~2 m (the disc is 60 m across: 1024 px / 30 tiles).
    g.strokeStyle = 'rgba(0, 0, 0, 0.28)';
    g.lineWidth = 1.2;
    for (let x = 0; x <= 1024; x += 1024 / 30) {
      g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 1024); g.stroke();
      g.beginPath(); g.moveTo(0, x); g.lineTo(1024, x); g.stroke();
    }
    // A soft sheen ring where the overhead ring light reflects in the polish.
    g.strokeStyle = 'rgba(210, 225, 235, 0.08)';
    g.lineWidth = 10;
    g.beginPath(); g.arc(512, 512, 72, 0, Math.PI * 2); g.stroke();
  });
}

/** The platform's top: brushed metal with tread rings, radial joints and an inner red ring. */
function topTexture(): THREE.CanvasTexture {
  return canvasTexture(1024, 1024, g => {
    const metal = g.createRadialGradient(512, 512, 0, 512, 512, 512);
    metal.addColorStop(0, '#5a5f66');
    metal.addColorStop(0.7, '#3d4147');
    metal.addColorStop(1, '#2b2e33');
    g.fillStyle = metal;
    g.fillRect(0, 0, 1024, 1024);
    // Fine brushed rings.
    for (let r = 20; r < 512; r += 3) {
      g.strokeStyle = `rgba(255, 255, 255, ${0.012 + 0.018 * ((r * 7919) % 5) / 5})`;
      g.lineWidth = 1;
      g.beginPath(); g.arc(512, 512, r, 0, Math.PI * 2); g.stroke();
    }
    // Tread rings (raised grip strips) and radial joints between the platform's plates.
    g.strokeStyle = 'rgba(0, 0, 0, 0.45)';
    g.lineWidth = 5;
    for (const r of [170, 300, 420]) { g.beginPath(); g.arc(512, 512, r, 0, Math.PI * 2); g.stroke(); }
    g.lineWidth = 3;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      g.beginPath();
      g.moveTo(512 + Math.cos(a) * 170, 512 + Math.sin(a) * 170);
      g.lineTo(512 + Math.cos(a) * 506, 512 + Math.sin(a) * 506);
      g.stroke();
    }
    // Inner red ring and a white index mark so the turn reads even under a dark car.
    g.strokeStyle = '#c4001c';
    g.lineWidth = 9;
    g.beginPath(); g.arc(512, 512, 470, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#e9edf0';
    g.fillRect(500, 18, 24, 52);
  });
}

/** One bay of the round wall (repeated around): dark panels, tall light strips, a red band and a teal line. */
function wallTexture(): THREE.CanvasTexture {
  const texture = canvasTexture(512, 512, g => {
    const shade = g.createLinearGradient(0, 0, 0, 512);
    shade.addColorStop(0, '#060709');
    shade.addColorStop(0.45, '#15181d');
    shade.addColorStop(0.86, '#24282e');
    shade.addColorStop(1, '#1a1d22');
    g.fillStyle = shade;
    g.fillRect(0, 0, 512, 512);
    // Panel joints.
    g.fillStyle = 'rgba(0, 0, 0, 0.5)';
    g.fillRect(0, 0, 3, 512);
    g.fillRect(255, 0, 2, 512);
    // Tall light strips with a soft halo (the wall is 10 m tall: the strips run from ~2.4 m to ~7 m).
    for (const x of [128, 384]) {
      const halo = g.createLinearGradient(x - 40, 0, x + 40, 0);
      halo.addColorStop(0, 'rgba(200, 220, 235, 0)');
      halo.addColorStop(0.5, 'rgba(200, 220, 235, 0.22)');
      halo.addColorStop(1, 'rgba(200, 220, 235, 0)');
      g.fillStyle = halo;
      g.fillRect(x - 40, 140, 80, 260);
      g.fillStyle = '#eef3f6';
      g.fillRect(x - 7, 152, 14, 236);
    }
    // Red band at waist height and a thin teal line over it.
    g.fillStyle = '#b3001a';
    g.fillRect(0, 438, 512, 14);
    g.fillStyle = '#2fd3c6';
    g.fillRect(0, 430, 512, 3);
  });
  texture.wrapS = THREE.RepeatWrapping;
  texture.repeat.set(8, 1);
  return texture;
}

export function createTurntableStudio(): TurntableStudio {
  const group = new THREE.Group();
  group.name = 'turntable-studio';
  group.visible = false;
  const textures = [floorTexture(), topTexture(), wallTexture()];
  const [floorMap, topMap, wallMap] = textures;
  const basic = (options: THREE.MeshBasicMaterialParameters) => new THREE.MeshBasicMaterial({ fog: false, ...options });
  const materials: THREE.Material[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  const add = (geometry: THREE.BufferGeometry, material: THREE.Material, name: string, parent: THREE.Object3D = group) => {
    geometry.name = `turntable-${name}`;
    geometries.push(geometry);
    materials.push(material);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = `turntable-${name}`;
    parent.add(mesh);
    return mesh;
  };
  const floorY = TOP - PLATFORM;

  const floor = add(new THREE.CircleGeometry(30, 72), basic({ map: floorMap }), 'floor');
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = floorY;

  const wall = add(new THREE.CylinderGeometry(15, 15, 10, 96, 1, true), basic({ map: wallMap, side: THREE.BackSide }), 'wall');
  wall.position.y = floorY + 5;

  const ceiling = add(new THREE.CircleGeometry(15.2, 72), basic({ color: '#06070a' }), 'ceiling');
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = floorY + 10;

  // Overhead ring light: bright enough to bloom (HDR colour above the car select's bloom threshold).
  const ringLight = add(new THREE.TorusGeometry(4.2, 0.07, 8, 120), basic({ color: new THREE.Color(2.7, 2.75, 2.8) }), 'ring-light');
  ringLight.rotation.x = Math.PI / 2;
  ringLight.position.y = floorY + 6.6;

  // The platform: a dark metal drum, its turning top, the teal LED edge and the red ring on the floor around it.
  const drum = add(
    new THREE.CylinderGeometry(TURNTABLE_RADIUS + 0.02, TURNTABLE_RADIUS + 0.08, PLATFORM, 120, 1, true),
    new THREE.MeshStandardMaterial({ color: '#202327', metalness: 0.75, roughness: 0.35, fog: false }),
    'drum',
  );
  drum.position.y = floorY + PLATFORM / 2;
  const turning = new THREE.Group();
  turning.name = 'turntable-top';
  group.add(turning);
  const top = add(new THREE.CircleGeometry(TURNTABLE_RADIUS - 0.06, 120), basic({ map: topMap }), 'plate', turning);
  top.rotation.x = -Math.PI / 2;
  top.position.y = TOP;
  const led = add(new THREE.RingGeometry(TURNTABLE_RADIUS - 0.06, TURNTABLE_RADIUS + 0.02, 160), basic({ color: new THREE.Color(1.5, 2.6, 2.7) }), 'led');
  led.rotation.x = -Math.PI / 2;
  led.position.y = TOP + 0.001;
  const floorRing = add(new THREE.RingGeometry(TURNTABLE_RADIUS + 0.3, TURNTABLE_RADIUS + 0.38, 160), basic({ color: new THREE.Color(2.2, 0.2, 0.3) }), 'floor-ring');
  floorRing.rotation.x = -Math.PI / 2;
  floorRing.position.y = floorY + 0.004;

  return {
    group,
    update(centre, heading, spin) {
      group.position.copy(centre);
      group.rotation.set(0, heading, 0);
      turning.rotation.y = spin;
    },
    dispose() {
      group.removeFromParent();
      for (const geometry of geometries) geometry.dispose();
      for (const material of materials) material.dispose();
      for (const texture of textures) texture.dispose();
    },
  };
}
