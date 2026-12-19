import { startViewer } from '../../../shared/viewer'
import { buildCountach } from './car'
import meta from '../car.json'

// Visualizador compartilhado com os ajustes que vieram do projeto original deste carro
// (paleta, enquadramento, luzes e peças articuladas). Fica fora do padrão Zonda da garagem.
startViewer({
  id: meta.id,
  build() {
    const model = buildCountach()
    return {
      car: model.car,
      paint: model.finish.paint,
      lights: model.lights,
      parts: [
        { button: 'doors', key: 'd', duration: 835, set: model.openDoors, view: 4, camera: { fadeTop: 0.6, zoomFrom: 1.16, zoomSpan: 0.71, distance: 0.139, rise: 0, riseLow: 0.402 } },
        { button: 'pop', key: 'o', duration: 420, set: model.openHeadlamps },
      ],
    }
  },
  presets: [
    { angle: 0.742, height: 0.146, zoom: 1.045 },
    { angle: 0, height: 0.065, zoom: 1.078 },
    { angle: -0.806, height: 0.199, zoom: 1.042 },
    { angle: 0, height: 1.542, zoom: 1.108 },
    { angle: -0.423, height: 0.29, zoom: 2.429, centerX: -0.263, centerY: 0.11, centerZ: 0.215 },
  ],
  paints: [
    { label: 'Giallo Fly', finish: 0xffc400, swatch: '#ffcc15' },
    { label: 'Arancio', finish: 0xf35309, swatch: '#ff6419' },
    { label: 'Rosso', finish: 0xd60611, swatch: '#f12026' },
    { label: 'Blu Tahiti', finish: 0x0b62ae, swatch: '#197fdf' },
    { label: 'Bianco', finish: 0xefefed, swatch: '#fcfcfc' },
  ],
  view: {
    x: -0.077,
    sway: 0.153,
    y: 0.513,
    yTop: 0.037,
    span: 5.79,
    spanTall: 3.42,
    spanMin: 5.41,
    zoomMax: 2.65,
    tone: 'neutral',
    exposure: 1.003,
  },
  road: {
    box: [1.66, 0.666],
    wheel: [1.225, 0.755, 0.27, 0.24],
    tail: [2.44, 0.68, 0.89, 0.204],
    beam: [-4.46, 0.905, 2.35, 0.804, 2, 2.84],
    bulb: [-2.49, 0.371, 0.71, 0.19],
    beamColor: [0.85, 0.7, 0.48],
  },
  light: {
    boxes: { 5: [-1.21, 1.14, 0.69, 0.058, 4, 4.6, 5.6], 6: [2.37, 0.7, 0.59, 0.083, 2.6, 3.2, 4], 7: [-2.58, 0.32, 0.6, 0.04, 4.7, 5.2, 5.9], 16: [-0.81, 0.92, 0.41, 0.03, 4.4, 4.5, 4.9] },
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
