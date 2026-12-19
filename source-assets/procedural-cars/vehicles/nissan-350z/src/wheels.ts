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

  // The rolled shoulders of each window meet along the spoke centreline.
  window(angle: number, side: number, face: number, sport: boolean) {
    // Half profiles in mm. Each last point is tangent to the circular window roof.
    const opening = sport
      ? [
          [88, 0],
          [88.3, 5],
          [89, 10],
          [90.4, 15],
          [92.3, 19.5],
          [95.4, 23.8],
          [100, 27],
          [108, 31.5],
          [120, 38.3],
          [132, 45.1],
          [144, 52.1],
          [156, 59.1],
          [167, 65.3],
          [173, 68.6],
          [176.3, 69.6],
          [179.5, 69.2],
          [182.2, 67.9],
          [184.1, 65.35],
        ]
      : [
          [77, 0],
          [77.46, 5.1],
          [78.9, 10.1],
          [81.3, 14.7],
          [84.7, 18.7],
          [88.9, 22.1],
          [94.2, 25.4],
          [106.5, 32.5],
          [119.0, 39.7],
          [132.4, 47.5],
          [144.3, 54.3],
          [158, 62.2],
          [170.4, 69.4],
          [181, 75.5],
          [184.5, 76.8],
          [187.4, 76.2],
          [189.8, 74.7],
          [191.2, 72.2],
        ]
    const outer = sport ? 0.205 : 0.209,
      inner = sport ? 0.078 : 0.073
    const [xLast, yLast] = opening[opening.length - 1]
    const ray = Math.hypot(xLast, yLast)
    const end = Math.atan2(yLast, xLast)
    for (let j = 1; j <= 8; j++) {
      const a = end * (1 - j / 8)
      opening.push([ray * cos(a), ray * sin(a)])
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
      [14.8, 0, sport ? 0.72 : 0.648],
      [14.8, 0, sport ? 0.9 : 0.746],
      [14.8, 0, 1],
    ]
    const start = this.vertices.length / 3
    rows.forEach(([rawDelta, depth, blend], i) => {
      const delta = rawDelta * (sport ? 0.325 : 0.201)
      for (let m = 0; m < n; m++) {
        const j = side > 0 ? n - 1 - m : m
        const [x, y] = opening[j]
        const [x0, y0] = opening[Math.max(0, j - 1)]
        const [x1, y1] = opening[Math.min(n - 1, j + 1)]
        const a = j === 0 ? PI / 2 : j === n - 1 ? -PI / 2 : Math.atan2(y1 - y0, x1 - x0)
        const r = inner + (outer - inner) * Math.max(0, Math.min(1, (j - 5) / 10))
        const theta = (PI / 6) * Math.min(j / 5, 1, (n - 1 - j) / (n - 1 - 15))
        const u = (x - delta * sin(a)) * 0.001 * (1 - blend) + r * cos(theta) * blend
        const v = side * ((y + delta * cos(a)) * 0.001 * (1 - blend) + r * sin(theta) * blend)
        const t = (Math.hypot(u, v) - inner) / (outer - inner)
        // The six-spoke wheel has a dished hub and rises toward the lip.
        const z = sport
          ? face - 0.032 * (1 - t) ** 2 + depth * (depth < -15 ? 0.00068 : 0.0006)
          : trackContour(face, t) + depth * 0.00074
        this.point(cos(angle) * u - sin(angle) * v, sin(angle) * u + cos(angle) * v, z)
      }

      if (!i) return
      const prev = start + (i - 1) * n
      if (sport || i < rows.length - 1) this.stitch(prev, n, false)
      else this.formStamps(prev, n, angle + (side * PI) / 6, side, face)
    })
  }
  // Each arm has three small square indentations. Replace the relevant
  // pairs of centreline triangles with open U-shaped rings. The rings
  // are joined to their opposite half when the rim vertices are welded.
  private formStamps(start: number, n: number, angle: number, side: number, face: number) {
    for (let m = 0; m < n - 1; m++) {
      const k = start + m
      const j = side > 0 ? n - 2 - m : m
      if (j !== 6 && j !== 9 && j !== 12) {
        this.triangles.push(k, k + n, k + 1, k + 1, k + n, k + n + 1)
        continue
      }
      let edge = [k + n, k, k + 1, k + n + 1]
      const centre = 0.073 + (0.136 * (j - 4.5)) / 10
      for (const [half, drop] of [
        [0.0039, 0],
        [0.0032, 0.0001],
        [0.00275, 0.00053],
        [0.00196, 0.00126],
        [0.00168, 0.00136],
      ]) {
        const inner = [0, 1, 2, 3].map((i) => {
          const u = centre + side * half * (i < 2 ? 1 : -1)
          const v = i === 0 || i === 3 ? 0 : -side * half
          const z = trackContour(face, (Math.hypot(u, v) - 0.073) / 0.136) - drop
          return this.point(u * cos(angle) - v * sin(angle), v * cos(angle) + u * sin(angle), z)
        })
        for (let i = 0; i < 3; i++) {
          this.triangles.push(edge[i], inner[i], edge[i + 1], edge[i + 1], inner[i], inner[i + 1])
        }
        edge = inner
      }
      this.triangles.push(edge[0], edge[3], edge[1], edge[1], edge[3], edge[2])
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
      ? material('Forged • Bronze', 0xac7944, 0.77, 0.307)
      : material('RAYS • Forged Silver', 0xc9cbd2, 0.633, 0.325),
    emblem: material('Nissan centre emblem', 0xe0e3e3, 0.692, 0.222),
    calipers: sport
      ? material('Brembo • Red', 0xe1211b, 0.299, 0.291)
      : material('Brembo • Gold', 0xf5a929, 0.584, 0.302),
    tire: material('Rubber', 0x171719, 0.018, 0.71),
    molded: material('Raised tyre markings', 0x343539, 0.045, 0.56),
    dark: material('Recesses', 0x08090b, 0.06, 0.8),
    hub: material('Steel flange', 0x313438, 0.52, 0.39),
    rotor: material('Vented rotor', 0x626366, 0.52, 0.45),
    enamel: material('Brembo • script', sport ? 0xf4f3ee : 0xb70f0c, 0.13, 0.367),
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

const alphabet: Record<string, number[][]> = {
  '9': [
    [0, 0, 1.8, 0, 3.2, 1.4, 3.2, 4.3, 2.5, 5, 0.7, 5, 0, 4.3, 0, 3.1, 0.7, 2.4, 2.5, 2.4, 3.2, 3.1],
  ],
  ' ': [],
  B: [
    [0, 0, 0, 5, 2.5, 5, 3.2, 4.3, 3.2, 3.2, 2.5, 2.5, 0, 2.5],
    [2.5, 2.5, 3.2, 1.8, 3.2, 0.7, 2.5, 0, 0, 0],
  ],
  E: [
    [3.2, 0, 0, 0, 0, 5, 3.2, 5],
    [0, 2.5, 2.7, 2.5],
  ],
  F: [
    [0, 0, 0, 5, 3.2, 5],
    [0, 2.5, 2.7, 2.5],
  ],
  G: [[3.1, 4.4, 2.5, 5, 0.7, 5, 0, 4.3, 0, 0.7, 0.7, 0, 2.5, 0, 3.2, 0.7, 3.2, 2.5, 1.8, 2.5]],
  I: [[1.6, 0, 1.6, 5]],
  P: [[0, 0, 0, 5, 2.5, 5, 3.2, 4.3, 3.2, 3.2, 2.5, 2.5, 0, 2.5]],
  S: [
    [
      3.2, 4.5, 2.6, 5, 0.6, 5, 0, 4.4, 0, 3.15, 0.6, 2.55, 2.6, 2.55, 3.2, 1.95, 3.2, 0.6, 2.6, 0, 0.6,
      0, 0, 0.6,
    ],
  ],
  T: [
    [0, 5, 3.2, 5],
    [1.6, 5, 1.6, 0],
  ],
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
  emboss('BRIDGESTONE', 1.52, 1.055)
  emboss('POTENZA', 1.52 + PI, 1.055)
  emboss(size, -0.18, 0.71)
}

function lettering(
  b: Batch,
  text: string,
  point: (x: number, y: number) => [number, number],
  z: number,
  width: number,
) {
  const offset = (5 * text.length - 1.8) / 2
  for (let j = 0; j < text.length; j++) {
    const shift = j * 5 - offset
    for (const line of alphabet[text[j]]) {
      for (let k = 2; k < line.length; k += 2) {
        const [x, y] = point(line[k - 2] + shift, line[k - 1] - 2.5)
        const [u, v] = point(line[k] + shift, line[k + 1] - 2.5)
        b.letterStroke(x, y, u, v, width, z)
      }
    }
  }
}

function nissan(b: Batches, z: number, sport: boolean) {
  if (sport) {
    // A recessed Z in the darker centre of the bronze wheel.
    const path = [
      [-16, 11],
      [17, 11],
      [17, 7],
      [-6, -7],
      [16, -7],
      [16, -11],
      [-17, -11],
      [-17, -7],
      [6, 7],
      [-16, 7],
    ]
    b.emblem.plate(
      path.map(([x, y]) => new THREE.Vector2(x * 0.0011, y * 0.0011)),
      z,
    )
    for (const offset of [-0.003, 0, 0.003]) {
      b.dark.plate(
        [
          [-0.005 + offset * 0.3, offset - 0.00048],
          [0.005 + offset * 0.3, offset - 0.00048],
          [0.005 + offset * 0.3, offset + 0.00048],
          [-0.005 + offset * 0.3, offset + 0.00048],
        ].map(([x, y]) => new THREE.Vector2(x, y)),
        z + 0.00018,
      )
    }
    return
  }
  b.hub.lathe(
    [
      [0.013, z - 0.0011],
      [0.013, z],
      [0.0198, z],
      [0.0199, z - 0.0011],
    ],
    52,
  )
  b.emblem.lathe(
    [
      [0.0137, z],
      [0.0141, z + 0.001],
      [0.015, z + 0.0015],
      [0.0172, z + 0.0018],
      [0.0185, z + 0.0012],
      [0.0192, z],
    ],
    52,
  )
  b.silver.blade(
    0,
    [
      [-0.0215, 0, 0.0044, z + 0.0021, 0.0033],
      [-0.0206, 0, 0.00515, z + 0.00295, 0.0033],
      [0.0206, 0, 0.00515, z + 0.00295, 0.0033],
      [0.0215, 0, 0.0044, z + 0.0021, 0.0033],
    ],
    0.00051,
  )
  lettering(b.dark, 'NISSAN', (x, y) => [0.00128 * x, 0.00102 * y], z + 0.00322, 0.00041)
}

function circle(r: number, n: number, x = 0, y = 0) {
  return Array.from(
    { length: n },
    (_, i) => new THREE.Vector2(x + r * cos((i * TAU) / n), y + r * sin((i * TAU) / n)),
  )
}

function addSportAlloy(b: Batches, half: number, lip: number, rear: boolean, face: number) {
  const angle = rear ? 0.422 : 0.566
  const rim = half - 0.011
  const root = face - 0.032
  // A single spun barrel, relieved for the brake; leave the rolled lip unpainted.
  b.hub.lathe(
    [
      [lip, -rim],
      [lip - 0.008, -rim],
      [0.211, -rim + 0.008],
      [0.204, -rim + 0.018],
      [0.202, face - 0.042],
      [0.198, face - 0.029],
      [0.199, face - 0.019],
      [lip - 0.01, rim - 0.021],
      [lip, -rim],
    ],
    96,
  )
  b.rims.lathe(
    [
      [0.1945, face - 0.026],
      [0.1962, face - 0.009],
      [0.197, face - 0.005],
      [0.1987, face - 0.0025],
      [0.201, face - 0.001],
      [0.2056, face],
      [0.21, face],
      [0.211, face - 0.00065],
      [0.2122, face - 0.002],
      [0.2128, face - 0.0065],
      [0.216, face - 0.0065],
    ],
    120,
    0,
    0,
    angle,
  )
  b.dark.lathe(
    [
      [0.211, face - 0.0033],
      [0.216, face - 0.0033],
    ],
    120,
  )
  b.silver.lathe(
    [
      [0.214, face - 0.009],
      [0.214, face - 0.002],
      [0.2147, face - 0.001],
      [0.216, face - 0.0004],
      [0.218, face],
      [lip - 0.009, rim - 0.006],
      [lip - 0.008, rim - 0.0015],
      [lip - 0.006, rim - 0.0003],
      [lip - 0.004, rim],
      [lip - 0.002, rim - 0.00035],
      [lip - 0.001, rim - 0.00085],
      [lip, rim - 0.0022],
      [lip, rim - 0.014],
      [lip - 0.009, rim - 0.021],
      [0.216, face - 0.01],
      [0.214, face - 0.009],
    ],
    120,
  )
  b.rims.lathe(
    [
      [0.074, root],
      [0.078, root],
      [0.078, root - 0.023],
      [0.072, root - 0.028],
      [0.063, root - 0.034],
      [0.001, root - 0.034],
    ],
    90,
  )
  for (let i = 0; i < 6; i++) {
    for (const side of [-1, 1]) b.rims.window(angle + ((i + 0.5) * TAU) / 6, side, face, true)
  }
  addHub(b, root, true, angle)
  const stem = angle + (TAU * 5.5) / 6
  const x = 0.202 * cos(stem),
    y = 0.202 * sin(stem)
  b.dark.lathe(
    [
      [0.0027, face + 0.017],
      [0.0033, face + 0.016],
      [0.0034, face + 0.0004],
      [0.0052, face + 0.0015],
      [0.0055, face - 0.003],
    ],
    16,
    x,
    y,
  )
  b.silver.lathe(
    [
      [0.00335, face + 0.013],
      [0.00375, face + 0.0124],
      [0.00375, face + 0.004],
      [0.0048, face + 0.002],
      [0.0048, face + 0.001],
    ],
    16,
    x,
    y,
  )
  b.dark.disc(x, y, face + 0.017, 0.00276, 16)
}

function addHub(b: Batches, root: number, sport: boolean, angle: number) {
  // Five hexagonal nuts occupy real through-bores on the 114.3 mm pitch circle.
  const holes = [circle(0.0318, 56)]
  for (let i = 0; i < 5; i++) {
    const a = PI / 2 + (TAU * i) / 5
    const x = 0.05715 * cos(a),
      y = 0.05715 * sin(a)
    holes.push(circle(0.0153, 24, x, y))
    b.rims.lathe(
      [
        [0.0126, root - 0.023],
        [0.0126, root - 0.005],
        [0.0129, root - 0.003],
        [0.0136, root - 0.0014],
        [0.01465, root - 0.00035],
        [0.0153, root],
      ],
      24,
      x,
      y,
    )
    b.dark.disc(x, y, root - 0.021, 0.013, 24)
    b.hub.lathe(
      [
        [0.009, root - 0.017],
        [0.011, root - 0.017],
        [0.011, root - 0.021],
      ],
      16,
      x,
      y,
    )
    b.silver.lathe(
      [
        [0.004, root + 0.003],
        [0.007, root + 0.003],
        [0.0098, root + 0.001],
        [0.0098, root - 0.016],
        [0.009, root - 0.018],
      ],
      6,
      x,
      y,
      a,
    )
    b.hub.disc(x, y, root + 0.00305, 0.0042, 10)
  }
  const outline = sport
    ? circle(0.074, 90)
    : Array.from({ length: 60 }, (_, i) => {
        const a = angle + (i * TAU) / 60
        return new THREE.Vector2(0.073 * cos(a), 0.073 * sin(a))
      })
  b.rims.plate(outline, root, holes)
  b.rims.lathe(
    [
      [0.0318, root],
      [0.033, root + 0.00125],
      [0.0344, root + 0.00175],
      [0.0354, root + 0.00155],
      [0.0375, root],
    ],
    64,
  )
  b.dark.lathe(
    [
      [0.029, root - 0.0045],
      [0.0308, root - 0.0045],
      [0.0318, root],
    ],
    64,
  )
  b.silver.lathe(
    [
      [0.0264, root + 0.00053],
      [0.028, root + 0.00125],
      [0.0295, root + 0.00144],
      [0.0306, root + 0.0009],
      [0.0308, root - 0.005],
    ],
    64,
  )
  const centre = sport ? b.hub : b.rims
  centre.lathe(
    [
      [0.00001, root + 0.0024],
      [0.016, root + 0.0024],
      [0.022, root + 0.0022],
      [0.025, root + 0.0016],
      [0.0274, root + 0.00066],
      [0.029, root - 0.0015],
    ],
    64,
  )
  nissan(b, root + 0.00305, sport)
}
// The early 18-inch forged wheel has three square depressions on each
// of six near-flat arms, and a small cast lettering pad behind the rim.
function trackContour(face: number, t: number) {
  return face - 0.018 * (1 + 3 * t) * (1 - t) ** 3 - 0.016 * t ** 7
}

function addAlloy(b: Batches, half: number, lip: number, rear: boolean, face: number) {
  const rim = half - 0.009
  const root = trackContour(face, 0)
  const edge = trackContour(face, 1)
  const ring = edge - 0.008
  const angle = rear ? 0.372 : -0.465
  b.hub.lathe(
    [
      [lip, -rim],
      [lip - 0.008, -rim],
      [0.214, -rim + 0.011],
      [0.205, -rim + 0.023],
      [0.199, ring - 0.029],
      [0.188, ring - 0.013],
      [0.189, ring - 0.005],
      [0.209, ring - 0.001],
      [0.226, ring - 0.005],
      [lip, -rim],
    ],
    96,
  )
  b.rims.lathe(
    [
      [0.187, ring - 0.012],
      [0.187, ring - 0.003],
      [0.1875, ring - 0.001],
      [0.188, ring - 0.0003],
      [0.189, ring],
      [0.207, ring],
      [0.209, ring - 0.0003],
      [0.21, ring - 0.003],
      [0.21, ring - 0.011],
    ],
    120,
  )
  b.rims.lathe(
    [
      [0.207, edge - 0.017],
      [0.207, edge - 0.005],
      [0.208, edge - 0.001],
      [0.209, edge],
      [0.211, edge + 0.0009],
      [0.212, edge + 0.0028],
      [0.214, rim - 0.009],
      [0.216, rim - 0.005],
      [0.218, rim - 0.0026],
      [0.222, rim - 0.0011],
      [0.226, rim - 0.00065],
      [0.232, rim - 0.0006],
      [0.233, rim - 0.0012],
      [0.234, rim - 0.0035],
      [0.237, rim - 0.005],
      [lip, rim - 0.007],
      [lip, rim - 0.017],
      [0.211, ring - 0.009],
    ],
    120,
  )
  b.silver.lathe(
    [
      [0.233, rim - 0.004],
      [0.233, rim - 0.001],
      [0.234, rim],
      [0.236, rim],
      [0.238, rim - 0.001],
      [lip, rim - 0.003],
      [lip, rim - 0.008],
    ],
    120,
  )
  b.hub.lathe(
    [
      [0.074, root - 0.005],
      [0.074, root - 0.022],
      [0.066, root - 0.028],
      [0.001, root - 0.028],
    ],
    90,
  )
  addHub(b, root, false, angle)
  for (let j = 0; j < 6; j++) {
    const a = angle + (TAU * j) / 6
    for (const sign of [-1, 1]) b.rims.window(a + PI / 6, sign, face, false)
  }
  const stamp = (word: string, position: number, scale: number, direction = 1) => {
    const side = angle + ((position + 0.5) * PI) / 3
    lettering(
      b.rims,
      word,
      (x, y) => {
        const r = 0.1975 + scale * y * direction
        const t = side - (x * scale * 1.03 * direction) / r
        return [r * cos(t), r * sin(t)]
      },
      ring + 0.00085,
      scale * 0.368,
    )
  }
  stamp('RAYS ENGINEERING', 2, 0.00139)
  stamp('FORGED', 5, 0.00188, -1)
  const valve = angle + PI / 6
  const x = 0.196 * cos(valve),
    y = 0.196 * sin(valve)
  b.dark.lathe(
    [
      [0.0037, rim + 0.001],
      [0.0039, rim],
      [0.004, rim - 0.008],
      [0.0048, ring + 0.004],
      [0.007, ring + 0.003],
      [0.0081, ring + 0.001],
      [0.0085, ring - 0.0005],
    ],
    16,
    x,
    y,
  )
  b.silver.lathe(
    [
      [0.004, ring + 0.006],
      [0.0044, ring + 0.0057],
      [0.0068, ring + 0.005],
      [0.0078, ring + 0.002],
    ],
    20,
    x,
    y,
  )
  b.dark.disc(x, y, rim + 0.0011, 0.0037, 16)
}

function addBrakeMark(b: Batches, x: number, z: number) {
  const plate = (p: number[][], offset: number, holes: number[][][] = []) => {
    const points = (a: number[][]) =>
      a.map(([u, v]) => new THREE.Vector2(x - v * 0.002, (offset + u + 3.7) * 0.002))
    b.enamel.plate(points(p), z, holes.map(points))
  }
  const ring = (r: number, cx: number, cy: number) =>
    Array.from({ length: 14 }, (_, i) => [cx + cos((i * TAU) / 14) * r, cy + sin((i * TAU) / 14) * r])
  const eye = ring(1.57, 2.55, 0)
  for (const start of [-21, 2.5, 8.4]) {
    plate(ring(2.62, 2.55, 0), start, [eye])
    if (start < 6)
      plate(
        [
          [0, 0],
          [1.08, 0],
          [1.08, 4.8],
          [0, 4.8],
        ],
        start,
      )
  }
  plate(
    [
      [0, -2.5],
      [0, 1.3],
      [0.7, 2.3],
      [1.5, 2.6],
      [2.9, 2.6],
      [2.9, 1.4],
      [1.7, 1.4],
      [1.15, 0.8],
      [1.15, -2.5],
    ],
    -15,
  )
  plate(
    [
      [5.12, 0.01],
      [4.8, 1.1],
      [3.8, 2.2],
      [2.5, 2.6],
      [1.2, 2.2],
      [0, 1],
      [0, -1],
      [1.2, -2.2],
      [2.6, -2.6],
      [4.8, -2.6],
      [4.8, -1.5],
      [2.35, -1.5],
      [1, -0.6],
      [1, 0.6],
      [2, 1.5],
      [3.4, 1.4],
      [3.85, 0.62],
      [1.34, 0.62],
      [1.34, -0.35],
      [5.12, -0.35],
    ],
    -11.7,
  )
  plate(
    [
      [0, -2.55],
      [0, 1],
      [1.05, 2.4],
      [2.4, 2.7],
      [3.7, 2.1],
      [4.9, 2.7],
      [6.4, 2.4],
      [7.42, 1],
      [7.42, -2.55],
      [6.33, -2.55],
      [6.33, 0.7],
      [5.56, 1.47],
      [4.33, 1.2],
      [4.27, -2.55],
      [3.17, -2.55],
      [3.17, 1.2],
      [1.82, 1.47],
      [1.13, 0.7],
      [1.13, -2.55],
    ],
    -5.65,
  )
}

// Separate the braking annulus from its edge so the sport rotor has real bores.
// Each countersink opens onto the dark gap between the two cooling faces.
function drillRotor(b: Batches, radius: number, z: number) {
  const holes = [circle(0.078, 72)]
  for (let i = 0; i < 18; i++) {
    for (let j = 0; j < 3; j++) {
      const a = (i * TAU) / 18 + 0.047 * j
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
  const z = half - (sport ? 0.1 : 0.092)
  const r = rear ? 0.161 : 0.162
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
      [0.0001, z + 0.033],
      [0.069, z + 0.033],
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

// Evaluate the normal of the crown as a surface of revolution. This avoids
// creases where the stamp margins meet the flat part of a forged spoke.
function smoothFace(g: THREE.BufferGeometry, face: number, sport: boolean) {
  const p = g.getAttribute('position')
  const n = g.getAttribute('normal')
  const normal = new THREE.Vector3()
  const root = sport ? face - 0.032 : trackContour(face, 0)
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i)
    const radius = Math.hypot(x, y)
    if (radius <= 0.0740001 && Math.abs(z - root) < 1e-7) {
      n.setXYZ(i, 0, 0, 1)
      continue
    }
    if (sport || radius < 0.073 || radius > 0.2089) continue
    const t = (radius - 0.073) / 0.136
    if (Math.abs(z - trackContour(face, t)) > 1e-7) continue
    const slope = (0.018 * 12 * t * (1 - t) ** 2 - 0.016 * 7 * t ** 6) / 0.136
    normal.set((-x * slope) / radius, (-y * slope) / radius, 1).normalize()
    n.setXYZ(i, normal.x, normal.y, normal.z)
  }
}
function parts(b: Batches, finishes: Finishes, face: number, sport: boolean) {
  return (Object.keys(b) as (keyof Finishes)[]).flatMap((key) => {
    const geometry = b[key].geometry()
    if (!geometry.attributes.position.count) return []
    const g = key === 'rims' ? mergeVertices(geometry.deleteAttribute('normal'), 1e-6) : geometry
    if (g !== geometry) {
      g.computeVertexNormals()
      smoothFace(g, face, sport)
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
    const radius = rear ? 0.339 : 0.33,
      half = sport ? (rear ? 0.125 : 0.1175) : rear ? 0.1225 : 0.1125
    const lip = sport ? 0.251 : 0.239
    const x = rear ? 1.325 : -1.325
    const z = rear ? 0.772 : 0.767
    const moving = batches(),
      fixed = batches()
    const size = sport ? (rear ? '255/40ZR19' : '235/40ZR19') : rear ? '245/45R18' : '225/45R18'
    addTire(moving, radius - 0.00025, half - 0.00025, lip, size)
    const face = half - (sport ? (rear ? 0.02 : 0.015) : rear ? 0.009 : 0.0045)
    if (sport) addSportAlloy(moving, half, lip, rear, face)
    else addAlloy(moving, half, lip, rear, face)
    addBrakes(moving, fixed, half, rear, sport)
    const rotatingParts = parts(moving, finishes, face, sport)
    const stationaryParts = parts(fixed, finishes, face, sport)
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
