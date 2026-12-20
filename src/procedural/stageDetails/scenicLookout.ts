import type { DetailGenerator } from './batch';

/** A slatted viewing platform with a seaward fence and its own braced timber foundation. */
export const scenicLookout: DetailGenerator = {
  size: [2.65, 4.16, 2.25],
  draw(shape, { variation, foundation, snow }) {
    const frame = snow ? '#787479' : '#55473c';
    const boards = ['#84674f', '#937352', '#80664f', '#9b7c60'];
    for (const z of [-3.52, -1.15, 1.15, 3.52]) {
      for (const x of [-2.02, 2.02]) shape.box(x, (.46 - foundation) / 2, z, .3, .46 + foundation, .3, frame);
      shape.box(0, .32, z, 4.72, .23, .22, frame);
    }
    for (let slat = -9; slat <= 9; slat++) {
      shape.box(0, .49, slat * .425, 5.22, .16, .408, boards[(slat + 9 + variation) % boards.length]);
    }
    for (const z of [-3.88, -1.94, 0, 1.94, 3.88]) shape.box(2.42, 1.13, z, .16, 1.37, .16, frame);
    for (const y of [.91, 1.76]) {
      shape.box(2.42, y, 0, .12, .18, 8.11, frame);
      for (const z of [-3.93, 3.93]) shape.box(.65, y, z, 3.65, .18, .12, frame);
    }
    for (const z of [-2.7, 2.7]) shape.lens(2.33, 1.59, z, .035, .087, .24, '#f7d59c');
  },
};
