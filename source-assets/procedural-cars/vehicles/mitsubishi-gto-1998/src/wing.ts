import * as T from 'three'
import { add, mat, mix, PI, spline, trace, V, patch, sweep, tex, smooth, type Finish } from './geometry'

// The outboard ends of the Combat Wing step upward from the hatch in a Z profile.
// Each stanchion flares against the hatch before narrowing into a sloped shelf.
const deck = (z: number) => 0.928 + 0.037 * (1 - (z / 0.71) ** 2)
const power = (t: number, p: number) => Math.sign(t) * Math.abs(t) ** p

function loft(
  parent: T.Object3D,
  name: string,
  material: T.Material,
  rows: T.Vector3[][],
  reverse = false,
) {
  const count = rows[0].length
  const indices: number[] = []
  for (let i = 1; i < rows.length; i++) {
    for (let j = 0; j < count; j++) {
      const a = (i - 1) * count + j,
        b = (i - 1) * count + ((j + 1) % count)
      indices.push(a, b, a + count, b, b + count, a + count)
    }
  }
  if (reverse) indices.reverse()
  const g = new T.BufferGeometry().setFromPoints(rows.flat())
  g.setIndex(indices)
  g.computeVertexNormals()
  return add(parent, name, g, material)
}

function addBracket(parent: T.Group, f: Finish, side: number) {
  const bottom = deck(0.592) + 0.002
  // Chord endpoints, section centre, depth, rotation around the chord and
  // influence of the curved hatch surface on the base of the mounting foot.
  const stations = [
    [1.657, 1.913, bottom, 0.592, 0.061, 0, 1],
    [1.658, 1.913, bottom + 0.003, 0.592, 0.061, 0, 1],
    [1.66, 1.914, bottom + 0.008, 0.594, 0.06, 3, 0.79],
    [1.665, 1.918, bottom + 0.014, 0.603, 0.055, 11, 0.49],
    [1.671, 1.922, 0.966, 0.618, 0.046, 20, 0.14],
    [1.682, 1.929, 0.977, 0.642, 0.032, 38, 0],
    [1.695, 1.939, 0.987, 0.669, 0.021, 57, 0],
    [1.705, 1.949, 0.996, 0.7, 0.016, 70, 0],
    [1.707, 1.956, 1.005, 0.731, 0.014, 73, 0],
    [1.707, 1.957, 1.013, 0.745, 0.014, 66, 0],
    [1.708, 1.956, 1.022, 0.75, 0.014, 27, 0],
    [1.709, 1.955, 1.034, 0.751, 0.012, 0, 0],
  ].map((r, i) => [i, ...r])
  const rings = Array.from({ length: (stations.length - 1) * 4 + 1 }, (_, i) => {
    const [lead, trail, y, z, depth, roll, follow] = Array.from({ length: 7 }, (_, j) =>
      spline(stations, i / 4, j + 1),
    )
    const angle = (roll * PI) / 180
    return Array.from({ length: 60 }, (_, j) => {
      const a = (j * PI) / 30
      const chord = power(Math.cos(a), 0.59)
      const height = power(Math.sin(a), 0.69) * depth
      const width = z + height * Math.cos(angle)
      return V(
        mix(lead, trail, (chord + 1) / 2),
        y - height * Math.sin(angle) + (deck(width) - deck(0.592)) * follow,
        side * width,
      )
    })
  })
  const base = rings[0].map((p) => V(p.x, deck(p.z) - 0.002, p.z))
  loft(parent, 'Spoiler mounting pad', f.seal, [base, rings[0]], side > 0)
  loft(parent, 'Combat wing stanchion', f.paint, rings, side > 0)
}

