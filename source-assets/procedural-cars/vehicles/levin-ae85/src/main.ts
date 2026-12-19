import { createThrottle, beep } from './rev'
import { clamp, mix } from './geometry'
import { startViewer } from '../../../shared/viewer'
import { buildLevin } from './car'
import meta from '../car.json'

// Visualizador compartilhado com os ajustes que vieram do projeto original deste carro
// (paleta, enquadramento, luzes e peças articuladas). Fica fora do padrão Zonda da garagem.
startViewer({
  id: meta.id,
  pruneEmpty: true,
  build(viewer) {
    const model = buildLevin()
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
    // Pintura em dois tons: setPaint do carro aplica a cor, a da parte de baixo e o metal (a parte de baixo preta
    // fica fosca, como no original).
    const coat = [[0xffbc10, 0xffbc10, 0.19], [0xfffdf6, 0x191b1e, 0.218], [0xda1017, 0xda1017, 0.188], [0xa5b3bf, 0xa5b3bf, 0.53], [0x123666, 0x13171e, 0.365], [0x212225, 0x212225, 0.44]]
    // Edições prontas (botões no cabeçalho). Não mexem na câmera, para comparar do mesmo ângulo; cada troca passa
    // pelos próprios botões (amostra, rodas, vidros, aerofólio e luzes), com os avisos deles.
    const byId = (id: string) => document.getElementById(id)!
    const pressed = (el: Element, on: boolean) => el.setAttribute('aria-pressed', String(on))
    const swatches = byId('swatches')
    function highlightEdition() {
      const [paint, sport, lowered, wingOn, lit] = [viewer.paintIndex(), viewer.isOpen('rims'), viewer.isOpen('windows'), viewer.isOpen('wing'), viewer.lit()]
      pressed(byId('street'), paint === 0 && !sport && !lowered && !wingOn && !lit)
      pressed(byId('sport'), paint === 1 && sport && lowered && wingOn && lit)
    }
    function setEdition(performanceTrim: boolean) {
      ;(swatches.children[performanceTrim ? 1 : 0] as HTMLButtonElement).click()
      if (viewer.isOpen('rims') !== performanceTrim) byId('rims').click()
      if (viewer.isOpen('windows') !== performanceTrim) byId('windows').click()
      if (viewer.isOpen('wing') !== performanceTrim) byId('wing').click()
      if (viewer.lit() !== performanceTrim) byId('bulbs').click()
      highlightEdition()
      viewer.note(performanceTrim ? 'Sport · Branco Panda' : 'SR · Amarelo')
    }
    byId('street').onclick = () => setEdition(false)
    byId('sport').onclick = () => setEdition(true)
    // S alterna entre as duas.
    window.addEventListener('keydown', (e) => {
      if (e.metaKey || e.altKey || e.ctrlKey || e.repeat) return
      if (e.key.toLowerCase() === 's') setEdition(byId('sport').getAttribute('aria-pressed') !== 'true')
    })
    return {
      car: model.car,
      paint: model.finish.paint,
      lights: model.lights,
      setPaint(i) {
        model.setPaint(coat[i][0], coat[i][1], coat[i][2])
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
        { button: 'hood', key: 'o', duration: 745, set: model.openHood, resetOnR: true, view: 5, closeOn: [4, 6], camera: { fadeTop: 1, zoomFrom: 1.2, zoomSpan: 0.54, distance: 0.108, rise: 0.179 } },
        { button: 'wing', key: 'h', duration: 0, linear: true, set: (t) => model.setWing(t > 0), engage: false, notes: { on: 'Aerofólio instalado', off: 'Aerofólio removido' } },
        { button: 'windows', key: 'v', duration: 730, set: model.setWindows, engage: false, notes: { on: 'Vidros abaixados', off: 'Vidros fechados' } },
        { button: 'rims', key: 'w', duration: 0, linear: true, set: (t) => model.setSportWheels(t > 0), engage: false, notes: { on: 'Oito raios · 15″', off: 'Aço · 13″' } },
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
      changed: highlightEdition,
    }
  },
  presets: [
    { angle: 0.814, height: 0.165, zoom: 1.141, centerX: 0.007, centerY: -0.047 },
    { angle: 0, height: 0.054, zoom: 1.113, centerX: 0.004, centerY: 0.028 },
    { angle: -0.893, height: 0.19, zoom: 1.113, centerX: 0.004, centerY: -0.014 },
    { angle: 0, height: 1.546, zoom: 1.09, centerX: 0.006 },
    { angle: -2.686, height: 0.245, zoom: 3.18, centerX: -0.033, centerY: 0.022, centerZ: -0.193 },
    { angle: 1.398, height: 0.899, zoom: 2.019, centerX: -1.375, centerY: -0.081, centerZ: 0.012 },
    { angle: -1.571, height: 0.329, zoom: 10.32, centerX: -0.422, centerY: -0.015, centerZ: -0.35, select: 4 },
  ],
  paints: [
    { label: 'Amarelo SR', finish: 0xffbc10, swatch: '#ffbe0d', metalness: 0.19, vars: { '--lower': '#ffbc10' } },
    { label: 'Branco Panda', finish: 0xfffdf6, swatch: '#fffdf6', metalness: 0.218, vars: { '--lower': '#191b1e' } },
    { label: 'Vermelho', finish: 0xda1017, swatch: '#ea0e18', metalness: 0.188, vars: { '--lower': '#da1017' } },
    { label: 'Prata metálico', finish: 0xa5b3bf, swatch: '#b4c1cf', metalness: 0.53, vars: { '--lower': '#a5b3bf' } },
    { label: 'Azul meia-noite', finish: 0x123666, swatch: '#22558a', metalness: 0.365, vars: { '--lower': '#13171e' } },
    { label: 'Preto grafite', finish: 0x212225, swatch: '#252529', metalness: 0.44, vars: { '--lower': '#212225' } },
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
    box: [1.786, 0.6],
    boxShift: -0.043,
    wheel: [1.2, 0.68, 0.27, 0.24],
    tail: [2.234, 0.556, 0.89, 0.227],
    beam: [-4.46, 0.637, 2.35, 0.804, 2, 2.84],
    bulb: [-2.29, 0.535, 0.71, 0.215],
    beamColor: [0.85, 0.72, 0.54],
    bulbColor: [0.97, 0.79, 0.56],
    beamGain: 0.192,
    bulbGain: 0.158,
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
