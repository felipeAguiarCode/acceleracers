/**
 * The RIVAL SELECT's parking bay (R332): the rival's car parked, still, in a minimalist underground car park at night,
 * seen low from its front 3/4 like a magazine shot of a street car: a dark wet concrete floor with the bay's painted
 * lines, a dark back wall veiled in haze with a big dotted light sign (a parking "P" and the level, original artwork)
 * glowing in the rival's colour and its smear on the wet floor, a low ceiling with rows of tube lights and two
 * pillars. Everything is unlit or self-coloured (MeshBasicMaterial, no fog), so it does not depend on the circuit's
 * hour or sky; the renderer hides the world, the sky and the petals while it is on (renderer.ts, `parked`).
 *
 * Local frame: the origin on the floor under the car's centre, +Z the car's nose, +X the car's left. The camera stands
 * at the car's front-left (PARKING_VIEW), so the nose points to the screen's left and the wall faces the lens.
 */
import * as THREE from 'three';

/** Where the lens stands, as shares of its range: ahead of the nose and out to the car's left (renderer.ts). */
export const PARKING_VIEW = { ahead: 0.74, side: 0.6 };

export interface ParkingStudio {
  readonly group: THREE.Group;
  /** Stand the bay on the floor point under the car (y = floor), the car's nose along `heading`. */
  update(centre: THREE.Vector3, heading: number): void;
  /** The sign's colour (the rival's accent); greys and whites light it red, like a neon tube. */
  setAccent(color: string): void;
  dispose(): void;
}

/** Distance (m) from the car to the back wall, along the lens's line of sight. */
const WALL = 12;
/** Ceiling height (m). */
const CEILING = 4.8;
/** The sign's centre on the wall, across from the point behind the car (m, + toward the screen's right): it stands
 *  behind the car and a little to the left, over its nose, like the light sign over the car in a parking-lot photo. */
const SIGN_X = -1.6;

