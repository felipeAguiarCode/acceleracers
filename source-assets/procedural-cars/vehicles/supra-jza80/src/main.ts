import { createThrottle } from './rev'
import { startViewer } from '../../../shared/viewer'
import { buildSupra } from './car'
import meta from '../car.json'

// Visualizador compartilhado com os ajustes que vieram do projeto original deste carro
// (paleta, enquadramento, luzes e peças articuladas). Fica fora do padrão Zonda da garagem.
startViewer({
  id: meta.id,
  pruneEmpty: true,
  build(viewer) {
    const model = buildSupra()
    // Acelerador com som (tecla A): o próprio rev.ts cuida do botão; o conta-giros anima a cada quadro.
    const throttle = createThrottle(document.getElementById('throttle')!, model.setDisplay, viewer.request)
    return {
      car: model.car,
      paint: model.finish.paint,
      lights: model.lights,
      tick: () => throttle(),
      parts: [
        { button: 'doors', key: 'd', duration: 835, set: model.openDoors, view: [4, 6], camera: { fadeTop: 0.6, zoomFrom: 1.16, zoomSpan: 0.71, distance: 0.114, rise: 0.015 } },
        { button: 'hood', key: 'o', duration: 745, set: model.openHood, view: 5, closeOn: [4, 6], camera: { fadeTop: 1, zoomFrom: 1.2, zoomSpan: 0.54, distance: 0.108, rise: 0.179 } },
        { button: 'wing', key: 'h', duration: 0, linear: true, initial: true, set: (t) => model.setWing(t > 0), notes: { on: 'Com aerofólio', off: 'Sem aerofólio' } },
      ],
      // Sétima pose: close dos instrumentos, pelo botão do painel (T) na Cabine. O acelerador aparece no Motor e no close.
      controls: [{ id: 'mfd', key: 't', view: 6, showOn: [4] }, { id: 'throttle', showOn: [5, 6] }],
    }
  },
  presets: [
    { angle: 0.829, height: 0.178, zoom: 1.09, centerX: -0.035, centerY: -0.075 },
    { angle: 0, height: 0.044, zoom: 1.04, centerX: -0.057, centerY: 0.008 },
    { angle: -0.885, height: 0.194, zoom: 1.068, centerX: 0.022, centerY: -0.042 },
    { angle: 0, height: 1.544, zoom: 1.031, centerX: -0.049 },
    { angle: -2.686, height: 0.301, zoom: 3.17, centerX: -0.07, centerY: 0.042, centerZ: -0.151 },
    { angle: 1.402, height: 0.929, zoom: 2.045, centerX: -1.321, centerY: -0.114, centerZ: 0.015 },
    { angle: -1.738, height: 0.147, zoom: 13, centerX: -0.216, centerY: 0.039, centerZ: -0.241, select: 4 },
  ],
  paints: [
    { label: 'Super Red', finish: 0xd30811, swatch: '#ed1725', metalness: 0.225 },
    { label: 'Super White', finish: 0xf8f9f6, swatch: '#ffffff', metalness: 0.194 },
    { label: 'Silver Metallic', finish: 0xabb4bc, swatch: '#acb7c1', metalness: 0.594 },
    { label: 'Baltic Blue', finish: 0x103379, swatch: '#2356ad', metalness: 0.48 },
    { label: 'Sunset Orange', finish: 0xff5206, swatch: '#ff7416', metalness: 0.325 },
    { label: 'Black Onyx', finish: 0x0b0c12, swatch: '#15161c', metalness: 0.339 },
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
    box: [1.789, 0.616],
    wheel: [1.275, 0.76, 0.27, 0.24],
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
