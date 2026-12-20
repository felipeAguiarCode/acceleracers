import type { DetailGenerator } from './batch';

/** Vented service cabinet with a pair of hinged doors, conduit and a status light. */
export const serviceCabinet: DetailGenerator = {
  size: [.76, 1.58, 2.31],
  draw(shape, { variation, accent, foundation }) {
    const steel = ['#708288', '#80887c', '#8d8d83', '#868298'][variation];
    shape.box(0, (.2 - foundation) / 2, 0, 1.43, .2 + foundation, 3.1, '#968c7d');
    shape.box(.015, 1.15, 0, .99, 1.93, 2.68, steel);
    shape.box(0, 2.14, 0, 1.17, .15, 2.79, '#41474d');
    for (const z of [-.67, .67]) {
      shape.box(-.497, 1.23, z, .03, 1.6, 1.22, steel);
      for (let vent = 0; vent < 6; vent++) shape.box(-.523, .64 + vent * .092, z, .023, .043, .83, '#414a4c');
      shape.box(-.543, 1.32, z * .32, .035, .28, .053, '#32383c');
    }
    shape.box(-.516, 1.76, -.68, .032, .3, .54, '#2d393e');
    shape.lens(-.54, 1.76, -.68, .03, .11, .24, accent);
    for (const z of [-1.38, 1.38]) shape.cylinder(.33, .42, z, .08, .58, '#494a49');
  },
};
