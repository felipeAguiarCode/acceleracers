import * as THREE from 'three'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'

type Profile = [radius: number, z: number][]
type Section = [radius: number, offset: number, halfWidth: number, top: number, thickness: number]

const { cos, sin, PI } = Math
const TAU = 2 * PI

// Each batch is one indexed mesh, including repeated little details such as lug
// sockets, rolled beads, raised sidewall marks and tread sipes. Dimensions are in metres.
class Batch {
  private readonly vertices: number[] = []
  private readonly triangles: number[] = []

  private point(x: number, y: number, z: number) {
    this.vertices.push(x, y, z)
    return this.vertices.length / 3 - 1
  }

  private stitch(start: number, size: number, closed = true) {
    for (let j = 0; j < size - (closed ? 0 : 1); j++) {
      const a = start + j,
        b = start + ((j + 1) % size)
      this.triangles.push(a, a + size, b, b, a + size, b + size)
    }
  }

  lathe(profile: Profile, count = 80, x = 0, y = 0, start = 0, span = TAU) {
    const closed = span === TAU
    const n = count + (closed ? 0 : 1)
    for (let i = 0; i < profile.length; i++) {
      const [r, z] = profile[i]
      for (let j = 0; j < n; j++) {
        const a = start + (span * j) / count
        this.point(x + r * cos(a), y + r * sin(a), z)
      }
      if (i > 0) this.stitch(this.vertices.length / 3 - n * 2, n, closed)
    }
  }

  disc(x: number, y: number, z: number, radius: number, count = 12) {
    const center = this.point(x, y, z)
    for (let i = 0; i < count; i++) {
      const angle = (TAU * i) / count
      this.point(x + radius * cos(angle), y + radius * sin(angle), z)
      this.triangles.push(center, center + 1 + i, center + 1 + ((i + 1) % count))
    }
  }

  // Sweep a chamfered section along a polar spoke. Two vertices on each edge
  // let the wide face pick up a different highlight than the recessed flank.
  blade(angle: number, sections: Section[], bevel = 0.0017) {
    const c = cos(angle),
      s = sin(angle)
    const first = this.vertices.length / 3
    sections.forEach(([r, offset, half, top, thickness], i) => {
      const b = Math.min(bevel, half * 0.42, thickness * 0.36)
      const floor = top - thickness
      const pair = (u: number, z: number) =>
        this.point(r * c - (offset + u) * s, r * s + (offset + u) * c, z)
      pair(-half + b, floor)
      pair(-half, floor + b)
      pair(-half, top - b)
      pair(-half + b * 0.25, top - b * 0.25)
      pair(-half + b, top)
      pair(half - b, top)
      pair(half - b * 0.25, top - b * 0.25)
      pair(half, top - b)
      pair(half, floor + b)
      pair(half - b, floor)
      if (i) this.stitch(first + (i - 1) * 10, 10)
    })
    const end = first + (sections.length - 1) * 10
    for (let k = 1; k < 9; k++) {
      this.triangles.push(first, first + k, first + k + 1, end, end + k + 1, end + k)
    }
  }

