import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import {
  add,
  mat,
  mix,
  oval,
  patch,
  PI,
  smooth,
  spline,
  sweep,
  tex,
  trace,
  V,
  type XYZ,
  type Finish,
} from './geometry'

function tools(g: T.Group) {
  function block(m: T.Material, c: XYZ, size: XYZ, r = 0, tilt = 0) {
    const geo = r ? new RoundedBoxGeometry(...size, 1, r) : new T.BoxGeometry(...size)
    const o = add(g, 'Trim', geo, m, ...c)
    o.rotation.z = tilt
    return o
  }
  function line(m: T.Material, r: number, pts: XYZ[], n = 9) {
    return trace(
      g,
      'Details',
      m,
      r,
      pts.map((p) => V(...p)),
      6,
      false,
      n,
    )
  }
  function disk(m: T.Material, c: XYZ, r: number, depth: number, steps = 20) {
    return add(g, 'Dial', new T.CylinderGeometry(r, r, depth, steps).rotateX(PI / 2), m, ...c)
  }
  function ring(m: T.Material, c: XYZ, r: number, tube: number, n = 32) {
    return add(g, 'Rim', new T.TorusGeometry(r, tube, 6, n), m, ...c)
  }
  return { block, line, disk, ring }
}

const silver = '#f9f3dc'
function printing(c: CanvasRenderingContext2D) {
  const print = (t: string, x: number, y: number, n: number, col = silver) => {
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillStyle = col
    c.font = 'bold ' + n + 'px Arial, sans-serif'
    c.fillText(t, x, y)
  }
  const radial = (angle: number, start: number, end: number, width: number, color = silver) => {
    c.save()
    c.rotate(angle)
    c.fillStyle = color
    c.fillRect(-width / 2, -end, width, end - start)
    c.restore()
  }
  const pivot = () => {
    c.fillStyle = '#30303a'
    c.beginPath()
    c.arc(0, 0, 10, 0, 2 * PI)
    c.fill()
  }
  return { print, radial, pivot }
}

function legend(
  g: T.Group,
  name: string,
  size: [number, number],
  pos: XYZ,
  draw: (c: CanvasRenderingContext2D) => void,
) {
  const m = new T.MeshBasicMaterial({ toneMapped: false })
  m.name = name
  m.map = tex(512, 256, draw)
  return add(g, name, new T.PlaneGeometry(...size), m, ...pos)
}

function pointer(g: T.Group, name: string, x: number, y: number, z: number, size: number) {
  // A unique material prevents the batcher from welding this pointer to the dial.
  const m = new T.MeshBasicMaterial({ color: 0xfcf6eb, toneMapped: false, side: T.DoubleSide })
  m.name = name
  const needle = new T.Shape()
  needle.moveTo(-0.035 * size, -0.12 * size)
  needle.lineTo(0.035 * size, -0.12 * size)
  needle.lineTo(0.015 * size, 0.88 * size)
  needle.lineTo(-0.015 * size, 0.88 * size)
  needle.closePath()
  const o = add(g, name, new T.ShapeGeometry(needle), m, x, y, z)
  o.userData.dynamic = true
  return o
}

