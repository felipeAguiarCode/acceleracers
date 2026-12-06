import * as THREE from 'three';
import type { SirenBar, SirenTone } from '../carLights';

/**
 * The police lights (R258): a glow on every lamp of the car's light bar (src/carLights.ts), flashing red and blue,
 * a wide halo round each one at night and a tinted wash on the road under the car. Sprites and one road plane
 * only: no real light is added, so no material recompiles and the cost stays flat.
 */
export const SIREN = {
  /** Beacon turns per second (the 80s bars). */
  rotorHz: 1.45,
  /** How tight the beacon's sweep is (higher: a shorter flash per turn). */
  rotorSharpness: 4,
  /** Pattern cycles per second (the later bars): red double flash, white, blue double flash, white. */
  strobeHz: 1.6,
  /** A lamp between flashes still shows its colour a little. */
  idle: 0.1,
  /** Bright core on the lamp, and its halo at night (m). */
  core: 0.36,
  halo: 2.3,
  /** Core opacity by day (the flash still reads in sunlight), halo by day and at night. */
  dayCore: 0.8,
  dayHalo: 0.12,
  nightHalo: 0.42,
  /** The wash on the road at night: size (m) and strength. */
  wash: 10,
  washNight: 0.5,
  colors: { red: 0xff2b24, blue: 0x2f6bff, white: 0xf2f6ff } as Record<SirenTone, number>,
} as const;

const smoothPulse = (u: number, start: number, end: number) => (u >= start && u < end ? 1 : 0);

/** How lit a lamp is now (0..1): the beacon's sweep, or its place in the flash pattern. */
export function sirenLevel(style: SirenBar['style'], tone: SirenTone, phase: number, time: number): number {
  if (style === 'rotor') {
    const turn = 2 * Math.PI * (time * SIREN.rotorHz + phase);
    return SIREN.idle + (1 - SIREN.idle) * Math.max(0, Math.cos(turn)) ** SIREN.rotorSharpness;
  }
  const u = (time * SIREN.strobeHz) % 1;
  // Red double flash, white strobes, blue double flash, white strobes; the outer domes lag the inner ones a touch.
  const lag = phase * 0.02;
  const on = tone === 'red'
    ? smoothPulse(u, lag, 0.09 + lag) || smoothPulse(u, 0.15 + lag, 0.24 + lag)
    : tone === 'blue'
      ? smoothPulse(u, 0.5 + lag, 0.59 + lag) || smoothPulse(u, 0.65 + lag, 0.74 + lag)
      : smoothPulse(u, 0.32, 0.37) || smoothPulse(u, 0.82, 0.87);
  return on ? 1 : SIREN.idle;
}

export interface SirenLights {
  /** On the car's body group (follows roll, pitch and the two-wheel lean). */
  lamps: THREE.Group;
  /** The wash on the road: a child of the car's road shadow (it sits on the tarmac and turns with the car). */
  wash: THREE.Mesh;
  /** The car's bar (null: not a police car, all dark). */
  set(bar: SirenBar | null): void;
  /** `night` 0 (day) … 1 (night); `on` false darkens everything. */
  update(time: number, night: number, on: boolean): void;
  dispose(): void;
}

export function createSirenLights(glow: THREE.Texture): SirenLights {
  const lamps = new THREE.Group();
  lamps.name = 'siren-lights';
  const sprite = (scale: number) => {
    const node = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    node.scale.setScalar(scale);
    return node;
  };
  const washMaterial = new THREE.MeshBasicMaterial({ map: glow, color: 0x000000, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const wash = new THREE.Mesh(new THREE.PlaneGeometry(SIREN.wash, SIREN.wash * 1.15), washMaterial);
  wash.name = 'siren-wash';
  wash.position.z = 0.004;
  wash.visible = false;
  let bar: SirenBar | null = null;
  let entries: { core: THREE.Sprite; halo: THREE.Sprite; tone: SirenTone; phase: number; color: THREE.Color }[] = [];
  const mix = new THREE.Color();
  const clearLamps = () => {
    for (const entry of entries) { entry.core.material.dispose(); entry.halo.material.dispose(); }
    lamps.clear();
    entries = [];
  };
  return {
    lamps,
    wash,
    set(next) {
      clearLamps();
      bar = next;
      wash.visible = !!next;
      if (!next) return;
      for (const lamp of next.lamps) {
        const color = new THREE.Color(SIREN.colors[lamp.tone]);
        const core = sprite(SIREN.core);
        const halo = sprite(SIREN.halo);
        // Just above the dome, so the dome's own shell never hides its core.
        core.position.set(lamp.x, lamp.y + 0.05, lamp.z);
        halo.position.set(lamp.x, lamp.y + 0.05, lamp.z);
        core.material.color.copy(color);
        halo.material.color.copy(color);
        lamps.add(core, halo);
        entries.push({ core, halo, tone: lamp.tone, phase: lamp.phase, color });
      }
    },
    update(time, night, on) {
      if (!bar) return;
      mix.setRGB(0, 0, 0);
      const dark = THREE.MathUtils.clamp(night, 0, 1);
      for (const entry of entries) {
        const level = on ? sirenLevel(bar.style, entry.tone, entry.phase, time) : 0;
        entry.core.material.opacity = level * (SIREN.dayCore + (1 - SIREN.dayCore) * dark);
        entry.halo.material.opacity = level * level * (SIREN.dayHalo + (SIREN.nightHalo - SIREN.dayHalo) * dark);
        mix.r += entry.color.r * level;
        mix.g += entry.color.g * level;
        mix.b += entry.color.b * level;
      }
      // The road under the car takes the colour of whatever is lit now (a fair share of the bar), at night.
      const share = (on ? SIREN.washNight * dark : 0) / Math.max(1, entries.length * 0.5);
      washMaterial.color.setRGB(Math.min(1, mix.r * share), Math.min(1, mix.g * share), Math.min(1, mix.b * share));
    },
    dispose() {
      clearLamps();
      wash.geometry.dispose();
      washMaterial.dispose();
    },
  };
}
