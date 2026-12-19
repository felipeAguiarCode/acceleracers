import { createThrottle } from './rev'
import { clamp, mix } from './geometry'
import { startViewer } from '../../../shared/viewer'
import { buildF50 } from './car'
import meta from '../car.json'

// Visualizador compartilhado com os ajustes que vieram do projeto original deste carro
// (paleta, enquadramento, luzes e peças articuladas). Fica fora do padrão Zonda da garagem.
startViewer({
  id: meta.id,
  pruneEmpty: true,
  build(viewer) {
    const model = buildF50()
    // Acelerador com som (tecla A): o próprio rev.ts cuida do botão; o conta-giros anima a cada quadro.
    const throttle = createThrottle(document.getElementById('throttle')!, model.setDisplay, viewer.request)
    // Direção no close do painel: Q e E (ou os botões) viram; repetir centraliza; R também centraliza.
    const smoothStep = (t: number) => t * t * (3 - 2 * t)
    const reduced = matchMedia('(prefers-reduced-motion:reduce)')
    const left = document.getElementById('left')!
    const right = document.getElementById('right')!
    let steering = 0,
      rack = 0,
      steeringFrom = 0,
      steeringTime = 0
    function setSteering(direction: number) {
      steeringFrom = rack
      steeringTime = performance.now()
      steering = direction === steering ? 0 : direction
      left.setAttribute('aria-pressed', String(steering === 1))
      right.setAttribute('aria-pressed', String(steering === -1))
      viewer.request()
    }
    left.onclick = () => setSteering(1)
    right.onclick = () => setSteering(-1)
    window.addEventListener('keydown', (e) => {
      if (e.metaKey || e.altKey || e.ctrlKey || e.repeat) return
      const k = e.key.toLowerCase()
      if (k === 'q') setSteering(1)
      if (k === 'e') setSteering(-1)
      if (k === 'r') setSteering(0)
    })
    // Outros materiais da carroceria acompanham o metal da cor escolhida.
    const metal = [0.258, 0.24, 0.225, 0.529, 0.58, 0.365]
    return {
      car: model.car,
      paint: model.finish.paint,
      lights: model.lights,
      setPaint(i) {
        model.tinted.metalness = metal[i]
      },
      tick(_dt, now) {
        if (steering !== rack) {
          const duration = 482 * Math.max(0.52, Math.abs(steering - steeringFrom))
          const elapsed = clamp((now - steeringTime) / duration)
          rack = reduced.matches || elapsed === 1 ? steering : mix(steeringFrom, steering, smoothStep(elapsed))
          model.steer(rack)
        }
        const revving = throttle()
        return steering !== rack || revving
      },
      parts: [
        { button: 'doors', key: 'd', duration: 835, set: model.openDoors, resetOnR: true, view: 4, closeOn: [6], camera: { fadeTop: 0.6, zoomFrom: 1.16, zoomSpan: 0.71, distance: 0.114, rise: 0.015 } },
        { button: 'hood', key: 'o', duration: 745, set: model.openHood, resetOnR: true, view: 5, closeOn: [4, 6], camera: { fadeTop: 1, zoomFrom: 1.2, zoomSpan: 0.54, distance: 0.174, rise: 0.349 } },
        { button: 'roof', key: 'h', duration: 0, linear: true, initial: true, set: (t) => model.setRoof(t > 0), engage: false, notes: { on: 'Berlinetta · Teto instalado', off: 'Barchetta · Teto removido' } },
        { button: 'windows', key: 'v', duration: 730, set: model.setWindows, engage: false, notes: { on: 'Vidros abaixados', off: 'Vidros fechados' } },
        { button: 'rims', key: 'w', duration: 0, linear: true, set: (t) => model.setSportWheels(t > 0), engage: false, notes: { on: 'Antracite · 19″', off: 'Speedline · 18″' } },
      ],
      // Sétima pose: close do painel (T, na Cabine). A barra de direção e acelerador aparece no Motor e no close;
      // as setas de direção, só no close.
      controls: [
        { id: 'mfd', key: 't', view: 6, showOn: [4] },
        { id: 'drive', showOn: [5, 6] },
        { id: 'left', showOn: [6] },
        { id: 'right', showOn: [6] },
      ],
    }
  },
  presets: [
    { angle: 0.81, height: 0.207, zoom: 1.04, centerX: -0.129, centerY: -0.134 },
    { angle: 0, height: 0.057, zoom: 1.007, centerX: -0.124, centerY: -0.052 },
    { angle: -0.905, height: 0.207, zoom: 1.052, centerX: -0.037, centerY: -0.084 },
    { angle: 0, height: 1.542, zoom: 1.03, centerX: -0.124 },
    { angle: -0.417, height: 0.217, zoom: 3.49, centerX: -0.344, centerY: -0.011, centerZ: 0.14 },
    { angle: -1.784, height: 1.034, zoom: 1.7, centerX: 1.293, centerY: 0.012, centerZ: 0 },
    { angle: -1.453, height: 0.276, zoom: 12.07, centerX: -0.47, centerY: -0.042, centerZ: 0.285, select: 4 },
  ],
  paints: [
    { label: 'Rosso Corsa', finish: 0xd7070d, swatch: '#ee1018', metalness: 0.258, vars: { '--lower': '#d7070d' } },
    { label: 'Bianco Avus', finish: 0xfffdf2, swatch: '#fffcf8', metalness: 0.24, vars: { '--lower': '#fffdf2' } },
    { label: 'Giallo Modena', finish: 0xffbd00, swatch: '#ffc100', metalness: 0.225, vars: { '--lower': '#ffbd00' } },
    { label: 'Blu Sera', finish: 0x103981, swatch: '#225bc0', metalness: 0.529, vars: { '--lower': '#103981' } },
    { label: 'Argento', finish: 0xabb1b9, swatch: '#bcc7d6', metalness: 0.58, vars: { '--lower': '#abb1b9' } },
    { label: 'Nero', finish: 0x0a0a0c, swatch: '#18191d', metalness: 0.365, vars: { '--lower': '#0a0a0c' } },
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
    fovClose: [4, 5.86, 38.5],
    deepZoom: [4, 17.5],
    jumpZoom: 5,
    jumpCancels: true,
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
