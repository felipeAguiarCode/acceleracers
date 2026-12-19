import * as THREE from 'three'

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

  // Sweep a tapered hollow-back casting out from the centre cover.
  // A rounded shoulder on either side keeps the long graphite highlight.
  spoke(angle: number, face: number) {
    // Radius, tangential half-width, face offset and depth of the flank.
    const stations = [
      [0.054, 0.027, -0.004, 0.028],
      [0.063, 0.031, 0.001, 0.032],
      [0.071, 0.033, 0.004, 0.034],
      [0.078, 0.031, 0.0046, 0.035],
      [0.085, 0.026, 0.005, 0.036],
      [0.095, 0.022, 0.006, 0.038],
      [0.108, 0.0195, 0.008, 0.038],
      [0.135, 0.017, 0.014, 0.038],
      [0.167, 0.0152, 0.022, 0.037],
      [0.19, 0.014, 0.028, 0.036],
      [0.203, 0.0136, 0.03, 0.033],
      [0.212, 0.014, 0.031, 0.026],
      [0.219, 0.015, 0.0313, 0.017],
      [0.226, 0.015, 0.031, 0.012],
      [0.231, 0.0135, 0.0304, 0.009],
      [0.235, 0.011, 0.029, 0.006],
    ]
    const section = [
      [-0.74, -1],
      [-0.94, -0.95],
      [-1, -0.81],
      [-1, -0.42],
      [-0.955, -0.26],
      [-0.845, -0.16],
      [-0.66, -0.083],
      [-0.42, -0.028],
      [0, 0],
      [0.42, -0.028],
      [0.66, -0.083],
      [0.845, -0.16],
      [0.955, -0.26],
      [1, -0.42],
      [1, -0.81],
      [0.94, -0.95],
      [0.74, -1],
      [0.55, -0.96],
      [0.44, -0.76],
      [0, -0.7],
      [-0.44, -0.76],
      [-0.55, -0.96],
    ]
    const first = this.vertices.length / 3
    stations.forEach(([r, half, offset, depth], i) => {
      for (const [w, z] of section) {
        const a = angle + (w * half) / r
        this.point(r * cos(a), r * sin(a), face + offset + depth * z)
      }
      if (i) this.stitch(first + (i - 1) * section.length, section.length)
    })
  }

  // The removable centre cover follows the six lobes of the spoke roots.
  cover(angle: number, face: number) {
    const rings = [
      [0.03, 0, 0.012],
      [0.033, 0, 0.012],
      [0.036, 0, 0.01],
      [0.039, 0.0007, 0.008],
      [0.049, 0.003, 0.006],
      [0.059, 0.005, 0.005],
      [0.065, 0.007, 0.005],
      [0.068, 0.009, 0.005],
      [0.069, 0.009, 0.004],
      [0.069, 0.009, -0.001],
    ]
    const first = this.vertices.length / 3
    const count = 96
    rings.forEach(([radius, lobe, z], i) => {
      for (let j = 0; j < count; j++) {
        const a = (TAU * j) / count
        const r = radius + lobe * (0.5 + 0.5 * cos(6 * a))
        this.point(r * cos(a + angle), r * sin(a + angle), face + z)
      }
      if (i) this.stitch(first + (i - 1) * count, count)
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
    rims: material('R34 • graphite alloy', 0x80858e, 0.715, 0.31),
    calipers: material('Brembo • gold', 0xffb73e, 0.53, 0.307),
    tire: material('Rubber', 0x171719, 0.018, 0.71),
    molded: material('Raised tyre markings', 0x2f3031, 0.05, 0.52),
    dark: material('Recesses', 0x08090b, 0.06, 0.8),
    hub: material('Steel flange', 0x313438, 0.52, 0.39),
    rotor: material('Vented rotor', 0x505054, 0.51, 0.51),
    red: material('GT-R enamel', 0xf30a13, 0.31, 0.22),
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
    red: new Batch(),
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
    '8': [
      [
        0.66, 2.5, 0, 3.2, 0, 4.35, 0.68, 5, 2.45, 5, 3.2, 4.3, 3.2, 3.2, 2.45, 2.5, 0.66, 2.5, 0, 1.93,
        0, 0.7, 0.7, 0, 2.5, 0, 3.2, 0.7, 3.2, 1.93, 2.45, 2.5,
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

function addBadge(b: Batches, z: number) {
  // Bright double border around the smoked cap.
  b.hub.disc(0, 0, z + 0.00015, 0.0307, 48)
  b.silver.lathe(
    [
      [0.026, z + 0.00042],
      [0.0272, z + 0.00042],
      [0.0276, z],
    ],
    48,
  )
  b.rims.lathe(
    [
      [0.0284, z + 0.0003],
      [0.0293, z + 0.0009],
      [0.0308, z + 0.0009],
      [0.0313, z - 0.0004],
    ],
    48,
  )
  const path = (points: number[][], scale = 1) =>
    points.map(([x, y]) => new THREE.Vector2(0.00115 * x * scale, 0.00115 * y * scale))
  b.silver.plate(
    path([
      [-1, 15],
      [-13, 15],
      [-17, 12],
      [-17, 6],
      [-14, 3],
      [-1, 3],
      [-1, 10],
      [-9, 10],
      [-9, 8],
      [-5, 8],
      [-5, 6],
      [-13, 6],
      [-13, 12],
      [-1, 12],
    ]),
    z + 0.001,
  )
  b.silver.plate(
    path([
      [0, 15],
      [16, 15],
      [16, 12],
      [10, 12],
      [10, 3],
      [6, 3],
      [6, 12],
      [0, 12],
    ]),
    z + 0.001,
  )
  const outer = [
    [-14, 1],
    [8, 1],
    [13, -2],
    [13, -7],
    [9, -10],
    [15, -16],
    [6, -16],
    [0, -10],
    [-5, -10],
    [-5, -16],
    [-12, -16],
    [-12, -3],
  ]
  const slot = [
    [-5, -3],
    [5, -3],
    [6, -4],
    [6, -6],
    [-5, -6],
  ]
  b.silver.plate(path(outer, 1.09), z + 0.0007, [path(slot, 0.82)])
  b.red.plate(path(outer), z + 0.0013, [path(slot)])
}

function addAlloy(b: Batches, half: number, lip: number, rear: boolean) {
  const edge = half - 0.0105
  const face = edge - 0.03
  const angle = rear ? -0.433 : 0.386
  b.hub.lathe([
    [lip, -edge],
    [0.222, -edge],
    [0.208, -edge + 0.01],
    [0.206, face - 0.036],
    [0.203, face - 0.019],
    [0.212, face - 0.015],
    [0.224, edge - 0.014],
    [lip, -edge],
  ])
  b.rims.lathe(
    [
      [0.208, face - 0.043],
      [0.204, face - 0.027],
      [0.204, face - 0.018],
      [0.205, face - 0.013],
      [0.208, face - 0.009],
      [0.212, face - 0.007],
      [0.214, face - 0.005],
      [0.218, edge - 0.017],
      [0.22, edge - 0.013],
      [0.221, edge - 0.008],
      [0.223, edge - 0.006],
      [0.226, edge - 0.0055],
      [0.227, edge - 0.004],
      [0.228, edge - 0.0015],
      [0.231, edge],
      [lip - 0.0015, edge],
      [lip, edge - 0.002],
      [lip, edge - 0.012],
      [lip - 0.006, edge - 0.017],
    ],
    96,
  )
  // Dark steel at the base of the wheel and a narrow cover seam.
  b.hub.lathe(
    [
      [0.0001, face - 0.001],
      [0.067, face - 0.001],
      [0.07, face - 0.004],
      [0.07, face - 0.029],
      [0.063, face - 0.037],
      [0.0002, face - 0.037],
    ],
    60,
  )
  b.rims.lathe(
    [
      [0.064, face - 0.0002],
      [0.068, face],
      [0.071, face - 0.001],
      [0.075, face - 0.005],
      [0.077, face - 0.009],
      [0.077, face - 0.024],
      [0.074, face - 0.031],
      [0.061, face - 0.036],
    ],
    72,
  )
  for (let i = 0; i < 6; i++) b.rims.spoke(angle + (i * TAU) / 6, face)
  b.rims.cover(angle, face)
  addBadge(b, face + 0.012)
  const valve = angle + PI + PI / 6
  const x = 0.211 * cos(valve),
    y = 0.211 * sin(valve)
  b.dark.lathe(
    [
      [0.003, face + 0.013],
      [0.004, face + 0.012],
      [0.005, face + 0.002],
      [0.007, face - 0.002],
      [0.007, face - 0.016],
    ],
    16,
    x,
    y,
  )
  b.silver.lathe(
    [
      [0.0001, face + 0.016],
      [0.003, face + 0.016],
      [0.0035, face + 0.015],
      [0.0035, face + 0.01],
    ],
    12,
    x,
    y,
  )
}

// Low relief lettering on the outboard face of each fixed caliper.
function addBrakeMark(b: Batches, x: number, z: number) {
  const plate = (p: number[][], offset: number, holes: number[][][] = []) => {
    const points = (a: number[][]) =>
      a.map(([u, v]) => new THREE.Vector2(x - v * 0.002, (offset + u + 3.7) * 0.002))
    b.dark.plate(points(p), z, holes.map(points))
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
function addBrakes(b: Batches, fixed: Batches, half: number, rear: boolean) {
  const z = half - 0.123
  const r = rear ? 0.15 : 0.162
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
    const mesh = new THREE.Mesh(geometry, finishes[key])
    mesh.name = key
    return [mesh]
  })
}

export function createWheels(parent: THREE.Group) {
  const finishes = createFinishes()
  const front: THREE.Group[] = [],
    spin: THREE.Group[] = []
  for (const rear of [false, true]) {
    const radius = 0.327,
      half = 0.1225
    const lip = 0.237
    const x = rear ? 1.3325 : -1.3325
    const z = rear ? 0.745 : 0.74
    const moving = batches(),
      fixed = batches()
    addTire(moving, radius - 0.00025, half - 0.00025, lip, '245/40ZR18')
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
        mesh.rotateZ(PI)
        if (side < 0) mesh.rotateX(PI)
        pivot.add(mesh)
      }
      if (!rear) front.push(pivot)
      spin.push(rotating)
    }
  }
  return { front, spin, rims: finishes.rims, calipers: finishes.calipers }
}
