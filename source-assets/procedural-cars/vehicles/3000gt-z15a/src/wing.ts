import * as T from 'three'
import { add, mat, mix, PI, spline, trace, V, type Finish } from './geometry'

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

export function createWing(parent: T.Group, f: Finish) {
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
  return addStopLamp(blade, f)
}

function addStopLamp(parent: T.Object3D, f: Finish) {
  const lamp = mat(0xa8070d, 0.09, 0.23)
  lamp.name = 'Centre brake light'
  lamp.emissive.setHex(0xff1007)
  const strip = (u: number, v: number) => {
    const width = 0.206
    const z = width * u
    const curve = 1 - (z / 0.743) ** 2
    return V(1.935 + 0.124 * curve + v, 1.173 + 0.014 * curve, z)
  }
  function stripShell(name: string, material: T.Material, w: number, h: number, d: number, x: number) {
    const rings = Array.from({ length: 43 }, (_, j) => {
      const a = (j / 42 - 0.5) * PI
      const p = strip(w * Math.sin(a), x)
      const radius = Math.min(1, 0.025 + 5 * Math.cos(a))
      return Array.from({ length: 24 }, (_, k) => {
        const t = (k * PI) / 12
        return V(
          p.x + d * power(Math.cos(t), 0.49) * radius,
          p.y + h * power(Math.sin(t), 0.52) * radius,
          p.z,
        )
      })
    })
    loft(parent, name, material, rings)
  }
  stripShell('CHMSL housing', f.paint, 1.05, 0.0118, 0.015, -0.0135)
  stripShell('Lamp surround', f.seal, 1.013, 0.009, 0.0032, -0.0005)
  stripShell('LED strip', lamp, 1, 0.007, 0.0035, 0.0006)
  const illuminate = (brake: boolean) => {
    lamp.emissiveIntensity = brake ? 3.8 : 0.078
  }
  illuminate(false)
  return illuminate
}
