import { createThrottle, beep } from './rev'
import { clamp, mix } from './geometry'
import { startViewer } from '../../../shared/viewer'
import { buildGTO } from './car'
import meta from '../car.json'

// Visualizador compartilhado com os ajustes que vieram do projeto original deste carro
// (paleta, enquadramento, luzes e peças articuladas). Fica fora do padrão Zonda da garagem.
startViewer({
  id: meta.id,
  pruneEmpty: true,
  build(viewer) {
    const model = buildGTO()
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
    // A tampa do motor usa uma cópia da laca (para a animação dela); setPaint do carro pinta as duas.
    const coat = [[0xd50312, 0.235], [0x1246ab, 0.406], [0xfaf9f1, 0.276], [0xabb5c1, 0.59], [0x006053, 0.405], [0x12141c, 0.352]]
    // Edições prontas (botões no cabeçalho). Não mexem na câmera, para comparar do mesmo ângulo; cada troca passa
    // pelos próprios botões (amostra, rodas, vidros, aerofólio e luzes), com os avisos deles.
    const byId = (id: string) => document.getElementById(id)!
    const pressed = (el: Element, on: boolean) => el.setAttribute('aria-pressed', String(on))
    const swatches = byId('swatches')
    type Setup = { paintIndex: number; late: boolean; sport: boolean; lowered: boolean; wingOn: boolean; lit: boolean }
    let late = false
    let beforeSport: Setup | undefined
    const getSetup = (): Setup => ({
      paintIndex: viewer.paintIndex(),
      late,
      sport: viewer.isOpen('rims'),
      lowered: viewer.isOpen('windows'),
      wingOn: viewer.isOpen('wing'),
      lit: viewer.lit(),
    })
    const isSport = () =>
      late && viewer.isOpen('rims') && viewer.isOpen('windows') && viewer.isOpen('wing') && viewer.lit() && viewer.paintIndex() === 1
    function highlightEdition() {
      pressed(byId('street'), !late)
      pressed(byId('facelift'), late && !isSport())
      pressed(byId('sport'), isSport())
    }
    function selectVersion(august: boolean) {
      model.setFacelift(august)
      late = august
      highlightEdition()
      viewer.request()
    }
    function setSetup(config: Setup) {
      selectVersion(config.late)
      ;(swatches.children[config.paintIndex] as HTMLButtonElement).click()
      if (viewer.isOpen('rims') !== config.sport) byId('rims').click()
      if (viewer.isOpen('windows') !== config.lowered) byId('windows').click()
      if (viewer.isOpen('wing') !== config.wingOn) byId('wing').click()
      if (viewer.lit() !== config.lit) byId('bulbs').click()
      highlightEdition()
    }
    // As duas fases de 1998 (janeiro a julho, E-Z16A; agosto a dezembro, GF-Z16A) trocam só as peças externas.
    // Sport guarda a combinação anterior, para comparar, e a devolve ao sair.
    function chooseProduction(august: boolean) {
      if (isSport() && beforeSport) setSetup({ ...beforeSport, late: august })
      else selectVersion(august)
      beforeSport = undefined
      viewer.note(august ? 'Agosto a dezembro · GF-Z16A' : 'Janeiro a julho · E-Z16A')
    }
    function toggleSport() {
      if (isSport()) {
        chooseProduction(beforeSport?.late ?? true)
        return
      }
      beforeSport = getSetup()
      setSetup({ late: true, paintIndex: 1, lit: true, lowered: true, sport: true, wingOn: true })
      viewer.note('Sport · Azul cobalto')
    }
    byId('street').onclick = () => chooseProduction(false)
    byId('facelift').onclick = () => chooseProduction(true)
    byId('sport').onclick = toggleSport
    // 4WS na vista de topo: as rodas traseiras esterçam junto com as dianteiras; o botão mostra o ângulo delas.
    let fourWheelSteering = false
    function setRearSteer(on: boolean) {
      fourWheelSteering = on
      model.setRearSteer(on)
      pressed(byId('rear-steer'), on)
      displaySteering()
      viewer.request()
    }
    function displaySteering() {
      const angle = Math.abs(1.5 * rack)
        .toFixed(1)
        .replace('.', ',')
      byId('rear-steer').textContent = fourWheelSteering ? '4WS · ' + angle + '°' : 'Simular 4WS'
    }
    byId('rear-steer').onclick = () => {
      setRearSteer(!fourWheelSteering)
      if (fourWheelSteering && steering === 0) setSteering(1)
      viewer.note(fourWheelSteering ? '4WS · Ângulo das rodas traseiras' : 'Simulação 4WS desligada')
    }
    // S: Sport; Y: alterna as fases; J: topo com o 4WS; R também desliga o 4WS.
    window.addEventListener('keydown', (e) => {
      if (e.metaKey || e.altKey || e.ctrlKey || e.repeat) return
      const k = e.key.toLowerCase()
      if (k === 's') toggleSport()
      if (k === 'y') chooseProduction(!late)
      if (k === 'j') {
        viewer.go(3)
        byId('rear-steer').click()
      }
      if (k === 'r') setRearSteer(false)
    })
    return {
      car: model.car,
      paint: model.finish.paint,
      lights: model.lights,
      setPaint(i) {
        model.setPaint(coat[i][0], coat[i][1])
      },
      tick(_dt, now) {
        if (steering !== rack) {
          const duration = 482 * Math.max(0.52, Math.abs(steering - steeringFrom))
          const elapsed = clamp((now - steeringTime) / duration)
          rack = reduced.matches || elapsed === 1 ? steering : mix(steeringFrom, steering, smoothStep(elapsed))
          model.steer(rack)
          displaySteering()
        }
        const revving = throttle()
        return steering !== rack || revving
      },
      parts: [
        { button: 'doors', key: 'd', duration: 835, set: model.openDoors, resetOnR: true, view: 4, closeOn: [6], camera: { fadeTop: 0.6, zoomFrom: 1.16, zoomSpan: 0.71, distance: 0.114, rise: 0.015 } },
        { button: 'hood', key: 'o', duration: 745, set: model.openHood, resetOnR: true, view: 5, closeOn: [4, 6], camera: { fadeTop: 1, zoomFrom: 1.2, zoomSpan: 0.54, distance: 0.108, rise: 0.179 } },
        { button: 'wing', key: 'h', duration: 0, linear: true, initial: true, set: (t) => model.setWing(t > 0), engage: false, notes: { on: 'Aerofólio instalado', off: 'Aerofólio removido' } },
        { button: 'windows', key: 'v', duration: 730, set: model.setWindows, engage: false, notes: { on: 'Vidros abaixados', off: 'Vidros fechados' } },
        { button: 'rims', key: 'w', duration: 0, linear: true, set: (t) => model.setSportWheels(t > 0), engage: false, notes: { on: 'Bronze · 18″', off: 'Prata · 18″' } },
      ],
      // Sétima pose: close do painel (T, na Cabine). A barra de direção e acelerador aparece no Topo, no Motor e
      // no close: as setas ficam fora do Motor, o acelerador fora do Topo e o 4WS só no Topo.
      controls: [
        { id: 'mfd', key: 't', view: 6, showOn: [4] },
        { id: 'drive', showOn: [3, 5, 6] },
        { id: 'left', showOn: [0, 1, 2, 3, 4, 6] },
        { id: 'right', showOn: [0, 1, 2, 3, 4, 6] },
        { id: 'throttle', showOn: [0, 1, 2, 4, 5, 6] },
        { id: 'rear-steer', showOn: [3] },
      ],
      actions: [{ button: 'horn', key: 'n', run: beep, note: 'Buzina bitonal' }],
      changed: highlightEdition,
      fileName: () => meta.id + (isSport() ? '-sport' : late ? '-agosto' : ''),
    }
  },
  presets: [
    { angle: 0.802, height: 0.188, zoom: 1.064, centerX: -0.111, centerY: -0.053 },
    { angle: 0, height: 0.044, zoom: 1.032, centerX: -0.165, centerY: 0.008 },
    { angle: -0.885, height: 0.18, zoom: 1.063, centerX: -0.074, centerY: -0.015 },
    { angle: 0, height: 1.544, zoom: 1.031, centerX: -0.166 },
    { angle: -2.68, height: 0.288, zoom: 3.03, centerX: -0.067, centerY: 0.027, centerZ: -0.174 },
    { angle: 1.402, height: 0.929, zoom: 1.957, centerX: -1.398, centerY: -0.135, centerZ: 0.015 },
    { angle: -1.775, height: 0.176, zoom: 13, centerX: -0.229, centerY: 0.018, centerZ: -0.211, select: 4 },
  ],
  paints: [
    { label: 'Passion Red', finish: 0xd50312, swatch: '#ec1325', metalness: 0.235, vars: { '--lower': '#d50312' } },
    { label: 'Azul cobalto', finish: 0x1246ab, swatch: '#2867d6', metalness: 0.406, vars: { '--lower': '#1246ab' } },
    { label: 'Branco pérola', finish: 0xfaf9f1, swatch: '#fffef7', metalness: 0.276, vars: { '--lower': '#faf9f1' } },
    { label: 'Prata metálico', finish: 0xabb5c1, swatch: '#bfc5ce', metalness: 0.59, vars: { '--lower': '#abb5c1' } },
    { label: 'Verde esmeralda', finish: 0x006053, swatch: '#058a79', metalness: 0.405, vars: { '--lower': '#006053' } },
    { label: 'Preto ônix', finish: 0x12141c, swatch: '#16181f', metalness: 0.352, vars: { '--lower': '#12141c' } },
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
    jumpCancels: true,
  },
  road: {
    box: [1.834, 0.631],
    boxShift: 0.096,
    wheel: [1.235, 0.785, 0.27, 0.24],
    tail: [2.382, 0.68, 0.89, 0.204],
    beam: [-4.46, 0.637, 2.35, 0.804, 2, 2.84],
    bulb: [-2.602, 0.591, 0.71, 0.19],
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
