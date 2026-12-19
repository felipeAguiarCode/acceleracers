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
  const m = new T.MeshBasicMaterial({ color: 0xff5430, toneMapped: false, side: T.DoubleSide })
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

function seatFabric() {
  const m = mat(0xffffff, 0.01, 0.94)
  m.name = 'Recaro • graphite cloth'
  m.map = tex(256, 256, (c) => {
    c.fillStyle = '#59595e'
    c.fillRect(0, 0, 256, 256)
    let seed = 1987
    for (let i = 0; i < 256; i++)
      for (let j = 0; j < 256; j++) {
        seed = (seed * 16807) % 2147483647
        c.fillStyle = seed > 1000000000 ? '#86868a40' : '#12141950'
        c.fillRect(i, j, 1, 1)
      }
    c.fillStyle = '#25292788'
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
  const leather = stock('CTR • grain leather', 0x2e2c2c, 0.02, 0.59)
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
  const vinyl = stock('Black nappa', 0x1a191a)
  vinyl.bumpMap = grain
  vinyl.bumpScale = 0.0008
  const velour = stock('CTR • slate suede', 0x3b3c41, 0.025, 0.74)
  const piping = stock('CTR • yellow piping', 0xb8932e)
  const carpet = stock('Charcoal wool', 0x181919, 0.01, 0.94)
  const steel = stock('Brushed aluminium', 0xa59d8a, 0.61, 0.295)
  const switches = stock('Hazard switch', 0xb32921, 0.16, 0.41)
  return {
    ...f,
    vinyl,
    velour,
    leather,
    cloth: seatFabric(),
    belt: stock('CTR • racing harness', 0xf9b911, 0.02, 0.63),
    cage: stock('CTR • steel roll cage', 0x373637, 0.38, 0.39),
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
const sweepAngle = 2.34
function dial(g: T.Group, index: number, x: number, y: number, r: number) {
  const ivory = '#f5ecdd',
    red = '#ed4830'
  const m = new T.MeshBasicMaterial({ toneMapped: false })
  m.name = [
    'Tank',
    'Oil pressure',
    'CTR • rotated 8000 RPM scale',
    '350 km/h',
    'Turbo boost • 2 bar',
  ][index]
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
          radial(a, j % 5 ? 80 : 69, 91, j % 5 ? 3 : 6, j === 5 ? red : ivory)
        }
        radial(s * (1.56 - 0.28 * s), -11, 83, 4.2, red)
        print(index === 0 ? (s > 0 ? 'OIL' : 'FUEL') : s < 0 ? '°C' : 'BAR', 12 * s, -58, 16, ivory)
        const vals = index === 0 ? ['1', '0'] : s < 0 ? ['150', '50'] : ['5', '0']
        print(vals[0], 44 * s, -35, 15, ivory)
        print(vals[1], 44 * s, 34, 15, ivory)
        hub(0, 0, 10)
        c.restore()
      }
      print(index ? 'O I L' : 'T A N K', 0, 68, 14, ivory)
    } else {
      const rpm = index === 2
      const boost = index === 4
      const n = rpm ? 40 : boost ? 20 : 35
      for (let j = 0; j <= n; j++) {
        const a = rpm ? revAngle(j / 5) : boost ? sweepAngle * ((2 * j) / n - 1) : (j - 20) * 0.12
        const major = j % 5 === 0
        const color = rpm && j > 35 ? red : ivory
        radial(a, major ? 90 : 99, 114, major ? 4.2 : 2.5, color)
        if (!major) continue
        const label = rpm ? j / 5 : boost ? j / 10 : j * 10
        print(String(label), 74 * Math.sin(a), -74 * Math.cos(a), rpm ? 22 : 19, color)
      }
      if (rpm) {
        monogram(c, 75, -17, 37)
        print('1/min', 75, 1, 12)
        print('× 1000', 75, 15, 12)
        print('VDO', 75, 31, 9)
      } else if (boost) {
        print('bar', 0, 53, 16)
        print('VDO', 0, 88, 13)
      } else {
        c.fillStyle = '#030506'
        c.fillRect(-46, -42, 92, 19)
        c.fillRect(-38, 24, 76, 18)
        print('0 2 1 1 8 7', 0, -31, 15)
        print('3 4 0 . 0', 0, 34, 15)
        print('km/h', 0, 72, 13)
        radial(-2.4, -12, 111, 4.8, red)
      }
      hub(0, 0, 11)
    }
  })
  add(g, m.name, new T.CircleGeometry(r, 56), m, x, y, 0.0278)
}
// The original CTR turns its VDO tachometer so that redline sits at twelve.
function revAngle(thousands: number) {
  return (thousands - 7) * (0.19 * PI)
}
function steering(root: T.Group, f: CabinTrim) {
  const { vinyl, seal, leather, dark } = f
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
  const { disk, ring, block } = tools(wheel)
  add(wheel, 'RUF • three spoke leather rim', new T.TorusGeometry(0.164, 0.0164, 16, 108), vinyl)
  ring(leather, [0, 0, 0.003], 0.148, 0.0013, 92)
  disk(dark, [0, 0, -0.015], 0.041, 0.045, 32)
  // Three tapered spokes cradle the leather horn button.
  const bevel = (name: string, outline: T.Shape, mat: T.Material, d: number, b: number, z: number) =>
    add(
      wheel,
      name,
      new T.ExtrudeGeometry(outline, {
        depth: d,
        bevelSize: b,
        bevelThickness: b,
        bevelSegments: 4,
        curveSegments: 18,
      }),
      mat,
      0,
      0,
      z,
    )
  for (const s of [-1, 1]) {
    const shape = new T.Shape()
    shape.moveTo(0.047, -0.009)
    shape.lineTo(0.047, 0.027)
    shape.bezierCurveTo(0.132, 0.017, 0.121, 0.015, 0.151, 0.042)
    shape.lineTo(0.155, 0.037)
    shape.lineTo(0.159, -0.036)
    shape.bezierCurveTo(0.137, 0.002, 0.113, -0.013, 0.047, -0.009)
    shape.closePath()
    const spoke = bevel('Raised arm', shape, vinyl, 0.016, 0.006, -0.009)
    spoke.scale.x = s
    block(seal, [s * 0.078, 0.006, 0.003], [0.0027, 0.042, 0.029], 0.001, -s * 0.11)
  }
  const stem = new T.Shape()
  stem.moveTo(-0.034, -0.152)
  stem.quadraticCurveTo(-0.016, -0.134, -0.021, -0.073)
  stem.lineTo(0.021, -0.073)
  stem.quadraticCurveTo(0.016, -0.134, 0.034, -0.152)
  stem.closePath()
  bevel('Six o’clock spoke', stem, vinyl, 0.019, 0.006, -0.012)
  block(seal, [0, -0.083, 0.001], [0.053, 0.004, 0.03], 0.001)
  const pad = new T.Shape()
  pad.moveTo(-0.067, 0.028)
  pad.quadraticCurveTo(0, 0.042, 0.067, 0.028)
  pad.lineTo(0.071, -0.007)
  pad.bezierCurveTo(0.036, -0.015, 0.022, -0.032, 0.02, -0.075)
  pad.lineTo(-0.02, -0.075)
  pad.bezierCurveTo(-0.022, -0.032, -0.036, -0.015, -0.071, -0.007)
  pad.closePath()
  bevel('Horn pad binding', pad, seal, 0.025, 0.008, -0.012)
  bevel('Leather centre', pad, leather, 0.025, 0.0065, -0.007)
  plaque(wheel, 0.063, [0, 0.001, 0.025], '#ffe069')
  const horn = legend(wheel, 'Horn symbol', [0.017, 0.0085], [0, -0.059, 0.025], (c) => {
    c.strokeStyle = '#b6ad98'
    c.lineWidth = 24
    c.stroke(
      new Path2D(
        'M151 92 H268 L379 47 V176 L268 132 H151 Z M185 136L175 182L206 214L243 177L233 136 M94 112H55 M99 84L74 67 M99 143L74 160',
      ),
    )
  })
  horn.material.alphaTest = 0.22
  for (const a of [0.3, -0.265, PI - 0.3, PI + 0.265, 4.38, 5.045]) {
    ring(seal, [0.164 * Math.cos(a), 0.164 * Math.sin(a), 0], 0.0163, 0.00075, 18).rotation.set(
      0,
      PI / 2,
      a + PI / 2,
      'ZXY',
    )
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
  const logo = legend(g, 'RECARO • bucket headrest', [0.137, 0.025], [0.449, 1.019, center], (c) => {
    c.scale(1, 2.5)
    printing(c).print('RECARO', 256, 50, 78, '#e6e7e5')
  })
  logo.material.alphaTest = 0.4
  logo.rotation.set(0, -PI / 2, -0.133, 'ZXY')
  for (const s of [-1, 1]) {
    const lateral = center + 0.074 * s
    block(dark, [0.419, 0.894, lateral], [0.032, 0.049, 0.102], 0.013, -0.168)
    block(seal, [0.401, 0.894, lateral], [0.013, 0.032, 0.081], 0.006, -0.168)
    const working = (u: number, v: number) => {
      const t = 0.481 + 0.54 * v
      const k = (s * (0.086 - 0.012 * v) + 0.057 * (u - 0.5)) / spline(PROFILE, t, 3)
      return surface(t, k).add(
        V(-0.016 - 0.007 * Math.sin(v * PI) + 0.003 * (2 * u - 1) ** 2, 0.005, 0),
      )
    }
    // Unoccupied harnesses lie against the backrest and feed through the guides.
    patch(g, 'Four-point harness', f.belt, 8, 60, working)
    for (const edge of [0.05, 0.95])
      sweep(g, 'Webbing seam', f.dark, 0.00065, (t) => working(edge, t), 38)
    patch(g, 'Shoulder webbing', f.belt, 4, 18, (u, v) =>
      V(0.394 + 0.314 * v, 0.893 - 0.024 * v, lateral + 0.057 * (u - 0.5)),
    )
    block(f.dark, [0.333, 0.641, lateral + s * 0.006], [0.022, 0.039, 0.071], 0.007, -0.137)
    block(f.steel, [0.317, 0.641, lateral + s * 0.006], [0.014, 0.026, 0.063], 0.004, -0.137)
    block(f.seal, [0.308, 0.641, lateral + s * 0.006], [0.005, 0.008, 0.055], 0.002, -0.137)
    const pad = block(f.vinyl, [0.35, 0.74, lateral + s * 0.005], [0.029, 0.13, 0.061], 0.009, -0.196)
    pad.position.x -= 0.002
    const mark = plaque(g, 0.09, [0.332, 0.741, lateral + s * 0.005], '#ffd024')
    mark.rotation.set(0, -PI / 2, -0.196, 'ZXY')
    mark.rotateZ(PI / 2)
    patch(g, 'Waist harness', f.belt, 4, 24, (u, v) => {
      const t = 0.285 + 0.056 * u
      return surface(t, s * (0.13 + 0.81 * v)).add(V(0, 0.006, 0))
    })
    block(f.steel, [0.293, 0.414, lateral + s * 0.012], [0.024, 0.051, 0.061], 0.004, -0.67)
    block(f.dark, [0.283, 0.416, lateral + s * 0.012], [0.023, 0.032, 0.049], 0.005, -0.67)
    block(f.leather, [0.242, 0.365, center + s * 0.027], [0.057, 0.019, 0.057], 0.006)
    block(f.steel, [0.242, 0.38, center + s * 0.027], [0.035, 0.009, 0.029], 0.003)
    const emb = legend(
      g,
      'RECARO • side bracket',
      [0.154, 0.031],
      [0.154, 0.291, center + s * 0.209],
      (c) => {
        c.fillStyle = '#a0a3a6'
        c.fillRect(0, 0, 512, 256)
        c.scale(1, 2.05)
        printing(c).print('RECARO', 256, 64, 88, '#121413')
      },
    )
    emb.rotation.y = s < 0 ? PI : 0
  }
  disk(f.switches, [0.24, 0.386, center], 0.022, 0.006, 24).rotation.x = PI / 2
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

    block(dark, [0.304, 0.368, center + s * 0.218], [0.174, 0.057, 0.016], 0.006)
    disk(dark, [0.37, 0.391, center + s * 0.219], 0.043, 0.013)
    ring(seal, [0.37, 0.391, center + s * 0.228], 0.029, 0.003, 20)
    for (const x of [0.246, 0.288]) disk(seal, [x, 0.366, center + s * 0.229], 0.016, 0.014, 16)
    block(dark, [0.409, 0.8, center + s * 0.217], [0.043, 0.024, 0.016], 0.005)
    block(dark, [0.2, 0.254, center + 0.136 * s], [0.445, 0.045, 0.029], 0.005)
  }
  for (let i = 1; i <= 4; i++) {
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
  block(leather, [-0.373, 0.604, 0.289], [0.196, 0.119, 0.719], 0.025)
  block(dark, [-0.346, 0.658, 0.29], [0.128, 0.057, 0.714], 0.013)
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
    [-0.224, -0.019, 0.041],
    [-0.114, -0.007, 0.0495],
    [0, 0.001, 0.059],
    [0.114, -0.007, 0.0495],
    [0.224, -0.019, 0.041],
  ]
  for (const [i, [x, y, r]] of gauges.entries()) {
    disk(seal, [x, y, 0.017], r * 1.038, 0.013, 40)
    disk(vinyl, [x, y, 0.024], r, 0.006, 40)
    ring(dark, [x, y, 0.028], r * 0.952, 0.0034, 40)
    ring(steel, [x, y, 0.03], r * 0.925, 0.00085, 40)
    dial(cluster, i, x, y, r * 0.92)
  }
  const tach = pointer(cluster, 'Tachometer_needle', 0, 0.001, 0.03, 0.054)
  const turbo = pointer(cluster, 'Boost_needle', 0.224, -0.019, 0.03, 0.038)
  disk(dark, [0, 0.001, 0.031], 0.005, 0.0025, 28)
  disk(vinyl, [0, 0.001, 0.0325], 0.0033, 0.001, 24)
  disk(switches, [turbo.position.x, turbo.position.y, 0.031], 0.0032, 0.0026, 20)
  for (const s of [-1, 1]) {
    block(seal, [-0.487, 0.823, 0.334 * s], [0.028, 0.004, 0.313], 0.001)
    for (let i = -1; i <= 1; i++)
      block(vinyl, [-0.487 + 0.008 * i, 0.826, 0.334 * s], [0.003, 0.004, 0.31], 0.001)
    for (const k of [0, 1]) {
      disk(dark, [s * 0.066, 0.045 - k * 0.018, 0.019], 0.0075, 0.011, 18)
      disk(k ? f.belt : f.switches, [s * 0.066, 0.045 - k * 0.018, 0.025], 0.005, 0.002, 18)
    }
  }
  const fascia = new T.Group()
  fascia.name = 'CTR • 1987 dashboard'
  root.add(fascia)
  fascia.position.set(-0.277, 0.705, 0)
  fascia.rotation.y = PI / 2
  const { block: plate, disk: knob, ring: rim } = tools(fascia)
  plate(leather, [0, 0.049, -0.025], [1.314, 0.119, 0.049], 0.019)
  plate(vinyl, [-0.264, -0.05, -0.022], [0.755, 0.099, 0.049], 0.009)
  plate(leather, [0, -0.116, -0.021], [1.307, 0.078, 0.079], 0.038)
  line(
    f.velour,
    0.0014,
    [
      [-0.258, 0.59, 0.641],
      [-0.258, 0.59, -0.641],
    ],
    1,
  )
  for (const s of [-1, 1]) louver(fascia, f, 0.055 + 0.053 * s, 0.045, 0.011, 0.096, 0.055)
  // Passenger shelf with owner's booklet behind the padded knee bar.
  plate(seal, [0.377, -0.047, -0.157], [0.508, 0.082, 0.026], 0.01)
  plate(vinyl, [0.377, -0.087, -0.086], [0.52, 0.015, 0.161], 0.007)
  plate(f.belt, [0.328, -0.078, -0.088], [0.173, 0.008, 0.103], 0.003).rotation.y = -0.168
  plate(f.piping, [0.328, -0.078, -0.088], [0.168, 0.004, 0.108], 0.0015).rotation.y = -0.168
  const booklet = plaque(fascia, 0.052, [0.323, -0.073, -0.086], '#131112')
  booklet.rotation.set(-PI / 2, -0.168, 0, 'YXZ')
  const insignia = legend(fascia, 'CTR • dash script', [0.107, 0.02], [0.439, 0.035, 0.0004], (c) => {
    c.translate(0, 21)
    c.scale(1, 2.8)
    monogram(c, 124, 38, 211, '#ebe9dc')
    printing(c).print('C T R', 378, 38, 61, '#ffd028')
  })
  insignia.material.alphaTest = 0.4
  for (const [i, x] of [-0.55, -0.496, -0.433, -0.247, -0.193, -0.132].entries()) {
    const ignition = i === 2
    knob(seal, [x, -0.044, 0.008], ignition ? 0.029 : 0.02, 0.016, 28)
    rim(ignition ? steel : dark, [x, -0.044, 0.017], ignition ? 0.027 : 0.018, 0.0017, 32)
    knob(vinyl, [x, -0.044, 0.023], ignition ? 0.024 : 0.015, 0.013)
    if (ignition) {
      knob(steel, [x, -0.044, 0.031], 0.011, 0.005, 24)
      plate(switches, [x, -0.044, 0.046], [0.012, 0.024, 0.035], 0.004)
      rim(steel, [x, -0.059, 0.064], 0.012, 0.0014, 26)
    } else {
      const symbol = legend(fascia, 'Period switch', [0.022, 0.014], [x, -0.044, 0.03], (c) => {
        printing(c).print(
          ['◁', '△', '', 'P', '◉', '⇉'][i],
          256,
          126,
          167,
          i === 1 ? '#ff684a' : '#ddd8b9',
        )
      })
      symbol.material.alphaTest = 0.45
    }
  }
  // Two-shaft cassette head unit with mechanical preset keys.
  plate(seal, [0.03, -0.046, 0.006], [0.205, 0.078, 0.043], 0.004)
  plate(vinyl, [0.03, -0.045, 0.028], [0.201, 0.075, 0.016], 0.004)
  const receiver = legend(fascia, 'Cassette • stereo', [0.13, 0.037], [0.03, -0.034, 0.037], (c) => {
    c.fillStyle = '#0c0e0d'
    c.fillRect(0, 0, 512, 256)
    c.scale(1, 1.42)
    const { print } = printing(c)
    print('BLAUPUNKT', 256, 36, 41)
    c.fillStyle = '#9e8136'
    c.fillRect(22, 70, 468, 81)
    print('FM    98.5    ST', 256, 114, 55, '#312510')
  })
  receiver.material.alphaTest = 0.35
  for (let j = -3; j <= 3; j++)
    plate(dark, [0.03 + 0.02 * j, -0.069, 0.042], [0.017, 0.013, 0.014], 0.002)
  for (const s of [-1, 1]) {
    const x = 0.03 + 0.081 * s
    knob(dark, [x, -0.034, 0.042], 0.015, 0.014)
    knob(steel, [x, -0.034, 0.051], 0.012, 0.006)
    plate(seal, [x, -0.028, 0.055], [0.002, 0.008, 0.002])
  }
  return (rpm: number, boostBar = 0) => {
    tach.rotation.z = -revAngle(Math.max(0, Math.min(8, rpm / 1000)))
    turbo.rotation.z = sweepAngle * (1 - Math.max(0, Math.min(2, boostBar)))
  }
}
function consoleTrim(g: T.Group, f: CabinTrim) {
  const { vinyl, carpet, steel, seal, leather, dark } = f
  const { block, line } = tools(g)
  block(carpet, [0.039, 0.296, 0], [1.109, 0.113, 0.187], 0.027)
  block(seal, [-0.084, 0.351, 0], [0.212, 0.012, 0.147], 0.005)
  const lever = new T.Group()
  lever.rotation.x = -PI / 2
  lever.position.set(-0.056, 0.353, 0.03)
  g.add(lever)
  const { disk, ring } = tools(lever)
  disk(seal, [0, 0, 0.005], 0.071, 0.017, 46)
  ring(steel, [0, 0, 0.011], 0.07, 0.0015, 46)
  const gaiter = [
    [0, 0.066],
    [0.014, 0.067],
    [0.027, 0.065],
    [0.039, 0.048],
    [0.046, 0.044],
    [0.05, 0.062],
    [0.062, 0.061],
    [0.077, 0.045],
    [0.084, 0.042],
    [0.09, 0.054],
    [0.094, 0.054],
    [0.112, 0.038],
    [0.118, 0.046],
    [0.123, 0.046],
    [0.14, 0.031],
    [0.146, 0.037],
    [0.15, 0.037],
    [0.165, 0.023],
    [0.17, 0.027],
    [0.174, 0.026],
    [0.181, 0.016],
  ]
  patch(lever, 'Accordion rubber shift gaiter', leather, 40, 112, (u, v) => {
    const radius = spline(gaiter, v * 0.181)
    return V(0.032 * v + radius * Math.cos(u * PI * 2), radius * Math.sin(u * PI * 2), v * 0.181)
  })
  const stalk = tools(lever)
  stalk.line(
    dark,
    0.011,
    [
      [0.032, 0, 0.178],
      [0.049, 0, 0.24],
    ],
    1,
  )
  oval(lever, 'CTR • 5MT knob', vinyl, V(0.05, 0, 0.247), 0.029, 0.029, 0.03, 38)
  disk(seal, [0.05, 0, 0.272], 0.017, 0.009, 34)
  ring(steel, [0.05, 0, 0.276], 0.0167, 0.001, 38)
  const legend5 = legend(lever, 'RUF • dog-leg five speed', [0.024, 0.021], [0.05, 0, 0.277], (c) => {
    const { print } = printing(c)
    c.scale(1.73, 1)
    for (const [i, label] of ['R', '2', '4', '1', '3', '5'].entries())
      print(label, 51 + (i % 3) * 96, i > 2 ? 213 : 42, 60)
    c.fillStyle = '#f4ece4'
    for (const x of [51, 147, 243]) c.fillRect(x - 4, 79, 8, 100)
    c.fillRect(51, 125, 193, 8)
  })
  legend5.rotation.z = PI / 2
  legend5.material.alphaTest = 0.44
  block(dark, [0.353, 0.344, 0], [0.221, 0.128, 0.134], 0.019)
  line(vinyl, 0.014, [
    [0.348, 0.373, 0.067],
    [0.286, 0.422, 0.066],
    [0.119, 0.479, 0.066],
  ])
  line(
    leather,
    0.017,
    [
      [0.221, 0.446, 0.066],
      [0.122, 0.478, 0.066],
    ],
    1,
  )
  line(
    steel,
    0.008,
    [
      [0.129, 0.476, 0.066],
      [0.106, 0.483, 0.066],
    ],
    1,
  )
}
function cage(g: T.Group, f: CabinTrim) {
  const { line, disk } = tools(g)
  const tube = f.cage
  for (const s of [-1, 1]) {
    const z = (n: number) => s * n
    line(
      tube,
      0.023,
      [
        [0.595, 0.267, z(0.604)],
        [0.595, 0.79, z(0.614)],
        [0.578, 1.043, z(0.561)],
        [0.559, 1.131, z(0.526)],
        [0.558, 1.168, z(0.459)],
        [0.556, 1.177, z(0.333)],
        [0.556, 1.18, 0],
      ],
      35,
    )
    line(
      tube,
      0.021,
      [
        [-0.414, 0.254, z(0.637)],
        [-0.414, 0.697, z(0.645)],
        [-0.391, 0.827, z(0.641)],
        [-0.205, 0.983, z(0.595)],
        [-0.021, 1.13, z(0.53)],
        [0.066, 1.165, z(0.509)],
        [0.335, 1.177, z(0.508)],
        [0.56, 1.152, z(0.506)],
      ],
      42,
    )
    line(
      f.vinyl,
      0.0255,
      [
        [-0.406, 0.775, z(0.647)],
        [-0.381, 0.838, z(0.639)],
        [-0.206, 0.984, z(0.594)],
        [-0.033, 1.12, z(0.532)],
      ],
      24,
    )
    line(
      tube,
      0.018,
      [
        [0.57, 1.104, z(0.547)],
        [0.996, 0.79, z(0.396)],
      ],
      1,
    )
  }
  line(
    tube,
    0.02,
    [
      [0.58, 0.87, -0.602],
      [0.58, 0.87, 0.602],
    ],
    1,
  )
  line(
    tube,
    0.019,
    [
      [0.592, 1.112, -0.549],
      [0.592, 0.616, 0.614],
    ],
    1,
  )
  line(
    tube,
    0.018,
    [
      [0.57, 1.114, 0.537],
      [0.63, 0.862, -0.039],
      [0.601, 0.626, -0.612],
    ],
    12,
  )
  line(
    tube,
    0.021,
    [
      [0.021, 1.164, -0.528],
      [0.021, 1.181, 0],
      [0.021, 1.164, 0.528],
    ],
    16,
  )
  for (const z of [-0.417, -0.269, 0.269, 0.417]) {
    disk(f.dark, [0.58, 0.87, z], 0.022, 0.064, 24)
  }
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
  const { seal, dark, carpet, steel } = trim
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
    const sill = plaque(body, 0.102, [-0.084, 0.2565, z(0.679)], '#252320')
    sill.rotation.x = -PI / 2
    if (s < 0) sill.rotation.z = PI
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
  cage(body, trim)
  consoleTrim(body, trim)
  const setDisplay = dashboard(body, trim)
  const steer = steering(body, trim)
  setDisplay(900)
  return { steer, setDisplay }
}
export function createDoorTrim(parent: T.Group, f: Finish, s: number) {
  const { seal, dark } = f
  const { block, disk, line, ring } = tools(parent)
  const { leather, velour, piping, steel, belt, vinyl } = getTrim(f)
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

  block(velour, [0.01, 0.38, z(0.661)], [0.808, 0.147, 0.047], 0.018)
  block(seal, [0.01, 0.446, z(0.66)], [0.801, 0.028, 0.054], 0.007)
  block(vinyl, [0.01, 0.432, z(0.635)], [0.829, 0.053, 0.019], 0.008)
  block(leather, [0.084, 0.566, z(0.65)], [0.356, 0.059, 0.079], 0.024)
  block(dark, [0.084, 0.543, z(0.638)], [0.338, 0.022, 0.062], 0.009)
  block(seal, [-0.112, 0.614, z(0.675)], [0.041, 0.11, 0.031], 0.009)
  patch(parent, 'CTR • pull strap', belt, 4, 24, (u, v) =>
    V(-0.112 + 0.025 * (u - 0.5), 0.655 - 0.124 * v, z(0.659 - 0.056 * Math.sin(PI * v))),
  )
  for (const y of [0.655, 0.531]) disk(steel, [-0.112, y, z(0.656)], 0.008, 0.011, 16)
  disk(seal, [-0.292, 0.596, z(0.67)], 0.029, 0.031, 28)
  block(dark, [-0.328, 0.615, z(0.643)], [0.09, 0.02, 0.023], 0.009, -0.453)
  disk(vinyl, [-0.363, 0.633, z(0.624)], 0.015, 0.044, 26)
  line(dark, 0.009, [
    [0.189, 0.584, z(0.652)],
    [0.209, 0.667, z(0.628)],
    [0.212, 0.71, z(0.68)],
  ])
  const x = -0.409,
    y = 0.436
  disk(seal, [x, y, z(0.656)], 0.075, 0.023, 40)
  ring(vinyl, [x, y, z(0.638)], 0.07, 0.005, 44)
  for (let i = -8; i <= 8; i++) {
    const dy = 0.0077 * i
    block(velour, [x, y + dy, z(0.638)], [2 * Math.sqrt(0.067 ** 2 - dy ** 2), 0.004, 0.006])
  }
}
