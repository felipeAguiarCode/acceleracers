/**
 * Paint colours offered in the Arcade paint screen. The first choice is always the
 * car's factory colour. Cars whose paint is baked into a texture atlas (`fixedPaint`) keep the factory colour.
 * DOM-free: the menu, the renderer and the tests share it.
 */
import type { CarConfig } from './game';
import { selectedVehicleSkin, type VehicleSetup } from './content/vehicleSetup';
import sourcePalettes from '../source-assets/procedural-cars/palettes.json';

export interface Paint {
  id: string;
  name: string;
  jp: string;
  color: string;
}

const originalPalettes: Record<string, { label: string; swatch: string }[]> = sourcePalettes;

export const PAINTS: readonly Paint[] = [
  { id: 'rosso', name: 'ROSSO', jp: '赤', color: '#d0141e' },
  { id: 'giallo', name: 'GIALLO', jp: '黄', color: '#f5c400' },
  { id: 'arancio', name: 'ARANCIO', jp: '橙', color: '#ff7a12' },
  { id: 'bianco', name: 'BIANCO', jp: '白', color: '#f0f0ea' },
  { id: 'prata', name: 'PRATA', jp: '銀', color: '#b9c0ca' },
  { id: 'nero', name: 'NERO', jp: '黒', color: '#17191d' },
  { id: 'midnight', name: 'MIDNIGHT', jp: '紺', color: '#1c2a5a' },
  { id: 'blu', name: 'BLU', jp: '青', color: '#1f4fbf' },
  { id: 'ciano', name: 'CIANO', jp: '水', color: '#19c3d6' },
  { id: 'verde', name: 'VERDE', jp: '緑', color: '#2f9e44' },
  { id: 'viola', name: 'VIOLA', jp: '紫', color: '#7d3cff' },
  { id: 'rosa', name: 'ROSA MIAMI', jp: '桃', color: '#ff3d8b' },
];

/** Choices for a car: its factory colour first (null), then the palette (none for a fixed paint). */
export function paintChoices(car: CarConfig, setup?: VehicleSetup): (Paint | null)[] {
  if (car.procedural) return selectedVehicleSkin(car.id, setup)?.fixedPaint ? [null] : [null, ...(originalPalettes[car.id] ?? []).map((paint, index) => ({
    id: String(index), name: paint.label, jp: '', color: paint.swatch,
  }))];
  return car.fixedPaint ? [null] : [null, ...PAINTS];
}

/** Colour to draw: the saved choice if the car can be repainted, else the factory colour. */
export function paintColor(car: CarConfig, saved: string | null | undefined): string {
  if (car.fixedPaint || !saved) return car.color;
  if (car.procedural) return originalPalettes[car.id]?.find(paint => paint.swatch === saved)?.swatch ?? car.color;
  return PAINTS.find(paint => paint.color === saved)?.color ?? car.color;
}
