/**
 * R335: the graphics qualities. ULTRA ("MUITO ALTA") sits above the high one: nothing in a race is drawn compressed or
 * cut down, whatever the machine pays for it ("mesmo que o meu pc chore um pouco").
 *
 * - The drawing buffer at 1.5× the screen on a plain monitor (up to 2× on a HiDPI one), against 1.25× on ALTA.
 * - The frame governor never lowers anything (ULTRA_LOAD_STEPS: every step is the full load).
 * - The most multisampling the GPU takes (up to 8×), a 4096 shadow map, the GPU's best anisotropic filtering.
 * - The traffic, thumbnail and stand-in cars (LOD) with 512 px maps from the sources (<id>-lod-ultra.glb).
 * - The generated textures of the circuits (asphalt, slopes, signs, tunnel walls) drawn at twice the resolution.
 *
 * The parts of the game that only know two levels (world detail, sky, effects…) treat ULTRA as the high quality.
 */
export type Quality = 'ultra' | 'high' | 'low';

/** In the order the toolbar button and the OPTIONS row walk them (lightest first). */
export const QUALITIES: readonly Quality[] = ['low', 'high', 'ultra'];

export const QUALITY_LABEL: Record<Quality, string> = { ultra: 'ULTRA', high: 'ALTA', low: 'LEVE' };

export const ULTRA = {
  /** Drawing buffer per screen pixel: at least this on a plain monitor, at most `renderMax` on a HiDPI one. */
  renderMin: 1.5,
  renderMax: 2,
  /** Multisampling asked of the scene target (capped by the GPU's MAX_SAMPLES). */
  msaa: 8,
  shadowMap: 4096,
  /** Largest side of the LOD cars' maps in the ULTRA files. */
  lodTexture: 512,
  /** Resolution factor of the generated (canvas) textures of the circuits. */
  canvasDetail: 2,
} as const;

/** The saved value (`rosso-quality`), anything unknown being the high quality as before. */
export function parseQuality(saved: string | null | undefined): Quality {
  return saved === 'ultra' || saved === 'low' ? saved : 'high';
}

/** For the two-level parts of the game: ULTRA is the high quality there. */
export function baseQuality(quality: Quality): 'high' | 'low' {
  return quality === 'low' ? 'low' : 'high';
}

/** The next quality of the toolbar button (LEVE → ALTA → ULTRA → LEVE). */
export function nextQuality(quality: Quality): Quality {
  return QUALITIES[(QUALITIES.indexOf(quality) + 1) % QUALITIES.length];
}
