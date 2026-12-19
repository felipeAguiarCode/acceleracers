import * as T from 'three'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { softboxes } from './light'
import { createRoad } from './road'
import { PI, clamp, mix } from './geometry'
import { STANDARD_PAINTS } from './finish'
import type { CarSpec, Paint, Part, Pose, ViewTuning } from './types'

const byId = (id: string) => document.getElementById(id)!
const canvas = byId('view') as HTMLCanvasElement
const ui = document.body.classList
const cameraButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('button[data-shot]'))
const pressed = (el: Element, selected: boolean) => el.setAttribute('aria-pressed', String(selected))
const selectView = (index: number) => cameraButtons.forEach((button, i) => pressed(button, i === index))
// As prévias de reserva ficam nos próprios botões de câmera (data-still, embutidas pelo build).
const FALLBACK = cameraButtons.map((button) => button.dataset.still ?? '')
type Camera = Required<Omit<Pose, 'select'>>
const centered = (p: Pose): Camera => ({
  angle: p.angle,
  height: p.height,
  zoom: p.zoom,
  centerX: p.centerX ?? 0,
  centerY: p.centerY ?? 0,
  centerZ: p.centerZ ?? 0,
})
const smoothStep = (t: number) => t * t * (3 - 2 * t)
const DEFAULT_PRESETS: Pose[] = [
  { angle: 0.746, height: 0.148, zoom: 1 },
  { angle: 0, height: 0.088, zoom: 1.045 },
  { angle: -0.824, height: 0.16, zoom: 1 },
  { angle: 0, height: 1.542, zoom: 1.075 },
]
const DEFAULT_VIEW: ViewTuning = {
  x: -0.042,
  y: 0.51,
  yTop: 0.037,
  sway: 0.153,
  span: 5.92,
  spanTall: 3.42,
  spanMin: 5.53,
  zoomMax: 2.32,
  tone: 'aces',
  exposure: 0.935,
}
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

