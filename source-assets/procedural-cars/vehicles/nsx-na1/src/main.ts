import { startViewer } from '../../../shared/viewer'
import { buildNsx } from './car'
import meta from '../car.json'

// Visualizador compartilhado com os ajustes que vieram do projeto original deste carro
// (paleta, enquadramento, luzes e peças articuladas). Fica fora do padrão Zonda da garagem.
startViewer({
  id: meta.id,
  pruneEmpty: true,
  build() {
    const model = buildNsx()
    return {
      car: model.car,
      paint: model.finish.paint,
      lights: model.lights,
      parts: [
        { button: 'doors', key: 'd', duration: 835, set: model.openDoors, view: 4, camera: { fadeTop: 0.6, zoomFrom: 1.16, zoomSpan: 0.71, distance: 0.114, rise: 0.015 } },
        { button: 'hood', key: 'o', duration: 745, set: model.openHatch, view: 5, camera: { fadeTop: 1, zoomFrom: 1.2, zoomSpan: 0.54, distance: 0.108, rise: 0.179 } },
        { button: 'pop', key: 'h', duration: 470, set: model.popUp, initial: true, beam: 0.31 },
      ],
    }
  },
  presets: [
    { angle: 0.789, height: 0.164, zoom: 1.057, centerX: -0.2, centerY: -0.074 },
    { angle: 0, height: 0.041, zoom: 1.039, centerX: 0.01, centerY: -0.027 },
    { angle: -0.873, height: 0.187, zoom: 1.036, centerX: 0.048, centerY: -0.039 },
    { angle: 0, height: 1.544, zoom: 1.053 },
    { angle: -2.739, height: 0.327, zoom: 3.37, centerX: -0.267, centerY: 0.004, centerZ: -0.116 },
    { angle: -1.373, height: 0.924, zoom: 2.287, centerX: 0.864, centerY: 0.047, centerZ: -0.01 },
  ],
  paints: [
    { label: 'Formula Red', finish: 0xd9090e, swatch: '#ef1f28', metalness: 0.215 },
    { label: 'Championship White', finish: 0xf3efdc, swatch: '#fffcec', metalness: 0.215 },
    { label: 'Silver Metallic', finish: 0xa5b0ba, swatch: '#acb7c1', metalness: 0.55 },
    { label: 'Neutron Blue', finish: 0x10399f, swatch: '#285bda', metalness: 0.55 },
    { label: 'Spa Yellow', finish: 0xffbd04, swatch: '#ffcd14', metalness: 0.215 },
    { label: 'Berlina Black', finish: 0x101116, swatch: '#13151c', metalness: 0.215 },
  ],
  view: {
    x: 0.067,
    sway: 0.137,
    y: 0.618,
    yTop: 0.028,
    span: 5.79,
    spanTall: 3.42,
    spanMin: 5.41,
    zoomMax: 3.87,
    tone: 'neutral',
    exposure: 1.003,
  },
  road: {
    box: [1.744, 0.616],
    wheel: [1.265, 0.76, 0.27, 0.24],
    tail: [2.44, 0.68, 0.89, 0.204],
    beam: [-4.46, 0.637, 2.35, 0.804, 2, 2.84],
    bulb: [-2.49, 0.371, 0.71, 0.19],
    beamColor: [0.85, 0.7, 0.48],
  },
  light: {
    boxes: {4: [1.12, 1.12, 0.54, 0.097, 4.1, 4.4, 5.2], 5: [-1.21, 1.14, 0.69, 0.058, 4, 4.6, 5.6], 6: [2.37, 0.7, 0.59, 0.083, 2.6, 3.2, 4], 7: [-2.58, 0.32, 0.6, 0.04, 4.7, 5.2, 5.9], 16: [-0.81, 0.92, 0.41, 0.03, 4.4, 4.5, 4.9]},
    extra: [[0.87, -0.115, 0.73, 0.035, 1.05, 1.43, 1.8], [-0.87, -0.115, 0.73, 0.035, 1.05, 1.43, 1.8]],
    key: [-2.68, 5.9, 4.6, 0xfff7ee],
    rim: [2.75, 3.9, -3.4, 0x91c6ff],
    front: [0.31, 0.55, 4, 0xfff6ec, 0.525],
    intensity: {
      key: [1.64, 1.88],
      rim: [1.59, 1.37],
      fill: [0.6, 0.85],
      env: [0.687, 0.92],
    },
  },
})
