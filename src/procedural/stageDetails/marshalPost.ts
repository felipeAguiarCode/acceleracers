import type { DetailGenerator } from './batch';

/** Raised track marshal post with an open sightline, a sloped roof and colour-coded trim. */
export const marshalPost: DetailGenerator = {
  size: [1.85, 2.43, 4.18],
  draw(shape, { variation, accent, foundation }) {
    const steel = variation % 2 ? '#526377' : '#516360';
    shape.box(0, (.36 - foundation) / 2, 0, 3.32, .36 + foundation, 4.58, '#a69c89');
    shape.box(0, 1.04, 0, 3.19, .24, 4.31, steel);
    for (const x of [-1.38, 1.38]) for (const z of [-1.87, 1.87]) {
      shape.box(x, 1.96, z, .17, 3.67, .17, steel);
    }
    shape.box(.99, 2.02, 0, .15, 1.70, 3.75, '#748383');
    shape.box(-1.43, 1.54, 0, .14, .58, 4.01, steel);
    shape.box(-1.48, 1.87, 0, .15, .13, 4.13, accent);
    shape.box(0, 3.83, 0, 3.66, .18, 4.78, '#485252', .062);
    shape.lens(-1.51, 3.37, -1.25, .08, .22, .52, '#ffc976');
    for (let step = 0; step < 4; step++) shape.box(1.21 - step * .25, .37 + step * .19, 2.14, .32, .14, .52, '#6e7473');
  },
};
