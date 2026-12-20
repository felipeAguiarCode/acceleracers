import type { DetailGenerator } from './batch';

/** A short run of opaque, ribbed sound baffles designed for the outside of elevated roads. */
export const acousticScreen: DetailGenerator = {
  size: [.23, 5.71, 3.83],
  draw(shape, { variation, accent, foundation }) {
    const panel = ['#809496', '#71848d', '#919fad', '#779592'][variation];
    const height = 2.65 + variation * .17;
    const border = '#3e5158';
    for (let bay = -2; bay <= 2; bay++) {
      const z = bay * 2.25;
      shape.box(.03, .26 - foundation / 2, z, .32, .52 + foundation, 2.22, '#9c968a');
      shape.box(.03, .5 + height / 2, z, .19, height, 2.17, panel);
      shape.box(-.084, 1.14, z, .035, .081, 2.16, accent);
      for (const offset of [-.75, -.5, -.25, 0, .25, .5, .75]) shape.box(-.07, 1.94, z + offset, .045, 1.22, .041, border);
      shape.box(-.006, .52 + height, z, .28, .09, 2.23, border);
    }
    for (let i = 0; i <= 5; i++) shape.box(.012, (height + .65 - foundation) / 2, (i - 2.5) * 2.25, .39, height + .65 + foundation, .13, border);
  },
};