// The end plates lean in towards the roof at the top. A rounded lip runs around
// each outer edge, and a shallow access cover hides the fasteners for the blade.
function addEndPlate(parent: T.Group, f: Finish, side: number) {
  const contour = new T.CatmullRomCurve3(
    [
      [1.687, 1.005],
      [1.837, 1.01],
      [1.944, 1.009],
      [1.958, 1.013],
      [1.966, 1.025],
      [1.965, 1.061],
      [1.956, 1.217],
      [1.95, 1.233],
      [1.936, 1.24],
      [1.89, 1.24],
      [1.808, 1.232],
      [1.769, 1.224],
      [1.746, 1.209],
      [1.729, 1.186],
      [1.689, 1.108],
      [1.662, 1.044],
      [1.662, 1.023],
      [1.673, 1.009],
    ].map(([x, y]) => V(x, y, 0)),
    true,
  )
    .getSpacedPoints(100)
    .slice(0, -1)
  const envelope = (x: number, y: number) => 0.751 - 0.069 * (y - 1.021) - 0.007 * (x - 1.816)
  const bulge = (x: number, y: number) =>
    0.0144 - 0.006 * ((x - 1.817) / 0.161) ** 2 - 0.0025 * ((y - 1.118) / 0.122) ** 2
  const sections = [
    [0, -1],
    [0.35, -1],
    [0.69, -1],
    [0.89, -1],
    [0.954, -0.98],
    [0.979, -0.83],
    [0.994, -0.58],
    [1, -0.12],
    [1, 0.12],
    [0.994, 0.58],
    [0.979, 0.83],
    [0.954, 0.98],
    [0.89, 1],
    [0.69, 1],
    [0.35, 1],
    [0, 1],
  ].map(([r, d]) =>
    contour.map((p) => {
      const x = mix(1.817, p.x, r),
        y = mix(1.118, p.y, r)
      return V(x, y, side * (envelope(x, y) + d * bulge(x, y)))
    }),
  )
  // Use a triangle fan at each pole to avoid degenerate faces.
  const rows = sections.slice(1, -1)
  const mesh = loft(parent, 'Combat wing end plate', f.paint, rows, side < 0)
  const g = mesh.geometry
  const vertices = [...rows.flat(), sections[0][0], sections[sections.length - 1][0]]
  const indices = Array.from(g.index!.array)
  const back = vertices.length - 2,
    front = back + 1,
    count = contour.length
  for (let i = 0; i < count; i++) {
    const a = i,
      b = (i + 1) % count,
      d = back - count
    if (side > 0) indices.push(back, b, a, front, a + d, b + d)
    else indices.push(back, a, b, front, b + d, a + d)
  }
  g.setAttribute(
    'position',
    new T.Float32BufferAttribute(
      vertices.flatMap((v) => v.toArray()),
      3,
    ),
  )
  g.setIndex(indices)
  g.deleteAttribute('normal')
  g.computeVertexNormals()
  const access = [
    [1.762, 1.144],
    [1.839, 1.143],
    [1.912, 1.145],
    [1.92, 1.148],
    [1.919, 1.2],
    [1.915, 1.207],
    [1.879, 1.206],
    [1.821, 1.2],
    [1.784, 1.193],
    [1.767, 1.184],
    [1.751, 1.154],
  ].map(([x, y]) => V(x, y, side * (envelope(x, y) + bulge(x, y) + 0.0002)))
  trace(parent, 'Blade fastener cover', f.dark, 0.00086, access, 6, true, 82)
}

export function createWing(parent: T.Group, f: Finish, late = false) {
  if (!late) return hoopWing(parent, f)
  for (const side of [-1, 1]) {
    addBracket(parent, f, side)
    addEndPlate(parent, f, side)
  }
  // Cambered blade with a blunt nose and a thinner rolled trailing edge.
  const section = (s: number) => {
    const lead = 1.761 + 0.103 * (1 - s * s)
    const trail = 1.935 + 0.124 * (1 - s * s)
    const rise = 0.014 * (1 - s * s)
    return Array.from({ length: 56 }, (_, i) => {
      const a = (i * PI) / 28
      const u = (1 - Math.cos(a)) / 2
      const thickness = 0.015 * Math.sin(a) * (1 + 0.46 * Math.cos(a))
      const curve = 0.004 * Math.sin(u * PI)
      return V(mix(lead, trail, u), 1.158 + rise + 0.025 * u + thickness - curve, 0.743 * s)
    })
  }
  const blade = loft(
    parent,
    'Combat wing blade',
    f.paint,
    Array.from({ length: 59 }, (_, i) => section((i - 29) / 29)),
  )
  for (const side of [1, -1]) {
    const from = section(0.971 * side),
      to = section(0.994 * side)
    loft(
      blade,
      'Blade seat',
      f.seal,
      [
        from.map((p) => V(p.x, 1.171 + (p.y - 1.171) * 1.015, p.z)),
        to.map((p) => V(p.x, 1.171 + (p.y - 1.171) * 1.186, p.z)),
      ],
      side < 0,
    )
  }

  // On the final revision the high mounted lamp is inside the liftback.
  return (_brake: boolean) => {}
}

