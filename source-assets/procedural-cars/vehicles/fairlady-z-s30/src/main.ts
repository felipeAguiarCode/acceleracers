import { startViewer } from '../../../shared/viewer'
import { buildFairlady } from './car'
import meta from '../car.json'

// Visualizador compartilhado com os ajustes que vieram do projeto original deste carro
// (paleta, enquadramento, luzes e peças articuladas). Fica fora do padrão Zonda da garagem.
startViewer({
  id: meta.id,
  build() {
    const model = buildFairlady()
    return {
      car: model.car,
      paint: model.finish.paint,
      lights: model.lights,
      parts: [
        { button: 'doors', key: 'd', duration: 835, set: model.openDoors, view: 4, camera: { fadeTop: 0.6, zoomFrom: 1.16, zoomSpan: 0.71, distance: 0.114, rise: 0.015 } },
        { button: 'hood', key: 'o', duration: 745, set: model.openHood, view: 5, camera: { fadeTop: 1, zoomFrom: 1.2, zoomSpan: 0.54, distance: 0.108, rise: 0.203 } },
      ],
    }
  },
  presets: [
    { angle: 0.842, height: 0.15, zoom: 1.065 },
    { angle: 0, height: 0.052, zoom: 1.078 },
    { angle: -0.831, height: 0.185, zoom: 1.056 },
    { angle: 0, height: 1.542, zoom: 1.102 },
    { angle: -2.734, height: 0.341, zoom: 3.12, centerX: 0.147, centerY: 0.038, centerZ: -0.14 },
    { angle: -0.47, height: 1.108, zoom: 2.113, centerX: -1.285, centerY: 0.017, centerZ: 0.089 },
  ],
  paints: [
    { label: 'Blue Metallic', finish: 0x0758b1, swatch: '#0965ce' },
    { label: 'Safari Orange', finish: 0xf05b0d, swatch: '#ff6f14' },
    { label: 'Grand Prix White', finish: 0xedece3, swatch: '#fffbef' },
    { label: 'Racing Green', finish: 0x0d604c, swatch: '#1f8069' },
    { label: 'Cherry Red', finish: 0xbe1022, swatch: '#de2330' },
  ],
  view: {
    x: 0.026,
    sway: 0.139,
    y: 0.598,
    yTop: 0.028,
    span: 5.79,
    spanTall: 3.42,
    spanMin: 5.41,
    zoomMax: 3.87,
    tone: 'neutral',
    exposure: 1.003,
  },
  road: {
    box: [1.7, 0.589],
    wheel: [1.1525, 0.693, 0.27, 0.24],
    tail: [2.44, 0.68, 0.89, 0.204],
    beam: [-4.46, 0.617, 2.35, 0.804, 2, 2.84],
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
