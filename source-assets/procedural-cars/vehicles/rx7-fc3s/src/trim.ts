import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { add, mat, mix, oval, patch, PI, spline, V, type Finish } from './geometry'

function mount(parent: T.Group, name: string, base: T.Vector3) {
  const group = new T.Group()
  group.name = name
  group.position.copy(base)
  parent.add(group)
  return group
}

// Shallow pressings whose corner radii exceed the thickness of the sheet.
function plate(
  g: T.Group,
  name: string,
  m: T.Material,
  p: T.Vector3,
  w: number,
  h: number,
  r: number,
  d: number,
) {
  const shape = new T.Shape()
  const x = w / 2 - r,
    y = h / 2 - r
  shape.moveTo(x, -y - r)
  shape.absarc(x, -y, r, -PI / 2, 0, false)
  shape.absarc(x, y, r, 0, PI / 2, false)
  shape.absarc(-x, y, r, PI / 2, PI, false)
  shape.absarc(-x, -y, r, PI, PI * 1.5, false)
  shape.closePath()
  const geo = new T.ExtrudeGeometry(shape, {
    curveSegments: 4,
    depth: d,
    bevelSize: 0.00065,
    bevelThickness: 0.00065,
    bevelSegments: 1,
  })
  geo.translate(0, 0, -d / 2)
  return add(g, name, geo, m, p.x, p.y, p.z)
}

export function addHandle(parent: T.Group, f: Finish, s: number, base: T.Vector3) {
  const g = mount(parent, 'Flush door handle', base)
  plate(g, 'Handle reveal', f.seal, V(0, 0, 0), 0.158, 0.069, 0.019, 0.008)
  plate(g, 'Handle base', f.paint, V(0, 0, 0.003 * s), 0.154, 0.065, 0.017, 0.005)
  plate(g, 'Pocket shade', f.dark, V(-0.017, -0.006, 0.006 * s), 0.105, 0.015, 0.006, 0.002)
  // The finger pocket sits flush with the door skin.
  patch(
    g,
    'Finger recess',
    f.paint,
    19,
    6,
    (u, v) => {
      const width = 0.044 + 0.009 * v
      return V(
        -0.017 + width * (2 * u - 1),
        mix(-0.024, -0.006, v),
        s * (0.0066 + 0.0015 * (2 * u - 1) ** 2 + 0.0019 * (1 - v) ** 2),
      )
    },
    s < 0,
  )
  plate(g, 'Painted paddle', f.paint, V(-0.017, 0.011, 0.008 * s), 0.112, 0.024, 0.009, 0.006)
  const key = mount(g, 'Door lock', V(0.054, -0.011, 0.008 * s))
  if (s < 0) key.rotation.y = PI
  for (const [r, m, z] of [
    [0.012, f.chrome, 0],
    [0.0095, f.seal, 0.0017],
  ] as const) {
    add(key, 'Lock face', new T.CylinderGeometry(r, r, 0.0027, 24), m, 0, 0, z).rotation.x = PI / 2
  }
  add(key, 'Key slot', new T.BoxGeometry(0.0019, 0.01, 0.0011), f.chrome, 0, 0, 0.0032)
}

const signedPow = (value: number, p: number) => Math.sign(value) * Math.abs(value) ** p

export function addMirror(parent: T.Group, f: Finish, s: number, base: T.Vector3) {
  const g = mount(parent, 'Door mirror', base)
  // Low, tapered mounting foot with a thin black rubber seam along the door.
  const foot = new RoundedBoxGeometry(0.168, 0.026, 0.088, 3, 0.012)
  const coords = foot.getAttribute('position')
  for (let i = 0; i < coords.count; i++) {
    const x = coords.getX(i)
    coords.setZ(i, coords.getZ(i) * (0.79 + 2.4 * x))
  }
  foot.computeVertexNormals()
  add(g, 'Pedestal seal', foot.clone().scale(1.015, 0.7, 1.014), f.seal, -0.013, -0.005, s * 0.004)
  add(g, 'Painted mounting foot', foot, f.paint, -0.013, 0.003, s * 0.004)
  // Sections from the pointed inboard nose to the large rounded glass opening.
  // x, centre height, lateral centre, vertical and lateral radii, squareness.
  const sections = [
    [-0.101, 0.013, 0.008, 0.002, 0.003, 0.91],
    [-0.089, 0.017, 0.019, 0.016, 0.034, 0.84],
    [-0.057, 0.026, 0.052, 0.027, 0.064, 0.74],
    [-0.014, 0.039, 0.086, 0.039, 0.087, 0.63],
    [0.023, 0.048, 0.102, 0.048, 0.092, 0.56],
    [0.052, 0.052, 0.109, 0.054, 0.093, 0.515],
    [0.073, 0.052, 0.111, 0.054, 0.092, 0.51],
    [0.082, 0.052, 0.111, 0.051, 0.089, 0.51],
  ]
  const contour = (x: number, t: number, scale = 1) => {
    const a = 2 * PI * t
    const exponent = spline(sections, x, 5)
    const lateral = signedPow(Math.cos(a), exponent) * scale
    const vertical = signedPow(Math.sin(a), exponent) * scale
    const w = spline(sections, x, 4)
    const atEdge = (x + 0.101) / 0.183
    return V(
      x + atEdge * 0.013 * lateral + 0.003 * vertical,
      spline(sections, x, 1) + spline(sections, x, 3) * vertical + 0.002 * lateral,
      s * (spline(sections, x, 2) + w * lateral * (1 - 0.048 * vertical)),
    )
  }
  const cap = (front: boolean) => {
    const points: T.Vector3[] = []
    const index: number[] = []
    for (let i = 0; i < 48; i++) {
      const p = contour(front ? -0.101 : 0.082, i / 48, front ? 1 : 0.025)
      if (!front) p.x += 0.001 - 0.004 * (0.025 / 0.86) ** 2
      points.push(p)
      if (i > 1) {
        if (s > 0 === front) index.push(0, i - 1, i)
        else index.push(0, i, i - 1)
      }
    }
    const shape = new T.BufferGeometry().setFromPoints(points)
    shape.setIndex(index)
    shape.computeVertexNormals()
    add(g, front ? 'Nose' : 'Reflector', shape, front ? f.paint : f.chrome)
  }
  cap(true)
  cap(false)
  patch(g, 'Streamlined housing', f.paint, 24, 48, (u, v) => contour(mix(-0.101, 0.082, u), v), s < 0)
  const lip = (u: number, v: number) => {
    const p = contour(0.082, v, 1 - 0.073 * u)
    p.x += 0.002 * Math.sin(PI * u) - 0.001 * u
    return p
  }
  patch(g, 'Mirror rim', f.paint, 5, 48, lip, s < 0)
  patch(
    g,
    'Glass seal',
    f.seal,
    3,
    48,
    (u, v) => {
      const p = contour(0.082, v, 0.927 - 0.067 * u)
      p.x -= 0.001 + 0.002 * u
      return p
    },
    s < 0,
  )
  patch(
    g,
    'Convex mirror',
    f.chrome,
    10,
    48,
    (u, v) => {
      const r = mix(0.86, 0.025, u)
      const p = contour(0.082, v, r)
      p.x += 0.001 - (0.004 * r * r) / (0.86 * 0.86)
      return p
    },
    s < 0,
  )
}

