import { createThrottle, beep, setRaceSound } from './rev'
import * as T from 'three'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { buildM3 } from './car'
import { softboxes } from './light'
import { createRoad } from './road'
import { PI, clamp } from './geometry'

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
  { label: 'Prata Titânio', finish: 0xbbbfc6, swatch: '#c0c4cc', metal: 0.572 },
  { label: 'Azul Laguna Seca', finish: 0x0075a6, swatch: '#0088b6', metal: 0.345 },
  { label: 'Vermelho Imola', finish: 0xc50916, swatch: '#dd1b28', metal: 0.264 },
  { label: 'Branco Alpino', finish: 0xeeeef1, swatch: '#f1f1f2', metal: 0.189 },
  { label: 'Amarelo Phoenix', finish: 0xc9b03c, swatch: '#d8bd44', metal: 0.531 },
  { label: 'Preto Carbono', finish: 0x131821, swatch: '#10131c', metal: 0.535 },
]
const PRESETS = [
  { angle: 0.764, height: 0.173, zoom: 1.017, centerX: -0.054, centerY: 0.049 },
  { angle: 0, height: 0.026, zoom: 1.049, centerX: -0.065, centerY: 0.075 },
  { angle: -0.854, height: 0.183, zoom: 1.019, centerX: -0.06, centerY: 0.084 },
  { angle: 0, height: 1.565, zoom: 1.059, centerX: -0.064, centerY: 0.071 },
  { angle: 0.056, height: 0.218, zoom: 2.204, centerX: -0.045, centerY: 0.134, centerZ: 0.124 },
  { angle: Math.PI / 2, height: 0.836, zoom: 2.157, centerX: -1.459, centerY: 0.148 },
  { angle: -1.305, height: 0.156, zoom: 9.42, centerX: -0.537, centerY: 0.076, centerZ: 0.153 },
  { angle: -Math.PI / 2, height: 0.523, zoom: 2.162, centerX: 1.842, centerY: 0.099 },
  { angle: Math.PI / 2, height: 0.35, zoom: 10.12, centerX: 0.318, centerY: 0.063, centerZ: 0 },
  { angle: Math.PI / 2, height: 0.091, zoom: 1.387, centerX: -0.067, centerY: -0.071 },
  {
    angle: -Math.PI / 2,
    height: 0.189,
    zoom: 33.2,
    centerX: -0.443,
    centerY: 0.188,
    centerZ: 0.37,
  },
  { angle: -1.09, height: 0.318, zoom: 2.22, centerX: 1.79, centerY: 0.304 },
].map((view) => ({ centerZ: 0, ...view }))
type Pose = (typeof PRESETS)[number]
function showImages() {
  ui.add('fallback', 'ready')
  const editions = ['street', 'sport', 'motorsport']
  const shots = [
    FALLBACK,
    [
      '@wanted@',
      '@wanted-perfil@',
      '@wanted-traseira@',
      '@wanted-topo@',
      '@wanted-cabine@',
      '@wanted-motor@',
    ],
    [
      '@motorsport@',
      '@motorsport-perfil@',
      '@motorsport-traseira@',
      '@motorsport-topo@',
      '@motorsport-cabine@',
      '@motorsport-motor@',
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
    if (key === 'y') byId('motorsport').click()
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
  const model = buildM3()
  scene.add(model.car)
  function enableShadows() {
    model.car.traverse((o) => {
      if (o instanceof T.Mesh && !o.material.transparent) {
        o.castShadow = true
        o.receiveShadow = true
      }
    })
  }
  enableShadows()
  let studio = true,
    lit = false,
    doors = false,
    raised = false,
    high = false,
    brake = false,
    timeout = 0,
    exporting = false
  let current: Pose = { ...PRESETS[0] }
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
    const extension = Number(doors) * (1 + 1.3 * top) * (1 - clamp((zoom - 1.16) / 0.71))
    const lidLift =
      Math.max(Number(raised), Number(trunkOpen)) * (1 - top) * (1 - clamp((zoom - 1.2) / 0.54))
    const d = (7.77 * (1 + extension * 0.115 + lidLift * 0.107)) / zoom
    camera.near = zoom < 2.1 ? 0.42 : 0.04
    const tele = 1 + 0.408 * (1 - clamp((zoom - 1.18) / 0.86))
    fov = (Math.atan(Math.tan((fov * PI) / 360) / tele) * 360) / PI
    camera.aspect = aspect
    camera.fov = fov
    if (gaugeView) {
      camera.fov = Math.max(50, (Math.atan(0.81 / aspect) * 360) / PI)
      camera.near = 0.012
    } else if (!portrait && zoom > 9) camera.fov = Math.sin(a) < 0 ? 65 : 74
    const x =
      current.centerX +
      0.067 -
      0.137 * Math.sin(2 * a) * (1 - top) * (1 - clamp((zoom - 1.5) / 0.9))
    const y = current.centerY + 0.618 + 0.028 * top + 0.019 * extension + lidLift * 0.211
    camera.position.set(
      x - d * tele * Math.sin(a) * Math.cos(h),
      y + d * tele * Math.sin(h),
      current.centerZ + d * tele * Math.cos(a) * Math.cos(h),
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
  // The sound and RPM label do not change the model. Let the GPU stay idle.
  let labelPending = false
  function updateLabel() {
    labelPending = false
    if (throttle()) requestLabel()
  }
  function requestLabel() {
    if (labelPending) return
    labelPending = true
    requestAnimationFrame(updateLabel)
  }
  const throttle = createThrottle(byId('throttle'), requestLabel)
  let lowered = false
  let rim: import('./car').Style = 'plain'
  const rimLabel = {
    plain: 'M3 GTR · Alumínio',
    wanted: 'BBS · Most Wanted',
    motorsport: 'BBS · ALMS 42',
  }
  const next = (choice: import('./car').Style) =>
    choice === 'plain' ? 'wanted' : choice === 'wanted' ? 'motorsport' : 'plain'
  let style: import('./car').Style = 'plain'
  let fog = false,
    trunkOpen = false
  model.setWindows(0)
  pressed(byId('windows'), false)
  byId('windows').onclick = () => {
    lowered = !lowered
    model.setWindows(+lowered)
    pressed(byId('windows'), lowered)
    highlightEdition()
    note(lowered ? 'Vidros abaixados' : 'Vidros fechados')
    request()
  }
  byId('rims').onclick = () => {
    rim = next(rim)
    model.setWheels(rim)
    enableShadows()
    pressed(byId('rims'), rim !== 'plain')
    note(rimLabel[rim])
    request()
  }
  let noWing = false
  byId('noWing').onclick = () => {
    noWing = !noWing
    model.setWing(!noWing)
    pressed(byId('noWing'), noWing)
    note(noWing ? 'Asa removida' : 'Asa instalada')
    request()
  }
  byId('wingCam').onclick = () => go(11)
  let steering = 0
  function setSteering(direction: number) {
    steering = direction === steering ? 0 : direction
    model.steer(steering)
    pressed(byId('left'), steering === 1)
    pressed(byId('right'), steering === -1)
    request()
  }
  byId('left').onclick = () => setSteering(1)
  byId('right').onclick = () => setSteering(-1)
  function frame() {
    scheduled = false
    render()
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
    road(studio, lit, brake)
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
  function setDoors(open: boolean) {
    if (open === doors) return
    ui.add('engaged')
    model.openDoors(+open)
    doors = open
    highlightEdition()
    pressed(byId('doors'), open)
    request()
  }
  let luggageView = false,
    gaugeView = false
  function go(index: number) {
    gaugeView = index === 10
    pressed(byId('dial'), gaugeView)
    if (luggageView && index !== 7) setTrunk(false)
    luggageView = index === 7
    if (index === 4 && !lowered) byId('windows').click()
    if (index === 9 || index === 10 || index === 11) {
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
    selectView([6, 8, 10].includes(index) ? 4 : index === 7 ? 0 : index)
    ui.add('engaged')
    const initial = PRESETS[index]
    current = { ...initial }
    request()
  }
  function interrupted() {
    ui.add('engaged')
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
      gaugeView ? 68 : current.zoom > 4 ? 17.5 : 3.87,
    )
    request()
  }
  function pan(dx: number, dy: number) {
    const scale = (2 * 7.77 * Math.tan((camera.fov * PI) / 360)) / current.zoom / innerHeight
    const right = new T.Vector3().setFromMatrixColumn(camera.matrixWorld, 0)
    const up = new T.Vector3().setFromMatrixColumn(camera.matrixWorld, 1)
    const delta = right.multiplyScalar(-dx * scale).addScaledVector(up, dy * scale)
    current.centerX = clamp(current.centerX + delta.x, -1.98, 1.98)
    current.centerY = clamp(current.centerY + delta.y, -0.38, 1.22)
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
  byId('auto').onclick = () => go(0)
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
    model.openHood(+on)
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
    model.openTrunk(+on)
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
        : current.zoom === PRESETS[8].zoom
          ? 4
          : 6,
    )
  byId('seats').onclick = () => go(8)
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
      style === 'wanted' ? 'Most Wanted' : style === 'motorsport' ? 'Motorsport' : c.label
    model.setPaint(c.finish, c.metal, style)
    updateLights()
    highlightEdition()
    request()
  }
  function highlightEdition() {
    pressed(byId('street'), style === 'plain')
    pressed(byId('sport'), style === 'wanted')
    pressed(byId('motorsport'), style === 'motorsport')

    pressed(byId('display'), raised && doors && trunkOpen)
  }
  function setStyle(mode: typeof style, i = 0) {
    style = mode
    if (gaugeView) go(10)
    rim = mode
    model.setWheels(mode)
    enableShadows()
    pressed(byId('rims'), rim !== 'plain')
    setRaceSound(mode !== 'plain')
    finish(i)
    note(mode !== 'plain' ? byId('color-name').textContent! : 'Normal · ' + PAINTS[i].label)
  }
  byId('dial').onclick = () => {
    go(gaugeView ? 6 : 10)
  }
  byId('street').onclick = () => setStyle('plain')
  byId('sport').onclick = () => setStyle('wanted')
  byId('motorsport').onclick = () => setStyle('motorsport')
  byId('display').onclick = () => {
    const open = !(doors && raised && trunkOpen)
    go(0)
    setDoors(open)
    setHood(open)
    setTrunk(open)
    if (open) note('Exposição · M3 GTR')
  }
  function getFileName(ext: string) {
    const suffix =
      (style === 'plain' ? '' : style === 'wanted' ? '-wanted' : '-motorsport') +
      (doors && raised && trunkOpen ? '-exposicao' : '')
    return 'bmw-m3-gtr-e46' + suffix + '.' + ext
  }
  async function getGlb() {
    const root = model.car.clone()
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
    // Explicit orthonormal frames avoid differences between glTF viewers on
    // the ribbed headlamp lenses and the grain of the upholstery.
    root.traverse((o) => {
      if (!(o instanceof T.Mesh) || !o.material.normalMap) return
      const geo: T.BufferGeometry = o.geometry.clone()
      o.geometry = geo
      if (!geo.index)
        geo.setIndex(Array.from({ length: geo.attributes.position.count }, (_, i) => i))
      geo.computeTangents()
      const tangent = geo.attributes.tangent
      const n = new T.Vector3(),
        v = new T.Vector3(),
        axis = new T.Vector3()
      for (let i = 0; i < tangent.count; i++) {
        v.fromBufferAttribute(tangent, i)
        n.fromBufferAttribute(geo.attributes.normal, i).normalize()
        v.addScaledVector(n, -v.dot(n))
        if (!(v.lengthSq() > 1e-8)) {
          if (Math.abs(n.x) < 0.85) axis.set(1, 0, 0)
          else axis.set(0, 1, 0)
          v.crossVectors(n, axis)
        }
        v.normalize()
        tangent.setXYZW(i, v.x, v.y, v.z, tangent.getW(i) < 0 ? -1 : 1)
      }
    })
    root.updateMatrixWorld(true)
    return (await new GLTFExporter().parseAsync(root, {
      binary: true,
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
    if (k === 'j') go(11)
    if (k === 'i') byId('noWing').click()
    if (k === 's') setStyle(next(style))
    if (k === 'y') setStyle('motorsport')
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
    if (k === '0') byId('dial').click()
    if (k === 't') go(6)
    if (k === '7') go(7)
    if (k === '8') go(8)
    if (k === '9') go(9)
    if (k === 'm') ui.toggle('clean')
    if (k === 'escape') ui.remove('clean')
    if (k === 'q') setSteering(1)
    if (k === 'e') setSteering(-1)
    if (k === 'r') {
      setSteering(0)
      lit = high = fog = brake = false
      updateLights()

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
