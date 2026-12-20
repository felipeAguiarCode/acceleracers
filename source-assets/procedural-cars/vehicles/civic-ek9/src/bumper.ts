import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { PI, V, add, mat, mix, patch, smooth, spline, sweep, tex, type Finish } from './geometry'
import type { Style } from './car'
import { FRONT } from './body'
import { numberPlate, racePlate } from './tail'

const JOINT = FRONT
const EDGE = 0.74
const ANGLE = Math.asin(EDGE / 0.823)
const END = EDGE + (PI / 2 - ANGLE) * 0.823 * Math.cos(ANGLE)

// Vertical stations of the bumper's center line and its return at the fender.
const CROWN = [
  [0.124, -2.114],
  [0.133, -2.138],
  [0.148, -2.147],
  [0.162, -2.149],
  [0.187, -2.145],
  [0.205, -2.134],
  [0.214, -2.122],
  [0.218, -2.117],
  [0.224, -2.115],
  [0.237, -2.115],
  [0.261, -2.121],
  [0.347, -2.134],
  [0.428, -2.137],
  [0.462, -2.132],
  [0.484, -2.125],
  [0.501, -2.117],
  [0.51, -2.111],
]
const WIDTH = [
  [0.124, 0.79],
  [0.14, 0.825],
  [0.158, 0.835],
  [0.194, 0.835],
  [0.21, 0.828],
  [0.225, 0.812],
  [0.251, 0.809],
  [0.32, 0.817],
  [0.422, 0.823],
  [0.49, 0.825],
  [0.51, 0.823],
  [0.537, 0.822],
]

// The central coordinate is in metres. Around the sides an angular coordinate
// keeps the spacing finite at the tangent point with the fender.
function outside(z: number, y: number, side: number) {
  const a = z < EDGE ? Math.asin(z / 0.823) : mix(ANGLE, PI / 2, (z - EDGE) / (END - EDGE))
  return sectionPoint(a, y, side)
}
function sectionPoint(a: number, y: number, side: number) {
  const sn = Math.sin(a)
  const reach = Math.cos(a) * (1 + 0.324 * sn * sn * smooth(0.51, 0.408, y))
  const lip = smooth(0.218, 0.156, y) * smooth(0.124, 0.145, y)
  const cornerFlare = lip * (0.032 * smooth(0.335, 0.585, sn) - 0.011) * (1 - smooth(0.827, 1, sn))
  return V(mix(JOINT, spline(CROWN, y), reach) - cornerFlare, y, side * sn * spline(WIDTH, y))
}

