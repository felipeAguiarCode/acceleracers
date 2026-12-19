import { getDisplayAnimation } from './display'
import { createThrottle, beep, setRallySound } from './rev'
import * as T from 'three'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { buildCelica } from './car'
import { softboxes } from './light'
import { createRoad } from './road'
import { PI, clamp, mix } from './geometry'

const byId = (id: string) => document.getElementById(id)!
const canvas = byId('view') as HTMLCanvasElement
const ui = document.body.classList
const cameraButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('button[data-shot]'))
const pressed = (el: Element, selected: boolean) => el.setAttribute('aria-pressed', String(selected))
const selectView = (index: number) =>
  cameraButtons.forEach((button, i) => pressed(button, i === index))
const FALLBACK = ['@front@', '@profile@', '@rear@', '@top@', '@doors@', '@engine@']

const PAINTS = [
  { label: 'Super Red', finish: 0xda0c16, metal: 0.205, swatch: '#f01b24' },
  { label: 'Azul metálico', finish: 0x113b9a, metal: 0.39, swatch: '#2763d5' },
  { label: 'Super White', finish: 0xf7f7f1, metal: 0.143, swatch: '#fffffd' },
  { label: 'Verde profundo', finish: 0x014436, metal: 0.458, swatch: '#07725b' },
  { label: 'Prata metálico', finish: 0xadb3be, metal: 0.58, swatch: '#bfc6ce' },
  { label: 'Preto', finish: 0x101217, metal: 0.263, swatch: '#12151b' },
]
const PRESETS = [
  { angle: 0.857, height: 0.213, zoom: 1.083, centerX: -0.185, centerY: -0.039 },
  { angle: 0, height: 0.049, zoom: 1.048, centerX: 0.022, centerY: 0.023 },
  { angle: -0.884, height: 0.206, zoom: 1.059, centerX: 0.039, centerY: 0.012 },
  { angle: 0, height: 1.545, zoom: 1.06, centerX: -0.092 },
  { angle: -3.147, height: 0.202, zoom: 2.959, centerX: 0.028, centerY: 0.073, centerZ: -0.172 },
  { angle: 1.448, height: 1.067, zoom: 2.59, centerX: -1.407, centerY: -0.022, centerZ: 0 },
  { angle: -1.689, height: 0.317, zoom: 10.72, centerX: -0.446, centerY: -0.001, centerZ: -0.269 },
  { angle: -1.786, height: 0.692, zoom: 2.55, centerX: 1.603, centerY: 0.045, centerZ: -0.01 },
  { angle: 2.01, height: 0.377, zoom: 9.96, centerX: 0.104, centerY: 0.076, centerZ: 0.061 },
].map((view) => ({ centerZ: 0, centerY: 0, ...view }))
type Pose = (typeof PRESETS)[number]
function showImages() {
  ui.add('fallback', 'ready')
  const view = (i: number) => {
    selectView(i)
    byId('still').style.backgroundImage = 'url(' + FALLBACK[i] + ')'
  }
  byId('toast').textContent = 'Prévia em imagens. Para girar o modelo, abra o HTML com WebGL 2 ativo.'
  cameraButtons.forEach((e, i) => (e.onclick = () => view(i)))
  view(0)
}
function download(blob: Blob, file: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = file
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 60000)
}

