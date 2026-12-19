import { createThrottle, beep } from './rev'
import { clamp, mix } from './geometry'
import { startViewer } from '../../../shared/viewer'
import { build350Z } from './car'
import meta from '../car.json'

// Visualizador compartilhado com os ajustes que vieram do projeto original deste carro
// (paleta, enquadramento, luzes e peças articuladas). Fica fora do padrão Zonda da garagem.
startViewer({
  id: meta.id,
  pruneEmpty: true,
  build(viewer) {
    const model = build350Z()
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
    return {
      car: model.car,
      paint: model.finish.paint,
      lights: model.lights,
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
        { button: 'hood', key: 'o', duration: 745, set: model.openHood, resetOnR: true, view: 5, closeOn: [4, 6], camera: { fadeTop: 1, zoomFrom: 1.2, zoomSpan: 0.54, distance: 0.174, rise: 0.201 } },
        { button: 'wing', key: 'h', duration: 0, linear: true, initial: true, set: (t) => model.setWing(t > 0), engage: false, notes: { on: 'Aerofólio instalado', off: 'Aerofólio removido' } },
        { button: 'windows', key: 'v', duration: 730, set: model.setWindows, engage: false, notes: { on: 'Vidros abaixados', off: 'Vidros fechados' } },
        { button: 'rims', key: 'w', duration: 0, linear: true, set: (t) => model.setSportWheels(t > 0), engage: false, notes: { on: 'Bronze · 19″', off: 'RAYS · 18″' } },
      ],
      // Sétima pose: close do painel (T, na Cabine). A barra de direção e acelerador aparece no Motor e no close;
      // as setas de direção, só no close.
      controls: [
        { id: 'mfd', key: 't', view: 6, showOn: [4] },
        { id: 'drive', showOn: [5, 6] },
        { id: 'left', showOn: [6] },
        { id: 'right', showOn: [6] },
      ],
      actions: [{ button: 'horn', key: 'n', run: beep, note: 'Buzina bitonal' }],
    }
  },
  presets: [
    { angle: 0.758, height: 0.163, zoom: 1.09, centerX: 0.058, centerY: -0.042 },
    { angle: 0, height: 0.062, zoom: 1.075, centerX: -0.042, centerY: -0.003 },
    { angle: -0.839, height: 0.166, zoom: 1.101, centerX: -0.096, centerY: -0.047 },
    { angle: 0, height: 1.552, zoom: 1.076, centerX: -0.047, centerY: 0.028 },
    { angle: -0.248, height: 0.196, zoom: 2.81, centerX: -0.075, centerY: 0.098, centerZ: 0.187 },
    { angle: 1.46, height: 1.101, zoom: 1.715, centerX: -1.39, centerY: 0.071, centerZ: 0 },
    { angle: -1.351, height: 0.398, zoom: 9.94, centerX: -0.459, centerY: 0.061, centerZ: 0.241, select: 4 },
  ],
  paints: [
    { label: 'Le Mans Sunset', finish: 0xe76c19, swatch: '#f37623', metalness: 0.397, vars: { '--lower': '#e76c19' } },
    { label: 'Silverstone', finish: 0x76808a, swatch: '#939ea9', metalness: 0.556, vars: { '--lower': '#76808a' } },
    { label: 'Daytona Blue', finish: 0x134bba, swatch: '#1f62df', metalness: 0.358, vars: { '--lower': '#134bba' } },
    { label: 'White Pearl', finish: 0xedece2, swatch: '#fffdf4', metalness: 0.228, vars: { '--lower': '#edece2' } },
    { label: 'Super Black', finish: 0x18191e, swatch: '#1c1d22', metalness: 0.418, vars: { '--lower': '#18191e' } },
    { label: 'Redline', finish: 0xce0a14, swatch: '#e71c29', metalness: 0.182, vars: { '--lower': '#ce0a14' } },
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
    swayFar: [0.298, 1.74, 0.55],
    fovClose: [4, 5.86, 38.5],
    deepZoom: [4, 17.5],
    jumpZoom: 5,
    jumpCancels: true,
  },
  road: {
    box: [1.575, 0.609],
    wheel: [1.325, 0.769, 0.285, 0.23],
    tail: [2.442, 0.68, 0.89, 0.204],
    beam: [-4.364, 0.637, 2.35, 0.804, 1.959, 2.667],
    bulb: [-2.315, 0.591, 0.71, 0.19],
    beamColor: [0.801, 0.899, 1],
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