  // Cast from the five rounded openings, working out from the wall of each
  // window. The rolled shoulders meet along each spoke's centreline.
  window(angle: number, side: number, face: number, lip: number) {
    const opening = [
      [96, 0],
      [96.5, 7],
      [98.3, 14],
      [101.3, 21],
      [105.6, 27.5],
      [111.4, 34],
      [118, 40],
      [126.5, 45.4],
      [135.2, 50.4],
      [144, 55],
      [152, 58.9],
      [158, 61.2],
      [163, 62.2],
      [167, 62.1],
      [170.3, 61.1],
      [173.2, 59.2],
      [175.5, 56.4],
      [177.1, 53.1],
    ]
    const outer = lip - 0.016,
      inner = 0.079
    const end = Math.atan2(53.1, 177.1)
    for (let j = 1; j <= 8; j++) {
      const a = end * (1 - j / 8)
      opening.push([185 * cos(a), 185 * sin(a)])
    }
    const n = opening.length
    // Normal offset, setback, blend into the unbroken convex face.
    const rows = [
      [3, -43, 0],
      [0.5, -30, 0],
      [0, -21, 0],
      [0.45, -15, 0],
      [1.9, -10, 0],
      [4.5, -5.9, 0],
      [7.8, -2.85, 0],
      [11, -1.27, 0],
      [13.5, -0.47, 0],
      [14.8, -0.22, 0],
      [14.8, -0.07, 0.12],
      [14.8, 0, 0.26],
      [14.8, 0, 0.49],
      [14.8, 0, 0.72],
      [14.8, 0, 0.9],
      [14.8, 0, 1],
    ]
    const start = this.vertices.length / 3
    rows.forEach(([delta, depth, blend], i) => {
      for (let m = 0; m < n; m++) {
        const j = side > 0 ? n - 1 - m : m
        const [x, y] = opening[j]
        const [x0, y0] = opening[Math.max(0, j - 1)]
        const [x1, y1] = opening[Math.min(n - 1, j + 1)]
        const a = j === 0 ? PI / 2 : j === n - 1 ? -PI / 2 : Math.atan2(y1 - y0, x1 - x0)
        const r = inner + (outer - inner) * Math.max(0, Math.min(1, (j - 5) / 10))
        const theta = (PI / 5) * Math.min(j / 5, 1, (n - 1 - j) / (n - 1 - 15))
        const u = (x - delta * sin(a)) * 0.001 * (1 - blend) + r * cos(theta) * blend
        const v = side * ((y + delta * cos(a)) * 0.001 * (1 - blend) + r * sin(theta) * blend)
        const t = (Math.hypot(u, v) - inner) / (outer - inner)
        const z = face + depth * 0.001 - 0.004 * t - 0.011 * t * t
        this.point(cos(angle) * u - sin(angle) * v, sin(angle) * u + cos(angle) * v, z)
      }
      if (i) this.stitch(start + (i - 1) * n, n, false)
    })
  }
  // Rolled edge of one of the three overlapping Toyota ellipses.
  oval(rx: number, ry: number, x: number, y: number, z: number, width: number) {
    const n = 36
    for (const [w, h] of [
      [-1, -0.0007],
      [-0.72, 0.0002],
      [0, 0.00065],
      [0.72, 0.0002],
      [1, -0.0007],
    ]) {
      for (let j = 0; j < n; j++) {
        const a = (TAU * j) / n
        this.point(x + (rx + w * width) * cos(a), y + (ry + w * width) * sin(a), z + h)
      }
      if (w !== -1) this.stitch(this.vertices.length / 3 - 2 * n, n)
    }
  }

  // Narrow sweeping tread cuts sit flush with the curved shoulder.
  sipe(angle: number, path: [number, number, number][], width: number) {
    for (let i = 0; i < path.length; i++) {
      const [r, z, bend] = path[i]
      for (const edge of [-1, 1]) {
        const a = angle + bend + edge * width
        this.point(r * cos(a), r * sin(a), z)
      }
      if (i) this.stitch(this.vertices.length / 3 - 4, 2, false)
    }
  }

  // A flat casting with genuine recesses, shared by the centre and its insignia.
  plate(outline: THREE.Vector2[], z: number, holes: THREE.Vector2[][] = []) {
    const triangles = THREE.ShapeUtils.triangulateShape(outline, holes)
    const offset = this.vertices.length / 3
    for (const v of [...outline, ...holes.flat()]) this.point(v.x, v.y, z)
    for (const [a, b, c] of triangles) this.triangles.push(offset + a, offset + b, offset + c)
  }
  geometry() {
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.vertices, 3))
    geometry.setIndex(this.triangles)
    geometry.computeVertexNormals()
    return geometry
  }
}

function material(name: string, color: number, metalness: number, roughness: number) {
  const m = new THREE.MeshStandardMaterial({ color, metalness, roughness })
  m.name = name
  return m
}

