export const PHOTO_RATIOS = { native: 0, '16:9': 16 / 9, '4:3': 4 / 3, '1:1': 1 } as const;

export const PHOTO_STYLES = {
  standard: { label: 'Padrão', contrast: 0, saturation: 0, warmth: 0 },
  contrast: { label: 'Contraste rico', contrast: .23, saturation: -.09, warmth: -.05 },
  vibrant: { label: 'Vibrante', contrast: .08, saturation: .34, warmth: .04 },
  warm: { label: 'Quente', contrast: .05, saturation: .1, warmth: .28 },
  cool: { label: 'Frio', contrast: .09, saturation: .07, warmth: -.27 },
  mono: { label: 'Monocromático', contrast: .24, saturation: -1, warmth: 0 },
} as const;

export interface PhotoSettings {
  camera: 'player' | 'free';
  zoom: number;
  roll: number;
  focus: 'auto' | 'manual';
  focusDistance: number;
  portrait: boolean;
  aperture: number;
  exposure: number;
  flash: 'off' | 'auto' | 'on';
  style: keyof typeof PHOTO_STYLES;
  tone: number;
  warmth: number;
  intensity: number;
  ratio: keyof typeof PHOTO_RATIOS;
  grid: 'off' | 'thirds' | 'quarters' | 'golden' | 'cross';
  level: boolean;
  timer: number;
}

export const PHOTO_DEFAULTS: Readonly<PhotoSettings> = {
  camera: 'player', zoom: 1, roll: 0, focus: 'auto', focusDistance: 6, portrait: false, aperture: 4,
  exposure: 0, flash: 'off', style: 'standard', tone: 0, warmth: 0, intensity: 1,
  ratio: 'native', grid: 'thirds', level: false, timer: 0,
};

/** The same centre crop is used for the viewfinder and PNG export. */
export function photoFrame(width: number, height: number, ratio: PhotoSettings['ratio']) {
  const aspect = PHOTO_RATIOS[ratio] || width / height;
  const w = Math.max(1, Math.round(Math.min(width, height * aspect)));
  const h = Math.max(1, Math.round(Math.min(height, width / aspect)));
  return { x: Math.floor((width - w) / 2), y: Math.floor((height - h) / 2), width: w, height: h };
}
