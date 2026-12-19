import { startViewer } from '../../../shared/viewer'
import { buildF40 } from './car'
import meta from '../car.json'

// Visualizador compartilhado com os ajustes que vieram do projeto original deste carro
// (paleta, enquadramento, luzes e peças articuladas). Fica fora do padrão Zonda da garagem.
startViewer({
  id: meta.id,
  build() {
    const model = buildF40()
    return {
      car: model.car,
      paint: model.finish.paint,
      lights: model.lights,
      parts: [
        { button: 'pop', key: 'o', duration: 420, set: model.openHeadlamps },
      ],
    }
  },
  presets: [
    { angle: 0.8, height: 0.139, zoom: 1 },
    { angle: 0, height: 0.068, zoom: 1.045 },
    { angle: -0.865, height: 0.175, zoom: 1 },
    { angle: 0, height: 1.542, zoom: 1.075 },
    { angle: -1.237, height: 1.175, zoom: 1.895, centerX: 1.127, centerY: 0.297 },
  ],
  paints: [
    { label: 'Rosso Corsa', finish: 0xdf0710, swatch: '#f32026' },
    { label: 'Bianco', finish: 0xf5f5f2, swatch: '#f5f5f2' },
    { label: 'Amarelo Modena', finish: 0xffb809, swatch: '#ffc221' },
    { label: 'Azul meia-noite', finish: 0x124699, swatch: '#226cce' },
    { label: 'Nero', finish: 0x14171c, swatch: '#353945' },
  ],
  view: {
    x: -0.042,
    sway: 0.153,
    y: 0.51,
    yTop: 0.037,
    span: 5.79,
    spanTall: 3.42,
    spanMin: 5.41,
    zoomMax: 2.65,
    tone: 'aces',
    exposure: 0.935,
  },
  road: {
    box: [1.78, 0.7],
    wheel: [1.225, 0.8, 0.28, 0.24],
    tail: [2.72, 0.741, 0.89, 0.204],
    beam: [-4.46, 0.905, 2.35, 0.804, 2, 2.84],
    bulb: [-2.49, 0.68, 0.71, 0.19],
    beamColor: [0.85, 0.7, 0.48],
  },
  light: {
    boxes: { 5: [-1.21, 1.14, 0.69, 0.058, 4, 4.6, 5.6], 6: [2.37, 0.7, 0.59, 0.083, 2.6, 3.2, 4], 7: [-2.58, 0.32, 0.6, 0.04, 4.7, 5.2, 5.9], 16: [-0.81, 0.92, 0.41, 0.03, 4.4, 4.5, 4.9] },
    key: [-3.2, 6, 3.2, 0xfff7ee],
    rim: [2.75, 3.9, -3.4, 0x7ab9ff],
    intensity: {
      key: [1.31, 1.8],
      rim: [1.59, 1.37],
      fill: [0.6, 0.85],
      env: [0.687, 0.92],
    },
  },
})