function seatFabric() {
  const m = mat(0xffffff, 0.01, 0.94)
  m.name = 'NA • graphite cloth'
  m.map = tex(256, 256, (c) => {
    c.fillStyle = '#59595e'
    c.fillRect(0, 0, 256, 256)
    let seed = 1990
    for (let i = 0; i < 256; i++)
      for (let j = 0; j < 256; j++) {
        seed = (seed * 16807) % 2147483647
        c.fillStyle = seed > 1000000000 ? '#86868a40' : '#12141950'
        c.fillRect(i, j, 1, 1)
      }
    c.fillStyle = '#25292788'
    for (let j = 0; j < 32; j++)
      for (let i = 0; i < 32; i++) c.fillRect(8 * i + 4 * (j % 2), 8 * j, 2, 2)
    for (let i = 0; i < 256; i += 4) c.fillRect(i, 0, 1, 256)
  })
  m.map.wrapS = m.map.wrapT = T.RepeatWrapping
  return m
}
function upholstery(
  g: T.Group,
  cloth: T.MeshStandardMaterial,
  length: number,
  height: number,
  nu: number,
  nv: number,
  fn: (u: number, v: number) => T.Vector3,
  flip = false,
) {
  const o = patch(g, 'NA • cloth insert', cloth, nu, nv, fn, flip)
  const uv = o.geometry.getAttribute('uv')
  for (let i = 0; i < uv.count; i++)
    uv.setXY(i, (uv.getX(i) * length) / 0.105, (uv.getY(i) * height) / 0.105)
  return o
}
function buildTrim(f: Finish) {
  const stock = (name: string, color: number, metal = 0.035, rough = 0.525) => {
    const m = mat(color, metal, rough)
    m.name = name
    return m
  }
  const leather = stock('NA • grain leather', 0x2f3033, 0.02, 0.59)
  // Micrograin carries the leather highlights into the instrument hood and the wheel rim.
  const grain = tex(256, 256, (c) => {
    c.fillStyle = '#7f7f7f'
    c.fillRect(0, 0, 256, 256)
    let seed = 117
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    for (let j = 0; j < 18000; j++) {
      c.fillStyle = random() > 0.5 ? '#adadad' : '#444444'
      c.fillRect(Math.floor(random() * 256), Math.floor(random() * 256), 2, 1)
    }
  })
  grain.wrapS = grain.wrapT = T.RepeatWrapping
  grain.repeat.set(3, 2)
  grain.colorSpace = T.NoColorSpace
  leather.bumpMap = grain
  leather.bumpScale = 0.00065
  const vinyl = stock('Black nappa', 0x222326)
  vinyl.bumpMap = grain
  vinyl.bumpScale = 0.0008
  const velour = stock('NA • slate suede', 0x3b3c41, 0.025, 0.74)
  const piping = stock('NA • seat piping', 0x19191b)
  const carpet = stock('Charcoal wool', 0x181919, 0.01, 0.94)
  const steel = stock('Brushed aluminium', 0xb7b6b4, 0.61, 0.295)
  const switches = stock('Hazard switch', 0xb32921, 0.16, 0.41)
  return {
    ...f,
    vinyl,
    velour,
    leather,
    cloth: seatFabric(),
    belt: stock('NA • seat belt', 0x2b2c2f, 0.02, 0.63),
    wood: walnut(),
    piping,
    carpet,
    steel,
    switches,
  }
}
type CabinTrim = ReturnType<typeof buildTrim>
const trimCache = new WeakMap<Finish, CabinTrim>()
function getTrim(f: Finish) {
  let trim = trimCache.get(f)
  if (!trim) {
    trim = buildTrim(f)
    trimCache.set(f, trim)
  }
  return trim
}
function walnut() {
  const m = mat(0xffffff, 0.065, 0.239)
  m.name = 'Nardi • polished walnut'
  m.map = tex(1024, 128, (c) => {
    c.fillStyle = '#ad581e'
    c.fillRect(0, 0, 1024, 128)
    for (let j = 0; j < 265; j++) {
      c.beginPath()
      const y = ((j * 71) % 145) - 8
      for (let i = 0; i <= 256; i++) {
        const a = (i * PI) / 128
        c.lineTo(
          i * 4,
          y +
            3 * Math.sin(3 * a + Math.sin(j)) +
            2 * Math.sin(a + j * 0.76) +
            0.56 * Math.sin(8 * a + Math.sin(j)),
        )
      }
      c.lineWidth = 1.4 + Math.cos(j)
      c.strokeStyle = j % 4 ? '#762a0b42' : '#ffbf5456'
      c.stroke()
    }
  })
  return m
}
function steering(root: T.Group, f: CabinTrim) {
  const { vinyl, seal, steel, dark, wood } = f
  const column = new T.Group()
  root.add(column)
  column.name = 'Steering_column'
  column.position.set(0.005, 0.681, 0.338)
  column.rotation.set(0, PI / 2, 0.25, 'ZXY')
  const housing = tools(column)
  housing.block(vinyl, [0, 0, -0.136], [0.096, 0.096, 0.179], 0.024)
  housing.disk(dark, [0, 0, -0.062], 0.047, 0.087, 48)
  for (const s of [-1, 1]) {
    housing.line(
      seal,
      0.006,
      [
        [s * 0.033, 0.001, -0.094],
        [s * 0.13, 0.031, -0.072],
      ],
      1,
    )
    housing.block(vinyl, [s * 0.139, 0.034, -0.073], [0.055, 0.024, 0.028], 0.009, s * 0.28)
    const lever = legend(column, 'Column switch', [0.041, 0.014], [s * 0.14, 0.034, -0.058], (c) => {
      const { print } = printing(c)
      print(s < 0 ? '◁   ↔   ▷' : 'INT   1   2', 256, 118, 86)
    })
    lever.rotation.z = 0.28 * s
    lever.material.alphaTest = 0.4
  }
  const wheel = new T.Group()
  column.add(wheel)
  wheel.userData.dynamic = true
  wheel.name = 'Steering_wheel'
  const { disk, ring } = tools(wheel)
  add(wheel, 'Nardi • 360 mm road wheel', new T.TorusGeometry(0.166, 0.014, 16, 108), wood)
  ring(seal, [0, 0, 0.0137], 0.166, 0.001, 100)
  ring(steel, [0, 0, 0.0139], 0.166, 0.00065, 100)
  for (const angle of [PI / 2, -0.083, PI + 0.083]) {
    const arm = new T.Shape()
    arm.moveTo(0.018, -0.024)
    arm.lineTo(0.018, 0.024)
    arm.bezierCurveTo(0.071, 0.013, 0.149, 0.017, 0.162, 0.024)
    arm.lineTo(0.162, -0.024)
    arm.bezierCurveTo(0.147, -0.017, 0.072, -0.013, 0.018, -0.024)
    arm.closePath()
    const slot = new T.Path()
    slot.moveTo(0.067, 0.006)
    slot.lineTo(0.129, 0.006)
    slot.absarc(0.129, 0, 0.006, PI / 2, -PI / 2, true)
    slot.lineTo(0.067, -0.006)
    slot.absarc(0.067, 0, 0.006, -PI / 2, PI / 2, true)
    slot.closePath()
    arm.holes.push(slot)
    const spoke = add(
      wheel,
      'Slotted aluminium spoke',
      new T.ExtrudeGeometry(arm, {
        depth: 0.0045,
        bevelThickness: 0.001,
        bevelSize: 0.0008,
        bevelSegments: 2,
        curveSegments: 10,
      }),
      steel,
      0,
      0,
      -0.002,
    )
    spoke.rotation.z = -angle
  }
  disk(steel, [0, 0, 0], 0.054, 0.007, 52)
  disk(vinyl, [0, 0, 0.002], 0.048, 0.014, 48)
  disk(steel, [0, 0, 0.012], 0.038, 0.009, 52)
  disk(dark, [0, 0, 0.016], 0.034, 0.01, 48)
  ring(steel, [0, 0, 0.021], 0.034, 0.0016, 42)
  const badge = legend(wheel, 'Nardi • horn', [0.056, 0.037], [0, 0, 0.0215], (c) => {
    c.fillStyle = '#e6e3db'
    c.fill(
      new Path2D(
        'M139 161L184 14H218L281 104L310 14H337L291 161H268L197 61L165 161ZM320 161L348 74H407L401 91H369L363 109H394L389 125H358L344 161Z',
      ),
    )
    printing(c).print('N A R D I', 256, 211, 58)
  })
  badge.material.alphaTest = 0.4
  for (let i = 0; i < 6; i++) {
    const a = (i * PI) / 3
    const x = 0.043 * Math.sin(a),
      y = 0.043 * Math.cos(a)
    disk(steel, [x, y, 0.009], 0.0033, 0.003, 12)
    disk(dark, [x, y, 0.0107], 0.0016, 0.001, 6)
  }
  return (amount: number) => {
    wheel.rotation.z = amount * 3.87
  }
}
// Distance along each seat, X, Y, half width and rise of the sports bolsters.
const PROFILE = [
  [0, -0.023, 0.286, 0.185, 0.002],
  [0.038, -0.043, 0.328, 0.21, 0.005],
  [0.092, -0.023, 0.378, 0.22, 0.018],
  [0.15, 0.034, 0.379, 0.22, 0.052],
  [0.256, 0.14, 0.35, 0.221, 0.068],
  [0.374, 0.258, 0.326, 0.219, 0.079],
  [0.436, 0.317, 0.338, 0.219, 0.071],
  [0.487, 0.344, 0.381, 0.218, 0.066],
  [0.593, 0.356, 0.482, 0.219, 0.081],
  [0.724, 0.376, 0.616, 0.219, 0.069],
  [0.86, 0.405, 0.747, 0.224, 0.068],
  [0.944, 0.425, 0.827, 0.223, 0.053],
  [0.99, 0.435, 0.865, 0.205, 0.024],
  [1.032, 0.443, 0.9, 0.184, 0.013],
  [1.077, 0.447, 0.947, 0.158, 0.021],
  [1.19, 0.464, 1.061, 0.133, 0.02],
  [1.23, 0.471, 1.103, 0.124, 0.003],
  [1.25, 0.486, 1.114, 0.094, 0],
]