function createFinishes() {
  return {
    rims: material('Supra • silver alloy', 0xd5d7db, 0.609, 0.326),
    calipers: material('Supra • dark calipers', 0x303133, 0.41, 0.41),
    tire: material('Rubber', 0x171719, 0.018, 0.71),
    molded: material('Raised tyre markings', 0x2f3031, 0.05, 0.52),
    dark: material('Recesses', 0x08090b, 0.06, 0.8),
    hub: material('Steel flange', 0x313438, 0.52, 0.39),
    rotor: material('Vented rotor', 0x505054, 0.51, 0.51),
    enamel: material('Supra • brake script', 0xf4f3ee, 0.13, 0.367),
    silver: material('Polished aluminium', 0xf3f3ee, 0.761, 0.205),
  }
}

type Finishes = ReturnType<typeof createFinishes>
type Batches = Record<keyof Finishes, Batch>
function batches(): Batches {
  return {
    rims: new Batch(),
    tire: new Batch(),
    molded: new Batch(),
    dark: new Batch(),
    rotor: new Batch(),
    hub: new Batch(),
    enamel: new Batch(),
    silver: new Batch(),
    calipers: new Batch(),
  }
}

// The radial shoulder flows into a narrow bead at the polished lip.
function addTire(b: Batches, radius: number, half: number, lip: number, size: string) {
  const outside: Profile = [
    [lip - 0.011, half - 0.025],
    [lip - 0.003, half - 0.019],
    [lip + 0.001, half - 0.017],
    [lip + 0.008, half - 0.016],
    [lip + 0.017, half - 0.014],
    [lip + 0.023, half - 0.012],
    [lip + 0.024, half - 0.008],
    [radius - 0.063, half - 0.004],
    [radius - 0.061, half - 0.001],
    [radius - 0.057, half],
    [radius - 0.051, half - 0.00045],
    [radius - 0.042, half - 0.0015],
    [radius - 0.032, half - 0.0032],
    [radius - 0.023, half - 0.006],
    [radius - 0.014, half - 0.01],
    [radius - 0.007, half - 0.016],
    [radius - 0.002, half - 0.024],
    [radius, half - 0.034],
  ]
  const tread: Profile = []
  for (const fraction of [0.54, 0.18, -0.18, -0.54]) {
    const z = half * fraction
    tread.push(
      [radius, z + 0.005],
      [radius - 0.001, z + 0.004],
      [radius - 0.006, z + 0.003],
      [radius - 0.006, z - 0.003],
      [radius - 0.001, z - 0.004],
      [radius, z - 0.005],
    )
    b.dark.lathe(
      [
        [radius - 0.003, z + 0.0036],
        [radius - 0.003, z - 0.0036],
      ],
      84,
    )
  }
  const inside: Profile = [...outside].reverse().map(([r, z]) => [r, -z])
  // The inner sidewall is largely hidden inside the wells.
  const inner = inside.filter((_, i) => i % 2 === 0 || i === inside.length - 1)
  b.tire.lathe([...outside, ...tread, ...inner], 80)

  for (let i = 0; i < 66; i++) {
    const a = (i * TAU) / 66 + 0.005 * sin(2.01 * i)
    const cut: [number, number, number][] = [
      [radius + 0.00025, half * 0.589, 0.044],
      [radius + 0.00025, half - 0.034, 0.019],
      [radius - 0.00175, half - 0.024, 0.009],
      [radius - 0.00675, half - 0.016, 0],
      [radius - 0.01375, half - 0.01, -0.002],
      [radius - 0.02275, half - 0.006, -0.003],
    ]
    b.dark.sipe(a, cut.slice().reverse(), 0.0054)
    b.dark.sipe(
      a + 0.034,
      cut.map(([r, z, t]) => [r, -z, t]),
      0.0054,
    )
  }
  for (const [r, z] of [
    [radius - 0.038, half - 0.00212],
    [lip + 0.021, half - 0.0126],
    [lip + 0.024, half - 0.009],
  ]) {
    b.molded.lathe([
      [r - 0.0012, z - 0.00065],
      [r, z + 0.0009],
      [r + 0.0012, z + 0.00045],
    ])
  }
  for (let i = 0; i < 24; i++) {
    const a = (i * TAU) / 24
    b.molded.lathe(
      [
        [lip + 0.019, half - 0.01275],
        [lip + 0.024, half - 0.0084],
        [radius - 0.063, half - 0.0036],
      ],
      2,
      0,
      0,
      a,
      0.0035,
    )
    b.molded.lathe(
      [
        [radius - 0.038, half - 0.00195],
        [radius - 0.032, half - 0.003],
      ],
      2,
      0,
      0,
      a + 0.02,
      0.006,
    )
  }

  // Low-contrast embossed letters follow arcs. They export without fonts or bitmaps.

  const alphabet: Record<string, number[][]> = {
    '0': [[0, 0.7, 0, 4.3, 0.7, 5, 2.5, 5, 3.2, 4.3, 3.2, 0.7, 2.5, 0, 0.7, 0, 0, 0.7]],
    '1': [[0.7, 4, 1.8, 5, 1.8, 0]],
    '4': [[2.45, 0, 2.45, 5, 0, 1.66, 3.35, 1.66]],
    '3': [
      [
        0, 0.5, 0.7, 0, 2.5, 0, 3.2, 0.7, 3.2, 1.8, 2.52, 2.5, 0.98, 2.5, 2.52, 2.5, 3.2, 3.2, 3.2, 4.3,
        2.5, 5, 0.7, 5, 0, 4.5,
      ],
    ],
    '7': [[0, 5, 3.2, 5, 0.68, 0]],
    '2': [[0, 4.3, 0.8, 5, 2.6, 5, 3.2, 4.3, 3.2, 3.5, 0, 0, 3.3, 0]],
    '5': [[3.2, 5, 0.2, 5, 0.1, 2.8, 2.6, 2.8, 3.2, 2.1, 3.2, 0.7, 2.5, 0, 0.8, 0, 0, 0.5]],
    '/': [[0, 0, 3, 5]],
    Z: [[0, 5, 3.3, 5, 0, 0, 3.3, 0]],
    R: [
      [0, 0, 0, 5, 2.5, 5, 3.2, 4.3, 3.2, 3.1, 2.5, 2.5, 0, 2.5],
      [1.2, 2.5, 3.3, 0],
    ],
    A: [
      [0, 0, 1.3, 5, 2.1, 5, 3.4, 0],
      [0.6, 1.7, 2.8, 1.7],
    ],
    D: [[0, 0, 0, 5, 2.2, 5, 3.1, 4, 3.1, 1, 2.2, 0, 0, 0]],
    H: [
      [0, 0, 0, 5],
      [0, 2.5, 3, 2.5],
      [3, 0, 3, 5],
    ],
    K: [
      [0, 0, 0, 5],
      [0, 2.3, 3, 5],
      [1.1, 3.1, 3.1, 0],
    ],
    M: [[0, 0, 0, 5, 1.7, 2, 3.4, 5, 3.4, 0]],
    N: [[0, 0, 0, 5, 3, 0, 3, 5]],
    O: [[0, 0.8, 0, 4.2, 0.8, 5, 2.3, 5, 3.1, 4.2, 3.1, 0.8, 2.3, 0, 0.8, 0, 0, 0.8]],
    V: [[0, 5, 1.6, 0, 3.1, 5]],
    Y: [
      [0, 5, 1.6, 2.6, 3.1, 5],
      [1.6, 2.6, 1.6, 0],
    ],
  }
  const emboss = (text: string, centre: number, scale = 1) => {
    const point = (i: number, j: number) => {
      const a = centre - (i - (text.length * 5 - 2) * 0.5) * 0.0121 * scale
      const r = radius - 0.052 + (j - 2.5) * 0.00298 * scale
      return [r * cos(a), r * sin(a)]
    }
    for (let idx = 0; idx < text.length; idx++) {
      for (const line of alphabet[text[idx]]) {
        for (let k = 2; k < line.length; k += 2) {
          const [x, y] = point(idx * 5 + line[k - 2], line[k - 1])
          const [u, v] = point(idx * 5 + line[k], line[k + 1])
          const a = Math.atan2(v - y, u - x)
          const d = x * cos(a) + y * sin(a),
            e = y * cos(a) - x * sin(a)
          b.molded.blade(
            a,
            [
              [d - 0.0005, e, 0.00107 * scale, half + 0.0005, 0.0015],
              [d + Math.hypot(u - x, v - y) + 0.0005, e, 0.00107 * scale, half + 0.0005, 0.0015],
            ],
            0.00022,
          )
        }
      }
    }
  }
  emboss('YOKOHAMA', 1.34)
  emboss('ADVAN', 1.34 + PI)
  emboss(size, -0.18, 0.71)
}

