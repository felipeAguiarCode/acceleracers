import { Color } from 'three';
import { rockGeometry } from '../sceneryRecipes';
import { smoothstep } from '../../trackPieces';

const snow = new Color('#e0eaf0');

/** Snow catches on the upward-facing ledges of the same instanced rock mesh. */
export function alpineSnowRock(width: number, depth: number, seed: number) {
  const geometry = rockGeometry(width, depth, seed, true, '#77838d');
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox!;
  const position = geometry.getAttribute('position');
  const normal = geometry.getAttribute('normal');
  const color = geometry.getAttribute('color');
  const shade = new Color();
  for (let i = 0; i < position.count; i++) {
    const height = (position.getY(i) - min.y) / (max.y - min.y);
    const coverage = smoothstep(.38, .79, height) * smoothstep(-.10, .48, normal.getY(i));
    shade.setRGB(color.getX(i), color.getY(i), color.getZ(i)).lerp(snow, coverage);
    color.setXYZ(i, shade.r, shade.g, shade.b);
  }
  return geometry;
}