// Use the same local tangent field for all paint patches. The contours around
// the openings and their neighbouring panels have different grid directions.
function matchSurface(mesh: T.Mesh, side: number, limit = 1) {
  const { position, normal, uv } = mesh.geometry.attributes
  const h = 0.0002
  for (let i = 0; i < position.count; i++) {
    if (uv.getY(i) > limit) continue
    const y = position.getY(i)
    const a = Math.asin(Math.min(1, Math.abs(position.getZ(i)) / spline(WIDTH, y)))
    const da = sectionPoint(a + h, y, side).sub(sectionPoint(a - h, y, side))
    const dy = sectionPoint(a, Math.min(0.51, y + h), side).sub(
      sectionPoint(a, Math.max(0.124, y - h), side),
    )
    const n = da.cross(dy).normalize().multiplyScalar(side)
    normal.setXYZ(i, n.x, n.y, n.z)
  }
}
type Duct = { left: number; right: number; depth: number; shape: number[][] }
const INLET: Duct = {
  left: 0,
  right: 0.421,
  depth: 0.064,
  shape: [
    [-0.4, -0.16, 0.251],
    [0, 0, 0.251],
    [0.56, 0.217, 0.251],
    [0.912, 0.363, 0.252],
    [0.978, 0.378, 0.254],
    [1, 0.384, 0.258],
    [1.083, 0.389, 0.268],
    [1.535, 0.393, 0.322],
    [1.925, 0.394, 0.369],
    [2, 0.391, 0.378],
    [2.053, 0.382, 0.382],
    [2.51, 0.193, 0.382],
    [3, 0, 0.382],
    [3.5, -0.193, 0.382],
  ],
}
const SIDE: Duct = {
  left: 0.421,
  right: 0.726,
  depth: 0.051,
  shape: [
    [-0.25, 0.461, 0.3],
    [0, 0.47, 0.256],
    [0.1, 0.488, 0.254],
    [0.44, 0.554, 0.254],
    [0.73, 0.613, 0.254],
    [1, 0.666, 0.258],
    [1.324, 0.672, 0.292],
    [1.866, 0.68, 0.356],
    [2, 0.676, 0.367],
    [2.228, 0.635, 0.369],
    [2.62, 0.532, 0.365],
    [2.935, 0.472, 0.362],
    [3, 0.459, 0.359],
    [3.155, 0.456, 0.35],
    [3.75, 0.461, 0.3],
    [4, 0.47, 0.256],
    [4.1, 0.488, 0.254],
  ],
}
const LOW = 0.229
const HIGH = 0.411
function finishes(f: Finish) {
  const chamfer = f.paint.clone()
  chamfer.name = 'Duct returns'
  chamfer.color = f.paint.color
  chamfer.clearcoat = 0.12
  chamfer.map = tex(8, 128, (c) => {
    const g = c.createLinearGradient(0, 128, 0, 0)
    g.addColorStop(0, '#ffffff')
    g.addColorStop(0.33, '#a0a6ae')
    g.addColorStop(0.82, '#434958')
    g.addColorStop(1, '#242634')
    c.fillStyle = g
    c.fillRect(0, 0, 8, 128)
  })
  const condenser = mat(0xffffff, 0.15, 0.78)
  condenser.name = 'Radiator fins'
  condenser.map = tex(1024, 256, (c) => {
    c.fillStyle = '#040609'
    c.fillRect(0, 0, 1024, 256)
    for (let x = 0; x < 1024; x += 8) {
      c.fillStyle = '#1e2128'
      c.fillRect(x, 0, 2, 256)
    }
    for (let y = 0; y < 256; y += 14) {
      c.fillStyle = '#0e1119'
      c.fillRect(0, y, 1024, 5)
      c.fillStyle = '#373a40'
      c.fillRect(0, y, 1024, 1)
    }
  })
  const shadow = mat(0x03050a, 0.06, 0.83)
  shadow.name = 'Brake duct liners'
  const fastener = mat(0xabb1b7, 0.69, 0.32)
  fastener.name = 'Stainless fasteners'
  return { chamfer, condenser, shadow, fastener }
}
type Materials = ReturnType<typeof finishes>

// Between the rectangular patch and the opening, follow a rounded, tapered
// perimeter. Roll the last few millimetres of paint down into the intake wall.
function duct(body: T.Group, f: Finish, m: Materials, side: number, d: Duct) {
  const outer = d === SIDE
  const [n, k] = outer ? [25, 18] : [42, 18]
  const rim = (t: number) => [spline(d.shape, t), spline(d.shape, t, 2)]
  const wall = (t: number, offset: number) => {
    const [z, y] = rim(t)
    const l = spline(d.shape, t + 0.001) - spline(d.shape, t - 0.001)
    const h = spline(d.shape, t + 0.001, 2) - spline(d.shape, t - 0.001, 2)
    const n = Math.hypot(l, h)
    const s = 0.007 * Math.sin(0.5 * PI * offset)
    return outside(z - (h * s) / n, y + (l * s) / n, side).add(
      V(0.007 * (1 - Math.cos(0.5 * PI * offset)), 0, 0),
    )
  }
  const back = (t: number, depth: number) => wall(t, 1).add(V(depth * (d.depth - 0.007), 0, 0))
  for (let j = 0; j < (outer ? 4 : 3); j++) {
    const samples = j % 2 ? k : n
    const edge = patch(
      body,
      'Moulded intake edge',
      f.paint,
      samples,
      11,
      (u, v) => {
        const t = j + u
        if (v >= 0.45) return wall(t, (v - 0.45) / 0.55)
        const x = j === 0 ? u : j === 1 ? 1 : j === 2 ? 1 - u : 0
        const y = j === 0 ? 0 : j === 1 ? u : j === 2 ? 1 : 1 - u
        const [z0, y0] = rim(t)
        return outside(
          mix(mix(d.left, d.right, x), z0, v / 0.45),
          mix(mix(LOW, HIGH, y), y0, v / 0.45),
          side,
        )
      },
      side < 0,
    )
    matchSurface(edge, side, 0.46)
    patch(body, 'Air duct', m.chamfer, samples, 5, (u, v) => back(j + u, v), side < 0)
  }
  patch(
    body,
    outer ? 'Brake duct' : 'Condenser core',
    outer ? m.shadow : m.condenser,
    n,
    k,
    (u, v) =>
      outside(mix(d.left, d.right, u), mix(LOW, HIGH, v), side).add(V(d.depth - 0.0005, 0, 0)),
    side < 0,
  )
}

