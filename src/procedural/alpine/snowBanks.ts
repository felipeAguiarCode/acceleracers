import * as THREE from 'three';
import { smoothstep } from '../../trackPieces';

const fresh = new THREE.Color('#e7eef2');
const packed = new THREE.Color('#aebfc9');
const exposed = new THREE.Color('#8998a3');

/** The plowed bank starts beyond the shoulder and rounds off as it joins the hillside. */
export function alpineSnowBankHeight(distance: number, edge: number, side: number): number {
  const ridge = smoothstep(1.05, 3.15, edge) * (1 - smoothstep(3.6, 11.5, edge));
  const drift = .5 + .5 * Math.sin(distance / 29 + side * .9) * Math.cos(distance / 61 - side);
  return ridge * (.58 + .63 * drift);
}

export function alpineSnowBankColor(out: THREE.Color, distance: number, edge: number, side: number): THREE.Color {
  const ripples = .5 + .5 * Math.sin(distance / 13 + edge * .51) * Math.cos(distance / 21 - edge * .58 + side);
  const nearPlow = (1 - smoothstep(1.5, 8.1, edge)) * (.17 + .21 * ripples);
  const outcrop = smoothstep(10, 24, edge) * smoothstep(.79, .98, ripples) * .45;
  return out.copy(fresh).lerp(packed, nearPlow + .10 * ripples).lerp(exposed, outcrop);
}