function viewer(spec: CarSpec) {
  const PRESETS = (spec.presets ?? DEFAULT_PRESETS).map(centered)
  // Botão marcado em cada pose: o da própria vista, ou o indicado nas poses extras.
  const SELECT = (spec.presets ?? DEFAULT_PRESETS).map((p, i) => p.select ?? i)
  const PAINTS: Paint[] = spec.paints ?? STANDARD_PAINTS
  const view = { ...DEFAULT_VIEW, ...spec.view }
  if (PRESETS.length < cameraButtons.length)
    console.warn(`${PRESETS.length} poses para ${cameraButtons.length} botões de câmera: confira views no car.json`)
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: true,
  })
  renderer.toneMapping = view.tone === 'neutral' ? T.NeutralToneMapping : T.ACESFilmicToneMapping
  renderer.toneMappingExposure = view.exposure
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(25, 1, 0.04, 160)
  const road = createRoad(scene, spec.road)
  const setStudio = softboxes(scene, renderer, spec.light)
  // As funções do contexto só são chamadas depois da montagem (cliques e teclas), quando parts já existe.
  const find = (button: string) => {
    const s = parts.find((p) => p.part.button === button)
    if (!s) throw new Error('peça sem botão: ' + button)
    return s
  }
  const model = spec.build({
    request: () => request(),
    note: (message) => note(message),
    go: (index, animated) => go(index, animated),
    isOpen: (button) => find(button).open,
    amount: (button) => find(button).amount,
    setPart: (button, open) => setPart(find(button), open),
    paintIndex: () => paintIndex,
    lit: () => lit,
    selected: (index) => isSelected(index),
  })
  scene.add(model.car)
  // Peças articuladas: estado pedido (open), posição linear 0..1 e instante do último passo.
  type PartState = { part: Part; open: boolean; amount: number; last: number; button: HTMLElement }
  const parts: PartState[] = (model.parts ?? []).map((part) => ({
    part,
    open: !!part.initial,
    amount: Number(!!part.initial),
    last: 0,
    button: byId(part.button),
  }))
  const views = (part: Part) => (part.view === undefined ? [] : ([] as number[]).concat(part.view))
  // Botões extras: estado atual (−1 = fora da pose) e rótulo inicial.
  const controls = (model.controls ?? []).map((control) => {
    const button = byId(control.id) as HTMLButtonElement
    const label = button.querySelector('span')
    return { control, button, label, idle: label?.textContent ?? '', state: -1 }
  })
  const actions = (model.actions ?? []).map((action) => {
    const button = byId(action.button)
    button.onclick = () => {
      action.run()
      if (action.note) note(action.note)
    }
    return { action, button }
  })
  const hideControls = () => controls.forEach((c) => (c.button.hidden = true))
  // Fração da luz dos faróis que chega ao asfalto (peças com beam, como faróis escamoteáveis).
  const reach = () =>
    parts.reduce((f, s) => (s.part.beam === undefined ? f : f * (s.part.beam + (1 - s.part.beam) * s.amount)), 1)
  const isSelected = (index: number) => cameraButtons[index]?.getAttribute('aria-pressed') === 'true'
  const isReduced = matchMedia('(prefers-reduced-motion:reduce)')
  let studio = false,
    // As luzes começam como o botão diz (car.json → lights: false deixa tudo apagado ao abrir).
    lit = byId('bulbs').getAttribute('aria-pressed') !== 'false',
    brake = false,
    auto = false,
    last = 0,
    timeout = 0,
    paintIndex = 0,
    lastPose = 0, // última pose pedida por go()
    exporting = false
  let current: Camera = { ...PRESETS[0] },
    target = { ...current },
    transition: { from: Camera; start: number } | null = null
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
    const span = Math.min(view.span / fit, (view.spanTall * 1.78) / Math.min(aspect, 1.88))
    let fov = (2 * Math.atan(Math.max(span, view.spanMin / aspect) / 15.54) * 180) / PI
    fov += top * 1.4 + (view.fovClose ? clamp((zoom - view.fovClose[0]) / view.fovClose[1]) * view.fovClose[2] : 0)
    // Peças abertas afastam e erguem a câmera para caber no quadro.
    let grow = 1,
      rise = 0
    const weight = (s: PartState) => {
      const c = s.part.camera
      if (!c) return 0
      const open = c.maxWith
        ? Math.max(smoothStep(s.amount), ...c.maxWith.map((b) => smoothStep(find(b).amount)))
        : smoothStep(s.amount)
      return open * (1 - c.fadeTop * top) * (1 - clamp((zoom - c.zoomFrom) / c.zoomSpan))
    }
    for (const s of parts) {
      const c = s.part.camera
      if (!c) continue
      const w = weight(s)
      grow += w * c.distance
      rise += w * c.rise + w * (c.riseLow ?? 0) * (1 - top)
      if (c.riseWith) rise += w * weight(find(c.riseWith[0])) * c.riseWith[1]
    }
    const d = (7.77 * grow) / zoom
    camera.aspect = aspect
    camera.fov = fov
    const sway = view.swayFar
      ? view.sway + view.swayFar[0] * clamp((view.swayFar[1] - zoom) / view.swayFar[2])
      : view.sway
    const turn = view.swayFlip
      ? Math.sin(2 * a) * mix(1, Math.sign(Math.cos(a)), clamp((view.swayFlip[0] - zoom) / view.swayFlip[1]))
      : Math.sin(2 * a)
    const x = current.centerX + view.x - sway * turn * (1 - top) * Math.min(zoom, 1)
    const y = current.centerY + view.y + view.yTop * top + rise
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
    let travelling = false,
      beam = false
    for (const s of parts) {
      const goal = Number(s.open)
      if (goal === s.amount) continue
      s.amount = isReduced.matches || !s.part.duration
        ? goal
        : clamp(s.amount + ((s.open ? 1 : -1) * Math.max(0, now - s.last)) / s.part.duration)
      s.last = now
      s.part.set(s.part.linear ? s.amount : smoothStep(s.amount))
      if (s.part.beam !== undefined) beam = true
      if (goal !== s.amount) travelling = true
    }
    if (beam) road(studio, lit, brake, reach())
    const moving = model.tick?.(dt, now) ?? false
    render()
    if (transition || auto || moving || travelling) request()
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
    road(studio, lit, brake, reach())
    model.lights(lit, brake)
    pressed(byId('bulbs'), lit)
    model.changed?.()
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
      hideControls()
      selectView(-1)
      last = performance.now()
      request()
    }
  }
  function setPart(s: PartState, open: boolean) {
    if (s.open === open) return
    if (s.part.engage !== false) ui.add('engaged')
    s.last = performance.now()
    s.open = open
    if (!open && s.part.darkWhenClosed && lit) {
      lit = false
      updateLights()
    }
    pressed(s.button, open)
    model.changed?.()
    request()
  }
  function go(index: number, animated = true) {
    // As vistas de uma peça a abrem; sair da vista do botão (ou entrar numa de closeOn) a fecha.
    for (const s of parts) {
      const own = views(s.part)
      if (own.includes(index)) setPart(s, true)
      else if (
        s.part.closeOn?.includes(index) ||
        (own.length && isSelected(own[0])) ||
        (s.part.closeOnLeave && own.includes(lastPose))
      )
        setPart(s, false)
    }
    lastPose = index
    model.onView?.(index)
    for (const c of controls) {
      c.button.hidden = !c.control.showOn.includes(index)
      if (c.control.states && index !== c.control.view) {
        c.state = -1
        if (c.label) c.label.textContent = c.idle
        c.control.set?.(0)
      }
    }
    spin(false)
    selectView(SELECT[index])
    ui.add('engaged')
    const initial = PRESETS[index]
    target = {
      ...initial,
      angle: initial.angle + 2 * PI * Math.round((current.angle - initial.angle) / (2 * PI)),
    }
    if (animated && current.zoom < (view.jumpZoom ?? Infinity) && !isReduced.matches)
      transition = { from: { ...current }, start: performance.now() }
    else {
      if (view.jumpCancels) transition = null
      current = { ...target }
    }
    request()
  }
  function interrupted() {
    ui.add('engaged')
    spin(false)
    hideControls()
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
    const max = view.deepZoom && current.zoom > view.deepZoom[0] ? view.deepZoom[1] : view.zoomMax
    current.zoom = clamp(current.zoom * factor, 0.69, max)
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
  for (const s of parts) {
    pressed(s.button, s.open)
    s.button.onclick = () => {
      if (s.part.press) return s.part.press()
      const own = views(s.part)
      if (s.open && own.length && isSelected(own[0])) go(0)
      else {
        setPart(s, !s.open)
        if (s.part.notes) note(s.open ? s.part.notes.on : s.part.notes.off)
      }
    }
  }
  for (const c of controls) {
    const { view: pose, states } = c.control
    if (pose === undefined) continue
    c.button.onclick = () => {
      if (states) c.state = (c.state + 1) % states.length
      go(pose, false)
      if (states) {
        c.control.set?.(c.state)
        if (c.label) c.label.textContent = states[c.state]
      }
    }
  }
  byId('bulbs').onclick = () => {
    ui.add('engaged')
    lit = !lit
    for (const s of parts) if (s.part.followLights) setPart(s, lit)
    updateLights()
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
        download(data, (model.fileName?.() ?? spec.id) + '.png')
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
    for (const [name, value] of Object.entries(c.vars ?? {})) btn.style.setProperty(name, value)
    pressed(btn, i === 0)
    btn.onclick = () => {
      ui.add('engaged')
      for (const other of swatches.children) pressed(other, btn === other)
      byId('color-name').textContent = c.label
      if (c.finish !== undefined) model.paint.color.setHex(c.finish)
      model.setPaint?.(i)
      if (c.metalness !== undefined) model.paint.metalness = c.metalness
      if (c.iridescence !== undefined && model.paint instanceof T.MeshPhysicalMaterial)
        model.paint.iridescence = c.iridescence
      paintIndex = i
      model.changed?.()
      request()
    }
    swatches.appendChild(btn)
  }
  async function getGlb() {
    // Os clones compartilham materiais: a pose de exportação vale até o fim da conversão.
    const restore = model.restPose?.()
    try {
      const root = model.car.clone()
      // Animações (opcionais) amarradas aos nós da cópia, antes de podar o que não vai no arquivo.
      const animations = model.animations?.(root)
      const omit: T.Object3D[] = []
      root.traverse((o) => {
        if (o instanceof T.Sprite) omit.push(o)
      })
      for (const obj of omit) obj.removeFromParent()
      const prune = (node: T.Object3D) => {
        for (const child of [...node.children]) {
          prune(child)
          if (child instanceof T.Group && !child.children.length) child.removeFromParent()
        }
      }
      if (spec.pruneEmpty) prune(root)
      root.updateMatrixWorld(true)
      return (await new GLTFExporter().parseAsync(root, {
        binary: true,
        ...(animations ? { animations } : {}),
        onlyVisible: true,
        trs: true,
      })) as ArrayBuffer
    } finally {
      restore?.()
      request()
    }
  }
  async function saveModel() {
    if (exporting) return
    exporting = true
    try {
      note('Preparando o modelo')
      const file = (model.fileName?.() ?? spec.id) + '.glb'
      download(new Blob([await getGlb()], { type: 'model/gltf-binary' }), file)
      note('Modelo GLB pronto')
    } catch (e) {
      console.error(e)
      note('Não foi possível exportar o modelo')
    } finally {
      exporting = false
    }
  }
  byId('download').onclick = () => void saveModel()
  const viewKeys = cameraButtons.map((_, i) => String(i + 1))
  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.altKey || e.ctrlKey) return
    const k = e.key.toLowerCase()
    if (viewKeys.includes(k)) go(Number(k) - 1)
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
    for (const s of parts) if (k === s.part.key) s.button.click()
    for (const c of controls) if (k === c.control.key) c.button.click()
    for (const a of actions) if (k === a.action.key) a.button.click()
    if (k === 'l') byId('bulbs').click()
    if (k === 'p') byId('camera').click()
    if (k === 'f') byId('full').click()
    if (k === 'g') void saveModel()
    if (k === 'b') {
      brake = true
      updateLights()
    }
    if ((k === 'm' || k === 'h') && !parts.some((s) => s.part.key === k)) ui.toggle('clean')
    if (k === 'escape') ui.remove('clean')
    if (k === 'r') {
      for (const s of parts) if (s.part.resetOnR) setPart(s, false)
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
  // Endereço opcional: #view=ângulo,altura,zoom[,cx,cy,cz]&lights=0&studio abre numa pose fixa (capturas).
  const options = new URLSearchParams(location.hash.slice(1))
  const pose = (options.get('view') ?? '').split(',').map(Number)
  if ((pose.length === 3 || pose.length === 6) && pose.every(Number.isFinite)) {
    const [angle, height, zoom, centerX, centerY, centerZ] = pose
    current = centered({ angle, height, zoom, centerX, centerY, centerZ })
    target = { ...current }
    selectView(-1)
  }
  if (options.get('lights') === '0') lit = false
  if (options.has('studio')) studio = true
  size()
  updateLights()
  requestAnimationFrame(() => {
    ui.add('ready')
    setTimeout(() => ui.add('engaged'), 6200)
  })
}
export function startViewer(spec: CarSpec) {
  const paints = spec.paints ?? STANDARD_PAINTS
  byId('color-name').textContent = paints[0].label
  // Paletas com seis cores usam amostras mais compactas (style.css → .paints-6).
  ui.add('paints-' + paints.length)
  try {
    viewer(spec)
  } catch (error) {
    console.error(error)
    showImages()
  }
}
