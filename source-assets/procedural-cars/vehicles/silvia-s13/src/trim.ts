import * as T from 'three'
import { mat, patch, PI, trace, V, type Finish } from './geometry'
import { skin, topY, topZ } from './body'

// Closed outlines and section depths below are in millimetres.
function outline(points: number[][], count: number) {
  return new T.CatmullRomCurve3(
    points.map(([a, b]) => V(a, b, 0)),
    true,
  ).getSpacedPoints(count)
}

export function addMirror(g: T.Group, f: Finish, s: number) {
  const x0 = -0.508,
    y0 = topY(x0),
    z0 = topZ(x0)
  // The pedestal flares down onto the triangular sail at the window base.
  const stem = [
    [-35, -21, 24, 0, 0],
    [-33, -21, 24, 78, 49],
    [-14, -16, 27, 76, 46],
    [13, -11, 29, 69, 43],
    [34, -11, 32, 50, 37],
    [52, -15, 34, 42, 32],
    [83, -12, 37, 37, 26],
    [111, -8, 41, 30, 21],
  ]
  const post = (u: number, v: number) => {
    const [z, x, y, w, h] = stem[Math.round(v * (stem.length - 1))]
    const round = (a: number) => Math.sign(a) * Math.abs(a) ** 0.75
    return V(
      x0 + (x + w * round(Math.cos(2 * PI * u))) * 0.001,
      y0 + (y + h * round(Math.sin(2 * PI * u))) * 0.001,
      s * (z0 + z * 0.001),
    )
  }
  patch(g, 'Mirror pedestal', f.paint, 28, stem.length - 1, post, s < 0)
  trace(
    g,
    'Folding joint',
    f.dark,
    0.0015,
    Array.from({ length: 28 }, (_, i) => post(i / 28, 5 / 7)),
    6,
    true,
  )

  const shape = outline(
    [
      [-103, -24],
      [-101, 10],
      [-87, 34],
      [-57, 52],
      [-14, 60],
      [46, 61],
      [78, 56],
      [97, 41],
      [105, 12],
      [104, -20],
      [94, -41],
      [74, -50],
      [28, -56],
      [-39, -60],
      [-83, -58],
      [-99, -49],
    ],
    48,
  )
  const layer = (name: string, m: T.Material, rings: number[][]) => {
    const mesh = patch(
      g,
      name,
      m,
      48,
      rings.length - 1,
      (u, v) => {
        const p = shape[Math.round(48 * u)]
        const [x, w, h, bias = 0, tilt = 0.16] = rings[Math.round(v * (rings.length - 1))]
        const z = p.x * w + bias
        const y = p.y * h
        const depth = name === 'Convex glass' ? 53 - 0.00043 * (y * y + z * z) : x
        return V(x0 + 0.001 * (depth + tilt * z), y0 + 0.001 * (72 + y), s * (0.882 + z * 0.001))
      },
      s < 0,
    )
    // Weld the normal field at the UV join and the two poles.
    const n = mesh.geometry.attributes.normal
    rings.forEach(([, , height, , tilt = 0.16], i) => {
      const first = 49 * i,
        last = first + 48
      if (height === 0) {
        const axis = V(i ? 1 : -1, 0, -s * tilt).normalize()
        for (let j = first; j <= last; j++) n.setXYZ(j, axis.x, axis.y, axis.z)
      } else {
        const a = V(0, 0, 0)
          .fromBufferAttribute(n, first)
          .add(V(0, 0, 0).fromBufferAttribute(n, last))
          .normalize()
        for (const j of [first, last]) n.setXYZ(j, a.x, a.y, a.z)
      }
    })
  }
  // The nose blends into the casing, flattening just before the rear lip.
  layer('Mirror shell', f.paint, [
    [-78, 0, 0, -18, 0],
    [-76, 0.24, 0.21, -17, 0.015],
    [-71, 0.47, 0.41, -15, 0.053],
    [-61, 0.68, 0.61, -11, 0.079],
    [-48, 0.83, 0.76, -7, 0.099],
    [-32, 0.927, 0.884, -4, 0.118],
    [-14, 0.976, 0.954, -1, 0.136],
    [10, 0.999, 0.99],
    [41, 1, 1],
    [54, 0.997, 0.997],
    [58, 0.984, 0.975],
    [59, 0.964, 0.942],
    [59, 0.95, 0.919],
  ])
  layer('Mirror inner seal', f.seal, [
    [59, 0.95, 0.919],
    [58, 0.922, 0.884],
    [52, 0.909, 0.863],
    [47, 0.887, 0.825],
    [47, 0, 0],
  ])
  const silver = mat(0xa4bdd1, 0.89, 0.122)
  silver.name = 'Mirror silver'
  layer('Convex glass', silver, [
    [48, 0.878, 0.818],
    [49, 0.866, 0.804],
    [51, 0.69, 0.64],
    [52, 0.44, 0.41],
    [52.7, 0.21, 0.19],
    [53, 0, 0],
  ])
}

