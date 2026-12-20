import type { DetailGenerator } from './batch';

const numerals = [
  ['111', '101', '101', '101', '111'], ['010', '110', '010', '010', '111'],
  ['111', '001', '111', '100', '111'], ['111', '001', '111', '001', '111'],
  ['101', '101', '111', '001', '001'], ['111', '100', '111', '001', '111'],
  ['111', '100', '111', '101', '111'], ['111', '001', '010', '010', '010'],
  ['111', '101', '111', '101', '111'], ['111', '101', '111', '001', '111'],
];

/** A powder-coated kilometre post with a reflective phase band and numerals cut into its face. */
export const distancePost: DetailGenerator = {
  size: [.18, .24, 1.84],
  draw(shape, { distance, side, stage, accent, foundation }) {
    const height = 1.7;
    shape.box(0, (.32 - foundation) / 2, 0, .34, .32 + foundation, .35, '#7b7466');
    shape.box(0, height / 2, 0, .16, height, .19, '#53676d');
    shape.box(0, 1.47, 0, .34, .51, .12, '#23363d');
    shape.lens(0, 1.70, -.069, .312, .066, .018, accent);
    const km = Math.floor(distance / 1000);
    const digits = [stage % 10, Math.floor(km / 10) % 10, km % 10];
    digits.forEach((digit, index) => numerals[digit].forEach((row, y) => {
      for (let x = 0; x < row.length; x++) if (row[x] === '1') {
        shape.lens(-side * ((index - 1) * .103 + (x - 1) * .026), 1.58 - y * .053, -.068, .025, .046, .013, index === 0 ? accent : '#edf8e9');
      }
    }));
  },
};
