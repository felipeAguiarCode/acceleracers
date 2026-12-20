import { getDisplayAnimation } from './display'
import { createThrottle, beep, setRaceSound } from './rev'
import * as T from 'three'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { buildEclipse } from './car'
import { softboxes } from './light'
import { createRoad } from './road'
import { PI, clamp, mix } from './geometry'

const byId = (id: string) => document.getElementById(id)!
const canvas = byId('view') as HTMLCanvasElement
const ui = document.body.classList
const cameraButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('button[data-shot]'))
const pressed = (el: Element, selected: boolean) =>
  el.setAttribute('aria-pressed', String(selected))
const selectView = (index: number) =>
  cameraButtons.forEach((button, i) => pressed(button, i === index))
const FALLBACK = ['@front@', '@profile@', '@rear@', '@top@', '@doors@', '@engine@']

const PAINTS = [
  { label: 'Radiant Red', finish: 0xd41620, metal: 0.274, swatch: '#dc1622' },
  { label: 'Crystal White', finish: 0xe9eae7, metal: 0.169, swatch: '#f5f6f4' },
  { label: 'Mariana Blue', finish: 0x13569e, metal: 0.32, swatch: '#246abe' },
  { label: 'Emerald Green', finish: 0x096153, metal: 0.515, swatch: '#127363' },
  { label: 'Spark Silver', finish: 0xaeb4be, metal: 0.58, swatch: '#adb6bf' },
  { label: 'Black Pearl', finish: 0x11121c, metal: 0.289, swatch: '#1f222c' },
]
const PRESETS = [
  { angle: 0.828, height: 0.198, zoom: 1.008, centerX: -0.029, centerY: -0.039 },
  { angle: 0, height: 0.057, zoom: 0.996, centerX: -0.054, centerY: 0.043 },
  { angle: -0.894, height: 0.196, zoom: 1.014, centerX: -0.071, centerY: 0.026 },
  { angle: 0, height: 1.56, zoom: 1.006, centerX: -0.045, centerY: 0.02 },
  { angle: -2.61, height: 0.217, zoom: 2.93, centerX: -0.242, centerY: 0.044, centerZ: -0.018 },
  { angle: 1.53, height: 0.96, zoom: 2.04, centerX: -1.466, centerY: 0.012, centerZ: 0 },
  { angle: -1.45, height: 0.18, zoom: 11.38, centerX: -0.539, centerY: 0.062, centerZ: 0.245 },
  { angle: -Math.PI / 2, height: 1.05, zoom: 3.55, centerX: 1.297, centerY: -0.006 },
  { angle: Math.PI / 2, height: 0.204, zoom: 9.3, centerX: 0.275, centerY: 0.215, centerZ: 0 },
  { angle: Math.PI / 2, height: 0.046, zoom: 1.486, centerX: -0.12, centerY: 0.017 },
  { angle: -1.58, height: 0.49, zoom: 26, centerX: -0.235, centerY: -0.053, centerZ: -0.33 },
].map((view) => ({ centerZ: 0, ...view }))
type Pose = (typeof PRESETS)[number]
function showImages() {
  ui.add('fallback', 'ready')
  const editions = ['street', 'sport', 'ralliart']
  const shots = [
    FALLBACK,
    [
      '@brian@',
      '@brian-perfil@',
      '@brian-traseira@',
      '@brian-topo@',
      '@brian-cabine@',
      '@brian-motor@',
    ],
    [
      '@ralliart@',
      '@ralliart-perfil@',
      '@ralliart-traseira@',
      '@ralliart-topo@',
      '@ralliart-cabine@',
      '@ralliart-motor@',
    ],
  ]
  let mode = 0,
    angle = 0
  const view = (i: number) => {
    angle = i
    selectView(i)
    byId('still').style.backgroundImage = 'url(' + (shots[mode][angle] ?? FALLBACK[angle]) + ')'
  }
  editions.forEach((id, j) => {
    byId(id).onclick = () => {
      mode = j
      editions.forEach((other, k) => pressed(byId(other), k === j))
      view(angle)
    }
  })
  byId('toast').textContent =
    'Prévia em imagens. Para girar o modelo, abra o HTML com WebGL 2 ativo.'
  cameraButtons.forEach((e, i) => (e.onclick = () => view(i)))
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.altKey || e.metaKey || e.repeat) return
    const key = e.key.toLowerCase()
    if (key === 's') byId(editions[(mode + 1) % 3]).click()
    if (key === 'c') byId('street').click()
    if (key === 'y') byId('ralliart').click()
    if (/^[1-6]$/.test(key)) view(Number(key) - 1)
  })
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
  const model = buildEclipse()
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
    fov += top * 1.4 + clamp((zoom - 4) / 4.1) * (42.35 - 12 * clamp((zoom - 9.96) / 0.76))
    if (zoom > 5) fov = Math.min(fov, portrait ? 98 : 76)
    const extension = smoothStep(opening) * (1 + 1.3 * top) * (1 - clamp((zoom - 1.16) / 0.71))
    const lidLift =
      Math.max(smoothStep(lift), smoothStep(trunkProgress)) *
      (1 - top) *
      (1 - clamp((zoom - 1.2) / 0.54))
    const d = (7.77 * (1 + extension * 0.165 + lidLift * 0.17)) / zoom
    camera.near = zoom < 2.1 ? 0.42 : 0.04
    camera.aspect = aspect
    camera.fov =
      zoom > 9 && !portrait ? mix(fov, Math.sin(a) < 0 ? 53 : 64, clamp((zoom - 7) / 2)) : fov
    if (portrait && laptopView)
      camera.fov = Math.max(camera.fov, (Math.atan(0.638 / aspect) * 360) / PI)
    const x = current.centerX + 0.067 - 0.137 * Math.sin(2 * a) * (1 - top) * Math.min(zoom, 1)
    const y = current.centerY + 0.618 + 0.028 * top + 0.019 * extension + lidLift * 0.268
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
  let style: import('./car').Style = 'plain'
  let fog = false,
    trunkOpen = false,
    trunkTime = 0,
    trunkProgress = 0
  model.setWindows(0)
  pressed(byId('windows'), false)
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
    note(sport ? 'Sport · 18″' : 'GS-T · 16″')
    request()
  }
  let wing = true
  byId('wing').onclick = () => {
    wing = !wing
    model.setWing(wing)
    pressed(byId('wing'), wing)
    note(wing ? 'Aerofólio instalado' : 'Aerofólio removido')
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
    road(studio, lit, brake, high, fog, style === 'brian')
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
  let luggageView = false,
    laptopView = false
  function go(index: number, animated = true) {
    laptopView = index === 10
    pressed(byId('laptop'), laptopView)
    if (luggageView && index !== 7) setTrunk(false)
    luggageView = index === 7
    if (index === 4 && !lowered) byId('windows').click()
    if (index === 9) {
      setDoors(false)
      setHood(false)
      setTrunk(false)
    }
    if (luggageView) {
      setDoors(false)
      setHood(false)
      setTrunk(true)
    }

    if ([4, 5, 6, 8, 10].includes(index)) setTrunk(false)
    if (index === 5) {
      setDoors(false)
      setHood(true)
    } else if (
      [4, 6, 8, 10].includes(index) ||
      cameraButtons[5].getAttribute('aria-pressed') === 'true'
    )
      setHood(false)
    byId('mfd').hidden = ![4, 8].includes(index) && !(index === 0 && trunkOpen && !doors)
    byId('mfd').querySelector('span')!.textContent =
      index === 0 ? 'Ver porta-malas' : index === 4 ? 'Ver painel' : 'Ver cabine'
    byId('mfd').title =
      index === 0 ? 'Ver porta-malas (7)' : index === 4 ? 'Ver painel (T)' : 'Ver cabine (5)'

    byId('drive').hidden = ![3, 5, 6, 10].includes(index)
    byId('left').hidden = byId('right').hidden = index === 5 || index === 10

    byId('throttle').hidden = index === 3
    if ([4, 6, 8, 10].includes(index)) setDoors(index === 4)
    else if (cameraButtons[4].getAttribute('aria-pressed') === 'true') setDoors(false)
    spin(false)
    selectView([6, 8, 10].includes(index) ? 4 : index === 7 ? 0 : index)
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
    current.zoom = clamp(
      current.zoom * factor,
      0.69,
      laptopView ? 33 : current.zoom > 4 ? 17.5 : 3.87,
    )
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
    if (high) {
      lit = true
    }
    updateLights()
    note(high ? 'Farol alto' : 'Farol baixo')
  }
  byId('fog').onclick = () => {
    fog = !fog
    updateLights()
    note(fog ? 'Lanternas acesas' : 'Lanternas apagadas')
  }
  function setTrunk(on: boolean) {
    if (on === trunkOpen) return
    trunkOpen = on
    if (cameraButtons[0].getAttribute('aria-pressed') === 'true' && !luggageView) {
      byId('mfd').hidden = !on || doors
      byId('mfd').querySelector('span')!.textContent = 'Ver porta-malas'
      byId('mfd').title = 'Ver porta-malas (7)'
    }
    trunkTime = performance.now()
    pressed(byId('trunk'), on)
    highlightEdition()
    request()
  }
  byId('trunk').onclick = () => {
    if (luggageView) {
      go(0)
      return
    }
    if (cameraButtons[5].getAttribute('aria-pressed') === 'true') go(0)
    setTrunk(!trunkOpen)
    note(trunkOpen ? 'Porta-malas aberto' : 'Porta-malas fechado')
  }
  byId('mfd').onclick = () =>
    go(
      cameraButtons[0].getAttribute('aria-pressed') === 'true'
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
      if (style !== 'plain') setStyle('plain', i)
      else finish(i)
    }
    swatches.appendChild(btn)
  }
  function finish(i: number) {
    ui.add('engaged')
    const c = PAINTS[i]
    for (const [j, other] of Array.from(swatches.children).entries())
      pressed(other, j === i && style === 'plain')
    byId('color-name').textContent =
      style === 'brian' ? 'Brian · 2001' : style === 'ralliart' ? 'Ralliart · 95' : c.label
    model.setPaint(c.finish, c.metal, style)
    updateLights()
    highlightEdition()
    request()
  }
  function highlightEdition() {
    pressed(byId('street'), style === 'plain')
    pressed(byId('sport'), style === 'brian')
    pressed(byId('ralliart'), style === 'ralliart')

    pressed(byId('display'), raised && doors && trunkOpen)
  }
  function setStyle(mode: typeof style, i = 0) {
    style = mode
    byId('laptop').hidden = mode !== 'brian'
    if (laptopView && mode !== 'brian') go(6, false)

    sport = mode !== 'plain'
    model.setSportWheels(sport)
    pressed(byId('rims'), sport)
    setRaceSound(mode !== 'plain')
    finish(i)
    note(sport ? byId('color-name').textContent! : 'Normal · ' + PAINTS[i].label)
  }
  byId('laptop').onclick = () => {
    if (style !== 'brian') setStyle('brian')
    go(laptopView ? 6 : 10, false)
  }
  byId('street').onclick = () => setStyle('plain')
  byId('sport').onclick = () => setStyle('brian')
  byId('ralliart').onclick = () => setStyle('ralliart')
  byId('display').onclick = () => {
    const open = !(doors && raised && trunkOpen)
    go(0)
    setDoors(open)
    setHood(open)
    setTrunk(open)
    if (open) note('Exposição · Eclipse')
  }
  function getFileName(ext: string) {
    const suffix =
      (style === 'plain' ? '' : '-' + style) + (doors && raised && trunkOpen ? '-exposicao' : '')
    return 'eclipse-1995' + suffix + '.' + ext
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
    if (k === 'i') byId('wing').click()
    if (k === 's') setStyle(style === 'plain' ? 'brian' : style === 'brian' ? 'ralliart' : 'plain')
    if (k === 'y') setStyle('ralliart')
    if (k === 'c') setStyle('plain')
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
    if (k === 'k') byId('trunk').click()
    if (k === 'h') byId('high').click()
    if (k === '0') byId('laptop').click()
    if (k === 't') go(6, false)
    if (k === '7') go(7, false)
    if (k === '8') go(8, false)
    if (k === '9') go(9, false)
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