// The earlier wing is a single curved casting between two fairings that stay
// outside the hatch shut line. Each transverse section rolls from upright
// through the shoulder and becomes an airfoil across the centre of the car.
function hoopWing(parent: T.Group, f: Finish) {
  // Forward and aft edges, height, offset, section radius, roll, foot blend.
  const rails = [
    [1.604, 1.953, deck(0.628) + 0.002, 0.628, 0.032, 0, 1],
    [1.604, 1.953, deck(0.628) + 0.006, 0.628, 0.032, 0, 1],
    [1.607, 1.952, 0.952, 0.629, 0.029, 1, 0.33],
    [1.62, 1.946, 0.983, 0.627, 0.027, 4, 0.0],
    [1.641, 1.94, 1.019, 0.621, 0.025, 10, 0],
    [1.663, 1.929, 1.047, 0.61, 0.024, 20, 0],
    [1.683, 1.925, 1.071, 0.594, 0.0225, 35, 0],
    [1.702, 1.927, 1.088, 0.57, 0.021, 54, 0],
    [1.727, 1.932, 1.101, 0.535, 0.02, 69, 0],
    [1.75, 1.944, 1.113, 0.485, 0.0196, 78, 0],
    [1.776, 1.965, 1.126, 0.405, 0.019, 83, 0],
    [1.796, 1.99, 1.136, 0.312, 0.0185, 86, 0],
    [1.815, 2.01, 1.141, 0.212, 0.0185, 88, 0],
    [1.826, 2.022, 1.145, 0.109, 0.0185, 89, 0],
    [1.83, 2.026, 1.146, 0, 0.0185, 90, 0],
    [1.826, 2.022, 1.145, -0.109, 0.0185, 91, 0],
  ].map((row, i) => [i, ...row])
  function ring(t: number, sign: number) {
    const [x0, x1, y, z, r, deg, fit] = Array.from({ length: 7 }, (_, i) => spline(rails, t, i + 1))
    const angle = (PI * deg) / 180
    const blade = smooth(3, 10, t)
    return Array.from({ length: 76 }, (_, j) => {
      const a = (2 * PI * j) / 76
      const d = power(Math.cos(a), 0.62 - 0.22 * blade)
      const u = 0.5 + 0.5 * d
      const offset = r * power(Math.sin(a), 0.72 - 0.27 * blade) * (1 - 0.22 * blade * d)
      const b = z + offset * Math.cos(angle)
      const camber = blade * (0.013 * d + 0.001 * Math.cos(2 * a))
      return V(
        mix(x0, x1, u),
        y + offset * Math.sin(angle) + camber + (deck(b) - deck(0.628)) * fit,
        sign * b,
      )
    })
  }
  const n = 14 * 6
  const rings = Array.from({ length: 2 * n + 1 }, (_, i) =>
    ring((n - Math.abs(i - n)) / 6, i < n ? 1 : -1),
  )
  loft(parent, 'GTO hoop wing', f.paint, rings, true)
  for (const sign of [1, -1]) {
    const rim = ring(0, sign)
    const pad = rim.map((p) => V(p.x, deck(p.z) - 0.003, p.z))
    loft(parent, 'Hoop wing foot', f.seal, [pad, rim], sign > 0)
    fairing(parent, f, sign)
  }
  return highBrake(parent, f)
}

