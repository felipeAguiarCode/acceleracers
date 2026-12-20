import type { DetailGenerator } from './batch';

/** A decommissioned line signal on a steel mast, with a maintenance ladder and shaded aspects. */
export const railSignal: DetailGenerator = {
  size: [.73, .82, 4.52],
  draw(shape, { variation, foundation }) {
    const post = '#626461';
    shape.box(0, (.22 - foundation) / 2, 0, 1.34, .22 + foundation, 1.59, '#948a79');
    shape.cylinder(.14, 2.0, .17, .16, 3.85, post);
    shape.box(0, 3.49, -.08, .58, 1.65, .37, '#323937');
    for (const y of [2.99, 3.47, 3.95]) {
      shape.box(0, y + .12, -.32, .36, .13, .31, '#333a37', -.15);
      shape.box(0, y, -.283, .23, .23, .041, '#292524');
    }
    shape.lens(0, variation % 2 ? 3.47 : 3.95, -.31, .19, .19, .023, variation % 2 ? '#df9252' : '#d64c3c');
    for (const x of [-.3, .04]) shape.box(x, 1.8, .39, .054, 3.27, .062, post);
    for (let y = .42; y < 3.46; y += .28) shape.box(-.13, y, .39, .35, .035, .06, post);
  },
};
