import type { DetailGenerator } from '../stageDetails/batch';

export const alpineDam: DetailGenerator = {
  size: [45, 9.5, 19],
  draw(shape, { snow }) {
    const concrete = '#918d81';
    shape.box(0, 6.4, 0, 87, 12.8, 6.2, concrete);
    shape.box(0, 12.75, 0, 90, .68, 7.6, '#b7b3a5');
    if (snow) shape.box(0, 13.17, 0, 90, .18, 7.61, '#cfdde8');
    for (let bay = -4; bay <= 4; bay++) {
      const x = bay * 9.5;
      shape.box(x, 6.1, -3.3, 1.48, 12.2, 5.8, '#a49e92');
      shape.box(x, 9.05, 3.1, 1.86, 7.1, 2.7, '#a9a396');
      shape.box(x + 3.3, 10.36, -3.15, 3.66, 3.62, .16, '#494e4b');
      for (let rung = 0; rung < 4; rung++)
        shape.box(x + 3.3, 9.15 + rung * .78, -3.28, 3.51, .09, .16, '#858880');
      shape.box(x + 1.9, 13.26, -3.67, .12, .85, .12, '#666b68');
    }
    shape.box(0, 13.72, -3.66, 87, .14, .18, '#636c67');
    shape.box(-28, 14.91, 0, 6.2, 3.8, 5.6, '#bcb3a0');
    shape.box(-28, 16.92, 0, 6.58, .26, 5.99, '#646865');
    if (snow) shape.box(-28, 17.12, 0, 6.64, .19, 6.06, '#e3ecf2');
    shape.lens(-28, 15.35, -2.83, 2.53, 1.28, .12, '#a89262');
  },
};