function addAlloy(b: Batches, half: number, lip: number, rear: boolean) {
  const edge = half - 0.011
  const face = half - (rear ? 0.006 : 0.004)
  const angle = PI / 2 + (rear ? -0.22 : 0.132)
  b.hub.lathe([
    [lip, -edge],
    [0.208, -edge],
    [0.196, -edge + 0.009],
    [0.19, face - 0.07],
    [0.186, face - 0.045],
    [0.192, face - 0.031],
    [0.21, edge - 0.015],
    [lip, -edge],
  ])
  // Beaded outer flange, and a thin machined edge.
  b.rims.lathe(
    [
      [lip - 0.016, face - 0.015],
      [lip - 0.014, face - 0.0153],
      [lip - 0.012, face - 0.0154],
      [lip - 0.009, edge - 0.006],
      [lip - 0.008, edge - 0.002],
      [lip - 0.006, edge],
      [lip - 0.002, edge],
      [lip - 0.001, edge - 0.0003],
      [lip, edge - 0.002],
      [lip, edge - 0.012],
      [lip - 0.006, edge - 0.018],
    ],
    100,
    0,
    0,
    angle,
  )
  b.silver.lathe(
    [
      [lip - 0.0035, edge + 0.0002],
      [lip - 0.002, edge + 0.00018],
      [lip - 0.0009, edge - 0.00013],
      [lip, edge - 0.0018],
    ],
    100,
  )
  // Smooth centre cover with a narrow parting line. The lug nuts sit underneath it.
  b.rims.lathe([
    [0.0001, face + 0.0025],
    [0.029, face + 0.0025],
    [0.051, face + 0.0019],
    [0.071, face + 0.0006],
    [0.075, face + 0.0002],
    [0.076, face - 0.0004],
    [0.0765, face - 0.0015],
    [0.0765, face - 0.006],
  ])
  b.hub.lathe([
    [0.073, face - 0.005],
    [0.0785, face - 0.005],
    [0.0785, face - 0.04],
    [0.07, face - 0.052],
    [0.0001, face - 0.052],
  ])
  b.rims.lathe(
    [
      [0.0776, face - 0.005],
      [0.0776, face - 0.0016],
      [0.0779, face - 0.0006],
      [0.0784, face - 0.0001],
      [0.079, face],
    ],
    50,
    0,
    0,
    angle,
  )
  b.silver.oval(0.0207, 0.0143, 0, 0, face + 0.0031, 0.00145)
  b.silver.oval(0.0137, 0.0062, 0, 0.0072, face + 0.00332, 0.00133)
  b.silver.oval(0.0053, 0.0127, 0, 0, face + 0.00354, 0.00125)
  for (let i = 0; i < 5; i++) {
    const windowAt = angle + PI / 5 + (TAU * i) / 5
    for (const side of [-1, 1]) b.rims.window(windowAt, side, face, lip)
  }
  const valve = angle + PI / 5 + (2 * TAU) / 5
  const x = 0.19 * cos(valve),
    y = 0.19 * sin(valve)
  b.dark.lathe(
    [
      [0.003, face - 0.001],
      [0.004, face - 0.002],
      [0.004, face - 0.012],
      [0.006, face - 0.014],
      [0.006, face - 0.031],
    ],
    16,
    x,
    y,
  )
  b.hub.disc(x, y, face - 0.0009, 0.003, 16)
}