function seat(g: T.Group, center: number, f: CabinTrim) {
  const { leather, dark, seal, piping } = f
  const { block, disk, ring } = tools(g)
  const end = 1.25
  const pitch = end / 6
  const surface = (t: number, k: number, rear = false) => {
    const x = spline(PROFILE, t),
      y = spline(PROFILE, t, 2),
      w = spline(PROFILE, t, 3)
    const a = Math.abs(k)
    const dx = spline(PROFILE, t + 0.003) - spline(PROFILE, t - 0.003)
    const dy = spline(PROFILE, t + 0.003, 2) - spline(PROFILE, t - 0.003, 2)
    const length = Math.hypot(dx, dy)
    const roll = (smooth(0.57, 0.881, a) - 0.38 * smooth(0.89, 1, a)) * spline(PROFILE, t, 4)
    const pleats =
      (1 - smooth(0.59, 0.68, a)) * smooth(0.064, 0.105, t) * (1 - smooth(0.935, 0.99, t))
    const depth = rear
      ? -0.055 + 0.008 * a
      : roll + pleats * (0.004 + 0.006 * (1 - Math.cos((t * PI) / pitch) ** 8))
    return V(
      0.243 + x * 1.067 - (dy * depth) / length,
      y * 0.923 + (dx * depth) / length,
      center + k * w,
    )
  }
  // Separate cloth and leather surfaces meet exactly at the welt.
  const a = 0.075,
    b = 1.004
  for (const s of [-1, 1]) {
    patch(
      g,
      'Leather bolster',
      leather,
      10,
      144,
      (u, v) => surface(end * v, s * (0.612 + 0.388 * u)),
      s < 0,
    )
  }
  patch(g, 'Cushion nose', leather, 12, 10, (u, v) => surface(a * v, 1.224 * (u - 0.5)))
  patch(g, 'Integrated headrest', leather, 14, 32, (u, v) =>
    surface(mix(b, end, v), 1.224 * (u - 0.5)),
  )
  upholstery(g, f.cloth, 0.27, b - a, 16, 142, (u, v) => surface(mix(a, b, v), 1.224 * (u - 0.5)))
  patch(g, 'Seat shell', f.velour, 7, 42, (u, v) => surface(end * v, 2 * u - 1, true), true)
  for (const s of [-1, 1]) {
    const t = s < 0 ? 0 : end
    patch(g, 'Binding', leather, 4, 53, (u, v) =>
      surface(v * end, s)
        .lerp(surface(v * end, s, true), u)
        .add(V(0, 0, 0.006 * s * Math.sin(PI * u))),
    )
    patch(g, 'Capping', leather, 16, 2, (u, v) =>
      surface(t, 2 * u - 1).lerp(surface(t, 2 * u - 1, true), v),
    )
    sweep(g, 'Welt', f.velour, 0.0029, (u) => surface(0.99 * end * u, 0.994 * s), 62)
    sweep(g, 'Pleat edging', piping, 0.0013, (u) => surface(0.07 + 0.94 * u, 0.612 * s), 62)

    block(dark, [0.562, 0.336, center + s * 0.218], [0.182, 0.066, 0.021], 0.006)
    disk(f.vinyl, [0.606, 0.362, center + s * 0.223], 0.044, 0.026, 26)
    ring(seal, [0.606, 0.362, center + s * 0.235], 0.032, 0.003, 28)
    disk(dark, [0.606, 0.362, center + s * 0.237], 0.022, 0.008)
    block(dark, [0.413, 0.222, center + 0.136 * s], [0.482, 0.039, 0.029], 0.005)
    const mesh = mat(0xffffff, 0.01, 0.86)
    mesh.name = 'NA • perforated headrest speaker'
    mesh.map = tex(128, 256, (c) => {
      c.fillStyle = '#515156'
      c.fillRect(0, 0, 128, 256)
      c.fillStyle = '#0d0d0e'
      for (let j = 0; j < 42; j++)
        for (let i = 0; i < 21; i++) {
          c.beginPath()
          c.arc(6 * i + 3 * (j % 2), 6 * j, 1.8, 0, PI * 2)
          c.fill()
        }
    })
    const holes = (u: number, v: number) =>
      surface(
        1.055 + v * 0.139,
        s * (0.348 + 0.235 * (2 * u - 1) * (1 - 0.24 * (2 * v - 1) ** 10)),
      ).add(V(-0.0014, 0, 0))
    patch(g, 'NA • headrest grille', mesh, 8, 16, holes)
    for (const j of [0, 1]) {
      sweep(g, 'Speaker binding', piping, 0.0012, (t) => holes(t, j), 10)
      sweep(g, 'Speaker binding', piping, 0.0012, (t) => holes(j, t), 14)
    }
  }
  for (let i = 1; i <= 4; i++)
    sweep(g, 'Pleat stitch', f.velour, 0.00135, (u) => surface(pitch * i, (u - 0.5) * 1.25), 12)
  sweep(g, 'Headrest seam', piping, 0.002, (u) => surface(1.027, 2 * u - 1), 22)
  block(seal, [0.421, 0.258, center], [0.397, 0.07, 0.39], 0.027)
  const s = Math.sign(center)
  block(f.vinyl, [0.562, 0.364, 0.134 * s], [0.042, 0.105, 0.041], 0.012, 0.29)
  block(f.switches, [0.549, 0.413, 0.134 * s], [0.033, 0.018, 0.033], 0.004, 0.29)
  block(f.vinyl, [0.828, 0.79, 0.606 * s], [0.073, 0.143, 0.075], 0.024)
  disk(f.steel, [0.819, 0.83, 0.571 * s], 0.019, 0.017)
  patch(g, 'Retractor webbing', f.belt, 5, 26, (u, v) =>
    V(0.8 - 0.174 * v + 0.029 * Math.sin(v * PI) + 0.046 * (u - 0.5), 0.823 - 0.536 * v, 0.602 * s),
  )
  block(f.dark, [0.767, 0.609, 0.601 * s], [0.069, 0.054, 0.023], 0.007, -0.34)
  block(f.steel, [0.757, 0.599, 0.582 * s], [0.045, 0.02, 0.048], 0.004, -0.34)
}
const sweepAngle = 2.291
function dial(g: T.Group, i: number, x: number, y: number, r: number) {
  const m = new T.MeshBasicMaterial({ toneMapped: false })
  m.name = ['Fuel', 'NA • 8000 RPM scale', 'NA • oil pressure', '220 km/h', 'Temperature'][i]
  m.map = tex(512, 512, (c) => {
    const { print, radial } = printing(c)
    c.translate(256, 256)
    c.scale(2, 2)
    const bg = c.createRadialGradient(0, 0, 23, 0, 0, 123)
    bg.addColorStop(0, '#1b1c1e')
    bg.addColorStop(1, '#0a0b0d')
    c.fillStyle = bg
    c.fillRect(-128, -128, 256, 256)
    const rpm = i === 1,
      red = '#ff542f',
      label = '#e8e6df'
    if (i % 2) {
      const n = rpm ? 40 : 55
      const major = 5
      for (let j = 0; j <= n; j++) {
        const a = sweepAngle * ((2 * j) / n - 1)
        const ink = rpm && j >= 35 ? red : label
        radial(a, j % major ? 104 : 96, 114, j % major ? 2 : 4, ink)
        if (!(j % major))
          print(
            String(rpm ? j / 5 : 4 * j),
            81 * Math.sin(a),
            -81 * Math.cos(a),
            rpm ? 21 : 17,
            label,
          )
      }
      if (rpm) {
        print('×1000r/min', 0, 48, 15)
        c.beginPath()
        c.arc(0, 0, 118, sweepAngle * 0.75 - PI / 2, sweepAngle - PI / 2)
        c.lineWidth = 6
        c.strokeStyle = red
        c.stroke()
      } else {
        print('km/h', 0, 69, 14)
        for (const j of [-1, 1]) {
          c.fillStyle = '#08090b'
          c.fillRect(-43, j * 38 - 10, 86, 20)
          print(j < 0 ? '0 9 2 8 9 0' : '0 0 6 . 7', 0, 38 * j, 14)
        }
        radial(-sweepAngle, -15, 109, 4, label)
      }
    } else {
      for (let j = -4; j <= 4; j++)
        radial(0.244 * j, j % 4 ? 85 : 71, 96, j % 4 ? 3 : 6, i === 4 && j > 2 ? red : label)
      print(['E', '', '0', '', 'C'][i], -81, -24, 24)
      print(['F', '', '6', '', 'H'][i], 81, -24, 24)
      print(['FUEL', '', 'bar', '', 'TEMP'][i], 0, 58, 22)
      if (i !== 2) radial(i === 4 ? -0.16 : 0.44, -20, 97, 7, label)
    }
    c.fillStyle = '#343639'
    c.beginPath()
    c.arc(0, 0, i % 2 ? 12 : 18, 0, PI * 2)
    c.fill()
  })
  add(g, m.name, new T.CircleGeometry(r, 56), m, x, y, 0.0278)
}

