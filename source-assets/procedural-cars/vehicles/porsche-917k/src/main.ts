import { createThrottle } from './rev'
import { startViewer } from '../../../shared/viewer'
import { clamp, mix } from './geometry'
import { build917K } from './car'
import { schemes } from './livery'
import meta from '../car.json'

const smoothStep = (t: number) => t * t * (3 - 2 * t)

// Visualizador compartilhado com os ajustes que vieram do projeto original deste carro
// (decorações, enquadramento, luzes, peças, painel, acelerador e direção). Fica fora do padrão Zonda da garagem.
startViewer({
  id: meta.id,
  pruneEmpty: true,
  build(viewer) {
    const model = build917K()
    // Esquema de cores (amostras) e decoração de corrida (tecla H) são aplicados juntos pelo carro.
    let scheme = 0,
      marked = true
    // Acelerador com som (tecla A): o rev.ts cuida do botão; o conta-giros e a ventoinha do motor acompanham.
    let lastFan = 0
    const throttle = createThrottle(
      document.getElementById('throttle')!,
      (rpm) => {
        model.setDisplay(rpm)
        const now = performance.now()
        model.fan.rotation.y -= Math.min(0.06, (now - lastFan) / 1000) * (rpm / 204)
        lastFan = now
      },
      viewer.request,
    )
    // Direção no close do painel: Q e E (ou os botões) viram; repetir centraliza; R também centraliza.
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
      setPaint(index) {
        scheme = index
        model.setScheme(scheme, marked)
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
        { button: 'doors', key: 'd', duration: 835, set: model.openDoors, view: 4, closeOn: [6], camera: { fadeTop: 0.6, zoomFrom: 1.16, zoomSpan: 0.71, distance: 0.167, rise: 0.015 } },
        { button: 'hood', key: 'o', duration: 306, set: model.openHood, view: 5, closeOn: [4, 6] },
        {
          button: 'wing',
          key: 'h',
          duration: 0,
          linear: true,
          initial: true,
          set: (t) => {
            marked = t > 0
            model.setScheme(scheme, marked)
          },
          notes: { on: 'Pintura de corrida', off: 'Pintura lisa' },
        },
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
    { angle: 0.845, height: 0.229, zoom: 1.108, centerX: -0.079, centerY: -0.053 },
    { angle: 0, height: 0.063, zoom: 1.106, centerX: -0.079, centerY: 0.016 },
    { angle: -0.889, height: 0.232, zoom: 1.083, centerX: -0.052, centerY: -0.012 },
    { angle: 0, height: 1.552, zoom: 1.071, centerX: -0.07 },
    { angle: -2.429, height: 0.517, zoom: 3.68, centerX: -0.565, centerY: -0.055, centerZ: -0.085 },
    { angle: -1.108, height: 0.91, zoom: 2.173, centerX: 0.732, centerY: -0.001, centerZ: 0.017 },
    { angle: -1.661, height: 0.257, zoom: 9.48, centerX: -0.892, centerY: -0.052, centerZ: -0.115, select: 4 },
  ],
  paints: schemes.map(({ label, swatch }) => ({ label, swatch })),
  view: {
    x: 0.067,
    sway: 0.137,
    y: 0.472,
    yTop: 0.038,
    span: 5.79,
    spanTall: 3.42,
    spanMin: 5.41,
    zoomMax: 3.87,
    tone: 'neutral',
    exposure: 1.003,
    swayFar: [0.261, 1.74, 0.55],
    fovClose: [4, 9, 27],
    deepZoom: [4, 17.5],
    jumpZoom: 5,
  },
  road: {
    box: [1.557, 0.69],
    boxShift: 0.03,
    wheel: [1.15, 0.768, 0.27, 0.24],
    tail: [2.134, 0.52, 0.89, 0.204],
    beam: [-4.46, 0.637, 2.35, 0.804, 2, 2.84],
    bulb: [-2.383, 0.591, 0.71, 0.19],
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
