/**
 * Procedural smoke atlas for the cel-shaded tyre smoke: a 4×2 grid of puff shapes generated once at start-up.
 * Each texel stores a normal (RG), a density (B) and coverage (A), so the shader can light every puff from the
 * sun in two or three flat tones with an ink rim, whatever its rotation.
 *
 * Shapes: cauliflower billows (overlapping spheres, cumulus-like), dense balls, and stretched wisps — eroded
 * with value noise so no two puffs share a silhouette.
 */
import * as THREE from 'three';

export const SMOKE_ATLAS = { columns: 4, rows: 2, cell: 128 };
/** Variants by kind: 0–3 billows, 4–5 dense balls, 6–7 wisps. */
export const SMOKE_VARIANTS = { billow: [0, 1, 2, 3], ball: [4, 5], wisp: [6, 7] } as const;

function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Tileable-enough value noise with smooth interpolation (one octave). */
function makeNoise(random: () => number, size = 32): (x: number, y: number) => number {
  const grid = Float32Array.from({ length: size * size }, () => random());
  const at = (x: number, y: number) => grid[((y % size + size) % size) * size + ((x % size + size) % size)];
  return (x, y) => {
    const x0 = Math.floor(x), y0 = Math.floor(y);
    const fx = x - x0, fy = y - y0;
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const a = at(x0, y0), b = at(x0 + 1, y0), c = at(x0, y0 + 1), d = at(x0 + 1, y0 + 1);
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  };
}

interface Blob { x: number; y: number; r: number; sx: number }

function blobsFor(variant: number, random: () => number): Blob[] {
  const blobs: Blob[] = [];
  if (variant <= 3) {
    // Billow: a big core sphere plus a ring of smaller lobes (cumulus / cauliflower).
    blobs.push({ x: 0, y: 0.03, r: 0.25 + random() * 0.05, sx: 1 });
    const lobes = 6 + Math.floor(random() * 4);
    for (let i = 0; i < lobes; i++) {
      const angle = (i / lobes) * Math.PI * 2 + random() * 0.6;
      const distance = 0.17 + random() * 0.1;
      blobs.push({ x: Math.cos(angle) * distance, y: Math.sin(angle) * distance * 0.9, r: 0.1 + random() * 0.08, sx: 1 });
    }
  } else if (variant <= 5) {
    // Dense ball: one sphere with a few bumps.
    blobs.push({ x: 0, y: 0, r: 0.32, sx: 1 });
    for (let i = 0; i < 4; i++) {
      const angle = random() * Math.PI * 2;
      blobs.push({ x: Math.cos(angle) * 0.2, y: Math.sin(angle) * 0.2, r: 0.1 + random() * 0.05, sx: 1 });
    }
  } else {
    // Wisp: a chain of stretched lobes.
    const count = 5;
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1) - 0.5;
      blobs.push({ x: t * 0.62, y: Math.sin(t * 5 + random() * 2) * 0.07, r: 0.09 + random() * 0.05 + (0.5 - Math.abs(t)) * 0.06, sx: 1.6 });
    }
  }
  return blobs;
}

export function createSmokeAtlas(): THREE.DataTexture {
  const { columns, rows, cell } = SMOKE_ATLAS;
  const width = columns * cell;
  const height = rows * cell;
  const data = new Uint8Array(width * height * 4);
  const heightField = new Float32Array(cell * cell);
  for (let variant = 0; variant < columns * rows; variant++) {
    const random = mulberry(0x51ab + variant * 977);
    const noise = makeNoise(random);
    const blobs = blobsFor(variant, random);
    const offsetX = (variant % columns) * cell;
    const offsetY = Math.floor(variant / columns) * cell;
    // Height: the highest sphere cap over each texel, eroded by two octaves of noise at the edges.
    for (let y = 0; y < cell; y++) {
      for (let x = 0; x < cell; x++) {
        const u = (x + 0.5) / cell - 0.5;
        const v = (y + 0.5) / cell - 0.5;
        let h = 0;
        for (const blob of blobs) {
          const dx = (u - blob.x) / blob.sx;
          const dy = v - blob.y;
          const inside = blob.r * blob.r - dx * dx - dy * dy;
          if (inside > 0) h = Math.max(h, Math.sqrt(inside));
        }
        const n = noise(u * 9 + 3, v * 9 + 7) * 0.65 + noise(u * 23 + 11, v * 23 + 5) * 0.35;
        h = Math.max(0, h - (0.035 + 0.05 * n) + 0.02);
        // Keep a clear border so rotation never samples the neighbouring cell.
        const r = Math.hypot(u, v);
        if (r > 0.47) h = 0;
        heightField[y * cell + x] = h;
      }
    }
    for (let y = 0; y < cell; y++) {
      for (let x = 0; x < cell; x++) {
        const h = heightField[y * cell + x];
        const index = ((offsetY + y) * width + offsetX + x) * 4;
        if (h <= 0) { data[index] = 128; data[index + 1] = 128; data[index + 2] = 0; data[index + 3] = 0; continue; }
        const left = heightField[y * cell + Math.max(0, x - 1)];
        const right = heightField[y * cell + Math.min(cell - 1, x + 1)];
        const up = heightField[Math.max(0, y - 1) * cell + x];
        const down = heightField[Math.min(cell - 1, y + 1) * cell + x];
        // Texture v grows downward in the canvas sense; flip so +y is up on screen.
        let nx = (left - right) * cell * 0.5;
        let ny = (up - down) * cell * 0.5;
        let nz = 1;
        const length = Math.hypot(nx, ny, nz);
        nx /= length; ny /= length; nz /= length;
        data[index] = Math.round((nx * 0.5 + 0.5) * 255);
        data[index + 1] = Math.round((ny * 0.5 + 0.5) * 255);
        data[index + 2] = Math.round(Math.min(1, h / 0.3) * 255);
        data[index + 3] = Math.round(Math.min(1, h / 0.035) * 255);
      }
    }
  }
  const texture = new THREE.DataTexture(data, width, height, THREE.RGBAFormat);
  texture.flipY = false;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}