// White script cast into the outboard face of each fixed caliper.
function addBrakeMark(b: Batches, x: number, z: number) {
  const path = (points: number[][]) => {
    const p = points.map(([u, v]) => new THREE.Vector2(x - (v - 6) * 0.00125, (u - 33) * 0.00125))
    b.enamel.plate(p, z)
  }
  path([
    [36, 13],
    [31, 13.5],
    [24, 13],
    [16, 11.5],
    [12, 10],
    [13, 9.5],
    [22, 9],
    [26, 8],
    [26, 6.5],
    [22, 4.5],
    [14, 2],
    [4, 0],
    [0, 0.5],
    [0, 1.7],
    [8, 2.4],
    [17, 5],
    [21.5, 7],
    [10, 7.6],
    [8, 8.5],
    [8, 10],
    [12, 12],
    [23, 15],
    [33, 15.5],
    [38, 15],
    [39, 14],
    [36, 11.4],
    [33, 11],
  ])
  path([
    [28, 9],
    [31, 9],
    [26.5, 4],
    [31, 5.5],
    [34.5, 9],
    [37.5, 9],
    [29.5, 1.2],
    [26.6, 1.2],
    [28.5, 3.2],
    [23, 1.5],
    [22.7, 3.2],
  ])
  path([
    [39, 9],
    [42, 9],
    [40.5, 7.5],
    [45, 9.3],
    [48, 9],
    [47.2, 7],
    [44, 4],
    [40, 2],
    [36, 1.6],
    [38, 3.6],
    [42, 5],
    [44.5, 7.3],
    [40, 6],
    [35, 2.5],
    [29, -4],
    [25.5, -4],
  ])
  path([
    [49.5, 9],
    [52.5, 9],
    [51, 7.4],
    [55, 9.2],
    [58, 9],
    [55.7, 6.7],
    [53, 6.7],
    [48.5, 5],
    [44.5, 1.3],
    [41.4, 1.3],
  ])
  path([
    [66, 9],
    [61, 8.8],
    [55, 7],
    [50, 3.5],
    [49, 1.6],
    [52, 1],
    [58, 3],
    [57, 1.1],
    [60, 1.1],
    [67, 7.5],
    [64, 7.5],
    [60, 5],
    [54, 3],
    [56, 5],
    [61, 7],
    [64.5, 7.6],
  ])
}
function addBrakes(b: Batches, fixed: Batches, half: number, rear: boolean) {
  const z = half - 0.092
  const r = rear ? 0.162 : 0.1615
  b.rotor.lathe(
    [
      [0.074, z - 0.025],
      [0.076, z - 0.002],
      [0.078, z],
      [r - 0.001, z],
      [r, z - 0.0015],
      [r, z - 0.009],
      [r - 0.012, z - 0.01],
      [r - 0.012, z - 0.019],
      [r, z - 0.02],
      [r, z - 0.025],
      [r - 0.002, z - 0.028],
      [0.075, z - 0.028],
    ],
    72,
  )
  b.hub.lathe(
    [
      [0.0001, z + 0.039],
      [0.069, z + 0.039],
      [0.077, z + 0.014],
      [0.078, z + 0.007],
      [0.084, z + 0.003],
      [0.091, z + 0.001],
      [0.092, z - 0.012],
    ],
    64,
  )
  for (let i = 0; i < 4; i++) {
    const rad = 0.101 + i * (rear ? 0.013 : 0.017)
    b.hub.lathe(
      [
        [rad, z + 0.00016],
        [rad + 0.0006, z + 0.00016],
      ],
      72,
    )
  }
  // The cooling vanes are visible along the edge of the rotor.
  for (let i = 0; i < 32; i++) {
    b.hub.lathe(
      [
        [r - 0.013, z - 0.009],
        [r - 0.002, z - 0.009],
        [r - 0.002, z - 0.021],
        [r - 0.013, z - 0.021],
      ],
      1,
      0,
      0,
      (i * TAU) / 32,
      0.032,
    )
  }
  // Opposed-piston caliper, attached to the knuckle rather than the wheel.
  const c = fixed.calipers
  const face = z + 0.032
  const path: Section[] = []
  for (const [k, w, d] of [
    [-1, 0.007, 0.016],
    [-0.86, 0.016, 0.006],
    [-0.7, 0.022, 0.002],
    [-0.49, 0.024, 0],
    [0, 0.024, 0],
    [0.49, 0.024, 0],
    [0.7, 0.022, 0.002],
    [0.86, 0.016, 0.006],
    [1, 0.007, 0.016],
  ]) {
    const y = (rear ? 0.074 : 0.089) * k
    path.push([y, -Math.sqrt((r - 0.014) ** 2 - y * y), w, face - d, 0.075])
  }
  c.blade(PI / 2, path, 0.006)
  const mark = r - 0.018
  c.blade(
    PI / 2,
    [
      [-0.051, -mark, 0.006, face, 0.008],
      [-0.043, -mark, 0.013, face + 0.006, 0.012],
      [0.043, -mark, 0.013, face + 0.006, 0.012],
      [0.051, -mark, 0.006, face, 0.008],
    ],
    0.002,
  )
  addBrakeMark(fixed, mark, face + 0.0064)
  for (const side of [-1, 1]) {
    c.lathe(
      [
        [0.0001, face + 0.004],
        [0.018, face + 0.004],
        [0.02, face + 0.002],
        [0.021, face - 0.005],
      ],
      24,
      r - 0.018,
      side * 0.027,
    )
    fixed.silver.disc(r - 0.022, 0.055 * side, face, 0.0035, 6)
  }
}
function parts(b: Batches, finishes: Finishes) {
  return (Object.keys(b) as (keyof Finishes)[]).flatMap((key) => {
    const geometry = b[key].geometry()
    if (!geometry.attributes.position.count) return []
    const g = key === 'rims' ? mergeVertices(geometry.deleteAttribute('normal'), 1e-6) : geometry
    if (g !== geometry) {
      g.computeVertexNormals()
      geometry.dispose()
    }
    const mesh = new THREE.Mesh(g, finishes[key])
    mesh.name = key
    return [mesh]
  })
}

