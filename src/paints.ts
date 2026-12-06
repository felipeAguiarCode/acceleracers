/**
 * Paint colours offered in the car select (← / → with the car highlighted). The first choice is always the
 * car's factory colour. Cars whose paint is baked into a texture atlas (`fixedPaint`) keep the factory colour.
 * DOM-free: the menu, the renderer and the tests share it.
 */
import type { CarConfig } from './game';

export interface Paint {
  id: string;
  name: string;
  jp: string;
  color: string;
}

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
export function paintChoices(car: CarConfig): (Paint | null)[] {
  return car.fixedPaint ? [null] : [null, ...PAINTS];
}

/** Paint chips shown at once in the car select's colour stack (R252); the rest scroll. */
export const PAINT_VISIBLE = 7;

/** First chip shown in the stack, so that the chosen one sits in its middle when it can (R252). */
export function paintWindow(index: number, count: number, visible = PAINT_VISIBLE): number {
  return Math.max(0, Math.min(index - Math.floor(visible / 2), count - visible));
}

/** Colour to draw: the saved choice if the car can be repainted, else the factory colour. */
export function paintColor(car: CarConfig, saved: string | null | undefined): string {
  if (car.fixedPaint || !saved) return car.color;
  return PAINTS.find(paint => paint.color === saved)?.color ?? car.color;
}
