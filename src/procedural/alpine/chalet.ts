import type { DetailGenerator } from '../stageDetails/batch';

const plaster = ['#e4d5b6', '#cdae80', '#d7b38b', '#b8b0a1'];
const roofs = ['#463832', '#503230', '#57464d', '#715343'];

export const alpineChalet: DetailGenerator = {
  size: [5, 6, 7.5],
  draw(shape, { variation, snow, foundation }) {
    const style = variation % plaster.length;
    const width = 6.5 + style * .57;
    const depth = 7.2 + style * .67;
    const wall = 2.9 + (style % 2) * .64;
    const pitch = .56;
    const timber = style === 2 ? '#50402a' : '#654337';
    shape.box(0, .32 - foundation / 2, 0, width, .64 + foundation, depth, '#90847b');
    shape.box(0, .64 + wall / 2, 0, width, wall, depth, plaster[style]);
    shape.box(0, .64 + wall * .82, 0, width + .08, wall * .34, depth + .06, timber);

    const half = depth / 2 + .45;
    const eaves = .64 + wall + .08;
    const roofHeight = half * Math.tan(pitch);
    for (let course = 0; course < 8; course++) {
      const progress = (course + .5) / 8;
      shape.box(0, eaves + progress * roofHeight, 0, width - .06, roofHeight / 8 + .02,
        2 * half * (1 - progress), timber);
    }
    for (const side of [-1, 1]) {
      const y = eaves + roofHeight / 2;
      const z = side * half / 2;
      const panel = half / Math.cos(pitch);
      shape.box(0, y, z, width + 1, .23, panel, roofs[style], side * pitch);
      if (snow) shape.box(0, y + .17, z, width + .91, .15, panel * .95, '#dce8ea', side * pitch);
      for (const x of [-width * .29, width * .29]) {
        shape.box(x, 1.9, side * (depth / 2 + .035), 1.46, 1.32, .09, timber);
        shape.lens(x, 1.92, side * (depth / 2 + .09), .91, .86, .045, '#ac936a');
        shape.box(x, 1.99, side * (depth / 2 + .13), .075, .87, .06, timber);
      }
    }
    shape.box(1.35, eaves + roofHeight - .1, -.7, .58, 2.3, .51, '#8a695d');
    shape.box(1.35, eaves + roofHeight + 1.05, -.7, .74, .16, .69, '#433b35');
    const facade = -width / 2;
    shape.box(facade - .03, 1.32, 0, .16, 2.1, 1.04, '#42302a');
    shape.box(facade - .48, .5, 0, .91, .28, 2.3, '#a89c8d');
    shape.box(facade - .47, wall + .06, 0, 1.04, .17, depth * .69, timber);
    for (let i = -2; i <= 2; i++) {
      const z = i * depth * .079;
      shape.box(facade - .95, wall + .49, z, .095, .73, .08, timber);
    }
    shape.box(facade - .95, wall + .86, 0, .12, .1, depth * .69, timber);
    for (const z of [-depth * .29, depth * .29]) {
      shape.box(facade - .05, 2.04, z, .16, 1.28, 1.28, timber);
      shape.lens(facade - .151, 2.09, z, .075, .85, .86, '#a9916d');
      shape.box(facade - .18, 2.09, z, .04, .88, .085, timber);
    }
  },
};