export function createWheels(parent: THREE.Group) {
  const finishes = createFinishes()
  const front: THREE.Group[] = [],
    spin: THREE.Group[] = []
  for (const rear of [false, true]) {
    const radius = rear ? 0.318 : 0.322,
      half = rear ? 0.1275 : 0.1175
    const lip = 0.224
    const x = rear ? 1.275 : -1.275
    const z = rear ? 0.7625 : 0.76
    const moving = batches(),
      fixed = batches()
    addTire(moving, radius - 0.00025, half - 0.00025, lip, rear ? '255/40ZR17' : '235/45ZR17')
    addAlloy(moving, half, lip, rear)
    addBrakes(moving, fixed, half, rear)
    const rotatingParts = parts(moving, finishes)
    const stationaryParts = parts(fixed, finishes)
    for (const side of [1, -1]) {
      const pivot = new THREE.Group(),
        rotating = new THREE.Group()
      const name = (rear ? 'R' : 'F') + (side > 0 ? 'L' : 'R')
      pivot.name = 'Hub_' + name
      rotating.name = 'Wheel_' + name
      pivot.position.set(x, radius, side * z)
      parent.add(pivot)
      pivot.add(rotating)
      for (const template of rotatingParts) {
        const mesh = template.clone()
        if (side < 0) mesh.rotateY(PI)
        rotating.add(mesh)
      }
      for (const template of stationaryParts) {
        const mesh = template.clone()
        if (rear) mesh.rotateZ(PI)
        if (side < 0) mesh.rotateX(PI)
        pivot.add(mesh)
      }
      if (!rear) front.push(pivot)
      spin.push(rotating)
    }
  }
  return { front, spin, rims: finishes.rims, calipers: finishes.calipers }
}
