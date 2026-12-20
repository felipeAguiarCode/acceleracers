import type { DetailGenerator } from '../stageDetails/batch';

export const alpineChapel: DetailGenerator = {
  size: [5.2, 8, 14],
  draw(shape, { foundation, snow }) {
    const stone = '#c8bda9';
    const slate = '#535b62';
    shape.box(0, .33 - foundation / 2, 0, 9, .66 + foundation, 13.4, '#978d7f');
    shape.box(0, 3.04, 0, 7.7, 4.8, 11.1, stone);
    for (let course = 0; course < 9; course++) {
      const ratio = (course + .5) / 9;
      shape.box(0, 5.46 + ratio * 3.68, 0, 7.65, 3.68 / 9 + .02, 11.58 * (1 - ratio), stone);
    }
    for (const side of [-1, 1]) {
      shape.box(0, 7.32, side * 2.99, 8.36, .28, 7.02, slate, side * .55);
      if (snow) shape.box(0, 7.54, side * 2.96, 8.44, .20, 7.02, '#e0eaf1', side * .55);
      shape.box(0, 2.2, side * 5.57, 2.25, 3.03, .07, '#716658');
      shape.box(side * 3.87, 3.43, 1.5, .09, 2.7, 1.01, '#786c60');
      shape.lens(side * 3.925, 3.46, 1.5, .065, 2.24, .68, '#8e7858');
    }
    shape.box(-1.7, 4.75, -5.3, 3.4, 8.8, 3.5, stone);
    shape.box(-1.7, 8.7, -5.3, 3.59, .33, 3.67, '#a49983');
    if (snow) shape.box(-1.7, 8.94, -5.3, 3.68, .16, 3.76, '#dce7ef');
    for (let course = 0; course < 12; course++) {
      const size = 3.68 * (1 - course / 12);
      shape.box(-1.7, 9.23 + course * .31, -5.3, size, .34, size, slate);
      if (snow) shape.box(-1.7, 9.40 + course * .31, -5.3, size + .07, .09, size + .07, '#c8d8e5');
    }
    shape.box(-1.7, 13.05, -5.3, .09, 1.13, .09, '#3b3834');
    shape.box(-1.7, 13.21, -5.3, .62, .09, .09, '#3b3834');
    shape.box(-3.43, 7.78, -5.3, .11, 1.33, .76, '#4e4941');
    shape.box(-3.49, 7.85, -5.3, .09, .8, .39, '#85643a');
    shape.box(-3.9, 1.55, -2.83, .11, 2.5, 1.36, '#5b4336');
    shape.box(-4.3, .55, -2.83, 1.22, .34, 2.02, '#9f9787');
  },
};
