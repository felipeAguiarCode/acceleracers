import { getDisplayAnimation } from './display'
import { createThrottle, beep } from './rev'
import * as T from 'three'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { buildNsx } from './car'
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
  { label: 'Imola Orange Pearl', finish: 0xf96d05, metal: 0.384, swatch: '#ff7711' },
  { label: 'Monte Carlo Blue', finish: 0x163eac, metal: 0.43, swatch: '#2562e0' },
  { label: 'Championship White', finish: 0xf7f5eb, metal: 0.158, swatch: '#fffdf4' },
  { label: 'Formula Red', finish: 0xda0a10, metal: 0.222, swatch: '#f91623' },
  { label: 'Spa Yellow Pearl', finish: 0xffbf09, metal: 0.284, swatch: '#ffcb0a' },
  { label: 'Berlina Black', finish: 0x101217, metal: 0.29, swatch: '#12151b' },
]
const PRESETS = [
  { angle: 0.768, height: 0.182, zoom: 1.078, centerX: -0.203, centerY: -0.083 },
  { angle: 0, height: 0.054, zoom: 1.041, centerX: 0.026, centerY: -0.011 },
  { angle: -0.873, height: 0.193, zoom: 1.068, centerX: 0.055, centerY: -0.035 },
  { angle: 0, height: 1.555, zoom: 1.061, centerX: -0.071 },
  { angle: -2.739, height: 0.327, zoom: 3.37, centerX: -0.267, centerY: 0.004, centerZ: -0.116 },
  { angle: -1.416, height: 1.01, zoom: 2.55, centerX: 0.91, centerY: 0.108, centerZ: -0.008 },
  { angle: -1.703, height: 0.2944, zoom: 11.922, centerX: -0.551, centerY: 0.013, centerZ: -0.236 },
  { angle: -1.851, height: 0.905, zoom: 3.14, centerX: 1.818, centerY: 0.177 },
  { angle: 2.192, height: 0.283, zoom: 8.17, centerX: -0.029, centerY: 0.07, centerZ: 0.149 },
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
  const model = buildNsx()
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
    podsUp = false,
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
    fov += top * 1.4 + clamp((zoom - 4) / 4.1) * (35 - 10 * clamp((zoom - 8.25) / 3.1))
    if (zoom > 5) fov = Math.min(fov, portrait ? 98 : 76)
    const extension = smoothStep(opening) * (1 - 0.6 * top) * (1 - clamp((zoom - 1.16) / 0.71))
    const lidLift =
      Math.max(smoothStep(lift), smoothStep(trunkProgress)) *
      (1 - top) *
      (1 - clamp((zoom - 1.2) / 0.54))
    const d = (7.77 * (1 + extension * 0.116 + lidLift * 0.092)) / zoom
    camera.aspect = aspect
    camera.fov = fov
    const x = current.centerX + 0.067 - 0.137 * Math.sin(2 * a) * (1 - top) * Math.min(zoom, 1)
    const y = current.centerY + 0.618 + 0.028 * top + 0.015 * extension + lidLift * 0.174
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
  let screenRemoved = false,
    trunkOpen = false,
    trunkTime = 0,
    trunkProgress = 0
  let podsProgress = 0,
    lastPods = 0

  type Setup = {
    paintIndex: number
    livery: boolean
    sport: boolean
    lowered: boolean
    screenRemoved: boolean
    podsUp: boolean
    lit: boolean
  }
  let beforeSport: Setup | undefined
  function getSetup(): Setup {
    return { paintIndex, livery, sport, lowered, screenRemoved, podsUp, lit }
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
    note(sport ? 'Circuito · Bronze' : 'BBS · Washi Gray')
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
    if (podsProgress !== Number(podsUp)) {
      podsProgress = isReduced.matches
        ? Number(podsUp)
        : clamp(podsProgress + ((podsUp ? 1 : -1) * Math.max(0, now - lastPods)) / 535)
      lastPods = now
      model.setPods(smoothStep(podsProgress))
      road(studio, lit, brake, smoothStep(podsProgress))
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
      podsProgress !== Number(podsUp) ||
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
    road(studio, lit, brake, smoothStep(podsProgress))
    model.lights(lit, brake)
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
      toggleScreen(true)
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
    if (!on) toggleScreen(false)
    ui.add('engaged')
    lastLift = performance.now()
    raised = on
    highlightEdition()
    pressed(byId('hood'), raised)
    request()
  }
  function setPods(on: boolean) {
    if (on === podsUp) return
    podsUp = on
    lastPods = performance.now()
    if (!podsUp && lit) {
      lit = false
      updateLights()
    }
    pressed(byId('pods'), podsUp)
    highlightEdition()
    request()
  }
  byId('pods').onclick = () => {
    setPods(!podsUp)
    note(podsUp ? 'Faróis elevados' : 'Faróis recolhidos')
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
  function toggleScreen(remove: boolean) {
    screenRemoved = remove
    model.setScreen(!screenRemoved)
    pressed(byId('screen'), screenRemoved)
    highlightEdition()
    request()
  }
  byId('screen').onclick = () => {
    toggleScreen(!screenRemoved)
    note(screenRemoved ? 'Grade do motor removida' : 'Grade do motor instalada')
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
    setPods(lit)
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
    return livery && sport && lowered && podsUp && lit && paintIndex === 2
  }
  function isOriginal() {
    return !livery && !sport && !screenRemoved && !lowered && !podsUp && !lit && paintIndex === 0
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
    if (screenRemoved !== config.screenRemoved) byId('screen').click()
    if (lit !== config.lit) byId('bulbs').click()
    setPods(config.podsUp)
    highlightEdition()
  }
  const standard = {
    paintIndex: 0,
    livery: false,
    screenRemoved: false,
    lit: false,
    lowered: false,
    sport: false,
    podsUp: false,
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
      screenRemoved: false,
      lit: true,
      lowered: true,
      sport: true,
      podsUp: true,
    })
    note('Circuito · N° 97')
  }
  byId('street').onclick = () => {
    setSetup(standard)
    setHood(false)
    setDoors(false)
    setTrunk(false)
    setSteering(0)
    go(0, false)
    beforeSport = undefined
    note('Original · Imola Orange Pearl')
  }
  let prevPods = false
  byId('display').onclick = () => {
    const open = !(doors && raised && trunkOpen)
    if (open) prevPods = podsUp
    go(0)
    setDoors(open)
    setHood(open)
    toggleScreen(open)
    setTrunk(open)
    setPods(open || prevPods || lit)
    if (open) note('Exposição · S-Zero')
  }
  byId('sport').onclick = toggleSport
  function getFileName(ext: string) {
    const suffix = doors && raised && trunkOpen ? '-exposicao' : isSport() ? '-circuito' : ''
    return 'nsx-s-zero-1997' + suffix + '.' + ext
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
              smoothStep(podsProgress),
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
    if (k === 'u') byId('screen').click()
    if (k === 'k') byId('trunk').click()
    if (k === 'h') byId('pods').click()
    if (k === 't') go(6, false)
    if (k === '7') go(7, false)
    if (k === '8') go(8, false)
    if (k === 'm') ui.toggle('clean')
    if (k === 'escape') ui.remove('clean')
    if (k === 'q') setSteering(1)
    if (k === 'e') setSteering(-1)
    if (k === 'r') {
      if (doors && raised && trunkOpen) setPods(prevPods || lit)
      setSteering(0)

      setDoors(false)
      setHood(false)
      toggleScreen(false)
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