function canvasTexture(width: number, height: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d')!);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** A small fixed hash (no Math.random: the bay looks the same every time). */
const hash = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

/** Wet concrete: near black, a soft pool of light round the car, damp patches with a faint sheen, fine grit. */
function floorTexture(): THREE.CanvasTexture {
  return canvasTexture(1024, 1024, g => {
    g.fillStyle = '#0a0b0d';
    g.fillRect(0, 0, 1024, 1024);
    const pool = g.createRadialGradient(512, 512, 10, 512, 512, 330);
    pool.addColorStop(0, 'rgba(120, 128, 138, 0.55)');
    pool.addColorStop(0.35, 'rgba(70, 76, 84, 0.35)');
    pool.addColorStop(1, 'rgba(0, 0, 0, 0)');
    g.fillStyle = pool;
    g.fillRect(0, 0, 1024, 1024);
    // Damp patches: darker blots with a lighter rim where the light catches the water's edge.
    for (let i = 0; i < 26; i++) {
      const x = hash(i) * 1024, y = hash(i + 50) * 1024, r = 30 + hash(i + 90) * 90;
      const blot = g.createRadialGradient(x, y, r * 0.2, x, y, r);
      blot.addColorStop(0, 'rgba(0, 0, 0, 0.35)');
      blot.addColorStop(0.8, 'rgba(0, 0, 0, 0.12)');
      blot.addColorStop(0.95, 'rgba(150, 160, 175, 0.07)');
      blot.addColorStop(1, 'rgba(0, 0, 0, 0)');
      g.fillStyle = blot;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // Grit.
    const grit = g.getImageData(0, 0, 1024, 1024);
    for (let i = 0; i < grit.data.length; i += 4) {
      const n = (hash(i * 0.37) - 0.5) * 14;
      grit.data[i] += n; grit.data[i + 1] += n; grit.data[i + 2] += n;
    }
    g.putImageData(grit, 0, 0);
  });
}

/**
 * The bay's paint, on a transparent 12 × 8 m sheet: the side lines of this bay and the two next to it, the line across
 * their backs and a worn bay number at the open end of each neighbour.
 */
function linesTexture(): THREE.CanvasTexture {
  const scale = 80; // px per metre
  return canvasTexture(12 * scale, 8 * scale, g => {
    // Laid flat, the sheet's right is +X (the car's left) and its foot is +Z (the nose, toward the lens).
    const x = (metres: number) => (6 + metres) * scale;
    const z = (metres: number) => (4 + metres) * scale;
    g.fillStyle = 'rgba(236, 238, 232, 0.82)';
    for (const across of [-4.35, -1.45, 1.45, 4.35]) g.fillRect(x(across) - 0.06 * scale, z(-2.9), 0.12 * scale, 5.8 * scale);
    g.fillRect(x(-5.6), z(-2.9) - 0.06 * scale, 11.2 * scale, 0.12 * scale);
    // Wear: the paint scuffed through in flecks.
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 900; i++) {
      g.fillStyle = `rgba(0, 0, 0, ${0.3 + hash(i + 7) * 0.6})`;
      g.fillRect(hash(i) * 12 * scale, hash(i + 400) * 8 * scale, 2 + hash(i + 3) * 5, 2 + hash(i + 5) * 5);
    }
    g.globalCompositeOperation = 'source-over';
    g.font = `900 ${0.62 * scale}px "Saira", "Arial Black", sans-serif`;
    g.textAlign = 'center';
    g.fillStyle = 'rgba(236, 238, 232, 0.5)';
    for (const [across, label] of [[2.9, '06'], [-2.9, '08']] as const) {
      g.save();
      g.translate(x(across), z(2.3));
      g.fillText(label, 0, 0);
      g.restore();
    }
  });
}

/** The back wall: dark concrete panels, a lighter band low down where the haze catches the light, a teal stripe. */
function wallTexture(): THREE.CanvasTexture {
  const texture = canvasTexture(1024, 512, g => {
    const shade = g.createLinearGradient(0, 0, 0, 512);
    shade.addColorStop(0, '#040506');
    shade.addColorStop(0.55, '#0e1013');
    shade.addColorStop(0.86, '#1a1d22');
    shade.addColorStop(1, '#121418');
    g.fillStyle = shade;
    g.fillRect(0, 0, 1024, 512);
    g.fillStyle = 'rgba(0, 0, 0, 0.55)';
    for (let x = 0; x <= 1024; x += 128) g.fillRect(x, 0, 3, 512);
    g.fillRect(0, 300, 1024, 2);
    g.fillStyle = 'rgba(47, 211, 198, 0.55)';
    g.fillRect(0, 452, 1024, 5);
  });
  texture.wrapS = THREE.RepeatWrapping;
  texture.repeat.set(2, 1);
  return texture;
}

/**
 * The sign: a big parking P in a rounded frame and the level beside it, drawn as a grid of light dots (like a dotted
 * LED board seen through haze), white on transparent: the material's colour tints it.
 */
function signTexture(): THREE.CanvasTexture {
  const width = 1024, height = 512;
  const mask = document.createElement('canvas');
  mask.width = width;
  mask.height = height;
  const m = mask.getContext('2d')!;
  m.fillStyle = '#fff';
  m.strokeStyle = '#fff';
  m.lineWidth = 34;
  m.beginPath();
  m.roundRect(60, 60, 392, 392, 70);
  m.stroke();
  m.font = '900 330px "Saira", "Arial Black", sans-serif';
  m.textAlign = 'center';
  m.textBaseline = 'middle';
  m.fillText('P', 256, 270);
  m.font = '900 250px "Saira", "Arial Black", sans-serif';
  m.fillText('B2', 760, 270);
  const shape = m.getImageData(0, 0, width, height).data;
  return canvasTexture(width, height, g => {
    const step = 12;
    for (let y = step / 2; y < height; y += step) {
      for (let x = step / 2; x < width; x += step) {
        const alpha = shape[(Math.floor(y) * width + Math.floor(x)) * 4 + 3] / 255;
        if (alpha < 0.3) continue;
        g.fillStyle = `rgba(255, 255, 255, ${0.55 + 0.45 * alpha})`;
        g.beginPath();
        g.arc(x, y, step * 0.36, 0, Math.PI * 2);
        g.fill();
      }
    }
  });
}

/** A soft round glow (the sign's halo and the haze). */
function glowTexture(): THREE.CanvasTexture {
  return canvasTexture(256, 256, g => {
    const glow = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    glow.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
    glow.addColorStop(0.4, 'rgba(255, 255, 255, 0.35)');
    glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
    g.fillStyle = glow;
    g.fillRect(0, 0, 256, 256);
  });
}

/** The sign's smear on the wet floor: bright at the wall, streaking toward the lens and fading, in broken bands. */
function smearTexture(): THREE.CanvasTexture {
  return canvasTexture(256, 512, g => {
    for (let x = 0; x < 256; x += 2) {
      const band = 0.35 + 0.65 * hash(x * 0.21);
      const fade = g.createLinearGradient(0, 0, 0, 512);
      fade.addColorStop(0, `rgba(255, 255, 255, ${0.75 * band})`);
      fade.addColorStop(0.35, `rgba(255, 255, 255, ${0.3 * band})`);
      fade.addColorStop(1, 'rgba(255, 255, 255, 0)');
      g.fillStyle = fade;
      const edge = Math.sin((x / 256) * Math.PI);
      g.globalAlpha = edge;
      g.fillRect(x, 0, 2, 512);
    }
    g.globalAlpha = 1;
  });
}

/** Haze over the floor in front of the wall: clear at the top, a pale veil low down. */
function hazeTexture(): THREE.CanvasTexture {
  return canvasTexture(64, 256, g => {
    const veil = g.createLinearGradient(0, 0, 0, 256);
    veil.addColorStop(0, 'rgba(255, 255, 255, 0)');
    veil.addColorStop(0.55, 'rgba(255, 255, 255, 0.35)');
    veil.addColorStop(0.85, 'rgba(255, 255, 255, 0.6)');
    veil.addColorStop(1, 'rgba(255, 255, 255, 0.2)');
    g.fillStyle = veil;
    g.fillRect(0, 0, 64, 256);
  });
}

/** Concrete pillar faces with black-and-yellow hazard stripes at the foot. */
function pillarTexture(): THREE.CanvasTexture {
  return canvasTexture(128, 512, g => {
    const shade = g.createLinearGradient(0, 0, 0, 512);
    shade.addColorStop(0, '#08090b');
    shade.addColorStop(1, '#22262b');
    g.fillStyle = shade;
    g.fillRect(0, 0, 128, 512);
    g.save();
    g.beginPath();
    g.rect(0, 440, 128, 72);
    g.clip();
    g.fillStyle = '#e0b400';
    g.fillRect(0, 440, 128, 72);
    g.fillStyle = '#111';
    for (let i = -4; i < 8; i++) { g.beginPath(); g.moveTo(i * 36, 512); g.lineTo(i * 36 + 18, 512); g.lineTo(i * 36 + 90, 440); g.lineTo(i * 36 + 72, 440); g.fill(); }
    g.restore();
  });
}

export function createParkingStudio(): ParkingStudio {
  const group = new THREE.Group();
  group.name = 'parking-studio';
  group.visible = false;
  const textures = [floorTexture(), linesTexture(), wallTexture(), signTexture(), glowTexture(), smearTexture(), hazeTexture(), pillarTexture()];
  const [floorMap, linesMap, wallMap, signMap, glowMap, smearMap, hazeMap, pillarMap] = textures;
  const materials: THREE.Material[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  const basic = (options: THREE.MeshBasicMaterialParameters) => new THREE.MeshBasicMaterial({ fog: false, ...options });
  const glowing = (options: THREE.MeshBasicMaterialParameters) => basic({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, ...options });
  const add = (geometry: THREE.BufferGeometry, material: THREE.Material, name: string, parent: THREE.Object3D = group) => {
    geometry.name = `parking-${name}`;
    geometries.push(geometry);
    materials.push(material);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = `parking-${name}`;
    mesh.renderOrder = 1;
    parent.add(mesh);
    return mesh;
  };

  const floor = add(new THREE.PlaneGeometry(64, 64), basic({ map: floorMap }), 'floor');
  floor.rotation.x = -Math.PI / 2;
  const lines = add(new THREE.PlaneGeometry(12, 8), basic({ map: linesMap, transparent: true, depthWrite: false }), 'lines');
  lines.rotation.x = -Math.PI / 2;
  lines.position.y = 0.003;

  // The back wall faces the lens, WALL metres behind the car along its line of sight; the sign and its glow hang on
  // it behind the car (SIGN_X), and the haze stands in front of it.
  const back = new THREE.Group();
  back.name = 'parking-back';
  const sight = Math.hypot(PARKING_VIEW.ahead, PARKING_VIEW.side);
  back.position.set(-PARKING_VIEW.side / sight * WALL, 0, -PARKING_VIEW.ahead / sight * WALL);
  back.rotation.y = Math.atan2(PARKING_VIEW.side, PARKING_VIEW.ahead);
  group.add(back);
  const wall = add(new THREE.PlaneGeometry(56, CEILING + 0.2), basic({ map: wallMap }), 'wall', back);
  wall.position.y = CEILING / 2;
  const signMaterial = glowing({ map: signMap, color: new THREE.Color(2.2, 0.25, 0.32) });
  const sign = add(new THREE.PlaneGeometry(8, 4), signMaterial, 'sign', back);
  sign.position.set(SIGN_X, 2.75, 0.06);
  const haloMaterial = glowing({ map: glowMap, color: new THREE.Color(0.55, 0.06, 0.08), opacity: 0.9 });
  const halo = add(new THREE.PlaneGeometry(17, 9), haloMaterial, 'halo', back);
  halo.position.set(SIGN_X, 2.7, 0.04);
  const smearMaterial = glowing({ map: smearMap, color: new THREE.Color(0.75, 0.08, 0.11) });
  const smear = add(new THREE.PlaneGeometry(8, 14), smearMaterial, 'smear', back);
  smear.rotation.x = -Math.PI / 2;
  smear.position.set(SIGN_X, 0.006, 7);
  const haze = add(new THREE.PlaneGeometry(60, 5.5), glowing({ map: hazeMap, color: new THREE.Color(0.09, 0.1, 0.12) }), 'haze', back);
  haze.position.set(0, 2.2, 4.5);

  // The low ceiling and three rows of tube lights running from the wall toward the lens (bright enough to bloom).
  // Tubes and pillars are placed in the wall's frame: +X the screen's right, +Z toward the lens, the car at z = WALL.
  const ceiling = add(new THREE.PlaneGeometry(64, 64), basic({ color: '#040506' }), 'ceiling');
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = CEILING;
  const tubeShape = new THREE.BoxGeometry(0.14, 0.06, 1.6);
  const tubeParts: THREE.BufferGeometry[] = [];
  for (const across of [-6, 0, 6]) {
    for (let along = 1.5; along <= WALL + 6; along += 3.4) {
      const part = tubeShape.clone();
      part.translate(across, CEILING - 0.05, along);
      tubeParts.push(part);
    }
  }
  add(mergeBoxes(tubeParts), basic({ color: new THREE.Color(2.4, 2.5, 2.6) }), 'tubes', back);
  tubeShape.dispose();
  for (const part of tubeParts) part.dispose();

  // Two pillars framing the shot: one just to the screen's right of the car, 5 m behind it, one far left.
  const pillarShape = new THREE.BoxGeometry(0.8, CEILING, 0.8);
  const pillarParts: THREE.BufferGeometry[] = [];
  for (const [x, z] of [[3.2, WALL - 5], [-12, WALL - 3]] as const) {
    const part = pillarShape.clone();
    part.translate(x, CEILING / 2, z);
    pillarParts.push(part);
  }
  add(mergeBoxes(pillarParts), basic({ map: pillarMap }), 'pillars', back);
  pillarShape.dispose();
  for (const part of pillarParts) part.dispose();

  const tint = new THREE.Color();
  const hsl = { h: 0, s: 0, l: 0 };
  return {
    group,
    update(centre, heading) {
      group.position.copy(centre);
      group.rotation.set(0, heading, 0);
    },
    setAccent(color) {
      tint.set(color);
      tint.getHSL(hsl);
      // A grey or white rival lights the sign the red of a neon tube; a colour keeps its hue, made vivid.
      if (hsl.s < 0.25) tint.setHSL(0.99, 0.95, 0.55);
      else tint.setHSL(hsl.h, Math.max(0.75, hsl.s), 0.55);
      signMaterial.color.copy(tint).multiplyScalar(2.3);
      haloMaterial.color.copy(tint).multiplyScalar(0.28);
      smearMaterial.color.copy(tint).multiplyScalar(1);
    },
    dispose() {
      group.removeFromParent();
      for (const geometry of geometries) geometry.dispose();
      for (const material of materials) material.dispose();
      for (const texture of textures) texture.dispose();
    },
  };
}

/** Several boxes in one geometry (one draw call): positions, normals and uvs appended, indices offset. */
function mergeBoxes(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const positions: number[] = [], normals: number[] = [], uvs: number[] = [], indices: number[] = [];
  for (const part of parts) {
    const offset = positions.length / 3;
    positions.push(...(part.getAttribute('position').array as Float32Array));
    normals.push(...(part.getAttribute('normal').array as Float32Array));
    uvs.push(...(part.getAttribute('uv').array as Float32Array));
    for (const index of part.getIndex()!.array as Uint16Array) indices.push(index + offset);
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  merged.setIndex(indices);
  return merged;
}
