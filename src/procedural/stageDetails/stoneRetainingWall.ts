import { hash } from '../../world/common';
import type { DetailGenerator } from './batch';

/** Short courses of split stone, laid with staggered joints and a weathered coping. */
export const stoneRetainingWall: DetailGenerator = {
  size: [.54, 3.65, 1.84],
  draw(shape, { distance, variation, foundation, snow }) {
    const stone = snow ? ['#858f95', '#a5abad', '#77838d', '#8e9b9f'] : ['#706c59', '#837b64', '#665e51', '#929077'];
    const rows = 3 + (variation % 2);
    const course = .35;
    const top = rows * course;
    shape.box(.08, (top - foundation) / 2, 0, .77, top + foundation, 7.21, '#4c4940');
    for (let row = 0; row < rows; row++) {
      let z = -3.6;
      let segment = 0;
      while (z < 3.57) {
        const seed = hash(distance + row * 19.1 + segment * 8.5);
        const length = Math.min(3.6 - z, (segment === 0 && row % 2 ? .38 : .76) + .49 * seed);
        shape.box(-.32 - seed * .08, (row + .5) * course, z + length / 2, .25, course - .032, length - .024, stone[Math.floor(seed * stone.length)]);
        z += length;
        segment++;
      }
    }
    for (let slab = -3; slab <= 3; slab++) {
      shape.box(0, top + .075, slab * 1.035, 1.04, .15, 1.01, snow ? '#d9e3e9' : stone[(slab + 3 + variation) % stone.length]);
    }
  },
};
