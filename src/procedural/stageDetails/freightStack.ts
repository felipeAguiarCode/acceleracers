import type { DetailGenerator } from './batch';

/** Shipping containers with corner castings, corrugated sides and locking rods. */
export const freightStack: DetailGenerator = {
  size: [2.6, 3.26, 5.98],
  draw(shape, { variation, foundation }) {
    const paints = ['#844435', '#54747b', '#a28a56', '#5b756e'];
    shape.box(0, (.17 - foundation) / 2, 0, 5.12, .17 + foundation, 6.52, '#7e7a6b');
    function container(x: number, base: number, tint: string) {
      shape.box(x, base + 1.22, 0, 2.36, 2.44, 6.04, tint);
      for (const side of [-1, 1]) {
        for (let rib = -10; rib <= 10; rib++) shape.box(x + side * 1.18, base + 1.2, rib * .264, .09, 2.06, .055, tint);
        for (const z of [-2.97, 2.97]) shape.box(x + side * 1.12, base + 1.22, z, .174, 2.48, .18, '#50524c');
        shape.box(x + side * .58, base + 1.23, -3.04, .045, 2.11, .048, '#777a72');
      }
      shape.box(x, base + 2.37, -3.07, 2.18, .062, .085, '#aca99b');
    }
    container(-1.28, .18, paints[variation]);
    container(1.22, .18, paints[(variation + 1) % paints.length]);
    if (variation !== 1) container(1.22, 2.66, paints[(variation + 2) % paints.length]);
  },
};
