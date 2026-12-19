import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import {
  add,
  mat,
  mix,
  oval,
  patch,
  PI,
  smooth,
  clamp,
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

const silver = '#f9f3dc',
  scarlet = '#ff442c'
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

function getTrim(f: Finish) {
  const stock = (name: string, color: number, metalness = 0.04, roughness = 0.5) => {
    const m = mat(color, metalness, roughness)
    m.name = name
    return m
  }
  return {
    ...f,
    vinyl: stock('GT • charcoal dash', 0x212329, 0.05, 0.55),
    leather: stock('GT • Ebony leather', 0x1b1c20, 0.035, 0.458),
    stitch: stock('French seam', 0x525256, 0.04, 0.58),
    steel: stock('Gunmetal', 0x4c5057, 0.49, 0.326),
    metal: stock('Brushed magnesium', 0xbfc2c6, 0.665, 0.28),
    eye: stock('GT • seat eyelets', 0xdddde0, 0.63, 0.255),
    carpet: stock('Charcoal carpet', 0x13151a, 0.025, 0.94),
    red: stock('GT • starter red', 0xe50e04, 0.12, 0.284),
  }
}
type Trim = ReturnType<typeof getTrim>

function insignia(c: CanvasRenderingContext2D, color: string) {
  c.fillStyle = color
  c.fill(
    new Path2D(
      'M246 42H47Q16 42 16 76V179Q16 214 47 214H246V107H120V147H193V169H68V87H246Z M258 42H496V87H404V214H349V87H258Z',
    ),
  )
}

const CONTOUR = [
  [0, -0.131, 0.206, 0.204, 0.014],
  [0.064, -0.14, 0.261, 0.225, 0.018],
  [0.106, -0.108, 0.293, 0.234, 0.043],
  [0.211, -0.011, 0.285, 0.237, 0.059],
  [0.326, 0.105, 0.256, 0.231, 0.066],
  [0.456, 0.228, 0.238, 0.214, 0.05],
  [0.522, 0.286, 0.268, 0.215, 0.06],
  [0.604, 0.302, 0.337, 0.217, 0.095],
  [0.696, 0.321, 0.422, 0.22, 0.116],
  [0.823, 0.338, 0.55, 0.222, 0.102],
  [0.891, 0.353, 0.615, 0.235, 0.092],
  [0.968, 0.369, 0.69, 0.247, 0.08],
  [1.011, 0.375, 0.728, 0.23, 0.062],
  [1.061, 0.389, 0.767, 0.168, 0.035],
  [1.11, 0.4, 0.814, 0.14, 0.013],
  [1.213, 0.407, 0.914, 0.133, 0.013],
  [1.257, 0.425, 0.956, 0.11, 0.009],
  [1.277, 0.439, 0.967, 0.064, 0.003],
]

function seat(g: T.Group, f: Trim, z: number) {
  const { block, ring, disk } = tools(g)
  const end = 1.277
  const surface = (t: number, k: number, back = false) => {
    const x = spline(CONTOUR, t)
    const y = spline(CONTOUR, t, 2)
    const a = Math.abs(k)
    const w = spline(CONTOUR, t, 3)
    const dx = spline(CONTOUR, t + 0.001) - spline(CONTOUR, t - 0.001)
    const dy = spline(CONTOUR, t + 0.001, 2) - spline(CONTOUR, t - 0.001, 2)
    const n = Math.hypot(dx, dy)
    const ribs = 0.015 - 0.005 * Math.cos((PI * (t - 0.071)) / 0.092) ** 14
    const roll = spline(CONTOUR, t, 4) * (smooth(0.503, 0.869, a) - 0.4 * smooth(0.864, 1, a))
    const pad =
      (1 - smooth(0.51, 0.69, a)) * smooth(0.028, 0.097, t) * (1 - smooth(1.013, 1.052, t)) * ribs
    const neck = smooth(1.083, 1.19, t) * (1 - smooth(1.21, end, t)) * (0.035 - 0.018 * a * a)
    const d = back ? -0.063 + 0.012 * a : pad + roll + neck
    const upright = Math.max(1 - smooth(0.03, 0.12, t), smooth(1.196, end, t))
    return V(x - d * mix(dy / n, 1, upright), y + d * mix(dx / n, 0, upright), z + k * w)
  }
  patch(g, 'GT single shell seat', f.leather, 38, 162, (u, v) => surface(v * end, 2 * u - 1))
  patch(g, 'Bucket seat back', f.dark, 17, 48, (u, v) => surface(v * end, 2 * u - 1, true), true)
  for (const s of [-1, 1]) {
    patch(g, 'Seat cover', f.leather, 6, 82, (u, v) =>
      surface(v * end, s)
        .lerp(surface(v * end, s, true), u)
        .add(V(0, 0, s * 0.012 * Math.sin(u * PI))),
    )
    const t = s === 1 ? 0 : end
    patch(g, 'Seat end', f.leather, 24, 4, (u, v) =>
      surface(t, 2 * u - 1).lerp(surface(t, 2 * u - 1, true), v),
    )
    sweep(g, 'Seat bolster seam', f.dark, 0.0024, (t) => surface(end * t, s * 0.56), 96)
    sweep(g, 'Bucket piping', f.vinyl, 0.0027, (t) => surface(end * t, s * 0.932), 96)
    for (let j = 0; j < 78; j++) {
      const t = j * 0.0155
      trace(
        g,
        'Sewn edging',
        f.stitch,
        0.00079,
        [surface(t, s * 0.58), surface(t + 0.008, s * 0.58)],
        4,
        false,
        1,
      )
    }
    block(f.steel, [0.094, 0.198, z + s * 0.166], [0.495, 0.017, 0.042], 0.004)
    block(f.seal, [0.085, 0.218, z + s * 0.17], [0.397, 0.047, 0.04], 0.009)
    block(f.dark, [0.122, 0.228, z + s * 0.209], [0.299, 0.051, 0.034], 0.014)
    disk(f.dark, [0.273, 0.267, z + s * 0.212], 0.055, 0.04)
    disk(f.steel, [0.273, 0.267, z + s * 0.237], 0.042, 0.013)
    ring(f.metal, [0.273, 0.267, z + s * 0.244], 0.027, 0.002)
  }
  block(f.seal, [0.118, 0.218, z], [0.406, 0.074, 0.371], 0.022)
  for (const t of [0.117, 0.209, 0.301, 0.393, 0.577, 0.669, 0.761, 0.853, 0.945]) {
    for (const i of [-1.5, -0.5, 0.5, 1.5]) {
      const a = (i * 0.063) / spline(CONTOUR, t, 3)
      const tangent = surface(t + 0.004, a)
        .sub(surface(t - 0.004, a))
        .normalize()
      const norm = V(-tangent.y, tangent.x, 0)
      const p = surface(t, a).addScaledVector(norm, 0.0019)
      const q = new T.Quaternion().setFromUnitVectors(V(0, 0, 1), norm)
      ring(f.eye, p.toArray(), 0.0156, 0.0028, 18).quaternion.copy(q)
      disk(f.seal, p.toArray(), 0.0145, 0.0016, 16).quaternion.copy(q)
    }
  }
  const logo = legend(g, 'GT • headrest embroidery', [0.079, 0.038], [0.366, 0.891, z], (c) =>
    insignia(c, '#808288'),
  )
  logo.rotation.set(0, -PI / 2, -0.104, 'ZXY')
  logo.material.alphaTest = 0.5
  logo.removeFromParent()
  patch(g, 'GT • headrest embroidery', logo.material, 16, 8, (u, v) =>
    surface(1.17 + v * 0.038, (u - 0.5) * 0.59).add(V(-0.002, 0, 0)),
  )
}
function steering(f: Trim) {
  const { vinyl, dark, steel, seal } = f
  const wheel = new T.Group()
  const column = new T.Group()
  column.name = 'Steering_column'
  wheel.name = 'Steering_wheel'
  const { disk, line } = tools(column)
  const { ring } = tools(wheel)
  disk(seal, [0, 0, -0.135], 0.057, 0.272, 32)
  for (let j = 0; j < 6; j++) disk(vinyl, [0, 0, -0.093 + j * 0.007], 0.058, 0.005)

  // The three-spoke wheel rotates on its own column. The switch stalks stay fixed.
  wheel.userData.dynamic = true
  const leather = mat(0x18181b, 0.014, 0.466)
  leather.name = 'GT • leather steering rim'
  const grip = mat(0xffffff, 0.02, 0.52)
  grip.name = 'Perforated leather'
  grip.map = tex(64, 64, (c) => {
    c.fillStyle = '#1e1f22'
    c.fillRect(0, 0, 64, 64)
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 4; j++) {
        c.fillStyle = '#343439'
        c.beginPath()
        c.arc(6 + 16 * j, 5 + 16 * i, 2.5, 0, 2 * PI)
        c.fill()
        c.fillStyle = '#07070b'
        c.beginPath()
        c.arc(6 + 16 * j, 4 + 16 * i, 2.5, 0, 2 * PI)
        c.fill()
      }
  })
  grip.map.wrapS = grip.map.wrapT = T.RepeatWrapping
  grip.map.repeat.set(14, 7)
  const rim = (angle: number, amount: number, m: T.Material) => {
    const o = add(
      wheel,
      'Three-spoke wheel',
      new T.TorusGeometry(0.155, 0.017, 13, Math.ceil(amount * 21), amount),
      m,
      0,
      0,
      0.017,
    )
    o.rotation.z = angle
  }
  rim(0.56, PI - 1.12, leather)
  rim(PI + 0.41, PI - 0.82, leather)
  rim(-0.41, 0.97, grip)
  rim(PI - 0.56, 0.97, grip)
  ring(vinyl, [0, 0, 0.017], 0.138, 0.00115, 98)
  for (const a of [0.052, PI - 0.052, -PI / 2]) {
    const join = new T.Group()
    wheel.add(join)
    join.rotation.z = a
    const pad = tools(join).block
    const lower = a < 0
    pad(leather, [0.104, 0, 0.016], [0.096, 0.05, 0.035], 0.016)
    pad(grip, [0.136, 0, 0.016], [0.039, 0.071, 0.032], 0.013)
    pad(seal, [lower ? 0.105 : 0.088, 0, 0.016], [0.004, 0.052, 0.033], 0.0017)
    if (!lower) {
      const icon = legend(join, 'Horn switch', [0.013, 0.008], [0.106, 0, 0.034], (c) => {
        c.strokeStyle = '#545256'
        c.lineWidth = 17
        c.lineCap = 'round'
        c.stroke(
          new Path2D(
            'M99 168 H175 L302 227 V34 L175 87 H99 Z M360 82 Q387 124 360 163 M416 47 Q479 125 416 205',
          ),
        )
      })
      icon.material.alphaTest = 0.3
    }
  }

  const centre = new T.Group()
  centre.name = 'Horn pad'
  centre.scale.set(0.818, 0.818, 0.89)
  wheel.add(centre)
  const hub = tools(centre)
  hub.disk(dark, [0, 0, 0.012], 0.082, 0.048, 52)
  hub.ring(f.steel, [0, 0, 0.035], 0.08, 0.0035, 56)
  hub.ring(f.metal, [0, 0, 0.041], 0.0745, 0.004, 56)
  hub.disk(leather, [0, 0, 0.038], 0.071, 0.014, 56)
  oval(centre, 'Airbag boss', leather, V(0, 0, 0.045), 0.071, 0.071, 0.009, 32)
  const badge = legend(centre, 'GT • steering emblem', [0.071, 0.0355], [0, 0.006, 0.055], (c) =>
    insignia(c, '#d9dadd'),
  )
  badge.material.alphaTest = 0.4
  const airbag = legend(centre, 'Supplemental restraint', [0.036, 0.013], [0, -0.036, 0.054], (c) =>
    printing(c).print('AIRBAG', 256, 124, 113, '#79797b'),
  )
  airbag.material.alphaTest = 0.4
  const stitches: T.BufferGeometry[] = []
  for (let j = 0; j < 48; j++) {
    const a = (2 * PI * j) / 48
    if (Math.abs(Math.sin(a)) < 0.24 || Math.abs(a - 1.5 * PI) < 0.204) continue
    for (const t of [-1, 1]) {
      const p = (a: number, k: number) =>
        V((0.141 + k * 0.002) * Math.cos(a), (0.141 + k * 0.002) * Math.sin(a), 0.0263 + k * 0.0031)
      stitches.push(new T.TubeGeometry(new T.LineCurve3(p(a, 0), p(a + t * 0.016, 1)), 1, 0.00063, 4))
    }
  }
  add(wheel, 'Rim cross-stitch', mergeGeometries(stitches), f.stitch)
  for (const geometry of stitches) geometry.dispose()
  for (const s of [-1, 1]) {
    line(
      dark,
      0.007,
      [
        [s * 0.033, 0.015, -0.11],
        [s * 0.168, 0.049, -0.076],
      ],
      1,
    )
    line(
      vinyl,
      0.014,
      [
        [s * 0.121, 0.043, -0.084],
        [s * 0.182, 0.053, -0.072],
      ],
      1,
    )
    const cap = tools(column)
    const barrel = cap.disk(vinyl, [s * 0.181, 0.053, -0.072], 0.014, 0.007)
    barrel.rotation.y = s * PI * 0.438
    barrel.rotation.x = -0.161
    const lever = legend(
      column,
      s < 0 ? 'Headlights' : 'Wipers',
      [0.044, 0.015],
      [s * 0.153, 0.048, -0.062],
      (c) => {
        const { print } = printing(c)
        print(s < 0 ? '◁  ↔  ▷' : 'INT   LOW', 255, 68, 77)
        print(s < 0 ? 'OFF     ON' : 'OFF   HIGH', 255, 181, 72)
      },
    )
    ;(lever.material as T.MeshBasicMaterial).alphaTest = 0.25
    lever.rotation.set(0, -s * 0.199, s * 0.16, 'ZXY')
    for (const a of [0.56, -0.41]) {
      const seam = new T.Group()
      seam.rotation.z = s > 0 ? a : PI - a
      wheel.add(seam)
      tools(seam).ring(steel, [0.155, 0, 0.017], 0.0164, 0.00088, 16).rotation.y = PI / 2
    }
  }
  return { column, wheel }
}
function pointer(g: T.Group, name: string, x: number, y: number, z: number, size: number) {
  // A unique material prevents the batcher from welding this pointer to the dial.
  const m = new T.MeshBasicMaterial({ color: 0xff5224, toneMapped: false, side: T.DoubleSide })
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

const dials = [
  { name: 'WATER °F', x: -0.109, r: 0.033, ticks: ['100', '150', '200', '250'], needle: 0.59 },
  { name: 'RPM', x: 0, r: 0.053, ticks: ['0', '1', '2', '3', '4', '5', '6', '7', '8'], needle: 0 },
  { name: 'OIL PSI', x: 0.107, r: 0.033, ticks: ['0', '25', '50', '75', '100'], needle: 0 },
  { name: 'VOLTS', x: 0.189, r: 0.033, ticks: ['8', '12', '16'], needle: 0.72 },
  { name: 'BOOST / VAC', x: 0.271, r: 0.033, ticks: ['30', '15', '0', '15'], needle: 0 },
  { name: 'FUEL', x: 0.353, r: 0.033, ticks: ['E', '½', 'F'], needle: 0.77 },
  {
    name: 'MPH',
    x: 0.468,
    r: 0.059,
    ticks: Array.from({ length: 12 }, (_, i) => String(i * 20)),
    needle: 0.002,
  },
]
const RANGE = PI * 1.49
const SMALL = PI * 1.03

function getGauge(info: (typeof dials)[number]) {
  const { name, r, ticks, needle } = info
  const large = r > 0.05
  const range = large ? RANGE : SMALL
  const m = new T.MeshBasicMaterial({ toneMapped: false })
  m.name = 'GT • ' + name
  m.map = tex(512, 512, (c) => {
    c.translate(256, 256)
    c.scale(2.56, 2.56)
    const { print, radial, pivot } = printing(c)
    const field = c.createRadialGradient(-10, 7, 0, 1, 1, 100)
    field.addColorStop(0, '#27282e')
    field.addColorStop(0.77, '#1a1b20')
    field.addColorStop(1, '#040507')
    c.fillStyle = field
    c.fillRect(-100, -100, 200, 200)
    const num = (ticks.length - 1) * (name === 'MPH' ? 4 : 5)
    for (let i = 0; i <= num; i++) {
      const pos = range * (i / num - 0.5)
      const major = i % (name === 'MPH' ? 4 : 5) === 0
      const red = (name === 'RPM' && i / num >= 0.8125) || (name === 'WATER °F' && i / num > 0.85)
      if (red && i < num) {
        c.strokeStyle = scarlet
        c.lineWidth = 10
        c.beginPath()
        c.arc(0, 0, 93, pos - PI / 2, pos - PI / 2 + range / num)
        c.stroke()
      }
      radial(pos, major ? 80 : 90, 98, major ? 2.9 : 1.2, red ? scarlet : silver)
      if (major) {
        const idx = Math.round((i * (ticks.length - 1)) / num)
        print(
          ticks[idx],
          66 * Math.sin(pos),
          -66 * Math.cos(pos),
          name === 'RPM' ? 19 : name === 'MPH' ? 13 : 17,
          red ? scarlet : silver,
        )
      }
    }
    if (name === 'MPH') {
      print('MPH', 0, 24, 13)
      c.fillStyle = '#0f1d1e'
      c.fillRect(-33, 39, 66, 18)
      print('002005', 0, 49, 15, '#a5f1c4')
      for (let i = 0; i <= 16; i++) {
        const pos = range * ((i * 20) / 354 - 0.5)
        print(String(i * 20), 45 * Math.sin(pos), -45 * Math.cos(pos), 7.8, '#d69364')
      }
    } else if (name === 'RPM') {
      print('RPM', 0, 35, 15)
      print('× 1000', 0, 49, 10)
      c.save()
      c.translate(-18, -39)
      c.scale(0.07, 0.065)
      insignia(c, '#c5c5bd')
      c.restore()
    } else {
      print(name, 0, 36, name.length > 9 ? 13 : 16)
      if (name === 'BOOST / VAC') print('IN.HG      PSI', 0, 55, 10)
    }
    if (needle) radial(range * (needle - 0.5), -18, 89, 4.4, scarlet)
    pivot()
  })
  return m
}

function driverPanel(body: T.Group, f: Trim) {
  const g = new T.Group()
  body.add(g)
  g.name = 'GT • instrument panel'
  g.position.set(-0.596, 0.632, 0.368)
  g.rotation.set(0, PI / 2, 0.114, 'ZXY')
  const { disk, ring, block } = tools(g)
  const left = -0.181,
    right = 0.558,
    mid = (left + right) * 0.5
  block(f.vinyl, [mid, 0, -0.071], [0.757, 0.189, 0.154], 0.038)
  block(f.dark, [mid, 0, -0.006], [0.741, 0.169, 0.042], 0.018)
  block(f.steel, [mid, 0, 0.011], [0.728, 0.16, 0.014], 0.006)
  block(f.seal, [mid, 0, 0.013], [0.722, 0.154, 0.014], 0.006)
  block(f.vinyl, [mid, 0.086, -0.028], [0.737, 0.025, 0.149], 0.011)
  for (const i of [left + 0.025, right - 0.025, 0.137, 0.316])
    for (const s of [-1, 1]) {
      disk(f.steel, [i, 0.064 * s, 0.021], 0.0036, 0.003, 10)
      block(f.dark, [i, 0.064 * s, 0.023], [0.004, 0.001, 0.001])
    }
  for (const d of dials) {
    const { x, r } = d
    disk(f.vinyl, [x, 0, 0.024], r + 0.005, 0.009, 44)
    ring(f.metal, [x, 0, 0.029], r + 0.0018, 0.0027, 48)
    ring(f.dark, [x, 0, 0.028], r - 0.0005, 0.0016, 48)
    add(g, d.name, new T.CircleGeometry(r, 56), getGauge(d), x, 0, 0.0295)
    disk(f.steel, [x, 0, 0.032], r * 0.118, 0.004, 14)
    disk(f.dark, [x, 0, 0.0345], r * 0.092, 0.002, 14)
  }
  const tach = pointer(g, 'Tachometer_needle', 0, 0, 0.031, 0.053)
  const boost = pointer(g, 'Boost_needle', 0.271, 0, 0.031, 0.033)
  const oil = pointer(g, 'Oil_needle', 0.107, 0, 0.031, 0.033)
  for (const [j, tag] of ['LIGHTS', 'FOG', 'DIM', 'REAR DEF', 'HAZARD'].entries()) {
    const x = 0.154 + j * 0.046
    block(f.steel, [x, -0.051, 0.022], [0.042, 0.042, 0.006], 0.003)
    block(f.dark, [x, -0.051, 0.026], [0.039, 0.04, 0.004], 0.002)
    disk(f.metal, [x, -0.047, 0.031], 0.009, 0.008, 10)
    disk(f.dark, [x, -0.047, 0.036], 0.0065, 0.004, 10)
    const arm = disk(f.metal, [x, -0.042, 0.045], 0.003, 0.022, 10)
    arm.rotation.x = -0.46
    oval(g, 'Toggle tip', j === 4 ? f.red : f.metal, V(x, -0.037, 0.055), 0.004, 0.005, 0.006, 10)
    const label = legend(g, tag, [0.035, 0.013], [x, -0.063, 0.029], (c) =>
      printing(c).print(tag, 256, 127, 83),
    )
    label.material.alphaTest = 0.33
  }
  const start = 0.39
  disk(f.metal, [start, -0.051, 0.028], 0.019, 0.01, 32)
  disk(f.red, [start, -0.051, 0.036], 0.015, 0.008, 32)
  const push = legend(g, 'Start button', [0.026, 0.013], [start, -0.051, 0.041], (c) =>
    printing(c).print('START', 256, 127, 124),
  )
  push.material.alphaTest = 0.35
  for (const s of [-1, 1]) {
    const arrow = legend(g, 'Turn signal', [0.022, 0.012], [0.075 * s, 0.05, 0.022], (c) =>
      printing(c).print(s < 0 ? '◀' : '▶', 256, 128, 216, '#24462d'),
    )
    arrow.material.alphaTest = 0.4
  }
  return (rpm: number, boostPsi = -9 + 21 * clamp((rpm - 800) / 5700)) => {
    tach.rotation.z = RANGE * (0.5 - clamp(rpm / 8000))
    const scale = boostPsi < 0 ? boostPsi * 2.036 : boostPsi
    boost.rotation.z = SMALL * (0.5 - clamp((scale + 30) / 45))
    oil.rotation.z = SMALL * (0.5 - 0.27 - 0.46 * clamp((rpm - 800) / 5700))
  }
}

function dash(body: T.Group, f: Trim) {
  const { block } = tools(body)
  block(f.vinyl, [-0.759, 0.579, 0], [0.323, 0.174, 1.5], 0.052)
  block(f.seal, [-0.781, 0.41, 0], [0.202, 0.48, 1.39], 0.031)
  block(f.vinyl, [-0.663, 0.477, 0], [0.168, 0.134, 1.4], 0.039)
  block(f.metal, [-0.608, 0.526, 0], [0.057, 0.056, 1.445], 0.015)
  block(f.dark, [-0.58, 0.521, 0], [0.007, 0.008, 1.396], 0.003)
  const top = (u: number, v: number) =>
    V(mix(-1.015 + 0.184 * u ** 2, -0.594, v), 0.681 + 0.017 * u * u - 0.025 * v ** 4, 0.769 * u)
  patch(body, 'Dash top', f.vinyl, 36, 20, (u, v) => top(2 * u - 1, v))
  patch(body, 'Dash roll', f.vinyl, 42, 15, (u, v) =>
    top(2 * u - 1, 1).add(V(0.023 * Math.sin(v * PI), -0.114 * v, 0)),
  )
  sweep(body, 'Upper crash pad seam', f.stitch, 0.001, (t) => top(t * 2 - 1, 0.31))
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++)
      sweep(
        body,
        'Demister',
        f.dark,
        0.0025,
        (t) => top(s * (0.091 + 0.672 * t), 0.121 + i * 0.025),
        22,
      )
  }
  const vent = new T.Group()
  body.add(vent)
  vent.rotation.set(0, PI / 2, 0.08, 'ZXY')
  vent.position.set(-0.573, 0.595, 0)
  const hw = tools(vent)
  for (const x of [0.659, -0.651, 0.312]) {
    hw.disk(f.vinyl, [x, 0, 0], 0.051, 0.042, 28)
    hw.ring(f.metal, [x, 0, 0.022], 0.045, 0.004)
    hw.disk(f.seal, [x, 0, 0.023], 0.041, 0.009, 28)
    for (let i = -3; i <= 3; i++)
      hw.block(
        f.vinyl,
        [x, i * 0.01, 0.031],
        [2 * Math.sqrt(0.041 ** 2 - (i * 0.01) ** 2), 0.004, 0.009],
      )
    hw.block(f.steel, [x + 0.014, 0.002, 0.035], [0.006, 0.052, 0.004])
  }
  const logo = legend(vent, 'GT • passenger emblem', [0.094, 0.045], [0.477, 0.023, 0.018], (c) =>
    insignia(c, '#aaacad'),
  )
  logo.material.alphaTest = 0.4
  for (let i = 0; i < 5; i++) {
    hw.disk(f.metal, [-0.529 + i * 0.06, -0.076, 0.012], 0.022, 0.021, 24)
    hw.disk(f.vinyl, [-0.529 + i * 0.06, -0.076, 0.025], 0.018, 0.012, 24)
    hw.block(f.metal, [-0.529 + i * 0.06, -0.065, 0.032], [0.003, 0.009, 0.003])
  }
  const panel = legend(vent, 'McIntosh', [0.169, 0.046], [0, -0.077, 0.003], (c) => {
    const { print } = printing(c)
    c.fillStyle = '#0b0d10'
    c.fillRect(0, 0, 512, 256)
    print('McIntosh', 256, 69, 62, '#4fc7af')
    print('FM   101.5', 256, 166, 49, '#a6e0c4')
    c.fillStyle = '#565659'
    c.fillRect(69, 222, 374, 9)
  })
  panel.scale.y = 1.22
  for (const s of [-1, 1]) hw.disk(f.metal, [s * 0.067, -0.078, 0.014], 0.012, 0.017, 16)
}

