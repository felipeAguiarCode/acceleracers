import { getDisplayAnimation } from './display'
import { createThrottle, beep } from './rev'
import { clamp, mix } from './geometry'
import { startViewer } from '../../../shared/viewer'
import { buildMR2 } from './car'
import meta from '../car.json'

// Visualizador compartilhado com os ajustes que vieram do projeto original deste carro
// (paleta, enquadramento, luzes e peças articuladas). Fica fora do padrão Zonda da garagem.
startViewer({
  id: meta.id,
  pruneEmpty: true,
  build(viewer) {
    const model = buildMR2()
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
    // Pintura em dois tons com friso: setPaint do carro aplica a cor, o metal, a parte de baixo e o friso.
    const coat = [[0xfaf9f3, 0.176, 0x9fa4ae, 0x777b83], [0x12549a, 0.476, 0x2c4262, 0x191b22], [0xd40b13, 0.198, 0xd40b13, 0x242227], [0x004335, 0.416, 0xb09c77, 0x86734f], [0xb2b9c6, 0.59, 0xb2b9c6, 0x272934], [0x0e1016, 0.32, 0x333740, 0x1b1d26]]
    // Edições prontas (botões no cabeçalho). Não mexem na câmera, para comparar do mesmo ângulo; cada troca passa
    // pelos próprios botões (amostra, rodas, vidros, aerofólio e luzes), com os avisos deles.
    const byId = (id: string) => document.getElementById(id)!
    const pressed = (el: Element, on: boolean) => el.setAttribute('aria-pressed', String(on))
    const swatches = byId('swatches')
    type Setup = { paintIndex: number; sport: boolean; lowered: boolean; roofOpen: boolean; podsUp: boolean; lit: boolean }
    let beforeSport: Setup | undefined
    const getSetup = (): Setup => ({
      paintIndex: viewer.paintIndex(),
      sport: viewer.isOpen('rims'),
      lowered: viewer.isOpen('windows'),
      roofOpen: viewer.isOpen('roof'),
      podsUp: viewer.isOpen('pods'),
      lit: viewer.lit(),
    })
    const isSport = () =>
      viewer.isOpen('rims') &&
      viewer.isOpen('roof') &&
      viewer.isOpen('windows') &&
      viewer.isOpen('pods') &&
      viewer.lit() &&
      viewer.paintIndex() === 2
    const isOriginal = () =>
      !viewer.isOpen('rims') &&
      !viewer.isOpen('roof') &&
      !viewer.isOpen('windows') &&
      !viewer.isOpen('pods') &&
      !viewer.lit() &&
      viewer.paintIndex() === 0
    // Exposição: portas, tampa do motor e porta-malas abertos.
    const isDisplay = () => viewer.isOpen('doors') && viewer.isOpen('hood') && viewer.isOpen('trunk')
    function highlightEdition() {
      pressed(byId('street'), isOriginal())
      pressed(byId('sport'), isSport())
      pressed(byId('display'), isDisplay())
    }
    function setSetup(config: Setup) {
      ;(swatches.children[config.paintIndex] as HTMLButtonElement).click()
      if (viewer.isOpen('rims') !== config.sport) byId('rims').click()
      if (viewer.isOpen('windows') !== config.lowered) byId('windows').click()
      if (viewer.isOpen('roof') !== config.roofOpen) byId('roof').click()
      if (viewer.lit() !== config.lit) byId('bulbs').click()
      viewer.setPart('pods', config.podsUp)
      highlightEdition()
    }
    // Sport guarda a combinação anterior, para comparar, e a devolve ao sair.
    const standard = { paintIndex: 0, roofOpen: false, lit: false, lowered: false, sport: false, podsUp: false }
    function toggleSport() {
      if (isSport()) {
        setSetup(beforeSport ?? standard)
        beforeSport = undefined
        return
      }
      beforeSport = getSetup()
      setSetup({ paintIndex: 2, roofOpen: true, lit: true, lowered: true, sport: true, podsUp: true })
      viewer.note('Sport · Super Red')
    }
    byId('street').onclick = () => {
      setSetup(standard)
      beforeSport = undefined
      viewer.note('Original · Branco e prata')
    }
    // A exposição ergue os faróis; ao fechar (ou com R), eles voltam como estavam, a não ser que as luzes estejam acesas.
    let prevPods = false
    byId('display').onclick = () => {
      const open = !isDisplay()
      if (open) prevPods = viewer.isOpen('pods')
      viewer.go(0)
      viewer.setPart('doors', open)
      viewer.setPart('hood', open)
      viewer.setPart('trunk', open)
      viewer.setPart('pods', open || prevPods || viewer.lit())
      if (open) viewer.note('Exposição · AW11')
    }
    byId('sport').onclick = toggleSport
    // Na Traseira, o botão do painel vira "Ver porta-malas" e leva à oitava pose (também pela tecla 7).
    let luggageView = false
    const mfd = byId('mfd')
    mfd.onclick = () => viewer.go(viewer.selected(2) ? 7 : 6, false)
    function onView(index: number) {
      luggageView = index === 7
      mfd.querySelector('span')!.textContent = index === 2 ? 'Ver porta-malas' : 'Ver painel'
      mfd.title = index === 2 ? 'Ver porta-malas (7)' : 'Ver painel (T)'
    }
    // Botão do porta-malas: na pose dele, volta à Traseira; no Motor, vai à Traseira antes de abrir.
    function pressTrunk() {
      if (luggageView) {
        viewer.go(2)
        return
      }
      if (viewer.selected(5)) viewer.go(2)
      viewer.setPart('trunk', !viewer.isOpen('trunk'))
      viewer.note(viewer.isOpen('trunk') ? 'Porta-malas aberto' : 'Porta-malas fechado')
    }
    // S: Sport; X: Exposição; T: painel; 7: porta-malas.
    window.addEventListener('keydown', (e) => {
      if (e.metaKey || e.altKey || e.ctrlKey || e.repeat) return
      const k = e.key.toLowerCase()
      if (k === 's') toggleSport()
      if (k === 'x') byId('display').click()
      if (k === 't') viewer.go(6, false)
      if (k === '7') viewer.go(7, false)
      if (k === 'r' && isDisplay()) viewer.setPart('pods', prevPods || viewer.lit())
    })
    return {
      car: model.car,
      paint: model.finish.paint,
      lights: model.lights,
      setPaint(i) {
        model.setPaint(coat[i][0], coat[i][1], coat[i][2], coat[i][3])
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
        { button: 'doors', key: 'd', duration: 835, set: model.openDoors, resetOnR: true, view: 4, closeOn: [6, 7], camera: { fadeTop: 0.6, zoomFrom: 1.16, zoomSpan: 0.71, distance: 0.085, rise: 0.007 } },
        { button: 'hood', key: 'o', duration: 745, set: model.openHood, resetOnR: true, view: 5, closeOn: [4, 6, 7], camera: { fadeTop: 1, zoomFrom: 1.2, zoomSpan: 0.54, distance: 0.045, rise: 0.084, maxWith: ['trunk'] } },
        { button: 'trunk', key: 'k', duration: 801, set: model.openTrunk, engage: false, resetOnR: true, view: 7, closeOn: [4, 5, 6], closeOnLeave: true, press: pressTrunk },
        { button: 'roof', key: 'u', duration: 0, linear: true, set: (t) => model.setRoof(!(t > 0)), engage: false, notes: { on: 'T-bar · Painéis removidos', off: 'T-bar · Painéis instalados' } },
        { button: 'pods', key: 'h', duration: 535, set: model.setPods, engage: false, followLights: true, darkWhenClosed: true, notes: { on: 'Faróis elevados', off: 'Faróis recolhidos' } },
        { button: 'windows', key: 'v', duration: 730, set: model.setWindows, engage: false, notes: { on: 'Vidros abaixados', off: 'Vidros fechados' } },
        { button: 'rims', key: 'w', duration: 0, linear: true, set: (t) => model.setSportWheels(t > 0), engage: false, notes: { on: 'Grafite · 15″', off: 'Prata · 14″' } },
      ],
      // Sétima pose: close do painel (T, na Cabine); oitava: porta-malas (7, na Traseira). A barra de direção e acelerador aparece no Topo, no Motor e
      // no close: as setas ficam fora do Motor, o acelerador fora do Topo.
      controls: [
        { id: 'mfd', showOn: [2, 4] },
        { id: 'drive', showOn: [3, 5, 6] },
        { id: 'left', showOn: [0, 1, 2, 3, 4, 6, 7] },
        { id: 'right', showOn: [0, 1, 2, 3, 4, 6, 7] },
        { id: 'throttle', showOn: [0, 1, 2, 4, 5, 6, 7] },
      ],
      actions: [{ button: 'horn', key: 'n', run: beep, note: 'Buzina bitonal' }],
      changed: highlightEdition,
      onView,
      fileName: () => meta.id + (isDisplay() ? '-exposicao' : isSport() ? '-sport' : ''),
      // Na exposição, o GLB leva a animação dos faróis, das portas, da tampa do motor e do porta-malas (8 s, display.ts).
      animations: (root) =>
        isDisplay()
          ? [
              getDisplayAnimation(
                model,
                root,
                smoothStep(viewer.amount('doors')),
                smoothStep(viewer.amount('hood')),
                smoothStep(viewer.amount('trunk')),
                smoothStep(viewer.amount('pods')),
              ),
            ]
          : [],
    }
  },
  presets: [
    { angle: 2.325, height: 0.207, zoom: 1.107, centerX: -0.133, centerY: -0.066 },
    { angle: Math.PI, height: 0.048, zoom: 1.158, centerX: -0.097, centerY: 0.007 },
    { angle: -0.88, height: 0.213, zoom: 1.115, centerX: -0.049, centerY: -0.058 },
    { angle: 0, height: 1.55, zoom: 1.095, centerX: -0.096 },
    { angle: -2.653, height: 0.278, zoom: 3.28, centerX: -0.121, centerY: 0.012, centerZ: -0.141 },
    { angle: -1.64, height: 1.106, zoom: 2.16, centerX: 0.847, centerY: 0.098, centerZ: 0 },
    { angle: -1.736, height: 0.312, zoom: 12.41, centerX: -0.392, centerY: -0.023, centerZ: -0.211, select: 4 },
    { angle: -1.916, height: 1.299, zoom: 3.23, centerX: 1.563, centerY: 0.224, centerZ: 0, select: 2 },
  ],
  paints: [
    { label: 'Branco e prata', finish: 0xfaf9f3, swatch: '#fffef6', metalness: 0.176, vars: { '--lower': '#9fa4ae' } },
    { label: 'Azul metálico', finish: 0x12549a, swatch: '#2271c7', metalness: 0.476, vars: { '--lower': '#2c4262' } },
    { label: 'Super Red', finish: 0xd40b13, swatch: '#f20e1c', metalness: 0.198, vars: { '--lower': '#d40b13' } },
    { label: 'Verde e bege', finish: 0x004335, swatch: '#006751', metalness: 0.416, vars: { '--lower': '#b09c77' } },
    { label: 'Prata metálico', finish: 0xb2b9c6, swatch: '#d7dce2', metalness: 0.59, vars: { '--lower': '#b2b9c6' } },
    { label: 'Preto e grafite', finish: 0x0e1016, swatch: '#12151b', metalness: 0.32, vars: { '--lower': '#333740' } },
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
    swayFar: [0.116, 1.74, 0.55],
    swayFlip: [2.15, 0.7],
    fovClose: [4, 9, 31],
    deepZoom: [4, 17.5],
    jumpZoom: 5,
    jumpCancels: true,
  },
  road: {
    box: [1.61, 0.565],
    boxShift: 0.036,
    wheel: [1.16, 0.72, 0.27, 0.24],
    tail: [2.008, 0.68, 0.89, 0.204],
    beam: [-4.46, 0.637, 2.35, 0.804, 2, 2.84],
    bulb: [-2.19, 0.545, 0.71, 0.19],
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
