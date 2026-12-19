import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { PI, V, add, mat, mix, patch, smooth, spline, sweep, tex, type Finish } from './geometry'
import { numberPlate } from './tail'

const JOINT = -1.735
const EDGE = 0.74
const ANGLE = Math.asin(EDGE / 0.823)
const END = EDGE + (PI / 2 - ANGLE) * 0.823 * Math.cos(ANGLE)

// Vertical stations of the bumper's center line and its return at the fender.
const CROWN = [
  [0.124, -2.107],
  [0.133, -2.142],
  [0.148, -2.157],
  [0.162, -2.16],
  [0.187, -2.156],
  [0.205, -2.145],
  [0.214, -2.13],
  [0.218, -2.123],
  [0.224, -2.122],
  [0.237, -2.115],
  [0.261, -2.113],
  [0.347, -2.129],
  [0.428, -2.137],
  [0.462, -2.138],
  [0.484, -2.131],
  [0.501, -2.117],
  [0.51, -2.101],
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
  return V(mix(JOINT, spline(CROWN, y), reach), y, side * sn * spline(WIDTH, y))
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
  right: 0.49,
  depth: 0.064,
  shape: [
    [-0.4, -0.196, 0.245],
    [0, 0, 0.244],
    [0.56, 0.271, 0.245],
    [0.905, 0.421, 0.248],
    [0.978, 0.441, 0.25],
    [1, 0.447, 0.254],
    [1.083, 0.451, 0.263],
    [1.535, 0.465, 0.321],
    [1.925, 0.473, 0.372],
    [2, 0.47, 0.38],
    [2.053, 0.46, 0.382],
    [2.51, 0.231, 0.381],
    [3, 0, 0.381],
    [3.5, -0.231, 0.381],
  ],
}
const SIDE: Duct = {
  left: 0.49,
  right: 0.713,
  depth: 0.044,
  shape: [
    [-0.25, 0.536, 0.282],
    [0, 0.537, 0.256],
    [0.1, 0.553, 0.251],
    [0.44, 0.599, 0.252],
    [0.73, 0.635, 0.256],
    [1, 0.656, 0.268],
    [1.324, 0.673, 0.304],
    [1.866, 0.686, 0.368],
    [2, 0.682, 0.381],
    [2.228, 0.659, 0.385],
    [2.62, 0.593, 0.384],
    [2.935, 0.562, 0.384],
    [3, 0.557, 0.381],
    [3.155, 0.551, 0.366],
    [3.75, 0.536, 0.282],
    [4, 0.537, 0.256],
    [4.1, 0.553, 0.251],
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
    (u, v) => outside(mix(d.left, d.right, u), mix(LOW, HIGH, v), side).add(V(d.depth - 0.0005, 0, 0)),
    side < 0,
  )
}

function bar(body: T.Group, f: Finish, side: number) {
  // Rounded leading edge and a flat shelf between upper and lower cooler openings.
  const section = [
    [0, 0.309, 0.04],
    [0.24, 0.307, 0.001],
    [0.38, 0.31, -0.002],
    [0.52, 0.324, -0.002],
    [0.64, 0.328, 0.001],
    [1, 0.327, 0.04],
  ]
  patch(
    body,
    'Intake divider',
    f.paint,
    53,
    16,
    (u, v) => {
      const p = outside(0.467 * u, spline(section, v), side)
      p.x += 0.01 + spline(section, v, 2)
      return p
    },
    side < 0,
  )

  for (const z of [0.144, 0.351]) {
    patch(
      body,
      'Radiator upright',
      f.dark,
      3,
      11,
      (u, v) => outside(z + 0.018 * u, 0.242 + 0.145 * v, side).add(V(0.058, 0, 0)),
      side < 0,
    )
  }
  // Shelves of the inset brake-duct blanking covers.
  for (let i = 0; i < 4; i++) {
    const y = 0.277 + i * 0.028
    patch(
      body,
      'Brake duct rib',
      f.dark,
      20,
      4,
      (u, v) => {
        const z = mix(0.54 + i * 0.0055, 0.662 + i * 0.008, u)
        return outside(z, y + 0.006 * v, side).add(V(0.043 - 0.004 * Math.sin(PI * v), 0, 0))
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
    [0, 0.49, 42],
    [0.49, 0.713, 25],
    [0.713, END, 50],
  ]
  for (const [a, b, n] of spans) {
    fill('Type R chin spoiler', a, b, 0.124, LOW, n, 29)
    fill('Front bumper', a, b, HIGH, 0.51, n, 22)
    if (a === 0.713) fill('Corner return', a, b, LOW, HIGH, n, 18)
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
  const height = 0.39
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
  const label = numberPlate()
  const face = add(body, 'Front registration', new T.PlaneGeometry(0.33, 0.165), label, -2.166, height)
  face.rotation.y = -PI / 2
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
}

export function createBumper(body: T.Group, f: Finish) {
  const m = finishes(f)
  for (const s of [-1, 1]) {
    apron(body, f, s)
    duct(body, f, m, s, INLET)
    duct(body, f, m, s, SIDE)
    bar(body, f, s)
  }
  plate(body, f, m)
}
