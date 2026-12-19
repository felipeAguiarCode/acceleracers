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

function louver(
  g: T.Group,
  f: Pick<CabinTrim, 'vinyl' | 'seal' | 'steel' | 'dark'>,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
) {
  const { block } = tools(g)
  block(f.vinyl, [x, y, z], [w + 0.012, h + 0.012, 0.022], 0.009)
  block(f.seal, [x, y, z + 0.01], [w, h, 0.014], 0.006)
  const n = Math.floor(h / 0.009)
  for (let i = 1; i < n; i++)
    block(f.vinyl, [x, y + h * (i / n - 0.5), z + 0.019], [w - 0.006, 0.0036, 0.009])
  for (const s of [-1, 1]) block(f.dark, [x + s * 0.29 * w, y, z + 0.016], [0.002, h, 0.008])
  block(f.steel, [x, y, z + 0.025], [0.017, 0.006, 0.007], 0.002)
}

function pointer(g: T.Group, name: string, x: number, y: number, z: number, size: number) {
  // A unique material prevents the batcher from welding this pointer to the dial.
  const m = new T.MeshBasicMaterial({ color: 0xfffcf3, toneMapped: false, side: T.DoubleSide })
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

function monogram(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  tint = '#ebd28b',
) {
  c.save()
  c.translate(x, y)
  c.scale(width / 327, width / 327)
  c.translate(-163.5, -47)
  c.fillStyle = tint
  c.fill(
    new Path2D(
      'M0 90L63 0H137C171 0 155 51 114 53L121 65Q120 59 128 49L163 0H197L162 50C143 78 179 78 198 48L232 0H327L311 21H250L242 33H297L282 54H225C191 103 136 107 105 77L74 50L46 90Z M94 21L84 35H108C121 35 129 21 116 21Z',
    ),
    'evenodd',
  )
  c.restore()
}
function plaque(g: T.Group, w: number, p: XYZ, tint: string) {
  const m = mat(0xffffff, 0.12, 0.5)
  m.name = 'RUF • embroidery'
  m.map = tex(512, 192, (c) => monogram(c, 256, 96, 462, tint))
  m.alphaTest = 0.4
  return add(g, 'RUF', new T.PlaneGeometry(w, (w * 3) / 8), m, ...p)
}
function plaid() {
  const m = mat(0xffffff, 0.01, 0.84)
  m.name = 'RUF • Highland green tartan'
  m.map = tex(256, 256, (c) => {
    const plaidThread = (i: number) => {
      const d = Math.abs(128 - i)
      if (d < 2 || Math.abs(d - 46) < 2) return '#f9db9f'
      if (Math.abs(d - 100) < 2) return '#ee8222'
      if (d < 12 || Math.abs(d - 69) < 10) return '#1a2022'
      if (d < 48) return '#417857'
      if (d < 92) return '#132e27'
      if (d < 110) return '#9a522c'
      return '#3b322c'
    }
    for (let i = 0; i < 256; i++) {
      c.fillStyle = plaidThread(i)
      c.fillRect(0, i, 256, 1)
    }
    for (let i = 0; i < 256; i++) {
      c.fillStyle = plaidThread(i)
      for (let j = -i % 4; j < 256; j += 4) c.fillRect(i, j, 1, 2)
    }
    c.fillStyle = '#11162148'
    for (let i = 0; i < 256; i += 3) c.fillRect(i, 0, 1, 256)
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
  const o = patch(g, 'Tartan insert', cloth, nu, nv, fn, flip)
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
  const leather = stock('Cognac • aniline leather', 0xb3693b, 0.02, 0.59)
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
  const vinyl = stock('Black nappa', 0x201d1b)
  vinyl.bumpMap = grain
  vinyl.bumpScale = 0.0008
  const velour = stock('RUF • forest green suede', 0x11362d, 0.025, 0.74)
  const piping = stock('Linen stitch', 0xedc789)
  const carpet = stock('Charcoal wool', 0x181919, 0.01, 0.94)
  const steel = stock('Brushed aluminium', 0xa59d8a, 0.61, 0.295)
  const switches = stock('Hazard switch', 0xb32921, 0.16, 0.41)
  return { ...f, vinyl, velour, leather, cloth: plaid(), piping, carpet, steel, switches }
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
const sweepAngle = 2.34
function dial(g: T.Group, index: number, x: number, y: number, r: number) {
  const green = '#91e59c',
    ivory = '#f5ecdd',
    red = '#ed4830'
  const m = new T.MeshBasicMaterial({ toneMapped: false })
  m.name = ['Tank', 'Oil pressure', 'RUF • SCR 9000 RPM', '360 km/h', 'Clock'][index]
  m.map = tex(512, 512, (c) => {
    c.translate(256, 256)
    c.scale(2, 2)
    const bg = c.createRadialGradient(0, 0, 17, 0, 0, 126)
    bg.addColorStop(0, '#192122')
    bg.addColorStop(0.88, '#111616')
    bg.addColorStop(1, '#020606')
    c.fillStyle = bg
    c.fillRect(-128, -128, 256, 256)
    const { print, radial } = printing(c)
    const hub = (px: number, py: number, radius: number) => {
      for (const k of [1, 0.74]) {
        c.fillStyle = k === 1 ? '#625f54' : '#161918'
        c.beginPath()
        c.arc(px, py, radius * k, 0, 2 * PI)
        c.fill()
      }
    }
    if (index < 2) {
      for (const s of [-1, 1]) {
        c.save()
        c.translate(23 * s, 0)
        for (let j = -5; j <= 5; j++) {
          const a = s * (PI / 2 + j * 0.135)
          radial(a, j % 5 ? 80 : 69, 91, j % 5 ? 3 : 6, j === 5 ? red : green)
        }
        if (index === 0 || s < 0) radial(s * (1.56 - 0.28 * s), -11, 83, 4.2, ivory)
        print(index === 0 ? (s > 0 ? 'OIL' : 'FUEL') : s < 0 ? '°C' : 'BAR', 12 * s, -58, 16, green)
        const vals = index === 0 ? ['1', '0'] : s < 0 ? ['150', '50'] : ['5', '0']
        print(vals[0], 44 * s, -35, 15, green)
        print(vals[1], 44 * s, 34, 15, green)
        hub(0, 0, 10)
        c.restore()
      }
      print(index ? 'O I L' : 'T A N K', 0, 68, 14, green)
    } else {
      const clock = index === 4
      const n = index === 2 ? 45 : index === 3 ? 90 : 60
      for (let j = 0; j <= n; j++) {
        const a = (clock ? PI : sweepAngle) * ((2 * j) / n - 1),
          major = j % 5 === 0
        const tint = index === 2 && j >= 41 ? red : green
        radial(a, major ? 93 : 102, 114, major ? 4 : 2.1, tint)
        if (!major) continue
        const value = clock ? (j / 5 + 6) % 12 || 12 : index === 3 ? j * 4 : j / 5
        if (index === 3 && value % 40 !== 0) continue
        print(String(value), 75 * Math.sin(a), -75 * Math.cos(a), index === 3 ? 16 : 20, tint)
      }
      if (clock) {
        radial(-0.956, -12, 58, 8, ivory)
        radial(1.047, -15, 94, 5, ivory)
        radial(-2.31, -15, 94, 2, red)
        print('QUARZ', 0, 40, 14, green)
      } else if (index === 2) {
        monogram(c, 0, -36, 52, ivory)
        print('1/min × 1000', 0, 42, 12, green)
        print('S C R', 0, 81, 14, green)
      } else {
        print('3 6 0 7', 0, -35, 13, ivory)
        print('km/h', 0, 40, 15, green)
        radial(-sweepAngle, -13, 100, 4, ivory)
      }
      hub(0, 0, 14)
    }
  })
  add(g, m.name, new T.CircleGeometry(r, 56), m, x, y, 0.0278)
}
function steering(root: T.Group, f: CabinTrim) {
  const { vinyl, seal, leather, dark, piping, steel } = f
  const column = new T.Group()
  root.add(column)
  column.name = 'Steering_column'
  column.position.set(-0.094, 0.71, 0.343)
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
  const { disk, ring, line } = tools(wheel)
  add(wheel, 'RUF • sport wheel', new T.TorusGeometry(0.161, 0.018, 16, 98), vinyl)
  ring(leather, [0, 0, 0.003], 0.144, 0.0014, 92)
  ring(piping, [0, 0, 0.008], 0.145, 0.0008, 92)
  for (const s of [-1, 1]) {
    for (const j of [0, 1]) {
      const shape = new T.Shape()
      shape.moveTo(0.031, 0.003)
      shape.lineTo(0.036, 0.042)
      shape.bezierCurveTo(0.065, 0.023, 0.111, 0.016, 0.133, 0.029)
      shape.lineTo(0.152, 0.046)
      shape.lineTo(0.159, -0.021)
      shape.bezierCurveTo(0.127, 0.005, 0.107, 0.002, 0.044, -0.02)
      shape.closePath()
      const geo = new T.ExtrudeGeometry(shape, {
        depth: 0.011,
        bevelSize: 0.005,
        bevelThickness: 0.006,
        bevelSegments: 4,
        curveSegments: 12,
      })
      const o = add(wheel, 'Split rim spoke', geo, vinyl, 0, 0, -0.006)
      o.scale.x = s
      o.rotation.z = s * (j ? -1.184 : 0)
      if (!j)
        line(piping, 0.00082, [
          [s * 0.061, 0.019, 0.012],
          [s * 0.101, 0.013, 0.012],
          [s * 0.138, 0.02, 0.011],
        ])
    }
    for (const a of [0.32, -0.19]) {
      const rot = a + (s < 0 ? PI : 0)
      ring(dark, [0.161 * Math.cos(rot), 0.161 * Math.sin(rot), 0], 0.0182, 0.00075, 24).rotation.set(
        0,
        PI / 2,
        rot + PI / 2,
        'ZXY',
      )
    }
  }
  disk(dark, [0, 0, 0.006], 0.069, 0.042, 64)
  ring(vinyl, [0, 0, 0.025], 0.06, 0.01, 60)
  ring(steel, [0, 0, 0.035], 0.049, 0.001, 64)
  disk(leather, [0, 0, 0.03], 0.049, 0.012, 52)
  ring(piping, [0, 0, 0.0355], 0.045, 0.0009, 64)
  plaque(wheel, 0.062, [0, 0, 0.0366], '#fff3d7')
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
  [0.724, 0.376, 0.616, 0.219, 0.089],
  [0.86, 0.405, 0.747, 0.224, 0.094],
  [0.944, 0.425, 0.827, 0.223, 0.053],
  [0.99, 0.435, 0.865, 0.205, 0.024],
  [1.032, 0.443, 0.9, 0.14, 0.013],
  [1.077, 0.447, 0.947, 0.133, 0.007],
  [1.19, 0.464, 1.061, 0.122, 0.007],
  [1.23, 0.471, 1.103, 0.107, 0.002],
  [1.25, 0.486, 1.114, 0.087, 0],
]

function seat(g: T.Group, center: number, f: CabinTrim) {
  const { leather, dark, seal, piping } = f
  const { block, disk, ring } = tools(g)
  const end = 1.25
  const pitch = end / 10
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
      : roll + pleats * (0.004 + 0.01 * (1 - Math.cos((t * PI) / pitch) ** 8))
    return V(x - (dy * depth) / length, y + (dx * depth) / length, center + k * w)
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
  const logo = plaque(g, 0.1, [0.4493, 1.014, center], '#f4dbac')
  logo.rotation.set(0, -PI / 2, -0.133, 'ZXY')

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
    sweep(g, 'Pleat edging', piping, 0.0021, (u) => surface(0.07 + 0.94 * u, 0.612 * s), 62)

    block(dark, [0.304, 0.368, center + s * 0.218], [0.174, 0.057, 0.016], 0.006)
    disk(dark, [0.37, 0.391, center + s * 0.219], 0.043, 0.013)
    ring(seal, [0.37, 0.391, center + s * 0.228], 0.029, 0.003, 20)
    for (const x of [0.246, 0.288]) disk(seal, [x, 0.366, center + s * 0.229], 0.016, 0.014, 16)
    block(dark, [0.409, 0.8, center + s * 0.217], [0.043, 0.024, 0.016], 0.005)
    block(dark, [0.2, 0.254, center + 0.136 * s], [0.445, 0.045, 0.029], 0.005)
  }
  for (let i = 1; i <= 7; i++) {
    const t = pitch * i
    sweep(g, 'Pleat stitch', f.velour, 0.00135, (u) => surface(t, (u - 0.5) * 1.25), 10)
  }
  sweep(g, 'Headrest seam', piping, 0.002, (u) => surface(1.027, 2 * u - 1), 22)
  block(seal, [0.163, 0.286, center], [0.343, 0.07, 0.394], 0.027)
}

function dashboard(root: T.Group, f: CabinTrim) {
  const { vinyl, dark, seal, steel, switches, leather } = f
  const { block, line } = tools(root)
  block(leather, [-0.411, 0.74, 0], [0.252, 0.164, 1.318], 0.019)
  block(leather, [-0.414, 0.794, 0], [0.252, 0.058, 1.328], 0.021)
  block(leather, [-0.373, 0.604, 0], [0.196, 0.119, 1.301], 0.025)
  block(dark, [-0.345, 0.658, 0], [0.128, 0.057, 1.309], 0.013)
  const cluster = new T.Group()
  root.add(cluster)
  cluster.position.set(-0.278, 0.776, 0.343)
  cluster.rotation.set(0, PI / 2, 0.122, 'ZXY')
  const { disk, ring, block: panel } = tools(cluster)
  const arch = (u: number) => {
    const a = 2 * u - 1
    return V(0.285 * a, 0.094 - 0.043 * a * a - 0.027 * a ** 16, 0)
  }
  patch(cluster, 'Binnacle', leather, 48, 8, (u, v) => {
    const p = arch(u)
    p.z = 0.045 - 0.215 * v
    p.y -= 0.068 * v * v
    return p
  })
  patch(cluster, 'Instrument panel', leather, 48, 1, (u, v) => {
    const p = arch(u)
    p.y = mix(-0.078, p.y, v)
    p.z = 0.012
    return p
  })
  patch(cluster, 'Brow', seal, 48, 1, (u, v) => {
    const p = arch(u)
    p.y -= 0.009
    p.z = 0.012 + 0.033 * v
    return p
  })
  sweep(cluster, 'Peak', leather, 0.009, (u) => arch(u).add(V(0, -0.004, 0.045)), 56)
  for (const side of [-1, 1]) {
    panel(leather, [0.279 * side, -0.022, 0.017], [0.018, 0.104, 0.05], 0.008)
    patch(cluster, 'Binnacle cheek', leather, 8, 1, (u, v) =>
      V(0.285 * side, mix(-0.06, 0.024 - 0.068 * u * u, v), 0.045 - 0.215 * u),
    )
  }
  // The central rev counter is larger than the four adjacent instruments.
  const gauges = [
    [-0.213, -0.024, 0.041],
    [-0.114, -0.007, 0.0495],
    [0, 0.001, 0.059],
    [0.114, -0.007, 0.0495],
    [0.213, -0.024, 0.041],
  ]
  for (const [i, [x, y, r]] of gauges.entries()) {
    disk(seal, [x, y, 0.017], r * 1.038, 0.013, 40)
    disk(vinyl, [x, y, 0.024], r, 0.006, 40)
    ring(dark, [x, y, 0.028], r * 0.952, 0.0034, 40)
    ring(steel, [x, y, 0.03], r * 0.925, 0.00085, 40)
    dial(cluster, i, x, y, r * 0.92)
  }
  const tach = pointer(cluster, 'Tachometer_needle', 0, 0.001, 0.03, 0.054)
  const oil = pointer(
    cluster,
    'Oil_pressure_needle',
    -0.114 + (0.04554 * 23) / 128,
    -0.007,
    0.03,
    0.0337,
  )
  disk(dark, [0, 0.001, 0.031], 0.005, 0.0025, 28)
  disk(steel, [0, 0.001, 0.0325], 0.0033, 0.001, 24)
  disk(dark, [oil.position.x, oil.position.y, 0.031], 0.0025, 0.002)
  for (const s of [-1, 1]) {
    block(seal, [-0.487, 0.823, 0.334 * s], [0.028, 0.004, 0.313], 0.001)
    for (let i = -1; i <= 1; i++)
      block(vinyl, [-0.487 + 0.008 * i, 0.826, 0.334 * s], [0.003, 0.004, 0.31], 0.001)
  }
  const fascia = new T.Group()
  fascia.name = 'SCR • stitched dashboard'
  root.add(fascia)
  fascia.position.set(-0.277, 0.705, 0)
  fascia.rotation.y = PI / 2
  const { block: plate, disk: knob, ring: rim } = tools(fascia)
  plate(leather, [0, 0.051, -0.022], [1.314, 0.108, 0.044], 0.013)
  plate(leather, [0, -0.122, -0.024], [1.316, 0.055, 0.061], 0.021)
  for (const y of [-0.116, 0.009]) {
    line(
      f.piping,
      0.0012,
      [
        [y > 0 ? -0.277 : -0.27, y + 0.705, 0.644],
        [y > 0 ? -0.277 : -0.27, y + 0.705, -0.643],
      ],
      1,
    )
  }
  upholstery(fascia, f.cloth, 1.283, 0.097, 8, 1, (u, v) =>
    V(1.283 * (u - 0.5), -0.095 + 0.097 * v, 0.0055),
  )
  for (const s of [-1, 1]) {
    louver(fascia, f, 0.593 * s, -0.046, 0.011, 0.079, 0.073)
    louver(fascia, f, 0.049 + 0.047 * s, 0.047, 0.012, 0.087, 0.042)
  }
  const label = legend(
    fascia,
    'RUF • SCR dashboard plate',
    [0.127, 0.026],
    [0.422, 0.047, 0.0005],
    (c) => {
      c.translate(0, 19)
      c.scale(1, 2.6)
      monogram(c, 131, 43, 205, '#f9e6ae')
      const { print } = printing(c)
      print('S C R', 371, 43, 65, '#ffe9b8')
    },
  )
  label.material.alphaTest = 0.4
  // Anodised switch surrounds, ventilation, mechanical ignition and leather fob.
  for (const [k, x] of [-0.504, -0.438, -0.248, -0.194, -0.14].entries()) {
    knob(seal, [x, -0.047, 0.009], 0.022, 0.014, 32)
    rim(steel, [x, -0.047, 0.017], 0.019, 0.0012, 28)
    knob(k === 3 ? switches : vinyl, [x, -0.047, 0.018], 0.016, 0.016, 32)
    if (k === 0) {
      plate(steel, [x, -0.041, 0.028], [0.004, 0.019, 0.003], 0.001, 0.375)
    } else if (k === 1) {
      knob(steel, [x, -0.047, 0.027], 0.012, 0.004, 26)
      plate(seal, [x, -0.047, 0.043], [0.016, 0.009, 0.033], 0.003)
      plate(vinyl, [x, -0.047, 0.067], [0.031, 0.016, 0.03], 0.005)
      rim(steel, [x, -0.057, 0.082], 0.011, 0.001)
      plate(f.velour, [x, -0.089, 0.082], [0.028, 0.047, 0.009], 0.004, -0.14)
      plaque(fascia, 0.02, [x, -0.089, 0.087], '#fceaba')
    } else {
      const symbol = legend(fascia, 'Switch label', [0.022, 0.013], [x, -0.047, 0.0265], (c) => {
        const { print } = printing(c)
        print(k === 3 ? '△' : k === 2 ? 'P' : 'AC', 256, 126, 167)
      })
      symbol.material.alphaTest = 0.38
    }
  }
  plate(vinyl, [0.009, -0.047, 0.012], [0.222, 0.079, 0.019], 0.008)
  rim(steel, [0.449, -0.049, 0.006], 0.018, 0.0013, 24)
  knob(seal, [0.449, -0.049, 0.009], 0.017, 0.012)
  knob(steel, [0.449, -0.049, 0.016], 0.01, 0.004)
  plate(seal, [0.449, -0.049, 0.019], [0.013, 0.003, 0.002])
  for (const x of [0.17, 0.534]) {
    plate(vinyl, [x, -0.048, 0.006], [0.003, 0.095, 0.004], 0.001)
  }
  const climate = legend(
    fascia,
    'RUF • climate control',
    [0.206, 0.069],
    [0.009, -0.047, 0.022],
    (c) => {
      const { print } = printing(c)
      c.fillStyle = '#14171a'
      c.fillRect(0, 0, 512, 256)
      c.fillStyle = '#040807'
      c.fillRect(143, 21, 226, 115)
      print('21.5 °C', 255, 75, 57, '#85d8a2')
      for (const x of [75, 437]) {
        for (let j = -6; j <= 6; j++) {
          const a = 0.36 * j
          c.fillStyle = j < 0 ? '#74a7c7' : '#e65330'
          c.fillRect(x + 57 * Math.sin(a), 119 - 81 * Math.cos(a), 5, 9)
        }
      }
      print('AUTO       AC       ECO', 256, 210, 20, '#f1f2ee')
    },
  )
  climate.material.alphaTest = 0.2
  for (const s of [-1, 1]) {
    const x = 0.009 + s * 0.073
    knob(steel, [x, -0.046, 0.03], 0.021, 0.015)
    knob(vinyl, [x, -0.046, 0.04], 0.019, 0.009)
    plate(f.piping, [x, -0.033, 0.045], [0.002, 0.011, 0.002])
  }
  for (const j of [-1, 0, 1])
    plate(vinyl, [0.009 + j * 0.027, -0.057, 0.026], [0.024, 0.008, 0.008], 0.002)
  return (rpm: number, pressureBar = 1.6) => {
    tach.rotation.z = sweepAngle * (1 - 2 * Math.max(0, Math.min(rpm / 9000, 1)))
    oil.rotation.z = -PI / 2 + 0.675 * (2 * Math.max(0, Math.min(pressureBar / 5, 1)) - 1)
  }
}

function consoleTrim(g: T.Group, f: CabinTrim) {
  const { leather, seal, vinyl, steel, dark, chrome, piping, velour } = f
  const { block, line } = tools(g)
  block(vinyl, [0.044, 0.289, 0], [1.025, 0.135, 0.195], 0.023)
  block(leather, [0.095, 0.355, 0], [0.816, 0.129, 0.193], 0.024)
  block(leather, [-0.296, 0.481, 0], [0.148, 0.206, 0.193], 0.021, -0.179)
  block(dark, [-0.22, 0.493, 0], [0.029, 0.105, 0.17], 0.012, -0.179)
  const hifi = new T.Group()
  hifi.rotation.set(0, PI / 2, 0.17, 'ZXY')
  hifi.position.set(-0.208, 0.492, 0)
  g.add(hifi)
  const { disk: knob, block: key } = tools(hifi)
  const radio = legend(hifi, 'Digital receiver', [0.088, 0.043], [0, 0.013, 0.009], (c) => {
    const { print } = printing(c)
    c.fillStyle = '#071311'
    c.fillRect(0, 0, 512, 256)
    c.scale(1, 1.1)
    print('FM   98.5', 252, 134, 69, '#abe8be')
    print('S T E R E O', 242, 57, 34, '#fee6ab')
    for (let j = -9; j < 10; j++) {
      c.fillStyle = '#ffc590'
      c.fillRect(256 + j * 22, 191, 3, j % 3 ? 9 : 17)
    }
  })
  radio.material.alphaTest = 0.3
  for (const s of [-1, 1]) {
    knob(steel, [s * 0.062, 0.012, 0.008], 0.014, 0.015)
    knob(vinyl, [s * 0.062, 0.012, 0.017], 0.011, 0.009)
  }
  for (let i = 0; i < 6; i++)
    key(vinyl, [(i - 2.5) * 0.023, -0.022, 0.009], [0.02, 0.011, 0.009], 0.002)
  upholstery(g, f.cloth, 0.606, 0.15, 1, 1, (u, v) => V(-0.213 + 0.606 * u, 0.42, 0.15 * (0.5 - v)))
  for (const s of [-1, 1]) {
    line(
      piping,
      0.0012,
      [
        [-0.207, 0.419, 0.079 * s],
        [0.401, 0.419, 0.079 * s],
      ],
      1,
    )
  }
  block(seal, [-0.072, 0.42, 0], [0.148, 0.013, 0.123], 0.005)
  block(steel, [-0.072, 0.425, 0], [0.139, 0.009, 0.117], 0.004)
  const lever = new T.Group()
  g.add(lever)
  lever.rotation.x = -PI / 2
  lever.position.set(-0.072, 0.429, 0)
  const { disk, ring } = tools(lever)
  const boot = (a: number, v: number) => {
    const w = 0.063 - 0.044 * Math.sqrt(v) + 0.004 * Math.sin(v * 20 + Math.cos(a * 3))
    return V(w * Math.cos(a) + 0.016 * v, 0.87 * w * Math.sin(a), 0.103 * v)
  }
  patch(lever, 'Sewn gear gaiter', leather, 48, 26, (u, v) => boot(u * 2 * PI, v))
  for (const s of [-1, 1]) sweep(lever, 'Stitch', piping, 0.00095, (t) => boot((s * PI) / 2, t), 29)
  disk(steel, [0.016, 0, 0.106], 0.014, 0.017, 40)
  disk(chrome, [0.016, 0, 0.12], 0.008, 0.019, 26)
  oval(lever, 'Six speed shifter', leather, V(0.016, 0, 0.155), 0.031, 0.031, 0.036, 36)
  disk(vinyl, [0.016, 0, 0.19], 0.0195, 0.009, 36)
  ring(steel, [0.016, 0, 0.194], 0.018, 0.0011, 36)
  const gear = legend(lever, '6MT shift pattern', [0.028, 0.021], [0.016, 0, 0.195], (c) => {
    const { print } = printing(c)
    c.scale(1.4, 1)
    for (let i = 0; i < 7; i++)
      print(
        ['R', '1', '3', '5', '2', '4', '6'][i],
        55 + (i < 4 ? i : i - 3) * 84,
        i < 4 ? 49 : 207,
        58,
      )
    c.fillStyle = '#fff5d5'
    for (let i = 0; i < 4; i++) c.fillRect(52 + 84 * i, 87, 7, i ? 81 : 43)
    c.fillRect(52, 125, 256, 7)
  })
  gear.material.alphaTest = 0.42
  gear.rotation.z = PI / 2
  block(velour, [0.304, 0.415, 0], [0.301, 0.028, 0.128], 0.013)
  block(leather, [0.316, 0.427, 0], [0.269, 0.035, 0.123], 0.012)
  line(velour, 0.016, [
    [0.316, 0.42, 0.076],
    [0.228, 0.459, 0.075],
    [0.089, 0.494, 0.075],
  ])
  line(
    leather,
    0.019,
    [
      [0.212, 0.465, 0.075],
      [0.099, 0.492, 0.075],
    ],
    1,
  )
  line(
    steel,
    0.009,
    [
      [0.097, 0.492, 0.075],
      [0.08, 0.497, 0.075],
    ],
    1,
  )
}

function rearShelf(g: T.Group, f: CabinTrim) {
  const { carpet, velour, steel, seal, leather } = f
  const { block, line } = tools(g)
  block(carpet, [0.799, 0.434, 0], [0.433, 0.432, 1.021], 0.023)
  block(velour, [0.814, 0.656, 0], [0.428, 0.035, 1.022], 0.012)
  block(carpet, [0.995, 0.706, 0], [0.087, 0.226, 1.024], 0.018)
  block(leather, [1.066, 0.814, 0], [0.19, 0.027, 1.091], 0.011)
  block(velour, [0.595, 0.471, 0], [0.031, 0.336, 0.97], 0.014)
  for (const z of [-0.066, 0.066]) {
    block(leather, [0.577, 0.498, z], [0.01, 0.272, 0.023], 0.004)
    block(steel, [0.572, 0.553, z], [0.012, 0.028, 0.031], 0.003)
  }
  const stamp = plaque(g, 0.081, [0.5778, 0.583, 0], '#f5dfab')
  stamp.rotation.y = -PI / 2
  for (const s of [-1, 1]) {
    const z = 0.589 * s
    block(velour, [0.691, 0.548, z], [0.237, 0.55, 0.166], 0.029)
    block(velour, [0.904, 0.75, z], [0.241, 0.123, 0.161], 0.021)
    block(velour, [0.891, 0.647, z], [0.219, 0.101, 0.16], 0.017, 0.68)
    block(leather, [0.748, 0.809, z], [0.394, 0.033, 0.154], 0.014)
    block(seal, [0.761, 0.706, 0.322 * s], [0.234, 0.072, 0.326], 0.029)
    for (const k of [-1, 1])
      block(leather, [0.756, 0.735, 0.322 * s + k * 0.093], [0.244, 0.023, 0.029], 0.01)
    line(steel, 0.004, [
      [0.646, 0.706, z * 0.56 - 0.051],
      [0.631, 0.706, z * 0.56],
      [0.646, 0.706, z * 0.56 + 0.051],
    ])
  }
}
export function createCabin(body: T.Group, f: Finish) {
  const trim = getTrim(f)
  const { seal, dark, chrome, switches, carpet, steel } = trim
  const { block, line } = tools(body)
  // Keep carpet slightly above the structural pan.
  block(carpet, [0.02, 0.238, 0], [1.16, 0.028, 1.334])
  block(carpet, [-0.545, 0.533, 0], [0.03, 0.553, 1.309], 0.012)
  for (const s of [-1, 1]) {
    const z = (a: number) => a * s
    block(carpet, [0.013, 0.265, z(0.607)], [1.108, 0.027, 0.053], 0.007)
    block(seal, [-0.286, 0.255, z(0.345)], [0.445, 0.008, 0.414], 0.003)
    block(carpet, [-0.286, 0.259, z(0.345)], [0.422, 0.005, 0.391], 0.002)
    seat(body, z(0.343), trim)
    block(steel, [-0.084, 0.251, z(0.679)], [0.427, 0.01, 0.046], 0.004)
    const sill = plaque(body, 0.102, [-0.084, 0.2565, z(0.679)], '#15332b')
    sill.rotation.x = -PI / 2
    if (s < 0) sill.rotation.z = PI
    patch(body, 'Seat belt', seal, 2, 16, (u, v) =>
      V(
        0.548 - 0.173 * v * v,
        0.815 - 0.522 * v,
        z(0.595 + 0.043 * (u - 0.5) + 0.01 * Math.sin(PI * v)),
      ),
    )
    block(dark, [0.579, 0.819, z(0.61)], [0.058, 0.043, 0.097], 0.008)
    block(steel, [0.55, 0.806, z(0.596)], [0.009, 0.012, 0.057], 0.004)
    block(dark, [0.379, 0.304, z(0.59)], [0.049, 0.089, 0.055], 0.01)
    block(chrome, [0.233, 0.367, z(0.11)], [0.029, 0.112, 0.016], 0.003, -0.23)
    block(dark, [0.24, 0.42, z(0.11)], [0.04, 0.064, 0.023], 0.005, -0.23)
    block(switches, [0.248, 0.455, z(0.11)], [0.03, 0.01, 0.017], 0.003, -0.23)
  }
  for (const i of [-1, 0, 1]) {
    const z = 0.314 + i * 0.09,
      accelerator = i === -1
    const length = accelerator ? 0.127 : 0.07,
      width = accelerator ? 0.046 : 0.063
    line(steel, 0.008, [
      [-0.46, 0.263, z],
      [-0.491, 0.285, z],
      [-0.51, 0.353, z],
    ])

    const pedal = new T.Group()
    body.add(pedal)
    pedal.position.set(-0.494, 0.345, z)
    pedal.rotation.set(0, PI / 2, 0.32, 'ZXY')
    const pad = tools(pedal)
    pad.block(steel, [0, 0, 0], [width, length, 0.014], 0.006)
    for (const side of [-1, 1])
      for (let n = -2; n <= 2; n++)
        pad.disk(seal, [side * width * 0.205, length * 0.167 * n, 0.0073], 0.0037, 0.002, 10)
  }
  block(steel, [-0.504, 0.331, 0.538], [0.022, 0.136, 0.064], 0.007, 0.328)
  for (let i = -4; i <= 4; i++)
    block(dark, [-0.493 - 0.0042 * i, 0.331 + 0.012 * i, 0.538], [0.003, 0.005, 0.051], 0.002, 0.328)
  rearShelf(body, trim)
  consoleTrim(body, trim)
  const setDisplay = dashboard(body, trim)
  const steer = steering(body, trim)
  setDisplay(900)
  return { steer, setDisplay }
}
export function createDoorTrim(parent: T.Group, f: Finish, s: number) {
  const { seal, dark } = f
  const { block, disk, line, ring } = tools(parent)
  const { leather, velour, piping, steel, cloth } = getTrim(f)
  const z = (a: number) => a * s
  const skin = (u: number, v: number, depth = 0.684) => {
    const rear = 0.426 + 0.085 * (1 - (1 - v) ** 1.57)
    const front = -0.61 + 0.01 * v + 0.173 * smooth(0.884, 0.988, v)
    return V(mix(front, rear, u), 0.268 + 0.561 * v, z(depth))
  }
  patch(parent, 'Door card', leather, 24, 52, skin, s > 0)
  patch(parent, 'Door backing', dark, 12, 34, (u, v) => skin(u, v, 0.709), s < 0)
  for (const edge of [0, 1]) {
    patch(parent, 'Edge', leather, 52, 1, (u, v) => skin(edge, u, 0.684 + 0.025 * v))
    patch(parent, 'Lip', leather, 10, 1, (u, v) => skin(u, edge, 0.684 + 0.025 * v))
  }
  block(leather, [0.026, 0.792, z(0.688)], [0.899, 0.063, 0.039], 0.015)
  block(seal, [0.026, 0.824, z(0.696)], [0.874, 0.01, 0.027], 0.004)
  line(
    piping,
    0.0017,
    [
      [-0.507, 0.764, z(0.682)],
      [0.454, 0.764, z(0.682)],
    ],
    1,
  )

  const panel = (u: number, v: number) => {
    const edge = mix(-0.397, -0.251, smooth(0, 0.82, 1 - v))
    const rear = mix(0.248, 0.412, smooth(0, 0.57, v))
    return V(mix(edge, rear, u), 0.36 + 0.401 * v, z(0.68))
  }
  upholstery(parent, cloth, 0.685, 0.401, 17, 30, panel, s > 0)
  for (const edge of [0, 1]) {
    sweep(parent, 'Leather piping', velour, 0.0045, (t) => panel(edge, t), 30)
    sweep(parent, 'Leather piping', velour, 0.0045, (t) => panel(t, edge), 30)
  }
  block(velour, [0.033, 0.458, z(0.658)], [0.471, 0.062, 0.057], 0.026)
  block(leather, [0.034, 0.505, z(0.64)], [0.495, 0.069, 0.088], 0.023)
  line(
    piping,
    0.0015,
    [
      [-0.198, 0.521, z(0.596)],
      [0.248, 0.521, z(0.596)],
    ],
    1,
  )
  line(
    leather,
    0.027,
    [
      [-0.183, 0.505, z(0.637)],
      [-0.199, 0.536, z(0.618)],
      [-0.186, 0.633, z(0.619)],
      [-0.189, 0.682, z(0.662)],
      [-0.19, 0.685, z(0.686)],
    ],
    16,
  )
  disk(velour, [-0.087, 0.665, z(0.676)], 0.037, 0.013, 40)
  ring(steel, [-0.087, 0.665, z(0.67)], 0.036, 0.0014, 32)
  disk(dark, [-0.087, 0.665, z(0.668)], 0.026, 0.01, 28)
  block(steel, [-0.089, 0.666, z(0.661)], [0.043, 0.009, 0.01], 0.003, -0.62)
  for (const x of [-0.141, -0.1]) {
    block(seal, [x, 0.542, z(0.635)], [0.035, 0.015, 0.023], 0.003)
    block(steel, [x, 0.549, z(0.635)], [0.028, 0.007, 0.02], 0.002)
  }
  const x = -0.456,
    y = 0.466
  disk(dark, [x, y, z(0.673)], 0.089, 0.024, 48)
  disk(seal, [x, y, z(0.659)], 0.082, 0.007, 48)
  ring(steel, [x, y, z(0.654)], 0.081, 0.0016, 52)
  for (let i = -10; i <= 10; i++) {
    const dy = i * 0.0074
    block(velour, [x, y + dy, z(0.653)], [2 * Math.sqrt(0.079 ** 2 - dy ** 2), 0.0035, 0.004])
  }
}