// Outboard extensions run down the rear shoulder, following the painted
// surface at their base and the top of the hoop at their high point.
function fairing(parent: T.Group, f: Finish, sign: number) {
  const stations = [
    [1.303, 0.715, 0.7154, 0.9299],
    [1.327, 0.703, 0.734, 0.933],
    [1.397, 0.691, 0.751, 0.942],
    [1.521, 0.676, 0.771, 0.975],
    [1.64, 0.653, 0.776, 1.019],
    [1.717, 0.641, 0.772, 1.052],
    [1.781, 0.636, 0.767, 1.071],
    [1.836, 0.642, 0.757, 1.072],
    [1.893, 0.649, 0.74, 1.039],
    [1.925, 0.655, 0.715, 1.003],
    [1.946, 0.66, 0.688, 0.971],
    [1.958, 0.665, 0.666, 0.938],
  ]
  const point = (t: number, j: number) => {
    const x = mix(1.303, 1.958, t),
      z0 = spline(stations, x),
      z1 = spline(stations, x, 2)
    const cap = spline(stations, x, 3)
    const y0 = (z: number) => deck(z) - 0.007 * smooth(0.72, 0.77, z)
    const shape = [
      [0, 0],
      [0, 0.33],
      [0.012, 0.72],
      [0.045, 0.92],
      [0.123, 0.994],
      [0.22, 1],
      [0.367, 0.95],
      [0.58, 0.774],
      [0.8, 0.511],
      [0.95, 0.217],
      [0.998, 0.072],
      [1, 0.017],
      [0.98, 0],
      [0.8, -0.03],
      [0.3, -0.04],
      [0.03, -0.02],
    ].map((r, i) => [i, ...r])
    const u = spline(shape, j),
      v = spline(shape, j, 2)
    const z =
      mix(z0, z1, u) - 0.026 * smooth(0.25, 0.91, v) * smooth(1.558, 1.743, x) * smooth(1.943, 1.858, x)
    return V(x, mix(y0(z), cap, v), z * sign)
  }
  const rows = Array.from({ length: 49 }, (_, i) =>
    Array.from({ length: 60 }, (_, j) => point(i / 48, j / 4)),
  )
  loft(parent, 'Quarter fairing', f.paint, rows, sign < 0)
  sweep(parent, 'Fairing edge', f.seal, 0.00175, (t) => point(t, 11))
  sweep(parent, 'Spoiler panel gap', f.dark, 0.0018, (t) => point(0.43 + 0.557 * t, 4.19))
}

function highBrake(parent: T.Group, f: Finish) {
  const lens = mat(0xa30812, 0.129, 0.29)
  lens.name = 'Hoop LED stop strip'
  lens.emissive.setHex(0xff100a)
  lens.map = lens.emissiveMap = tex(1024, 64, (c) => {
    c.fillStyle = '#642221'
    c.fillRect(0, 0, 1024, 64)
    for (let i = 0; i < 40; i++) {
      const x = ((i + 0.5) * 1024) / 40
      const grad = c.createRadialGradient(x, 32, 1, x, 32, 14)
      grad.addColorStop(0, 'white')
      grad.addColorStop(0.71, '#ff9182')
      grad.addColorStop(1, '#932222')
      c.fillStyle = grad
      c.fillRect(x - 12, 9, 24, 46)
    }
  })
  const line = (z: number, y: number, d: number) =>
    V(2.026 - 0.359 * z * z + d, 1.158 - 0.11 * z * z + y, z)
  for (const [label, mtl, rx, ry, depth] of [
    ['High stop lamp moulding', f.paint, 0.207, 0.015, 0.0033],
    ['Lamp seal', f.dark, 0.203, 0.0125, 0.004],
    ['Brake lamp lens', lens, 0.201, 0.0097, 0.005],
  ] as const) {
    patch(parent, label, mtl, 72, 12, (u, v) => {
      const z = (0.5 - u) * 2 * rx
      const b = 2 * v - 1
      const round = 1 - 0.39 * (2 * u - 1) ** 64
      return line(z, ry * b * round, depth - 0.0024 * b * b)
    })
  }
  for (const side of [1, -1]) {
    const p = line(side * 0.191, -0.0003, 0.0051)
    add(
      parent,
      'Lamp retaining screw',
      new T.CylinderGeometry(0.0024, 0.0024, 0.0017, 12).rotateZ(PI / 2),
      f.seal,
      p.x,
      p.y,
      p.z,
    )
  }
  const illuminate = (brake: boolean) => {
    lens.emissiveIntensity = brake ? 4 : 0.089
  }
  illuminate(false)
  return illuminate
}