function viewer() {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: true,
  })
  renderer.toneMapping = T.NeutralToneMapping
  renderer.toneMappingExposure = 1.003
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(25, 1, 0.04, 160)
  const road = createRoad(scene)
  const setStudio = softboxes(scene, renderer)
  const model = buildCelica()
  scene.add(model.car)
  const isReduced = matchMedia('(prefers-reduced-motion:reduce)')
  let studio = false,
    lit = false,
    doors = false,
    opening = 0,
    lastMove = 0,
    raised = false,
    lift = 0,
    lastLift = 0,
    high = false,
    brake = false,
    auto = false,
    last = 0,
    timeout = 0,
    exporting = false
  let current = { ...PRESETS[0] },
    target = { ...current },
    transition: { from: Pose; start: number } | null = null
  let scheduled = false
  const note = (msg: string) => {
    ui.add('engaged')
    byId('toast').textContent = msg
    byId('toast').classList.add('show')
    clearTimeout(timeout)
    timeout = window.setTimeout(() => byId('toast').classList.remove('show'), 1850)
  }
  function render() {
    const { angle: a, height: h, zoom } = current
    const aspect = innerWidth / innerHeight
    const portrait = aspect < 0.91
    const top = clamp((h - 0.4) / 0.92)
    const fit = Math.max(1, Math.min(1.78, aspect * 1.06))
    const span = Math.min(5.79 / fit, (3.42 * 1.78) / Math.min(aspect, 1.88))
    let fov = (2 * Math.atan(Math.max(span, 5.41 / aspect) / 15.54) * 180) / PI
    fov += top * 1.4 + clamp((zoom - 4) / 4.1) * (49 - 11 * clamp((zoom - 9.96) / 0.76))
    if (zoom > 5) fov = Math.min(fov, portrait ? 98 : 76)
    const extension = smoothStep(opening) * (1 - 0.6 * top) * (1 - clamp((zoom - 1.16) / 0.71))
    const lidLift =
      Math.max(smoothStep(lift), smoothStep(trunkProgress)) *
      (1 - top) *
      (1 - clamp((zoom - 1.2) / 0.54))
    const d = (7.77 * (1 + extension * 0.123 + lidLift * 0.106)) / zoom
    camera.aspect = aspect
    camera.fov = fov
    const x = current.centerX + 0.067 - 0.137 * Math.sin(2 * a) * (1 - top) * Math.min(zoom, 1)
    const y = current.centerY + 0.618 + 0.028 * top + 0.015 * extension + lidLift * 0.321
    camera.position.set(
      x - d * Math.sin(a) * Math.cos(h),
      y + d * Math.sin(h),
      current.centerZ + d * Math.cos(a) * Math.cos(h),
    )
    camera.lookAt(x, y, current.centerZ)
    camera.setViewOffset(
      innerWidth,
      innerHeight,
      0,
      portrait ? innerHeight * 0.063 : 0,
      innerWidth,
      innerHeight,
    )
    camera.updateProjectionMatrix()
    renderer.render(scene, camera)
  }
  const smoothStep = (t: number) => t * t * (3 - 2 * t)
  const throttle = createThrottle(byId('throttle'), model.setDisplay, request)
  let lowered = false
  let glassPosition = 0
  let glassTime = 0
  let sport = false
  let paintIndex = 0
  let livery = false
  let fog = false,
    trunkOpen = false,
    trunkTime = 0,
    trunkProgress = 0
  let wing = true

  type Setup = {
    paintIndex: number
    livery: boolean
    sport: boolean
    lowered: boolean
    wing: boolean
    fog: boolean
    high: boolean
    lit: boolean
  }
  let beforeSport: Setup | undefined
  function getSetup(): Setup {
    return { paintIndex, livery, sport, lowered, wing, fog, high, lit }
  }
  byId('windows').onclick = () => {
    lowered = !lowered
    glassTime = performance.now()
    pressed(byId('windows'), lowered)
    highlightEdition()
    note(lowered ? 'Vidros abaixados' : 'Vidros fechados')
    request()
  }
  byId('rims').onclick = () => {
    sport = !sport
    model.setSportWheels(sport)
    pressed(byId('rims'), sport)
    highlightEdition()
    note(sport ? 'Rali · 15 raios' : 'Original · 3 raios')
    request()
  }
  let steering = 0
  let rack = 0
  let steeringFrom = 0
  let steeringTime = 0
  function setSteering(direction: number) {
    steeringFrom = rack
    steeringTime = performance.now()
    steering = direction === steering ? 0 : direction
    pressed(byId('left'), steering === 1)
    pressed(byId('right'), steering === -1)
    request()
  }
  byId('left').onclick = () => setSteering(1)
  byId('right').onclick = () => setSteering(-1)
  function frame(now: number) {
    scheduled = false
    const dt = clamp((now - last) / 1000, 0, 0.075)
    last = now
    if (transition) {
      const t = clamp((now - transition.start) / 635)
      const progress = t * t * (3 - 2 * t)
      for (const key of ['angle', 'height', 'zoom', 'centerX', 'centerY', 'centerZ'] as const)
        current[key] = mix(transition.from[key], target[key], progress)
      if (t === 1) transition = null
    } else if (auto) current.angle -= dt * 0.256
    const goal = Number(raised)
    if (goal !== lift) {
      lift = isReduced.matches
        ? goal
        : clamp(lift + ((raised ? 1 : -1) * Math.max(0, now - lastLift)) / 745)
      lastLift = now
      model.openHood(lift * lift * (3 - 2 * lift))
    }
    if (trunkProgress !== Number(trunkOpen)) {
      trunkProgress = isReduced.matches
        ? Number(trunkOpen)
        : clamp(trunkProgress + ((trunkOpen ? 1 : -1) * Math.max(0, now - trunkTime)) / 801)
      trunkTime = now
      model.openTrunk(smoothStep(trunkProgress))
    }
    const position = Number(doors)
    if (opening !== position) {
      opening = isReduced.matches
        ? position
        : clamp(opening + ((doors ? 1 : -1) * Math.max(0, now - lastMove)) / 835)
      lastMove = now
      model.openDoors(smoothStep(opening))
    }
    const glassGoal = Number(lowered)
    if (glassGoal !== glassPosition) {
      glassPosition = isReduced.matches
        ? glassGoal
        : clamp(glassPosition + ((lowered ? 1 : -1) * Math.max(0, now - glassTime)) / 730)
      model.setWindows(smoothStep(glassPosition))
      glassTime = now
    }
    if (steering !== rack) {
      const duration = 482 * Math.max(0.52, Math.abs(steering - steeringFrom))
      const elapsed = clamp((now - steeringTime) / duration)
      rack =
        isReduced.matches || elapsed === 1
          ? steering
          : mix(steeringFrom, steering, smoothStep(elapsed))
      model.steer(rack)
    }
    const revving = throttle()
    render()
    if (
      glassGoal !== glassPosition ||
      steering !== rack ||
      revving ||
      transition ||
      auto ||
      goal !== lift ||
      trunkProgress !== Number(trunkOpen) ||
      opening !== position
    )
      request()
  }
  function request() {
    if (!scheduled) {
      scheduled = true
      requestAnimationFrame(frame)
    }
  }
  function size() {
    const maxRatio = innerWidth < 700 ? 2 : 1.65
    renderer.setPixelRatio(
      Math.min(devicePixelRatio, maxRatio, 2380 / Math.max(innerWidth, innerHeight)),
    )
    renderer.setSize(innerWidth, innerHeight, false)
    request()
  }
  function updateLights() {
    road(studio, lit, brake, high, fog)
    model.lights(lit, brake, high, fog)
    pressed(byId('high'), high)
    pressed(byId('fog'), fog)
    pressed(byId('bulbs'), lit)
    highlightEdition()
    pressed(byId('night'), !studio)
    pressed(byId('studio'), studio)
    setStudio(studio)
    request()
  }
  function spin(on: boolean) {
    auto = on
    transition = null
    pressed(byId('auto'), auto)
    if (on) {
      byId('mfd').hidden = true
      byId('drive').hidden = true
      selectView(-1)
      last = performance.now()
      request()
    }
  }
  function setDoors(open: boolean) {
    if (open === doors) return
    ui.add('engaged')
    lastMove = performance.now()
    doors = open
    highlightEdition()
    pressed(byId('doors'), open)
    request()
  }
  let luggageView = false
  function go(index: number, animated = true) {
    if (luggageView && index !== 7) setTrunk(false)
    luggageView = index === 7
    if (luggageView) {
      setDoors(false)
      setHood(false)
      setTrunk(true)
    }

    if ([4, 5, 6, 8].includes(index)) setTrunk(false)
    if (index === 5) {
      setHood(true)
    } else if ([4, 6, 8].includes(index) || cameraButtons[5].getAttribute('aria-pressed') === 'true')
      setHood(false)
    byId('mfd').hidden = ![4, 2, 8].includes(index)
    byId('mfd').querySelector('span')!.textContent =
      index === 2 ? 'Ver porta-malas' : index === 4 ? 'Ver painel' : 'Ver cabine'
    byId('mfd').title =
      index === 2 ? 'Ver porta-malas (7)' : index === 4 ? 'Ver painel (T)' : 'Ver cabine (5)'

    byId('drive').hidden = ![3, 5, 6].includes(index)
    byId('left').hidden = byId('right').hidden = index === 5

    byId('throttle').hidden = index === 3
    if ([4, 6, 8].includes(index)) setDoors(index === 4)
    else if (cameraButtons[4].getAttribute('aria-pressed') === 'true') setDoors(false)
    spin(false)
    selectView([6, 8].includes(index) ? 4 : index === 7 ? 2 : index)
    ui.add('engaged')
    const initial = PRESETS[index]
    target = {
      ...initial,
      angle: initial.angle + 2 * PI * Math.round((current.angle - initial.angle) / (2 * PI)),
    }
    if (animated && target.zoom < 5 && current.zoom < 5 && !isReduced.matches)
      transition = { from: { ...current }, start: performance.now() }
    else {
      transition = null
      current = { ...target }
    }
    request()
  }
  function interrupted() {
    ui.add('engaged')
    spin(false)
    byId('mfd').hidden = true
    byId('drive').hidden = true
    selectView(-1)
  }
  function environment(on: boolean) {
    ui.add('engaged')
    studio = on
    updateLights()
  }
  const pointer = new Map<number, [number, number]>()
  let separation = 0
  const distance = () => {
    const [a, b] = [...pointer.values()]
    return Math.hypot(b[0] - a[0], b[1] - a[1])
  }
  function zoomBy(factor: number) {
    current.zoom = clamp(current.zoom * factor, 0.69, current.zoom > 4 ? 17.5 : 3.87)
    request()
  }
  function pan(dx: number, dy: number) {
    const scale = (2 * 7.77 * Math.tan((camera.fov * PI) / 360)) / current.zoom / innerHeight
    const right = new T.Vector3().setFromMatrixColumn(camera.matrixWorld, 0)
    const up = new T.Vector3().setFromMatrixColumn(camera.matrixWorld, 1)
    const delta = right.multiplyScalar(-dx * scale).addScaledVector(up, dy * scale)
    current.centerX = clamp(current.centerX + delta.x, -1.98, 1.98)
    current.centerY = clamp(current.centerY + delta.y, -0.38, 0.6)
    current.centerZ = clamp(current.centerZ + delta.z, -0.9, 0.9)
    request()
  }
  canvas.oncontextmenu = (event) => event.preventDefault()
  function orbit(x: number, y: number) {
    current.angle += x
    current.height = clamp(current.height + y, 0.012, PI / 2 - 0.012)
    request()
  }
  canvas.addEventListener('pointerdown', (e) => {
    interrupted()
    canvas.setPointerCapture(e.pointerId)
    pointer.set(e.pointerId, [e.clientX, e.clientY])
    if (pointer.size === 2) separation = distance()
  })
  canvas.addEventListener('pointermove', (e) => {
    const previous = pointer.get(e.pointerId)
    if (!previous) return
    pointer.set(e.pointerId, [e.clientX, e.clientY])
    if (pointer.size === 2) {
      const d = distance()
      if (separation > 0) zoomBy(d / separation)
      pan((e.clientX - previous[0]) / 2, (e.clientY - previous[1]) / 2)
      separation = d
    } else if (pointer.size === 1 && (e.buttons === 2 || e.shiftKey)) {
      pan(e.clientX - previous[0], e.clientY - previous[1])
    } else if (pointer.size === 1) {
      const speed = 4.28 / Math.max(530, innerWidth)
      orbit(
        (previous[0] - e.clientX) * speed,
        ((e.clientY - previous[1]) * 3.6) / Math.max(640, innerHeight),
      )
    }
  })
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    canvas.addEventListener(event, (e) => pointer.delete((e as PointerEvent).pointerId))
  }
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      interrupted()
      zoomBy(Math.exp(-e.deltaY * (e.deltaMode === 1 ? 0.043 : 0.0011)))
    },
    { passive: false },
  )
  canvas.ondblclick = () => {
    ui.remove('clean')
    go(0)
  }
  cameraButtons.forEach((e, i) => (e.onclick = () => go(i)))
  byId('auto').onclick = () => {
    ui.add('engaged')
    spin(!auto)
  }
  byId('doors').onclick = () => {
    if (doors && cameraButtons[4].getAttribute('aria-pressed') === 'true') go(0)
    else setDoors(!doors)
  }
  byId('hood').onclick = () => {
    if (raised && cameraButtons[5].getAttribute('aria-pressed') === 'true') go(0)
    else setHood(!raised)
  }
  function setHood(on: boolean) {
    if (raised === on) return
    ui.add('engaged')
    lastLift = performance.now()
    raised = on
    highlightEdition()
    pressed(byId('hood'), raised)
    request()
  }
  byId('high').onclick = () => {
    high = !high
    if (high) lit = true
    updateLights()
    note(high ? 'Farol alto' : 'Farol baixo')
  }
  byId('fog').onclick = () => {
    fog = !fog
    updateLights()
    note(fog ? 'Neblina ligada' : 'Neblina desligada')
  }
  function setWing(on: boolean) {
    wing = on
    model.setWing(wing)
    pressed(byId('wing'), !wing)
    highlightEdition()
    request()
  }
  byId('wing').onclick = () => {
    setWing(!wing)
    note(wing ? 'Aerofólio WRC' : 'Aerofólio removido')
  }
  function setTrunk(on: boolean) {
    if (on === trunkOpen) return
    trunkOpen = on
    trunkTime = performance.now()
    pressed(byId('trunk'), on)
    highlightEdition()
    request()
  }
  byId('trunk').onclick = () => {
    if (luggageView) {
      go(2)
      return
    }
    if (cameraButtons[5].getAttribute('aria-pressed') === 'true') go(2)
    setTrunk(!trunkOpen)
    note(trunkOpen ? 'Porta-malas aberto' : 'Porta-malas fechado')
  }
  byId('mfd').onclick = () =>
    go(
      cameraButtons[2].getAttribute('aria-pressed') === 'true'
        ? 7
        : target.zoom === PRESETS[8].zoom
          ? 4
          : 6,
      false,
    )
  byId('seats').onclick = () => go(8, false)
  byId('bulbs').onclick = () => {
    ui.add('engaged')

    lit = !lit
    if (!lit) high = false
    updateLights()
  }
  byId('horn').onclick = () => {
    beep()
    note('Buzina bitonal')
  }
  byId('night').onclick = () => environment(false)
  byId('studio').onclick = () => environment(true)
  byId('full').onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      ui.toggle('clean')
      note('Toque duas vezes na cena para voltar')
    }
  }
  byId('camera').onclick = () => {
    render()
    canvas.toBlob((data) => {
      if (data) {
        download(data, getFileName('png'))
        note('Foto pronta')
      }
    }, 'image/png')
  }
  const swatches = byId('swatches')
  for (const [i, c] of PAINTS.entries()) {
    const btn = document.createElement('button')
    btn.title = c.label
    btn.setAttribute('aria-label', c.label)
    btn.style.setProperty('--ink', c.swatch)
    pressed(btn, i === 0)
    btn.onclick = () => {
      ui.add('engaged')
      for (const other of swatches.children) pressed(other, btn === other)
      byId('color-name').textContent = c.label
      model.setPaint(c.finish, c.metal)
      paintIndex = i
      highlightEdition()

      request()
    }
    swatches.appendChild(btn)
  }
  function isSport() {
    return livery
  }
  function isOriginal() {
    return !livery && !sport && wing && paintIndex === 0
  }
  function highlightEdition() {
    pressed(byId('street'), isOriginal())
    pressed(byId('sport'), isSport())
    pressed(byId('display'), raised && doors && trunkOpen)
  }
  function setSetup(config: Setup) {
    const swatch = swatches.children[config.paintIndex] as HTMLButtonElement
    swatch.click()
    livery = config.livery
    model.setLivery(livery)
    if (sport !== config.sport) byId('rims').click()
    if (lowered !== config.lowered) byId('windows').click()
    if (wing !== config.wing) setWing(config.wing)
    high = config.high
    fog = config.fog
    lit = config.lit
    setRallySound(livery)
    updateLights()
  }
  const standard = {
    paintIndex: 0,
    livery: false,
    fog: false,
    wing: true,
    lit: false,
    lowered: false,
    sport: false,
    high: false,
  }
  function toggleSport() {
    if (livery) {
      setSetup(beforeSport ?? standard)
      beforeSport = undefined
      return
    }
    beforeSport = getSetup()
    setSetup({
      paintIndex: 2,
      livery: true,
      fog: true,
      wing: true,
      lit: true,
      lowered: false,
      sport: true,
      high: false,
    })
    note('Rali · Nº 1')
  }
  byId('street').onclick = () => {
    setSetup(standard)
    setHood(false)
    setDoors(false)
    setTrunk(false)
    setSteering(0)
    go(0, false)
    beforeSport = undefined
    note('Original · Super Red')
  }
  byId('display').onclick = () => {
    const open = !(doors && raised && trunkOpen)
    go(0)
    setDoors(open)
    setHood(open)
    setTrunk(open)
    if (open) note('Exposição · ST205')
  }
  byId('sport').onclick = toggleSport
  function getFileName(ext: string) {
    const suffix = doors && raised && trunkOpen ? '-exposicao' : isSport() ? '-rali' : ''
    return 'celica-gt-four-st205' + suffix + '.' + ext
  }
  async function getGlb() {
    const root = model.car.clone()
    const animations =
      doors && raised && trunkOpen
        ? [
            getDisplayAnimation(
              model,
              root,
              smoothStep(opening),
              smoothStep(lift),
              smoothStep(trunkProgress),
            ),
          ]
        : []
    const omit: T.Object3D[] = []
    root.traverse((o) => {
      if (o instanceof T.Sprite || !o.visible) omit.push(o)
    })
    for (const obj of omit) obj.removeFromParent()
    const prune = (node: T.Object3D) => {
      for (const child of [...node.children]) {
        prune(child)
        if (child instanceof T.Group && !child.children.length) child.removeFromParent()
      }
    }
    prune(root)
    root.updateMatrixWorld(true)
    return (await new GLTFExporter().parseAsync(root, {
      binary: true,
      animations,
      onlyVisible: true,
      trs: true,
    })) as ArrayBuffer
  }
  async function saveModel() {
    if (exporting) return
    exporting = true
    try {
      note('Preparando o modelo')
      const filename = getFileName('glb')
      download(new Blob([await getGlb()], { type: 'model/gltf-binary' }), filename)
      note('Modelo GLB pronto')
    } catch (e) {
      console.error(e)
      note('Não foi possível exportar o modelo')
    } finally {
      exporting = false
    }
  }
  byId('download').onclick = () => void saveModel()
  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.altKey || e.ctrlKey) return
    const k = e.key.toLowerCase()
    if (['1', '2', '3', '4', '5', '6'].includes(k)) go(Number(k) - 1)
    if (k === ' ' && !(e.target instanceof HTMLButtonElement)) {
      e.preventDefault()
      if (!e.repeat) byId('auto').click()
    }
    if (k.startsWith('arrow')) {
      e.preventDefault()
      interrupted()
      orbit(
        k === 'arrowright' ? 0.087 : k === 'arrowleft' ? -0.087 : 0,
        k === 'arrowup' ? 0.049 : k === 'arrowdown' ? -0.049 : 0,
      )
    }
    if (k === '+' || k === '=' || k === '-') {
      interrupted()
      zoomBy(k === '-' ? 0.89 : 1.12)
    }
    if (e.repeat) return
    if (k === 's') toggleSport()
    if (k === 'x') byId('display').click()
    if (k === 'v') byId('windows').click()
    if (k === 'w') byId('rims').click()
    if (k === 'd') byId('doors').click()
    if (k === 'o') byId('hood').click()
    if (k === 'n') byId('horn').click()
    if (k === 'l') byId('bulbs').click()
    if (k === 'p') byId('camera').click()
    if (k === 'f') byId('full').click()
    if (k === 'g') void saveModel()
    if (k === 'b') {
      brake = true
      updateLights()
    }
    if (k === 'u') byId('fog').click()
    if (k === 'j') byId('wing').click()
    if (k === 'k') byId('trunk').click()
    if (k === 'h') byId('high').click()
    if (k === 't') go(6, false)
    if (k === '7') go(7, false)
    if (k === '8') go(8, false)
    if (k === 'm') ui.toggle('clean')
    if (k === 'escape') ui.remove('clean')
    if (k === 'q') setSteering(1)
    if (k === 'e') setSteering(-1)
    if (k === 'r') {
      setSteering(0)

      setDoors(false)
      setHood(false)
      setTrunk(false)
      go(0)
    }
  })
  function stopBraking() {
    if (brake) {
      brake = false
      updateLights()
    }
  }
  window.addEventListener('keyup', (e) => {
    if (e.key.toLowerCase() === 'b') stopBraking()
  })
  window.addEventListener('blur', stopBraking)
  window.addEventListener('resize', size)
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault()
    spin(false)
    showImages()
  })
  canvas.addEventListener('webglcontextrestored', () => location.reload())
  size()
  updateLights()
  requestAnimationFrame(() => {
    ui.add('ready')
    setTimeout(() => ui.add('engaged'), 6200)
  })
}
try {
  viewer()
} catch (error) {
  console.error(error)
  showImages()
}
