import * as THREE from 'three'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'

type Profile = [radius: number, z: number][]
type Section = [radius: number, offset: number, halfWidth: number, top: number, thickness: number]

const { cos, sin, PI } = Math
const TAU = 2 * PI

// Each batch is one indexed mesh, including repeated little details such as rim
// bolts, rolled beads, raised sidewall marks and tread sipes. Dimensions are in metres.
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

  // Build one half of the pentagonal casting between two adjacent spokes.
  // The inner mouth, rolled bevel and outer face share the same contour.
  star(angle: number, side: number, face: number, rear: boolean) {
    const outline = [
      [95, 0],
      [95.45, 3.2],
      [96.6, 6.2],
      [98.6, 9.4],
      [102, 13.8],
      [111, 25.6],
      [125, 43.9],
      [139, 62.2],
      [151, 77.9],
      [154, 81.2],
      [156.5, 83],
      [159, 83.5],
      [161.2, 83.05],
      [163.15, 82],
      [164.9, 80.1],
      [166.1, 77.5],
    ]
    const ray = Math.hypot(166.1, 77.5)
    const end = Math.atan2(77.5, 166.1)
    for (let j = 1; j <= 10; j++) {
      const a = end * (1 - j / 10)
      outline.push([ray * cos(a), ray * sin(a)])
    }
    const n = outline.length
    const start = this.vertices.length / 3
    // Cross-section samples concentrate the reflection around each spoke tip.
    const tipRadii = [68, 89, 111, 134, 155, 170, 181, 189, 193, 196, 198]
    const rows = [
      [1.65, -34, 0],
      [0.3, -25, 0],
      [0, -16, 0],
      [0.5, -11, 0],
      [2, -6.5, 0],
      [4.6, -2.9, 0],
      [6.8, -1.05, 0],
      [8.7, -0.35, 0],
      [10.2, -0.09, 0],
      [10.2, 0, 0.16],
      [10.2, 0, 0.39],
      [10.2, 0, 0.66],
      [10.2, 0, 0.87],
      [10.2, 0, 1],
    ]
    rows.forEach(([delta, depth, t], i) => {
      for (let m = 0; m < n; m++) {
        const j = side > 0 ? n - 1 - m : m
        const [x, y] = outline[j]
        const [x0, y0] = outline[Math.max(0, j - 1)]
        const [x1, y1] = outline[Math.min(n - 1, j + 1)]
        const a = j === 0 ? PI / 2 : j === n - 1 ? -PI / 2 : Math.atan2(y1 - y0, x1 - x0)
        const r = tipRadii[Math.min(Math.max(j - 4, 0), 10)]
        const theta = (PI / 5) * Math.min(j / 4, 1, (n - 1 - j) / (n - 1 - 14))
        const u = ((x - delta * sin(a)) * (1 - t) + r * cos(theta) * t) * 0.001
        const v = ((y + delta * cos(a)) * (1 - t) + r * sin(theta) * t) * side * 0.001
        const w = (Math.hypot(u, v) - 0.068) / 0.13
        const z = face + depth * 0.001 - (rear ? 0.028 : 0.019) * w * (0.55 + 0.45 * w)
        this.point(u * cos(angle) - v * sin(angle), u * sin(angle) + v * cos(angle), z)
      }
      if (i) this.stitch(start + (i - 1) * n, n, false)
    })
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

  // Triangulate a face with optional drilled holes or a raised insignia.
  plate(outline: THREE.Vector2[], z: number, holes: THREE.Vector2[][] = []) {
    const triangles = THREE.ShapeUtils.triangulateShape(outline, holes)
    const offset = this.vertices.length / 3
    for (const v of [...outline, ...holes.flat()]) this.point(v.x, v.y, z)
    for (const [a, b, c] of triangles) this.triangles.push(offset + a, offset + b, offset + c)
  }
  // Low relief for letters molded into a surface.
  letterStroke(x: number, y: number, u: number, v: number, width: number, z: number) {
    const len = Math.hypot(u - x, v - y)
    const dx = (u - x) / len,
      dy = (v - y) / len
    const start = this.vertices.length / 3
    for (const sign of [-1, 1]) {
      const a = (sign < 0 ? x : u) + sign * dx * width * 0.45
      const b = (sign < 0 ? y : v) + sign * dy * width * 0.45
      for (const k of [-1.1, -0.8, 0.8, 1.1]) {
        this.point(a - dy * k * width, b + dx * k * width, z - (Math.abs(k) > 1 ? 0.0022 : 0))
      }
    }
    this.stitch(start, 4, false)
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

function createFinishes(sport: boolean) {
  return {
    rims: sport
      ? material('Forged • Oro', 0xe3ab4f, 0.71, 0.29)
      : material('Monodado • Argento', 0xe1e5e8, 0.654, 0.296),
    emblem: material('Cavallino • Giallo', 0xffcb04, 0.112, 0.307),
    calipers: sport
      ? material('Ferrari • red calipers', 0xe1211b, 0.299, 0.291)
      : material('Ferrari • dark calipers', 0x35373a, 0.394, 0.38),
    tire: material('Rubber', 0x171719, 0.018, 0.71),
    molded: material('Raised tyre markings', 0x343539, 0.045, 0.56),
    dark: material('Recesses', 0x08090b, 0.06, 0.8),
    hub: material('Steel flange', 0x313438, 0.52, 0.39),
    rotor: material('Vented rotor', 0x626366, 0.52, 0.45),
    enamel: material('Ferrari • brake script', 0xf4f3ee, 0.13, 0.367),
    silver: material('Polished aluminium', 0xf3f3ee, 0.761, 0.205),
  }
}

type Finishes = ReturnType<typeof createFinishes>
type Batches = Record<keyof Finishes, Batch>
function batches(): Batches {
  return {
    rims: new Batch(),
    emblem: new Batch(),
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
  // Scale the bead detail to use the same outside diameter on either rim.
  const belt = (radius - 0.063 - lip) / 0.031
  const outside: Profile = [
    [lip - 0.011, half - 0.025],
    [lip - 0.003, half - 0.019],
    [lip + 0.001, half - 0.017],
    [lip + 0.008 * belt, half - 0.016],
    [lip + 0.017 * belt, half - 0.014],
    [lip + 0.023 * belt, half - 0.012],
    [lip + 0.024 * belt, half - 0.008],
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
    if (i % 2 === 0) {
      const tangent = radius + 0.00017
      b.dark.sipe(
        a,
        [
          [tangent, 0.43 * half, -0.009],
          [tangent, 0.29 * half, 0.015],
          [tangent, 0.245 * half, 0.032],
        ],
        0.0037,
      )
      b.dark.sipe(
        a,
        [
          [tangent, -0.245 * half, 0.105],
          [tangent, -0.29 * half, 0.086],
          [tangent, -0.43 * half, 0.06],
        ],
        0.0037,
      )
    }
    b.dark.sipe(
      a + 0.034,
      cut.map(([r, z, t]) => [r, -z, t]),
      0.0054,
    )
  }
  for (const [r, z] of [
    [radius - 0.038, half - 0.00212],
    [lip + 0.021 * belt, half - 0.0126],
    [lip + 0.024 * belt, half - 0.009],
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
        [lip + 0.019 * belt, half - 0.01275],
        [lip + 0.024 * belt, half - 0.0084],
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
    '6': [
      [3.1, 4.5, 2.6, 5, 0.8, 5, 0, 4.2, 0, 0.7, 0.7, 0, 2.6, 0, 3.2, 0.7, 3.2, 2, 2.6, 2.6, 0, 2.6],
    ],
    '9': [
      [0.1, 0.5, 0.6, 0, 2.4, 0, 3.2, 0.8, 3.2, 4.3, 2.5, 5, 0.7, 5, 0, 4.3, 0, 3, 0.6, 2.4, 3.2, 2.4],
    ],
    '7': [[0, 5, 3.2, 5, 0.68, 0]],
    '8': [
      [
        0.7, 2.5, 0, 3.2, 0, 4.3, 0.7, 5, 2.5, 5, 3.2, 4.3, 3.2, 3.2, 2.5, 2.5, 0.7, 2.5, 0, 1.8, 0, 0.7,
        0.7, 0, 2.5, 0, 3.2, 0.7, 3.2, 1.8, 2.5, 2.5,
      ],
    ],
    '2': [[0, 4.3, 0.8, 5, 2.6, 5, 3.2, 4.3, 3.2, 3.5, 0, 0, 3.3, 0]],
    '5': [[3.2, 5, 0.2, 5, 0.1, 2.8, 2.6, 2.8, 3.2, 2.1, 3.2, 0.7, 2.5, 0, 0.8, 0, 0, 0.5]],
    '/': [[0, 0, 3, 5]],
    Z: [[0, 5, 3.3, 5, 0, 0, 3.3, 0]],
    R: [
      [0, 0, 0, 5, 2.5, 5, 3.2, 4.3, 3.2, 3.1, 2.5, 2.5, 0, 2.5],
      [1.2, 2.5, 3.3, 0],
    ],
    C: [[3.2, 4.2, 2.5, 5, 0.8, 5, 0, 4.2, 0, 0.8, 0.8, 0, 2.5, 0, 3.2, 0.8]],
    E: [
      [3, 0, 0, 0, 0, 5, 3, 5],
      [0, 2.5, 2.55, 2.5],
    ],
    I: [[1.5, 0, 1.5, 5]],
    P: [[0, 0, 0, 5, 2.4, 5, 3.2, 4.3, 3.2, 3.2, 2.5, 2.5, 0, 2.5]],
    T: [
      [0, 5, 3.4, 5],
      [1.7, 5, 1.7, 0],
    ],
    X: [
      [0, 0, 3, 5],
      [0, 5, 3, 0],
    ],
    L: [[0, 5, 0, 0, 3, 0]],
    ' ': [],
    H: [
      [0, 0, 0, 5],
      [0, 2.5, 3, 2.5],
      [3, 0, 3, 5],
    ],
    M: [[0, 0, 0, 5, 1.7, 2, 3.4, 5, 3.4, 0]],
    N: [[0, 0, 0, 5, 3, 0, 3, 5]],
    O: [[0, 0.8, 0, 4.2, 0.8, 5, 2.3, 5, 3.1, 4.2, 3.1, 0.8, 2.3, 0, 0.8, 0, 0, 0.8]],
    V: [[0, 5, 1.6, 0, 3.1, 5]],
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
          b.molded.letterStroke(x, y, u, v, 0.0011 * scale, half + 0.00027)
        }
      }
    }
  }
  emboss(lip < 0.22 ? 'MICHELIN' : 'PIRELLI', 1.48, 1.08)
  emboss(lip < 0.22 ? 'TRX' : 'P ZERO', 1.48 + PI, 1.09)
  emboss(size, -0.18, 0.71)
}

function circle(r: number, n: number, x = 0, y = 0) {
  return Array.from(
    { length: n },
    (_, i) => new THREE.Vector2(x + r * cos((i * TAU) / n), y + r * sin((i * TAU) / n)),
  )
}

// Small black silhouette in the yellow centre medallion. Keep the outline
// in the wheel's local plane so the mark rolls with the locking nut.
function cavallino(b: Batches, z: number) {
  const p = [
    [0, -19],
    [-4, -18],
    [-3, -16],
    [5, -13],
    [4, -9],
    [1, -7],
    [1, -11],
    [-4, -12],
    [-9, -14],
    [-10, -12],
    [-7, -10],
    [-3, -10],
    [-4, -6],
    [-3, -1],
    [-6, 4],
    [-10, 3],
    [-13, -1],
    [-14, 1],
    [-10, 6],
    [-6, 7],
    [-10, 8],
    [-13, 6],
    [-16, 6],
    [-14, 8],
    [-10, 10],
    [-5, 9],
    [-3, 11],
    [-5, 14],
    [-10, 12],
    [-11, 14],
    [-8, 16],
    [-6, 19],
    [-4, 17],
    [-2, 17],
    [3, 14],
    [2, 15],
    [6, 12],
    [4, 12],
    [7, 10],
    [3, 11],
    [1, 8],
    [4, 5],
    [6, 1],
    [8, 2],
    [9, 7],
    [11, 10],
    [15, 11],
    [13, 8],
    [16, 8],
    [14, 6],
    [16, 4],
    [13, 4],
    [12, 7],
    [10, 4],
    [10, 0],
    [7, -2],
    [6, -6],
    [9, -12],
    [8, -15],
    [3, -17],
  ]
  b.dark.plate(
    p.map(([x, y]) => new THREE.Vector2(x * 0.00106, y * 0.00106)),
    z,
  )
}
function addCentreLock(b: Batches, face: number, angle: number) {
  b.rims.lathe(
    [
      [0.048, face - 0.032],
      [0.049, face - 0.015],
      [0.051, face - 0.009],
      [0.055, face - 0.003],
      [0.06, face - 0.0008],
      [0.064, face + 0.0001],
      [0.068, face],
    ],
    40,
    0,
    0,
    angle,
  )
  b.dark.lathe(
    [
      [0.037, face - 0.0125],
      [0.051, face - 0.0125],
      [0.052, face - 0.035],
    ],
    48,
  )
  b.silver.lathe(
    [
      [0.038, face - 0.004],
      [0.044, face - 0.004],
      [0.046, face - 0.006],
      [0.0465, face - 0.011],
      [0.045, face - 0.015],
    ],
    48,
  )
  // Hexagonal chromed nut turned around the hub axis.
  b.silver.lathe(
    [
      [0.025, face + 0.015],
      [0.038, face + 0.015],
      [0.0415, face + 0.011],
      [0.042, face + 0.009],
      [0.042, face - 0.006],
    ],
    6,
    0,
    0,
    angle,
  )
  b.hub.lathe(
    [
      [0.025, face + 0.016],
      [0.029, face + 0.016],
      [0.0305, face + 0.0155],
      [0.0315, face + 0.012],
    ],
    48,
  )
  b.silver.lathe(
    [
      [0.024, face + 0.0165],
      [0.025, face + 0.017],
      [0.026, face + 0.017],
      [0.027, face + 0.0155],
    ],
    48,
  )
  b.emblem.disc(0, 0, face + 0.01654, 0.0245, 48)
  cavallino(b, face + 0.01665)
}

function addValve(b: Batches, angle: number, r: number, z: number) {
  const x = r * cos(angle),
    y = r * sin(angle)
  b.dark.lathe(
    [
      [0.003, z + 0.013],
      [0.004, z + 0.012],
      [0.004, z + 0.003],
      [0.005, z + 0.002],
      [0.006, z],
      [0.006, z - 0.006],
    ],
    12,
    x,
    y,
  )
  b.silver.lathe(
    [
      [0.0038, z + 0.01],
      [0.0042, z + 0.0093],
      [0.0042, z + 0.003],
    ],
    12,
    x,
    y,
  )
  b.hub.disc(x, y, z + 0.013, 0.0031)
}

function addAlloy(b: Batches, half: number, lip: number, rear: boolean) {
  const rim = half - 0.01
  const face = half - (rear ? 0.011 : 0.006)
  const angle = PI / 2 + (rear ? -0.16 : 0.094)
  const shoulder = face - (rear ? 0.028 : 0.019)
  b.hub.lathe([
    [lip, -rim],
    [0.205, -rim],
    [0.196, -rim + 0.007],
    [0.189, -rim + 0.014],
    [0.186, shoulder - 0.038],
    [0.191, shoulder - 0.024],
    [0.205, shoulder - 0.01],
    [lip, -rim],
  ])
  b.rims.lathe(
    [
      [0.198, shoulder],
      [0.199, shoulder + 0.0005],
      [0.2, shoulder + 0.002],
      [0.201, shoulder + 0.005],
      [0.2025, rim - 0.007],
      [0.204, rim - 0.004],
      [0.206, rim - 0.002],
      [0.208, rim - 0.001],
      [0.211, rim],
      [0.214, rim],
      [lip - 0.0005, rim - 0.0015],
      [lip, rim - 0.003],
      [lip, rim - 0.015],
      [0.208, shoulder - 0.012],
      [0.198, shoulder - 0.02],
    ],
    110,
    0,
    0,
    angle,
  )
  b.silver.lathe(
    [
      [0.211, rim + 0.0002],
      [0.214, rim + 0.0002],
      [lip, rim - 0.0018],
    ],
    100,
  )
  b.hub.lathe(
    [
      [0.049, face - 0.023],
      [0.071, face - 0.027],
      [0.077, face - 0.036],
      [0.077, face - 0.056],
      [0.0001, face - 0.056],
    ],
    50,
  )
  for (let j = 0; j < 5; j++) {
    const a = angle + ((j + 0.5) * TAU) / 5
    for (const s of [-1, 1]) b.rims.star(a, s, face, rear)
  }
  addCentreLock(b, face, angle)
  addValve(b, angle + PI, 0.196, shoulder + 0.0005)
}

// Two arms emerge from each root on the optional forged, modular star.
// The outer lip is turned from a separate polished aluminium profile.
function addSportAlloy(b: Batches, half: number, lip: number, rear: boolean) {
  const angle = PI / 2 + (rear ? -0.17 : 0.09)
  const rim = half - 0.01
  const face = rim - (rear ? 0.037 : 0.024)
  const root = face - 0.011
  b.hub.lathe([
    [lip, -rim],
    [0.222, -rim],
    [0.206, -rim + 0.012],
    [0.204, face - 0.031],
    [0.209, face - 0.017],
    [0.222, face - 0.009],
    [lip, -rim],
  ])
  b.silver.lathe(
    [
      [0.21, face - 0.013],
      [0.21, face - 0.004],
      [0.212, face],
      [0.214, face + 0.002],
      [0.216, face + 0.005],
      [0.218, rim - 0.015],
      [0.22, rim - 0.009],
      [0.225, rim - 0.004],
      [0.228, rim - 0.001],
      [0.231, rim],
      [0.234, rim],
      [lip - 0.0007, rim - 0.001],
      [lip, rim - 0.003],
      [lip, rim - 0.014],
      [0.217, face - 0.013],
      [0.21, face - 0.013],
    ],
    100,
  )
  b.rims.lathe(
    [
      [0.19, face - 0.031],
      [0.187, face - 0.028],
      [0.187, face - 0.006],
      [0.188, face - 0.002],
      [0.191, face],
      [0.194, face],
      [0.196, face - 0.0025],
      [0.207, face - 0.0025],
      [0.209, face - 0.003],
      [0.211, face - 0.006],
      [0.21, face - 0.022],
      [0.19, face - 0.031],
    ],
    100,
  )
  for (let i = 0; i < 30; i++) {
    const a = angle + ((i + 0.5) * TAU) / 30
    const x = 0.202 * cos(a),
      y = 0.202 * sin(a)
    b.hub.disc(x, y, face - 0.00225, 0.0058)
    b.silver.lathe(
      [
        [0.0018, face + 0.002],
        [0.0037, face + 0.002],
        [0.0046, face + 0.0008],
        [0.0046, face - 0.003],
      ],
      6,
      x,
      y,
      a,
    )
    b.hub.disc(x, y, face + 0.0021, 0.0019, 6)
  }
  b.rims.lathe(
    [
      [0.068, root],
      [0.069, root - 0.002],
      [0.07, root - 0.033],
      [0.067, root - 0.04],
      [0.001, root - 0.04],
    ],
    40,
    0,
    0,
    angle,
  )
  for (let j = 0; j < 5; j++) {
    const a = angle + (j * TAU) / 5
    for (const s of [-1, 1]) {
      b.rims.blade(
        a,
        [
          [0.059, 0.013 * s, 0.017, root - 0.002, 0.029],
          [0.07, 0.0135 * s, 0.016, root, 0.033],
          [0.084, 0.014 * s, 0.014, root + 0.006, 0.033],
          [0.105, 0.019 * s, 0.0125, root + 0.014, 0.032],
          [0.148, 0.032 * s, 0.0115, face + 0.008, 0.031],
          [0.172, 0.039 * s, 0.0125, face + 0.004, 0.03],
          [0.181, 0.041 * s, 0.014, face + 0.001, 0.029],
          [0.191, 0.044 * s, 0.015, face - 0.005, 0.027],
        ],
        0.004,
      )
    }
  }
  addCentreLock(b, root, angle)
  addValve(b, angle + PI, 0.193, face)
}

// Separate raised italic lettering follows the face of the fixed calliper.
function addBrakeMark(b: Batches, x: number, z: number) {
  const paths = [
    [
      [0, 0],
      [0, 12],
      [51, 12],
    ],
    [
      [0, 6],
      [6, 6],
    ],
    [
      [9, 4],
      [15, 4],
      [15, 6.5],
      [13.5, 8],
      [10.5, 8],
      [9, 6.5],
      [9, 1.5],
      [10.5, 0],
      [15, 0],
    ],
    [
      [18, 0],
      [18, 8],
    ],
    [
      [18, 5.5],
      [20, 8],
      [23, 8],
    ],
    [
      [25, 0],
      [25, 8],
    ],
    [
      [25, 5.5],
      [27, 8],
      [30, 8],
    ],
    [
      [33, 8],
      [37, 8],
      [38, 7],
      [38, 0],
    ],
    [
      [38, 5],
      [33, 5],
      [32, 4],
      [32, 1],
      [33, 0],
      [38, 0],
    ],
    [
      [41, 0],
      [41, 8],
    ],
    [
      [41, 5.5],
      [43, 8],
      [46, 8],
    ],
    [
      [49, 0],
      [49, 8],
    ],
    [
      [49, 9.3],
      [49, 9.6],
    ],
  ]
  for (const path of paths) {
    for (let i = 1; i < path.length; i++) {
      const [a, c] = path[i - 1],
        [u, v] = path[i]
      b.enamel.letterStroke(
        x - (c - 6) * 0.00142,
        (a - 26 + c * 0.09) * 0.00142,
        x - (v - 6) * 0.00142,
        (u - 26 + v * 0.09) * 0.00142,
        0.00096,
        z,
      )
    }
  }
}
// Separate the braking annulus from its edge so the sport rotor has real bores.
// Each countersink opens onto the dark gap between the two cooling faces.
function drillRotor(b: Batches, radius: number, z: number) {
  const holes = [circle(0.078, 72)]
  for (let i = 0; i < 18; i++) {
    for (let j = 0; j < 3; j++) {
      const a = (i * TAU) / 18 + 0.047 * j + 0.0255
      const r = 0.108 + j * 0.0203
      const x = cos(a) * r,
        y = sin(a) * r
      holes.push(circle(0.0034, 10, x, y))
      b.hub.lathe(
        [
          [0.0026, z - 0.009],
          [0.0026, z - 0.001],
          [0.0034, z],
        ],
        10,
        x,
        y,
      )
      b.dark.disc(x, y, z - 0.0088, 0.0028, 10)
    }
  }
  b.rotor.plate(circle(radius - 0.001, 72), z, holes)
}
function addBrakes(b: Batches, fixed: Batches, half: number, rear: boolean, sport: boolean) {
  const z = half - (sport ? 0.11 : 0.098)
  const r = sport ? 0.166 : rear ? 0.155 : 0.1545
  const inner: Profile = [
    [0.074, z - 0.025],
    [0.076, z - 0.002],
    [0.078, z],
  ]
  if (sport) {
    b.rotor.lathe(inner, 72)
    drillRotor(b, r, z)
  }
  b.rotor.lathe(
    [
      ...(sport ? [] : inner),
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
    const rad = 0.099 + i * 0.0168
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

export function createWheels(parent: THREE.Group, sport = false) {
  const finishes = createFinishes(sport)
  const front: THREE.Group[] = [],
    spin: THREE.Group[] = []
  for (const rear of [false, true]) {
    const radius = rear ? 0.336 : 0.323,
      half = rear ? 0.139 : 0.1175
    const lip = sport ? 0.2367 : 0.2165
    const x = rear ? 1.275 : -1.275
    const z = rear ? 0.83 : 0.759
    const moving = batches(),
      fixed = batches()
    const size = sport ? (rear ? '285/35ZR18' : '235/40ZR18') : rear ? '280/45VR415' : '240/45VR415'
    addTire(moving, radius - 0.00025, half - 0.00025, lip, size)
    if (sport) addSportAlloy(moving, half, lip, rear)
    else addAlloy(moving, half, lip, rear)
    addBrakes(moving, fixed, half, rear, sport)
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
