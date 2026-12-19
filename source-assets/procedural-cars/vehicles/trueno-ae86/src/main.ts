import { createThrottle } from './rev'
import { clamp, mix } from './geometry'
import { startViewer } from '../../../shared/viewer'
import { buildTrueno } from './car'
import meta from '../car.json'

// Visualizador compartilhado com os ajustes que vieram do projeto original deste carro
// (paleta, enquadramento, luzes e peças articuladas). Fica fora do padrão Zonda da garagem.
startViewer({
  id: meta.id,
  pruneEmpty: true,
  build(viewer) {
    const model = buildTrueno()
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
    // Faróis escamoteáveis: sobem e descem junto com as luzes (L), em 465 ms.
    let lampOn = true,
      lampHeight = 1,
      lastLamp = 0
    // Pintura em dois tons: a parte de baixo troca de cor junto com a amostra e recebe o mesmo metal da laca.
    const lower = [[0x1a1b1e, 0.264], [0x161719, 0.216], [0x292b31, 0.478], [0x151617, 0.191], [0x14161a, 0.325], [0x0e1015, 0.339]]
    return {
      car: model.car,
      paint: model.finish.paint,
      setPaint(i) {
        model.finish.lower.color.setHex(lower[i][0])
        model.finish.lower.metalness = lower[i][1]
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
          const step = Math.max(0, now - lastLamp) / 465
          lampHeight = reduced.matches ? Number(lampOn) : clamp(lampHeight + (lampOn ? step : -step))
          model.raiseLamps(smoothStep(lampHeight))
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
        { button: 'doors', key: 'd', duration: 835, set: model.openDoors, view: 4, closeOn: [6], camera: { fadeTop: 0.6, zoomFrom: 1.16, zoomSpan: 0.71, distance: 0.114, rise: 0.015 } },
        { button: 'hood', key: 'o', duration: 745, set: model.openHood, view: 5, closeOn: [4, 6], camera: { fadeTop: 1, zoomFrom: 1.2, zoomSpan: 0.54, distance: 0.108, rise: 0.179 } },
        { button: 'wing', key: 'h', duration: 0, linear: true, initial: true, set: (t) => model.setWing(t > 0), notes: { on: 'Com aerofólio', off: 'Sem aerofólio' } },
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
    { angle: 0.842, height: 0.177, zoom: 1.123, centerX: -0.029, centerY: -0.016 },
    { angle: 0, height: 0.054, zoom: 1.113, centerX: 0.004, centerY: 0.028 },
    { angle: -0.893, height: 0.19, zoom: 1.113, centerX: 0.004, centerY: -0.014 },
    { angle: 0, height: 1.546, zoom: 1.09, centerX: 0.006 },
    { angle: -2.686, height: 0.301, zoom: 3.412, centerX: -0.105, centerY: 0.015, centerZ: -0.193 },
    { angle: 1.398, height: 0.899, zoom: 2.019, centerX: -1.375, centerY: -0.081, centerZ: 0.012 },
    { angle: -1.571, height: 0.329, zoom: 10.86, centerX: -0.424, centerY: 0.012, centerZ: -0.35, select: 4 },
  ],
  paints: [
    { label: 'Branco Panda', finish: 0xfffdf7, swatch: '#fffdf7', metalness: 0.264, vars: { '--lower': '#1a1b1e' } },
    { label: 'Vermelho', finish: 0xdd1315, swatch: '#ec232a', metalness: 0.216, vars: { '--lower': '#161719' } },
    { label: 'Prata', finish: 0xb9bdc2, swatch: '#b9bdc2', metalness: 0.478, vars: { '--lower': '#292b31' } },
    { label: 'Amarelo', finish: 0xffbb12, swatch: '#ffc229', metalness: 0.191, vars: { '--lower': '#151617' } },
    { label: 'Azul profundo', finish: 0x16396e, swatch: '#28589f', metalness: 0.325, vars: { '--lower': '#14161a' } },
    { label: 'Preto', finish: 0x0e1015, swatch: '#1b1b20', metalness: 0.339, vars: { '--lower': '#0e1015' } },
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
  },
  road: {
    box: [1.786, 0.6],
    boxShift: -0.043,
    wheel: [1.2, 0.68, 0.27, 0.24],
    tail: [2.234, 0.556, 0.89, 0.227],
    beam: [-4.46, 0.637, 2.35, 0.804, 2, 2.84],
    bulb: [-2.29, 0.466, 0.71, 0.215],
    beamColor: [0.85, 0.72, 0.54],
    bulbColor: [0.97, 0.594, 0.065],
    beamGain: 0.192,
    bulbGain: 0.33,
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
