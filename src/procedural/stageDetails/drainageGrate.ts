import type { DetailGenerator } from './batch';

/** Ribbed stormwater inlet set into a compact concrete surround at the shoulder. */
export const drainageGrate: DetailGenerator = {
  size: [.22, 1.06, .11],
  draw(shape, { variation, foundation, snow }) {
    shape.box(0, (.035 - foundation) / 2, 0, .44, .035 + foundation, 2.12, snow ? '#b7c4cc' : '#807f74');
    shape.box(0, .036, 0, .34, .036, 1.95, '#262a2a');
    const count = 9 + variation;
    for (let index = 0; index < count; index++) {
      shape.box(0, .063, (index / (count - 1) - .5) * 1.84, .33, .026, .055, index % 3 ? '#595b57' : '#6d6e63');
    }
    for (const x of [-.18, .18]) shape.box(x, .059, 0, .047, .043, 1.96, '#525650');
  },
};