function onPanel(s: number, x: number, y: number, lift: number) {
  return V(x, y, s * (skin(x, y) + lift * 0.001))
}

export function addHandle(g: T.Group, f: Finish, s: number) {
  const at = (x: number, y: number, h: number) => onPanel(s, 0.373 + x * 0.001, 0.714 + y * 0.001, h)
  const ring = outline(
    [
      [-96, -12],
      [-83, 11],
      [-62, 27],
      [-37, 34],
      [25, 35],
      [74, 34],
      [91, 28],
      [96, 13],
      [94, -8],
      [86, -26],
      [69, -33],
      [24, -34],
      [-56, -34],
      [-85, -32],
      [-96, -24],
    ],
    48,
  )
  const rim = [
    [1.01, 1.04, 1.5],
    [1, 1, 3],
    [0.987, 0.97, 4],
    [0.97, 0.936, 5],
    [0.955, 0.88, 5.2],
    [0.89, 0.736, 5],
    [0.854, 0.65, 4],
  ]
  patch(
    g,
    'Handle surround',
    f.paint,
    48,
    rim.length - 1,
    (u, v) => {
      const p = ring[Math.round(48 * u)],
        [a, b, h] = rim[Math.round(v * (rim.length - 1))]
      return at(p.x * a, p.y * b, h)
    },
    s > 0,
  )
  trace(
    g,
    'Door handle gasket',
    f.seal,
    0.0015,
    ring.slice(0, -1).map((p) => at(p.x, p.y, 3)),
    6,
    true,
    64,
  )
  const inside = outline(
    [
      [-86, -9],
      [-74, 9],
      [-59, 19],
      [-38, 24],
      [38, 25],
      [76, 23],
      [85, 17],
      [85, 2],
      [79, -15],
      [66, -24],
      [28, -26],
      [-56, -26],
      [-81, -24],
    ],
    40,
  )
  patch(
    g,
    'Handle recess',
    f.dark,
    40,
    5,
    (u, v) => {
      const p = inside[Math.round(u * 40)]
      return at(p.x * (1 - v), p.y * (1 - v), 2.8 + 1.2 * (1 - v) ** 6)
    },
    s > 0,
  )
  // Upper pull and lower finger pocket. The leading end sweeps back into the crease.
  const pull = [
    [0, -81, 82, 5],
    [1, -81, 82, 9],
    [3, -80, 82, 11],
    [10, -73, 82, 10.6],
    [17, -63, 81, 9.3],
    [21, -51, 78, 8],
    [23, -37, 70, 6],
  ]
  patch(
    g,
    'Door pull',
    f.paint,
    18,
    pull.length - 1,
    (u, v) => {
      const [y, l, r, h] = pull[Math.round(v * (pull.length - 1))]
      return at(l + (r - l) * u, y, h - (h - 4.3) * (2 * u - 1) ** 16)
    },
    s < 0,
  )
  const floor = [
    [-26, -69, 62, 4.7],
    [-24, -79, 71, 4.7],
    [-21, -81, 77, 4],
    [-16, -82, 78, 3.6],
    [-9, -79, 80, 3.4],
    [-2, -76, 81, 3.1],
  ]
  patch(
    g,
    'Finger pocket',
    f.paint,
    26,
    floor.length - 1,
    (u, v) => {
      const [y, x, r, h] = floor[Math.round(v * (floor.length - 1))]
      const d = u ** 9 + (1 - u) ** 18
      return at(x + (r - x) * u, y, h + (5 - h) * d)
    },
    s < 0,
  )
  patch(
    g,
    'Lock pad',
    f.paint,
    7,
    6,
    (u, v) => at(43 + u * 38 + v * 4, -24 + v * 24, 4 + 2.3 * (1 - (2 * u - 1) ** 4)),
    s < 0,
  )
  const lock = (name: string, m: T.Material, r1: number, r2: number, d1: number, d2: number) => {
    patch(
      g,
      name,
      m,
      24,
      1,
      (u, v) => {
        const t = u * 2 * PI,
          radius = v ? r2 : r1
        return at(63 + radius * Math.cos(t), -12 + radius * Math.sin(t), v ? d2 : d1)
      },
      s < 0,
    )
  }
  lock('Lock seal', f.seal, 10, 8.4, 6.2, 8.5)
  lock('Lock bezel', f.chrome, 8.4, 6.85, 8.5, 9.6)
  lock('Key cylinder', f.chrome, 6.85, 0, 9.6, 9.4)
  patch(g, 'Key slot', f.seal, 1, 1, (u, v) => at(62 + u * 2, -16.8 + 9.6 * v, 10), s < 0)
}

