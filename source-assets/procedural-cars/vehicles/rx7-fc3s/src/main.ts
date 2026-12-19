import { startViewer } from '../../../shared/viewer'
import { buildRx7 } from './car'
import meta from '../car.json'

// Visualizador compartilhado com os ajustes que vieram do projeto original deste carro
// (paleta, enquadramento, luzes e peças articuladas). Fica fora do padrão Zonda da garagem.
startViewer({
  id: meta.id,
  pruneEmpty: true,
  build() {
    const model = buildRx7()
    return {
      car: model.car,
      paint: model.finish.paint,
      lights: model.lights,
      parts: [
        { button: 'doors', key: 'd', duration: 835, set: model.openDoors, view: 4, camera: { fadeTop: 0.6, zoomFrom: 1.16, zoomSpan: 0.71, distance: 0.114, rise: 0.015 } },
        { button: 'hood', key: 'o', duration: 745, set: model.openHood, view: 5, camera: { fadeTop: 1, zoomFrom: 1.2, zoomSpan: 0.54, distance: 0.108, rise: 0.179 } },
        { button: 'pop', key: 'h', duration: 470, set: model.popUp, initial: true, beam: 0.31 },
      ],
    }
  },
  presets: [
    { angle: 0.795, height: 0.175, zoom: 1.067, centerX: -0.267, centerY: -0.07 },
    { angle: 0, height: 0.044, zoom: 1.052, centerX: -0.066 },
    { angle: -0.853, height: 0.187, zoom: 1.063, centerX: -0.208, centerY: -0.055 },
    { angle: 0, height: 1.541, zoom: 1.08 },
    { angle: -2.727, height: 0.306, zoom: 3.36, centerX: -0.025, centerY: 0.009, centerZ: -0.142 },
    { angle: 1.26, height: 0.849, zoom: 2.152, centerX: -1.253, centerY: -0.023, centerZ: 0.04 },
  ],
  paints: [
    { label: 'Crystal White', finish: 0xebeae3, swatch: '#faf9f4', metalness: 0.215 },
    { label: 'Brilliant Red', finish: 0xdd1009, swatch: '#e6211c', metalness: 0.215 },
    { label: 'Silver Metallic', finish: 0xa1abb7, swatch: '#9ba5b5', metalness: 0.55 },
    { label: 'Winning Blue', finish: 0x0d4986, swatch: '#1f63ae', metalness: 0.55 },
    { label: 'Black', finish: 0x111214, swatch: '#191b21', metalness: 0.215 },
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
    wheel: [1.215, 0.716, 0.27, 0.24],
    tail: [2.44, 0.68, 0.89, 0.204],
    beam: [-4.46, 0.637, 2.35, 0.804, 2, 2.84],
    bulb: [-2.49, 0.371, 0.71, 0.19],
    beamColor: [0.85, 0.7, 0.48],
  },
  light: {
    boxes: { 4: [1.12, 1.12, 0.54, 0.097, 4.1, 4.4, 5.2], 5: [-1.21, 1.14, 0.69, 0.058, 4, 4.6, 5.6], 6: [2.37, 0.7, 0.59, 0.083, 2.6, 3.2, 4], 7: [-2.58, 0.32, 0.6, 0.04, 4.7, 5.2, 5.9], 16: [-0.81, 0.92, 0.41, 0.03, 4.4, 4.5, 4.9] },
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