function bar(body: T.Group, f: Finish, side: number) {
  for (let j = 0; j < 2; j++) {
    const y = 0.294 + j * 0.044
    patch(
      body,
      'EK9 • intake slat',
      f.dark,
      54,
      9,
      (u, v) => {
        const a = v * PI * 1.5 - 0.779
        const p = outside(0.389 * u, y - 0.006 * Math.cos(a), side)
        p.x += 0.027 - 0.017 * Math.sin(a)
        return p
      },
      side < 0,
    )
  }
  for (const z of [0.117, 0.306]) {
    patch(
      body,
      'Radiator stay',
      f.dark,
      3,
      9,
      (u, v) => outside(z + 0.013 * u, 0.249 + 0.133 * v, side).add(V(0.053, 0, 0)),
      side < 0,
    )
  }
  patch(
    body,
    'Moulded intake edge',
    f.paint,
    42,
    18,
    (u, v) => {
      const z = mix(0.453 + 0.009 * (1 - v), 0.59 + 0.016 * (1 - v), u)
      const p = outside(z, 0.246 + 0.123 * v, side)
      p.x += 0.0007 + 0.047 * u ** 1.55 * Math.sin(PI * (0.029 + 0.942 * v)) ** 0.36
      return p
    },
    side < 0,
  )
  for (let i = 0; i < 3; i++) {
    patch(
      body,
      'Brake duct rib',
      f.dark,
      18,
      4,
      (u, v) => {
        const z = mix(0.596 + 0.005 * (2 - i), 0.666 + 0.003 * i, u)
        return outside(z, 0.274 + i * 0.031 + v * 0.008, side).add(
          V(0.039 - 0.003 * Math.sin(PI * v), 0, 0),
        )
      },
      side < 0,
    )
  }
}

function apron(body: T.Group, f: Finish, side: number) {
  const fill = (name: string, l: number, r: number, b: number, h: number, n: number, k: number) => {
    const shell = patch(
      body,
      name,
      f.paint,
      n,
      k,
      (u, v) => outside(mix(l, r, u), mix(b, h, v), side),
      side < 0,
    )
    matchSurface(shell, side)
  }
  const spans = [
    [0, 0.421, 42],
    [0.421, 0.726, 25],
    [0.726, END, 50],
  ]
  for (const [a, b, n] of spans) {
    fill('Type R chin spoiler', a, b, 0.124, LOW, n, 29)
    fill('Front bumper', a, b, HIGH, 0.51, n, 22)
    if (a === 0.726) fill('Corner return', a, b, LOW, HIGH, n, 18)
    patch(
      body,
      'Spoiler underside',
      f.seal,
      n,
      3,
      (u, v) => {
        const p = outside(mix(a, b, u), 0.124, side)
        p.x = mix(p.x, JOINT, v)
        return p
      },
      side < 0,
    )
    sweep(body, 'Lip joint', f.dark, 0.00127, (t) => outside(mix(a, b, t), 0.218, side), n)
  }
}