function centreTunnel(body: T.Group, f: Trim) {
  const { block, line } = tools(body)
  block(f.vinyl, [-0.067, 0.288, 0], [1.141, 0.255, 0.265], 0.046)
  block(f.dark, [-0.088, 0.419, 0], [1.111, 0.052, 0.232], 0.019)
  block(f.metal, [-0.091, 0.442, 0], [1.068, 0.028, 0.222], 0.012)
  block(f.leather, [0.228, 0.464, 0], [0.423, 0.072, 0.224], 0.027)
  for (const s of [-1, 1]) {
    block(f.vinyl, [-0.052, 0.387, s * 0.132], [0.969, 0.064, 0.012], 0.005)
    line(f.stitch, 0.0015, [
      [0.045, 0.497, 0.09 * s],
      [0.27, 0.501, 0.09 * s],
      [0.42, 0.493, 0.09 * s],
    ])
  }
  const panel = new T.Group()
  panel.rotation.x = -PI / 2
  panel.rotation.z = PI / 2
  panel.position.set(-0.161, 0.457, 0)
  body.add(panel)
  const hw = tools(panel)
  for (let j = 0; j < 3; j++) {
    const y = 0.15 + j * 0.081
    hw.disk(f.steel, [0, y, 0], 0.033, 0.008, 32)
    hw.ring(f.seal, [0, y, 0.005], 0.032, 0.0027)
    hw.disk(f.metal, [0, y, 0.013], 0.024, 0.023, 28)
    hw.disk(f.dark, [0, y, 0.026], 0.021, 0.007, 24)
    const knob = hw.block(f.steel, [0, y, 0.035], [0.013, 0.041, 0.011], 0.004)
    knob.rotation.z = j === 0 ? 0.79 : -0.69
    for (let i = -3; i <= 3; i++) {
      const a = 0.638 * i
      hw.disk(
        j === 0 && i >= 2 ? f.red : f.metal,
        [0.027 * Math.sin(a), y + 0.027 * Math.cos(a), 0.006],
        0.0013,
        0.002,
        6,
      )
    }
  }
  hw.ring(f.steel, [0, 0, 0.004], 0.075, 0.005)
  hw.disk(f.dark, [0, 0, 0.004], 0.071, 0.011, 40)
  hw.ring(f.eye, [0, 0, 0.011], 0.068, 0.0032)
  hw.disk(f.leather, [0, 0, 0.008], 0.064, 0.009, 40)
  for (let i = 0; i < 8; i++) {
    const a = (i * PI) / 4
    hw.disk(f.metal, [0.076 * Math.cos(a), 0.076 * Math.sin(a), 0.009], 0.0039, 0.004, 6)
  }
  const stick = hw.disk(f.metal, [0.011, 0, 0.074], 0.009, 0.149, 20)
  stick.rotation.y = 0.177
  const b = hw.disk(f.dark, [0.022, 0, 0.122], 0.013, 0.038, 20)
  b.rotation.y = 0.177
  patch(panel, 'Shift gaiter', f.leather, 38, 16, (u, v) => {
    const a = PI * 2 * u
    const r = mix(0.065, 0.014, v) * (1 + 0.069 * Math.sin(8 * a + 3 * v))
    return V(
      0.005 * v + r * Math.cos(a),
      r * Math.sin(a),
      0.012 + v * 0.05 + 0.003 * Math.sin(3 * a + v * 9),
    )
  })
  oval(panel, 'Gear knob', f.metal, V(0.025, 0, 0.158), 0.033, 0.033, 0.033, 24)
  const shift = legend(panel, 'Ricardo • 6MT', [0.041, 0.024], [0.025, 0, 0.189], (c) => {
    c.lineWidth = 12
    c.strokeStyle = '#16171c'
    c.stroke(new Path2D('M66 80V128H448M194 80V178M321 80V178M448 80V178'))
    const print = printing(c).print
    for (const [j, t] of ['R', '1', '3', '5'].entries()) print(t, 66 + j * 127, 39, 82, '#121518')
    for (const [j, t] of ['2', '4', '6'].entries()) print(t, 194 + j * 127, 220, 82, '#121518')
  })
  shift.material.alphaTest = 0.5
  shift.material.side = T.DoubleSide
  shift.removeFromParent()
  patch(panel, 'Shifter etching', shift.material, 20, 16, (u, v) => {
    const x = (u - 0.5) * 0.041,
      y = (v - 0.5) * 0.024
    return V(0.025 + x, y, 0.158 + Math.sqrt(0.0334 ** 2 - x * x - y * y))
  })
  hw.block(f.seal, [0.093, -0.01, 0.004], [0.033, 0.189, 0.015], 0.007)
  hw.block(f.leather, [0.093, 0.047, 0.043], [0.032, 0.157, 0.035], 0.014)
  hw.block(f.metal, [0.093, 0.133, 0.044], [0.023, 0.018, 0.026], 0.006)
  hw.block(f.dark, [0.093, -0.039, 0.024], [0.025, 0.042, 0.042], 0.007)
}