const amber = mat(0xee6406, 0.18, 0.23)
amber.name = 'Amber lens'
amber.emissive.setHex(0x521400)
const ruby = mat(0xc00810, 0.21, 0.23)
ruby.name = 'Red reflector'
ruby.emissive.setHex(0x420006)

export function addRepeater(parent: T.Group, f: Finish, s: number, base: T.Vector3) {
  const rear = base.x > 0
  const g = mount(parent, rear ? 'Quarter reflector' : 'Wing indicator', base)
  const w = rear ? 0.137 : 0.119
  const lens = rear ? ruby : amber
  plate(g, 'Marker gasket', f.seal, V(0, 0, 0), w, 0.036, 0.004, 0.01)
  plate(g, 'Prismatic lens', lens, V(0, 0, 0.006 * s), w - 0.005, 0.032, 0.003, 0.006)
  for (let j = -13; j <= 13; j++) {
    add(
      g,
      'Lens rib',
      new T.BoxGeometry(0.0017, 0.027, 0.0017),
      lens,
      (j * (w - 0.017)) / 27,
      0,
      0.0098 * s,
    )
  }
  for (const sign of [-1, 1]) {
    const x = sign * (w / 2 - 0.01)
    oval(g, 'Screw seat', f.dark, V(x, 0, s * 0.01), 0.004, 0.004, 0.0013, 12)
    oval(g, 'Fastener', f.chrome, V(x, 0, s * 0.011), 0.0026, 0.0026, 0.0013, 12)
  }
}

const graphite = mat(0x32343a, 0.365, 0.29)
graphite.name = 'GT-X graphite'

// Block-letter badge in millimetres. Rotate the entire badge on the right side
// so that the letterforms remain readable from either side of the car.
export function addFenderBadge(parent: T.Group, f: Finish, s: number, base: T.Vector3) {
  const g = mount(parent, 'GT-X', base)
  if (s < 0) g.rotation.y = PI
  const strokes = [
    [
      [41, 23],
      [31, 23],
      [29, 26],
      [12, 26],
      [10, 24],
      [10, 10],
      [12, 8],
      [31, 8],
      [31, 13],
      [20, 13],
      [20, 19],
      [41, 19],
      [41, 1],
      [8, 1],
      [1, 7],
      [1, 27],
      [7, 33],
      [35, 33],
      [41, 28],
    ],
    [
      [44, 33],
      [83, 33],
      [83, 25],
      [69, 25],
      [69, 1],
      [58, 1],
      [58, 25],
      [44, 25],
    ],
    [
      [78, 19],
      [92, 19],
      [92, 13],
      [78, 13],
    ],
    [
      [89, 33],
      [102, 33],
      [111, 23],
      [121, 33],
      [134, 33],
      [118, 17],
      [134, 1],
      [121, 1],
      [111, 11],
      [101, 1],
      [88, 1],
      [104, 17],
    ],
  ]
  for (const points of strokes) {
    const p = new T.Shape(points.map(([x, y]) => new T.Vector2(x - 67, y - 17)))
    for (const [m, z, bevel] of [
      [f.seal, 0.0021, 0.95],
      [graphite, 0.0042, 0.28],
    ] as const) {
      const geom = new T.ExtrudeGeometry(p, {
        depth: 1.6,
        bevelSegments: 1,
        bevelSize: bevel,
        bevelThickness: 0.38,
      })
      geom.scale(0.001, 0.001, 0.001)
      add(g, 'GT-X letter', geom, m, 0, 0, z)
    }
  }
}

export function addFuelDoor(parent: T.Group, f: Finish, s: number, base: T.Vector3) {
  const g = mount(parent, 'Fuel filler flap', base)
  g.rotation.x = -s * Math.atan(0.05)
  plate(g, 'Filler panel gap', f.dark, V(0, 0, 0), 0.16, 0.13, 0.024, 0.008)
  plate(g, 'Fuel door', f.paint, V(0, 0, 0.0035 * s), 0.155, 0.125, 0.0215, 0.005)
}