export function addFuelDoor(g: T.Group, f: Finish, s: number) {
  if (s > 0) return
  // The filler is on the driver's side. Follow the crease across the lid.
  const edge = Array.from({ length: 64 }, (_, i) => {
    const t = (i * 2 * PI) / 64
    const soft = (q: number) => Math.sign(q) * Math.abs(q) ** 0.41
    const y = 0.691 + 0.073 * soft(Math.sin(t))
    return onPanel(s, 1.65 + 0.092 * soft(Math.cos(t)) - 0.025 * (y - 0.691), y, 1.05)
  })
  trace(g, 'Fuel lid seam', f.dark, 0.00165, edge, 6, true, 96)
}

export function addBadge(g: T.Group, f: Finish, s: number) {
  const at = (a: number, b: number, d: number) => onPanel(s, 0.653 + s * 0.001 * a, 0.457 + 0.001 * b, d)
  function face(name: string, m: T.Material, rows: number[][]) {
    patch(g, name, m, 44, rows.length - 1, (u, v) => {
      const [w, h, d] = rows[Math.round(v * (rows.length - 1))]
      return at(w * Math.cos(2 * PI * u), h * Math.sin(2 * PI * u), d)
    })
  }
  face('K’s badge mount', f.seal, [
    [46, 15.7, 0],
    [46, 15.7, 2.7],
    [45, 14.7, 3.2],
  ])
  face('K’s chrome rim', f.chrome, [
    [45, 14.7, 3.2],
    [43, 13.6, 4.2],
    [41, 12.6, 4],
  ])
  face('K’s black enamel', f.dark, [
    [41, 12.6, 4],
    [30, 9, 4.15],
    [0, 0, 4.5],
  ])
  // View the lettering from outside on either side.
  const silver = mat(0xe1e3db, 0.66, 0.225)
  silver.name = 'Enamel lettering'
  const paths = [
    [-22, -8, -22, 8, -18, 8, -18, 1, -8, 8, -3, 8, -14, 0.4, -3, -8, -9, -8, -18, -1, -18, -8],
    [-1, 9, 3, 9, 2, 4, -1, 3],
    [
      23, 5, 23, 2, 9, 2, 9, 0, 21, 0, 23, -2, 23, -6, 21, -8, 5, -8, 5, -5, 19, -5, 19, -3, 7, -3, 5,
      -1, 5, 3, 7, 5,
    ],
  ]
  for (const xy of paths) {
    const shape = new T.Shape()
    shape.moveTo(xy[0], xy[1])
    for (let i = 2; i < xy.length; i += 2) shape.lineTo(xy[i], xy[i + 1])
    shape.closePath()
    const geo = new T.ExtrudeGeometry(shape, {
      depth: 1,
      bevelSize: 0.25,
      bevelThickness: 0.25,
      bevelSegments: 1,
    })
    const p = geo.attributes.position
    for (let i = 0; i < p.count; i++) {
      const q = at(p.getX(i) + 0.08 * p.getY(i), p.getY(i), 4.05 + p.getZ(i))
      p.setXYZ(i, q.x, q.y, q.z)
    }
    geo.computeVertexNormals()
    const mesh = new T.Mesh(geo, silver)
    mesh.name = 'K’s script'
    g.add(mesh)
  }
}
