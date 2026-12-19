import { createThrottle, beep } from './rev'
import { clamp, mix } from './geometry'
import { startViewer } from '../../../shared/viewer'
import { buildSuperbird } from './car'
import meta from '../car.json'

// Visualizador compartilhado com os ajustes que vieram do projeto original deste carro
// (paleta, enquadramento, luzes e peças articuladas). Fica fora do padrão Zonda da garagem.
startViewer({
  id: meta.id,
  pruneEmpty: true,
  build(viewer) {
    const model = buildSuperbird()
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
    // Faróis escamoteáveis: começam fechados, com as luzes apagadas, e abrem ou fecham com elas (L) em 557 ms.
    let lampOn = false,
      lampHeight = 0,
      lastLamp = 0
    return {
      car: model.car,
      paint: model.finish.paint,
      // O letreiro troca de cor conforme a pintura, como no original.
      setPaint(i) {
        model.script.color.setHex(i === 2 || i === 5 ? 0xfff9e8 : 0x101016)
      },
      lights(on, brake) {
        if (on !== lampOn) {
          lampOn = on
          lastLamp = performance.now()
        }
        model.lights(on, brake)
      },
      tick(_dt, now) {
        if (lampHeight !== Number(lampOn)) {
          const step = Math.max(0, now - lastLamp) / 557
          lampHeight = reduced.matches ? Number(lampOn) : clamp(lampHeight + (lampOn ? step : -step))
          model.popUp(smoothStep(lampHeight))
          lastLamp = now
        }
        if (steering !== rack) {
          const duration = 482 * Math.max(0.52, Math.abs(steering - steeringFrom))
          const elapsed = clamp((now - steeringTime) / duration)
          rack = reduced.matches || elapsed === 1 ? steering : mix(steeringFrom, steering, smoothStep(elapsed))
          model.steer(rack)
        }
        const revving = throttle()
        return lampHeight !== Number(lampOn) || steering !== rack || revving
      },
      parts: [
        { button: 'doors', key: 'd', duration: 835, set: model.openDoors, resetOnR: true, view: 4, closeOn: [6], camera: { fadeTop: 0.6, zoomFrom: 1.16, zoomSpan: 0.71, distance: 0.114, rise: 0.015 } },
        { button: 'hood', key: 'o', duration: 745, set: model.openHood, resetOnR: true, view: 5, closeOn: [4, 6], camera: { fadeTop: 1, zoomFrom: 1.2, zoomSpan: 0.54, distance: 0.174, rise: 0.201 } },
        { button: 'wing', key: 'h', duration: 0, linear: true, initial: true, set: (t) => model.setWing(t > 0), engage: false, notes: { on: 'Aerofólio instalado', off: 'Aerofólio removido' } },
        { button: 'windows', key: 'v', duration: 730, set: model.setWindows, engage: false, notes: { on: 'Vidros abaixados', off: 'Vidros fechados' } },
        { button: 'rims', key: 'w', duration: 0, linear: true, set: (t) => model.setSportWheels(t > 0), engage: false, notes: { on: 'Grafite · 17″', off: 'Rallye · 15″' } },
      ],
      // Sétima pose: close do painel (T, na Cabine). A barra de direção e acelerador aparece no Motor e no close;
      // as setas de direção, só no close.
      controls: [
        { id: 'mfd', key: 't', view: 6, showOn: [4] },
        { id: 'drive', showOn: [5, 6] },
        { id: 'left', showOn: [6] },
        { id: 'right', showOn: [6] },
      ],
      actions: [{ button: 'horn', key: 'n', run: beep, note: 'Beep beep!' }],
    }
  },
  presets: [
    { angle: 0.821, height: 0.161, zoom: 0.898, centerX: 0.017, centerY: 0.071 },
    { angle: 0, height: 0.061, zoom: 0.815, centerX: -0.025, centerY: 0.135 },
    { angle: -0.928, height: 0.157, zoom: 0.917, centerX: 0.132, centerY: 0.119 },
    { angle: 0, height: 1.554, zoom: 0.846, centerX: -0.035, centerY: 0.054 },
    { angle: -0.126, height: 0.18, zoom: 2.831, centerX: -0.081, centerY: 0.084, centerZ: 0.18 },
    { angle: 1.43, height: 1.126, zoom: 1.621, centerX: -1.533, centerY: 0.107, centerZ: 0 },
    { angle: -1.4193, height: 0.339, zoom: 9.7, centerX: -0.505, centerY: 0.097, centerZ: 0.293, select: 4 },
  ],
  paints: [
    { label: 'Vitamin C Orange', finish: 0xf04905, swatch: '#ff520c', metalness: 0.24, vars: { '--lower': '#f04905' } },
    { label: 'Lemon Twist', finish: 0xffcd06, swatch: '#ffdf22', metalness: 0.204, vars: { '--lower': '#ffcd06' } },
    { label: 'Petty Blue', finish: 0x096bc9, swatch: '#168aff', metalness: 0.236, vars: { '--lower': '#096bc9' } },
    { label: 'Alpine White', finish: 0xf5f5ea, swatch: '#fffdef', metalness: 0.18, vars: { '--lower': '#f5f5ea' } },
    { label: 'Limelight', finish: 0x81c833, swatch: '#91de38', metalness: 0.261, vars: { '--lower': '#81c833' } },
    { label: 'Tor Red', finish: 0xc9140b, swatch: '#ed2118', metalness: 0.214, vars: { '--lower': '#c9140b' } },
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
    swayFar: [0.462, 1.74, 0.55],
    fovClose: [4, 5.86, 38.5],
    deepZoom: [4, 17.5],
    jumpZoom: 5,
    jumpCancels: true,
  },
  road: {
    box: [2.103, 0.607],
    wheel: [1.471, 0.741, 0.285, 0.23],
    tail: [3.059, 0.68, 0.89, 0.204],
    beam: [-5.016, 0.637, 2.35, 0.804, 2.525, 3.34],
    bulb: [-2.94, 0.591, 0.71, 0.19],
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
