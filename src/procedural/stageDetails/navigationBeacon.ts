import type { DetailGenerator } from './batch';

/** A narrow navigation marker with a caged lamp and stacked high-visibility bands. */
export const navigationBeacon: DetailGenerator = {
  size: [.205, .28, 3.65],
  draw(shape, { variation, accent, foundation }) {
    const enamel = variation % 2 ? '#79372e' : '#294c58';
    shape.box(0, (.24 - foundation) / 2, 0, .38, .24 + foundation, .54, '#7c807a');
    shape.cylinder(0, 1.76, 0, .115, 3.39, enamel);
    for (const y of [.94, 1.63, 2.32, 3.01]) shape.cylinder(0, y, 0, .122, .186, '#c4c6b5');
    shape.cylinder(0, 3.29, 0, .193, .1, enamel);
    shape.lens(0, 3.44, 0, .224, .227, .235, accent);
    for (const x of [-.126, .126]) for (const z of [-.125, .125]) shape.box(x, 3.44, z, .028, .25, .028, enamel);
    shape.cylinder(0, 3.59, 0, .198, .064, enamel);
  },
};
