import { startViewer } from '../../../shared/viewer'
import { buildR34 } from './car'
import meta from '../car.json'

// Visualizador compartilhado com os ajustes que vieram do projeto original deste carro
// (paleta, enquadramento, luzes, peças articuladas e telas do painel). Fica fora do padrão Zonda da garagem.
startViewer({
  id: meta.id,
  pruneEmpty: true,
  build() {
    const model = buildR34()
    // A iridescência só aparece na pintura que a liga (Midnight Purple).
    model.finish.paint.iridescenceIOR = 1.55
    model.finish.paint.iridescenceThicknessRange = [255, 458]
    return {
      car: model.car,
      paint: model.finish.paint,
      lights: model.lights,
      parts: [
        { button: 'doors', key: 'd', duration: 835, set: model.openDoors, view: [4, 6], camera: { fadeTop: 0.6, zoomFrom: 1.16, zoomSpan: 0.71, distance: 0.114, rise: 0.015 } },
        { button: 'hood', key: 'o', duration: 745, set: model.openHood, view: 5, closeOn: [4, 6], camera: { fadeTop: 1, zoomFrom: 1.2, zoomSpan: 0.54, distance: 0.108, rise: 0.179 } },
        { button: 'wing', key: 'h', duration: 400, linear: true, initial: true, set: (t) => model.setWing((t * 8) / 13), notes: { on: 'Aerofólio · 12°', off: 'Aerofólio · 4°' } },
      ],
      // Sétima pose: close dos instrumentos. O botão aparece na cabine e alterna as telas (T).
      controls: [{ id: 'mfd', key: 't', view: 6, showOn: [4, 6], states: ['Monitor', 'Turbo', 'Força G'], set: model.setDisplay }],
    }
  },
  presets: [
    { angle: 0.815, height: 0.183, zoom: 1.076, centerX: -0.05, centerY: -0.051 },
    { angle: 0, height: 0.048, zoom: 1.015, centerX: -0.028, centerY: 0.039 },
    { angle: -0.927, height: 0.173, zoom: 1.06, centerX: 0.043, centerY: -0.012 },
    { angle: 0, height: 1.544, zoom: 1.01, centerX: -0.026 },
    { angle: -2.712, height: 0.354, zoom: 3.09, centerX: -0.018, centerY: 0.1, centerZ: -0.17 },
    { angle: 1.419, height: 0.943, zoom: 2.016, centerX: -1.411, centerY: -0.029, centerZ: 0.0 },
    { angle: -1.733, height: 0.337, zoom: 11.64, centerX: -0.255, centerY: 0.196, centerZ: -0.179, select: 4 },
  ],
  paints: [
    { label: 'Bayside Blue', finish: 0x0546ba, swatch: '#1664ec', metalness: 0.473, iridescence: 0 },
    { label: 'White Pearl', finish: 0xf4f5ec, swatch: '#fafbf6', metalness: 0.28, iridescence: 0 },
    { label: 'Sonic Silver', finish: 0xa5b0ba, swatch: '#acb7c1', metalness: 0.578, iridescence: 0 },
    { label: 'Midnight Purple', finish: 0x421774, swatch: '#7139a5', metalness: 0.55, iridescence: 0.43 },
    { label: 'Active Red', finish: 0xcd0c11, swatch: '#ed212a', metalness: 0.215, iridescence: 0 },
    { label: 'Black Pearl', finish: 0x0c0f18, swatch: '#14161f', metalness: 0.39, iridescence: 0 },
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
    swayFar: [0.261, 1.74, 0.55],
    fovClose: [4, 9, 31],
    deepZoom: [4, 17.5],
    jumpZoom: 5,
  },
  road: {
    box: [1.831, 0.611],
    wheel: [1.3325, 0.76, 0.27, 0.24],
    tail: [2.44, 0.68, 0.89, 0.204],
    beam: [-4.46, 0.637, 2.35, 0.804, 2, 2.84],
    bulb: [-2.49, 0.591, 0.71, 0.19],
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
