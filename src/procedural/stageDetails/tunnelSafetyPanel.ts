import type { DetailGenerator } from './batch';

/** Recessed-looking fire cabinet and emergency indicator fitted to the inside of a tunnel wall. */
export const tunnelSafetyPanel: DetailGenerator = {
  size: [.17, 1.41, 2.8],
  draw(shape, { variation }) {
    const tint = variation % 2 ? '#a74731' : '#a13835';
    shape.box(.03, 1.1, 0, .22, 2.16, 2.78, '#4d514d');
    shape.box(-.086, .94, 0, .08, 1.64, 2.55, tint);
    shape.box(-.13, 1.24, -.47, .035, .67, .83, '#3d5152');
    shape.box(-.136, 1.24, .78, .032, .21, .12, '#d2c2a8');
    shape.box(-.09, 2.32, 0, .12, .34, 1.4, '#215c43');
    shape.lens(-.155, 2.33, 0, .015, .096, .92, '#b4f2cd');
    shape.lens(-.12, 2.64, 0, .078, .15, .32, '#f6ac60');
  },
};