function plate(body: T.Group, f: Finish, m: Materials) {
  const height = 0.392
  add(
    body,
    'Number plate support',
    new RoundedBoxGeometry(0.036, 0.061, 0.242, 1, 0.004),
    f.dark,
    -2.14,
    0.431,
  )
  add(
    body,
    'Number plate surround',
    new RoundedBoxGeometry(0.011, 0.168, 0.334, 2, 0.004),
    f.seal,
    -2.159,
    height,
  )
  const signs = { plain: numberPlate(), spoon: racePlate('spoon'), mugen: racePlate('mugen') }
  const label = signs.plain
  const face = add(
    body,
    'Front registration',
    new T.PlaneGeometry(0.33, 0.165),
    label,
    -2.166,
    height,
  )
  face.rotation.y = -PI / 2
  face.userData.dynamic = true
  for (const s of [-1, 1]) {
    const z = 0.105 * s
    const bolt = add(
      body,
      'Plate bolt',
      new T.CylinderGeometry(0.0058, 0.006, 0.0045, 6),
      m.fastener,
      -2.168,
      height + 0.053,
      z,
    )
    bolt.rotation.z = PI / 2
    add(
      body,
      'Bolt slot',
      new T.BoxGeometry(0.0009, 0.0013, 0.007),
      f.dark,
      -2.17035,
      height + 0.053,
      z,
    ).rotation.x = s * 0.44
  }
  return (style: Style) => {
    face.material = signs[style]
  }
}
function splitters(body: T.Group, f: Finish) {
  const spoon = new T.Group(),
    mugen = new T.Group()
  spoon.name = 'Spoon • front aero'
  mugen.name = 'Mugen • front aero'
  spoon.userData.dynamic = mugen.userData.dynamic = true
  body.add(spoon, mugen)
  const hook = mat(0xdb101d, 0.42, 0.28)
  hook.name = 'Spoon • red tow eye'
  const black = mat(0x101216, 0.46, 0.296)
  black.name = 'Mugen • carbon deflectors'
  const blade = mat(0x1b1d24, 0.32, 0.349)
  blade.name = 'Circuit • front splitter'
  const blue = mat(0x0063ca, 0.29, 0.22)
  blue.name = 'Spoon • air dam'
  for (const s of [-1, 1]) {
    for (const part of [spoon, mugen]) {
      const point = (u: number, v: number) => {
        const p = outside(END * u, 0.159, s)
        const a = u * PI * 0.5
        p.x -= (part === spoon ? 0.029 : 0.055) * v * (0.65 + 0.35 * Math.sin(a))
        p.z += s * 0.011 * v * Math.sin(a)
        p.y = 0.131 - 0.025 * v + 0.009 * u ** 4
        return p
      }
      patch(part, 'Aero blade', blade, 75, 7, point, s > 0)
      sweep(part, 'Rolled edge', blade, 0.0054, (t) => point(t, 1), 82)
      patch(part, 'Backing plate', f.seal, 49, 3, (u, v) =>
        point(u, 0).add(V(0.136 * v, -0.006, 0)),
      )
    }
    const flap = (u: number, v: number) => {
      const p = outside(mix(0.66, END, u), 0.219 + 0.134 * u + 0.018 * u * u, s)
      return p.add(
        V(
          -0.012 - 0.02 * v,
          0.055 * v - 0.039 * Math.sin(u * PI),
          s * (0.005 + 0.042 * v) * (1 - 0.6 * u),
        ),
      )
    }
    patch(mugen, 'Corner dive plane', black, 56, 8, flap, s < 0)
    sweep(mugen, 'Canard return', black, 0.0034, (t) => flap(t, 1))
    patch(
      spoon,
      'Spoon air deflector',
      blue,
      55,
      9,
      (u, v) => {
        const p = outside(mix(0.51, END, u), 0.176 + 0.038 * v, s)
        p.x -= 0.007 * (1 - u)
        p.z += s * 0.009 * u
        return p
      },
      s < 0,
    )
  }
  const p = outside(0.292, 0.287, 1)
  add(spoon, 'Tow bracket', new T.BoxGeometry(0.105, 0.027, 0.026), f.dark, p.x + 0.004, p.y, p.z)
  const loop = add(
    spoon,
    'Front tow loop',
    new T.TorusGeometry(0.034, 0.007, 10, 38),
    hook,
    p.x - 0.048,
    p.y - 0.009,
    p.z,
  )
  loop.rotation.y = PI / 2
  return (style: Style) => {
    spoon.visible = style === 'spoon'
    mugen.visible = style === 'mugen'
  }
}
export function createBumper(body: T.Group, f: Finish) {
  const m = finishes(f)
  for (const s of [-1, 1]) {
    apron(body, f, s)
    duct(body, f, m, s, INLET)
    duct(body, f, m, s, SIDE)
    bar(body, f, s)
  }
  const setNumber = plate(body, f, m)
  const setKit = splitters(body, f)
  setKit('plain')
  const stockColour = f.paint.color
  const spoonColour = new T.Color(0x0063ca)
  return (style: Style) => {
    m.chamfer.color = style === 'spoon' ? spoonColour : stockColour
    setNumber(style)
    setKit(style)
  }
}