function vent(g: T.Group, f: CabinTrim, x: number, y: number, d: number) {
  const { ring, disk, block } = tools(g)
  const radius = 0.036
  disk(f.seal, [x, y, d], radius + 0.004, 0.025, 38)
  ring(f.vinyl, [x, y, d + 0.009], radius, 0.0055, 48)
  ring(f.steel, [x, y, d + 0.013], radius + 0.003, 0.00095, 40)
  ring(f.leather, [x, y, d + 0.012], radius - 0.005, 0.0024, 40)
  for (const i of [-2, -1, 0, 1, 2]) {
    const z = 0.0102 * i
    block(
      f.leather,
      [x, y + z, d + 0.014],
      [2 * Math.sqrt(0.029 ** 2 - z * z), 0.0029, 0.0055],
      0.0009,
    )
  }
  block(f.velour, [x, y, d + 0.017], [0.005, 0.056, 0.005], 0.0013)
  block(f.leather, [x, y, d + 0.019], [0.017, 0.007, 0.009], 0.001)
}
function dashboard(g: T.Group, f: CabinTrim) {
  const { leather, seal, vinyl, steel, dark } = f
  const { block } = tools(g)
  block(vinyl, [-0.251, 0.665, 0], [0.172, 0.204, 1.312], 0.028)
  block(leather, [-0.249, 0.728, 0], [0.21, 0.103, 1.328], 0.042)
  block(seal, [-0.21, 0.589, 0], [0.101, 0.03, 1.315], 0.012)
  block(leather, [-0.213, 0.527, 0], [0.147, 0.138, 1.309], 0.026)
  for (const s of [-1, 1]) {
    block(seal, [-0.291, 0.779, 0.342 * s], [0.024, 0.003, 0.315], 0.001)
    for (const j of [-1, 0, 1])
      block(vinyl, [-0.291 + 0.006 * j, 0.781, 0.342 * s], [0.0018, 0.0025, 0.31])
  }
  const fascia = new T.Group()
  g.add(fascia)
  fascia.name = 'NA • dashboard'
  fascia.position.set(-0.146, 0.697, 0)
  fascia.rotation.y = PI / 2
  const { block: face, disk: knob } = tools(fascia)
  for (const s of [-1, 1]) vent(fascia, f, 0.586 * s, 0.004, 0.004)
  face(seal, [0.369, -0.17, 0], [0.426, 0.134, 0.021], 0.009)
  face(vinyl, [0.369, -0.17, 0.007], [0.416, 0.126, 0.029], 0.011)
  face(seal, [0.369, -0.139, 0.022], [0.084, 0.041, 0.019], 0.007)
  face(leather, [0.369, -0.129, 0.031], [0.078, 0.021, 0.011], 0.004)
  knob(steel, [0.369, -0.136, 0.038], 0.007, 0.004)
  face(seal, [0.369, -0.136, 0.041], [0.007, 0.001, 0.002])
  const marque = legend(
    fascia,
    'MX-5 • fascia script',
    [0.084, 0.022],
    [0.195, -0.054, 0.004],
    (c) => {
      c.transform(1, 0, -0.32, 1.94, 39, 0)
      printing(c).print('MX-5', 256, 68, 103, '#b4b5b5')
    },
  )
  marque.material.alphaTest = 0.4
  face(vinyl, [-0.567, -0.138, 0.007], [0.147, 0.057, 0.018], 0.007)
  for (let i = 0; i < 3; i++) {
    const x = -0.612 + 0.046 * i
    face(seal, [x, -0.138, 0.016], [0.041, 0.043, 0.014], 0.004)
    face(leather, [x, -0.138, 0.023], [0.035, 0.037, 0.009], 0.003)
    if (i !== 2) face(steel, [x, -0.13, 0.028], [0.017, 0.0016, 0.002])
  }
  const cluster = new T.Group()
  g.add(cluster)
  cluster.position.set(-0.143, 0.742, 0.338)
  cluster.rotation.set(0, PI / 2, 0.095, 'ZXY')
  const { disk, ring, block: panel } = tools(cluster)
  const arch = (u: number) => {
    const t = u * 2 - 1
    return V(0.204 * t, 0.094 - 0.057 * t * t - 0.06 * t ** 10, 0)
  }
  patch(cluster, 'Arched instrument hood', leather, 68, 21, (u, v) => {
    const p = arch(u)
    p.z = 0.065 - 0.252 * v
    p.y -= 0.084 * v * v
    return p
  })
  patch(cluster, 'Black instrument mask', dark, 64, 6, (u, v) => {
    const p = arch(u)
    p.y = mix(-0.078, p.y, v)
    p.z = 0.013
    return p
  })
  patch(cluster, 'Instrument recess', vinyl, 64, 4, (u, v) =>
    arch(u).add(V(0, -0.007, 0.012 + 0.053 * v)),
  )
  sweep(cluster, 'Cluster front lip', leather, 0.0085, (u) => arch(u).add(V(0, -0.004, 0.065)), 62)
  for (const s of [-1, 1]) {
    panel(leather, [s * 0.197, -0.046, 0.019], [0.016, 0.061, 0.092], 0.007)
    patch(cluster, 'Cluster end cap', vinyl, 12, 4, (u, v) =>
      V(0.203 * s, mix(-0.091, -0.023 - 0.084 * u * u, v), 0.065 - 0.252 * u),
    )
  }
  // Twin large dials, oil pressure above the warning lamps.
  const gauges = [
    [-0.151, -0.032, 0.028],
    [-0.066, -0.003, 0.056],
    [0, 0.042, 0.022],
    [0.066, -0.003, 0.056],
    [0.151, -0.032, 0.028],
  ]
  for (const [i, [x, y, r]] of gauges.entries()) {
    disk(seal, [x, y, 0.017], r * 1.05, 0.013, 40)
    disk(vinyl, [x, y, 0.024], r, 0.006, 40)
    ring(dark, [x, y, 0.028], r * 0.952, 0.0029, 48)
    if (i % 2) ring(steel, [x, y, 0.03], r * 0.947, 0.0013, 56)
    dial(cluster, i, x, y, r * 0.92)
    disk(leather, [x, y, 0.031], i % 2 ? 0.0065 : 0.004, 0.0021)
  }
  const tach = pointer(cluster, 'Tachometer_needle', -0.066, -0.003, 0.03, 0.053)
  const oil = pointer(cluster, 'Oil_pressure_needle', 0, 0.042, 0.03, 0.021)
  for (const i of [-1, 0, 1]) {
    panel(seal, [0, -0.03 + i * 0.019, 0.017], [0.021, 0.017, 0.005], 0.002)
    const light = legend(
      cluster,
      'Warning lamp',
      [0.018, 0.009],
      [0, -0.03 + i * 0.019, 0.021],
      (c) => {
        printing(c).print(
          ['ABS', 'BRAKE', '(!)'][i + 1],
          256,
          124,
          136,
          i === 0 ? '#e62f20' : '#562b21',
        )
      },
    )
    light.material.alphaTest = 0.36
  }
  disk(vinyl, [0.16, -0.066, 0.038], 0.004, 0.049)
  disk(steel, [0.16, -0.066, 0.064], 0.004, 0.004)
  // The early Miata's arched centre stack and dual eyeball vents.
  const middle = new T.Group()
  middle.name = 'NA • tombstone'
  g.add(middle)
  middle.position.set(-0.063, 0.544, 0)
  middle.rotation.set(0, PI / 2, 0.254, 'ZXY')
  const ctl = tools(middle)
  ctl.block(vinyl, [0, 0.002, -0.047], [0.25, 0.46, 0.121], 0.049)
  ctl.block(leather, [0, 0.134, -0.001], [0.25, 0.193, 0.033], 0.048)
  ctl.block(leather, [0, -0.055, 0.003], [0.238, 0.281, 0.028], 0.011)
  for (const s of [-1, 1]) vent(middle, f, s * 0.063, 0.155, 0.02)
  for (const s of [-1, 1]) {
    ctl.disk(seal, [0, 0.154 + 0.018 * s, 0.023], 0.017, 0.017)
    ctl.disk(s > 0 ? f.switches : dark, [0, 0.154 + 0.018 * s, 0.034], 0.014, 0.009)
    const symbol = legend(middle, 'Switch', [0.019, 0.019], [0, 0.154 + 0.018 * s, 0.039], (c) => {
      c.scale(2, 1)
      c.lineWidth = 14
      c.strokeStyle = '#ffffff'
      c.stroke(
        new Path2D(
          s > 0 ? 'M128 34L240 222H16Z' : 'M24 194H226L197 136L65 124ZM72 92V20M125 96V24M177 100V28',
        ),
      )
    })
    symbol.material.alphaTest = 0.3
  }
  ctl.block(dark, [0, 0.045, 0.017], [0.204, 0.106, 0.015], 0.005)
  ctl.block(vinyl, [0, 0.045, 0.023], [0.198, 0.101, 0.008], 0.004)
  ctl.disk(dark, [-0.071, 0.042, 0.033], 0.024, 0.016)
  ctl.ring(steel, [-0.071, 0.042, 0.041], 0.022, 0.0014)
  ctl.block(steel, [-0.071, 0.055, 0.042], [0.003, 0.012, 0.002])
  for (let j = 0; j < 3; j++) {
    ctl.block(seal, [0.027, 0.017 + 0.028 * j, 0.028], [0.116, 0.007, 0.004])
    ctl.block(f.velour, [0.027 - 0.022 * j, 0.017 + 0.028 * j, 0.033], [0.019, 0.013, 0.012], 0.003)
  }
  const heat = legend(middle, 'Air mix', [0.116, 0.006], [0.027, 0.085, 0.028], (c) => {
    for (let i = 0; i < 16; i++) {
      c.fillStyle = i < 8 ? '#48a1cc' : '#c82d28'
      c.fillRect(i * 32, 0, 28, 256)
    }
  })
  heat.material.alphaTest = 0.4
  const hvac = legend(middle, 'Ventilation legends', [0.182, 0.081], [0, 0.046, 0.028], (c) => {
    const { print } = printing(c)
    print('0 1 2 3 4', 56, 26, 19)
    print('A/C', 59, 247, 22)
    print('LO        MIX       HI', 330, 104, 21)
    print('FRESH              REC', 330, 196, 19)
  })
  hvac.material.alphaTest = 0.4
  ctl.block(seal, [0, -0.077, 0.019], [0.2, 0.123, 0.019], 0.006)
  ctl.block(leather, [0, -0.058, 0.03], [0.193, 0.072, 0.016], 0.004)
  const radio = legend(middle, 'Mazda • AM FM stereo', [0.107, 0.033], [0, -0.048, 0.039], (c) => {
    c.fillStyle = '#0f1212'
    c.fillRect(0, 0, 512, 256)
    c.scale(1, 1.43)
    const { print } = printing(c)
    print('MAZDA     STEREO', 256, 37, 39)
    c.fillStyle = '#516948'
    c.fillRect(31, 69, 450, 93)
    print('FM    90.7     ST', 256, 115, 56, '#b4da88')
  })
  radio.material.alphaTest = 0.4
  for (let i = -3; i <= 3; i++)
    ctl.block(vinyl, [0.018 * i, -0.079, 0.041], [0.016, 0.011, 0.013], 0.002)
  for (const s of [-1, 1]) {
    ctl.disk(dark, [0.072 * s, -0.056, 0.043], 0.014, 0.013)
    ctl.ring(steel, [0.072 * s, -0.056, 0.048], 0.013, 0.001)
    ctl.block(steel, [0.072 * s, -0.048, 0.05], [0.002, 0.007, 0.002])
  }
  ctl.block(vinyl, [0, -0.113, 0.03], [0.192, 0.027, 0.012], 0.003)
  ctl.block(seal, [0, -0.113, 0.037], [0.112, 0.014, 0.006], 0.003)
  ctl.block(dark, [0, -0.115, 0.04], [0.108, 0.007, 0.004])
  ctl.block(steel, [0.072, -0.113, 0.039], [0.018, 0.011, 0.007], 0.002)
  return (rpm: number, oilBar = 1.45) => {
    tach.rotation.z = sweepAngle * (1 - 2 * Math.min(1, Math.max(0, rpm / 8000)))
    oil.rotation.z = 0.976 * (1 - 2 * Math.min(1, Math.max(0, oilBar / 6)))
  }
}
function consoleTrim(g: T.Group, f: CabinTrim) {
  const { vinyl, seal, leather, dark, steel, wood } = f
  const { block, line } = tools(g)
  block(f.carpet, [0.294, 0.26, 0], [1.19, 0.14, 0.22], 0.044)
  block(vinyl, [0.382, 0.321, 0], [0.92, 0.098, 0.208], 0.027)
  block(leather, [0.132, 0.368, 0], [0.311, 0.035, 0.203], 0.013)
  block(seal, [0.159, 0.384, -0.011], [0.173, 0.011, 0.151], 0.005)
  const lever = new T.Group()
  lever.rotation.x = -PI / 2
  lever.position.set(0.154, 0.387, -0.011)
  g.add(lever)
  const { disk, ring } = tools(lever)
  const boot = (u: number, v: number) => {
    const a = PI * 2 * u
    const r =
      mix(0.067, 0.012, v) + 0.004 * Math.sin(14 * v + 4 * Math.sin(3 * a)) + 0.003 * Math.cos(5 * a)
    const corner = (x: number) => Math.sign(x) * Math.abs(x) ** 0.7
    return V(0.017 * v + 1.13 * r * corner(Math.cos(a)), r * corner(Math.sin(a)), 0.098 * v)
  }
  patch(lever, 'Leather shift boot', leather, 48, 32, boot)
  for (let i = 0; i < 4; i++)
    sweep(lever, 'Boot welt', f.piping, 0.0014, (t) => boot(i * 0.25 + 0.125, t), 18)
  disk(steel, [0.017, 0, 0.099], 0.012, 0.024)
  oval(lever, 'NA • 5MT walnut knob', wood, V(0.017, 0, 0.137), 0.028, 0.028, 0.039, 42)
  disk(seal, [0.017, 0, 0.172], 0.016, 0.009, 36)
  ring(steel, [0.017, 0, 0.1765], 0.0155, 0.0008, 36)
  const legend5 = legend(lever, 'NA • 5-speed pattern', [0.022, 0.02], [0.017, 0, 0.177], (c) => {
    const { print } = printing(c)
    c.scale(1.76, 1)
    for (const [i, label] of ['1', '3', '5', '2', '4', 'R'].entries())
      print(label, 51 + (i % 3) * 96, i > 2 ? 213 : 42, 62)
    c.fillStyle = '#e7e3da'
    for (const x of [51, 147, 243]) c.fillRect(x - 4, 79, 8, 100)
    c.fillRect(51, 125, 193, 8)
  })
  legend5.rotation.z = PI / 2
  legend5.material.alphaTest = 0.4
  block(seal, [0.374, 0.374, -0.01], [0.163, 0.027, 0.15], 0.011)
  block(leather, [0.374, 0.379, -0.01], [0.151, 0.021, 0.137], 0.009)
  block(vinyl, [0.315, 0.39, -0.01], [0.009, 0.006, 0.071], 0.002)
  block(seal, [0.61, 0.365, 0], [0.288, 0.044, 0.193], 0.016)
  block(leather, [0.61, 0.381, 0], [0.283, 0.049, 0.188], 0.02)
  block(dark, [0.453, 0.383, 0], [0.022, 0.023, 0.058], 0.008)
  line(vinyl, 0.014, [
    [0.486, 0.344, 0.105],
    [0.431, 0.392, 0.105],
    [0.217, 0.435, 0.105],
  ])
  line(
    leather,
    0.018,
    [
      [0.353, 0.408, 0.105],
      [0.215, 0.436, 0.105],
    ],
    1,
  )
  line(
    steel,
    0.008,
    [
      [0.215, 0.436, 0.105],
      [0.193, 0.441, 0.105],
    ],
    1,
  )
}
export function createCabin(body: T.Group, f: Finish) {
  const trim = getTrim(f)
  const { seal, dark, carpet, steel } = trim
  const { block, line } = tools(body)
  block(carpet, [0.294, 0.195, 0], [1.216, 0.018, 1.32])
  block(carpet, [-0.3, 0.464, 0], [0.024, 0.539, 1.317], 0.01)
  block(carpet, [0.893, 0.488, 0], [0.034, 0.585, 1.337], 0.012)
  block(trim.velour, [0.897, 0.774, 0], [0.031, 0.036, 1.334], 0.012)
  for (const s of [-1, 1]) {
    const z = (n: number) => n * s
    block(carpet, [0.284, 0.22, z(0.625)], [1.181, 0.072, 0.083], 0.009)
    block(trim.vinyl, [-0.245, 0.405, z(0.64)], [0.111, 0.332, 0.027], 0.007)
    block(seal, [-0.034, 0.209, z(0.353)], [0.463, 0.008, 0.425], 0.004)
    block(carpet, [-0.034, 0.215, z(0.353)], [0.444, 0.006, 0.401], 0.003)
    const mat = legend(
      body,
      'Roadster • floor mat',
      [0.144, 0.042],
      [0.122, 0.219, z(0.396)],
      (c) => {
        c.transform(1, 0, -0.35, 1.75, 51, 0)
        printing(c).print('Miata', 256, 70, 132, '#ccccce')
      },
    )
    mat.material.alphaTest = 0.4
    mat.rotation.x = -PI / 2
    mat.rotation.z = PI / 2
    block(trim.vinyl, [0.836, 0.515, z(0.632)], [0.129, 0.552, 0.069], 0.022)
    seat(body, z(0.359), trim)
  }
  for (let i = -1; i < 2; i++) {
    const z = 0.321 + 0.098 * i,
      r = i === -1
    const len = r ? 0.113 : 0.069,
      w = r ? 0.044 : 0.066
    line(dark, 0.009, [
      [-0.227, 0.281, z],
      [-0.267, 0.38, z],
      [-0.261, 0.505, z],
    ])
    const pedal = new T.Group()
    body.add(pedal)
    pedal.position.set(-0.228, 0.309, z)
    pedal.rotation.set(0, PI / 2, 0.32, 'ZXY')
    const pad = tools(pedal)
    pad.block(steel, [0, 0, 0], [w, len, 0.017], 0.005)
    for (let j = -3; j <= 3; j++)
      pad.block(seal, [0, 0.128 * len * j, 0.009], [w * 0.85, 0.006, 0.003], 0.001)
  }
  block(dark, [-0.243, 0.282, 0.533], [0.031, 0.135, 0.073], 0.009, 0.35)
  for (let i = -4; i <= 4; i++)
    block(
      trim.velour,
      [-0.226 - 0.0042 * i, 0.285 + 0.0117 * i, 0.533],
      [0.004, 0.005, 0.059],
      0.001,
      0.35,
    )
  consoleTrim(body, trim)
  const setDisplay = dashboard(body, trim)
  const steer = steering(body, trim)
  setDisplay(850)
  return { steer, setDisplay }
}
export function createDoorTrim(parent: T.Group, f: Finish, s: number) {
  const { seal, dark } = f
  const { block, disk, line, ring } = tools(parent)
  const { leather, velour, steel, vinyl, switches } = getTrim(f)
  const z = (a: number) => a * s
  const skin = (u: number, v: number, d = 0.661) => {
    const rear = 0.693 + 0.075 * smooth(0, 0.26, v)
    const front = -0.243 + 0.017 * (1 - smooth(0, 0.21, v)) + 0.065 * smooth(0.852, 0.985, v)
    return V(mix(front, rear, u), 0.246 + 0.536 * v, z(d))
  }
  patch(parent, 'Door card', velour, 24, 38, skin, s > 0)
  patch(parent, 'Door backing', dark, 16, 38, (u, v) => skin(u, v, 0.685), s < 0)
  for (const edge of [0, 1]) {
    patch(parent, 'Card end', vinyl, 44, 1, (u, v) => skin(edge, u, 0.661 + 0.024 * v))
    patch(parent, 'Card lip', vinyl, 24, 1, (u, v) => skin(u, edge, 0.661 + 0.024 * v))
  }
  block(leather, [0.29, 0.73, z(0.667)], [0.937, 0.101, 0.048], 0.021)
  block(seal, [0.29, 0.773, z(0.687)], [0.922, 0.017, 0.014], 0.007)
  block(vinyl, [0.264, 0.677, z(0.652)], [0.962, 0.005, 0.024], 0.002)
  block(vinyl, [0.286, 0.453, z(0.63)], [0.437, 0.053, 0.074], 0.023)
  block(dark, [0.297, 0.433, z(0.629)], [0.399, 0.03, 0.058], 0.013)
  line(vinyl, 0.023, [
    [0.087, 0.598, z(0.651)],
    [0.109, 0.585, z(0.601)],
    [0.169, 0.474, z(0.597)],
    [0.22, 0.457, z(0.612)],
  ])
  line(velour, 0.003, [
    [0.108, 0.593, z(0.581)],
    [0.173, 0.472, z(0.576)],
    [0.214, 0.464, z(0.595)],
    [0.463, 0.464, z(0.595)],
  ])
  block(vinyl, [0.249, 0.59, z(0.647)], [0.164, 0.08, 0.039], 0.019)
  block(seal, [0.249, 0.59, z(0.63)], [0.156, 0.07, 0.029], 0.014)
  block(steel, [0.221, 0.595, z(0.614)], [0.082, 0.02, 0.022], 0.009)
  block(vinyl, [0.291, 0.589, z(0.615)], [0.039, 0.031, 0.019], 0.007)
  block(switches, [0.311, 0.589, z(0.611)], [0.008, 0.022, 0.006], 0.003)
  disk(seal, [-0.022, 0.565, z(0.652)], 0.024, 0.021, 24)
  block(vinyl, [-0.054, 0.546, z(0.633)], [0.1, 0.023, 0.025], 0.009, 0.52)
  disk(dark, [-0.093, 0.523, z(0.613)], 0.016, 0.043)
  const x = -0.09,
    y = 0.388
  disk(seal, [x, y, z(0.654)], 0.091, 0.023, 40)
  ring(vinyl, [x, y, z(0.639)], 0.086, 0.005, 44)
  for (let i = -10; i <= 10; i++) {
    const dy = 0.0076 * i
    block(velour, [x, y + dy, z(0.638)], [2 * Math.sqrt(0.08 ** 2 - dy ** 2), 0.003, 0.006])
  }
  block(vinyl, [0.282, 0.333, z(0.646)], [0.49, 0.117, 0.036], 0.012)
  block(seal, [0.282, 0.388, z(0.643)], [0.476, 0.009, 0.042], 0.004)
  block(leather, [0.282, 0.381, z(0.623)], [0.49, 0.024, 0.017], 0.007)
}