function surround(g: T.Group, f: Trim) {
  const { block, line } = tools(g)
  block(f.carpet, [-0.208, 0.166, 0], [1.459, 0.044, 1.509], 0.017)
  block(f.dark, [0.504, 0.469, 0], [0.059, 0.591, 1.437], 0.023)
  for (const s of [-1, 1]) {
    patch(g, 'Bulkhead trim', f.dark, 3, 17, (u, v) =>
      V(0.5, 0.739 + 0.284 * v, s * mix(0.369, 0.71 - 0.138 * v, u)),
    )
    block(f.seal, [0.493, 0.891, s * 0.369], [0.066, 0.288, 0.029], 0.008)
    block(f.carpet, [0.018, 0.221, s * 0.698], [0.943, 0.116, 0.075], 0.027)
    block(f.vinyl, [0.436, 0.804, s * 0.595], [0.059, 0.068, 0.09], 0.019)
    block(f.steel, [0.403, 0.802, s * 0.596], [0.011, 0.022, 0.073], 0.006)
    patch(g, 'Harness', f.seal, 3, 20, (u, v) =>
      V(
        0.404 - 0.167 * v - 0.057 * Math.sin(PI * v),
        0.807 - 0.529 * v,
        s * (0.598 + 0.03 * v + 0.046 * (u - 0.5)),
      ),
    )
    block(f.dark, [0.178, 0.379, 0.147 * s], [0.061, 0.081, 0.032], 0.006, -0.233)
    block(f.steel, [0.162, 0.318, 0.149 * s], [0.031, 0.09, 0.013], 0.004, -0.233)
    block(f.red, [0.189, 0.419, 0.146 * s], [0.045, 0.012, 0.03], 0.004, -0.233)
    block(f.carpet, [-0.382, 0.191, s * 0.377], [0.563, 0.013, 0.422], 0.006)
  }
  // Smoked partition between the cabin and the longitudinal supercharger.
  const glass = f.glass.clone()
  glass.name = 'Cabin partition'
  glass.opacity = 0.25
  glass.side = T.DoubleSide
  block(f.dark, [0.496, 1.027, 0], [0.053, 0.048, 0.748], 0.019)
  block(f.seal, [0.488, 0.766, 0], [0.055, 0.028, 0.761], 0.008)
  patch(g, 'Interior rear glass', glass, 3, 3, (u, v) =>
    V(0.499, 0.767 + 0.246 * v, (u - 0.5) * 0.747),
  )
  block(f.dark, [0.432, 0.542, 0], [0.118, 0.409, 0.272], 0.057)
  const amp = new T.Group()
  amp.rotation.y = -PI / 2
  amp.position.set(0.367, 0.586, 0)
  g.add(amp)
  const cone = tools(amp)
  cone.ring(f.steel, [0, 0, 0], 0.113, 0.008, 36)
  cone.disk(f.seal, [0, 0, 0.001], 0.11, 0.009, 36)
  cone.ring(f.leather, [0, 0, 0.006], 0.084, 0.011)
  cone.disk(f.dark, [0, 0, 0.008], 0.044, 0.006, 24)
  for (let i = -4; i <= 4; i++) {
    const x = i * 0.023
    cone.block(f.vinyl, [x, 0, 0.023], [0.007, 2 * Math.sqrt(0.11 ** 2 - x * x), 0.009])
  }
  for (const j of [-1, 0, 1]) {
    const z = 0.371 + j * 0.103
    const gas = j < 0,
      h = gas ? 0.129 : 0.083,
      w = gas ? 0.047 : 0.069
    line(f.steel, 0.009, [
      [-0.587, 0.283, z],
      [-0.653, 0.394, z],
      [-0.633, 0.48, z],
    ])
    block(f.dark, [-0.579, 0.283, z], [0.021, h + 0.005, w + 0.005], 0.005, 0.268)
    block(f.metal, [-0.568, 0.286, z], [0.01, h, w], 0.004, 0.268)
    for (const k of gas ? [-3, -2, -1, 0, 1, 2, 3] : [-2, -1, 0, 1, 2]) {
      for (const i of [-1, 0, 1]) {
        oval(
          g,
          'Pedal inserts',
          f.dark,
          V(-0.562 - 0.004 * k, 0.286 + 0.015 * k, z + i * w * 0.25),
          0.002,
          0.004,
          0.004,
          8,
        )
      }
    }
  }
  block(f.steel, [-0.567, 0.278, 0.575], [0.024, 0.153, 0.078], 0.007, 0.426)
  for (let j = -3; j <= 3; j++)
    block(f.dark, [-0.554 - j * 0.008, 0.281 + j * 0.017, 0.575], [0.005, 0.009, 0.065], 0.002, 0.426)
  block(f.dark, [-0.338, 0.201, 0.377], [0.224, 0.011, 0.279], 0.005)
  for (let i = -9; i <= 9; i++)
    block(f.carpet, [-0.338 + i * 0.011, 0.21, 0.377], [0.004, 0.004, 0.261])
  const mirror = new T.Group()
  mirror.position.set(-0.242, 0.967, 0)
  mirror.rotation.y = PI * 0.54
  mirror.rotation.x = 0.059
  g.add(mirror)
  line(f.dark, 0.01, [
    [-0.373, 0.977, 0],
    [-0.327, 0.963, 0],
    [-0.255, 0.968, 0],
  ])
  const hw = tools(mirror)
  hw.block(f.dark, [0, 0, 0], [0.206, 0.063, 0.029], 0.012)
  hw.block(f.chrome, [0, 0.001, 0.014], [0.19, 0.051, 0.008], 0.003)
  hw.block(f.seal, [0, -0.034, 0.005], [0.034, 0.011, 0.015], 0.003)
}
export function createCabin(body: T.Group, f: Finish) {
  const trim = getTrim(f)
  surround(body, trim)
  seat(body, trim, 0.38)
  seat(body, trim, -0.38)
  dash(body, trim)
  centreTunnel(body, trim)
  const setDisplay = driverPanel(body, trim)
  const { column, wheel } = steering(trim)
  column.position.set(-0.36, 0.583, 0.368)
  column.rotation.set(0, PI / 2, 0.236, 'ZXY')
  column.add(wheel)
  body.add(column)
  setDisplay(800, -9)
  return {
    setDisplay,
    steer: (t: number) => {
      wheel.rotation.z = 3.91 * t
    },
  }
}
