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

  // A flared forged petal stretches toward the barrel. Sections are defined in
  // polar coordinates, keeping the leading edge concentric with the lip.
  petal(angle: number, z: number) {
    // Radius, half-width, crown elevation and fall across the outer shoulders.
    const stations = [
      [0.038, 0.018, -0.0004, 0.003],
      [0.048, 0.02, 0.001, 0.002],
      [0.062, 0.022, 0.0035, 0.003],
      [0.073, 0.026, 0.006, 0.004],
      [0.082, 0.03, 0.009, 0.005],
      [0.094, 0.035, 0.012, 0.006],
      [0.105, 0.039, 0.014, 0.006],
      [0.118, 0.045, 0.015, 0.007],
      [0.132, 0.053, 0.014, 0.008],
      [0.145, 0.06, 0.011, 0.008],
      [0.152, 0.064, 0.007, 0.007],
      [0.158, 0.066, 0.003, 0.007],
      [0.163, 0.068, -0.002, 0.006],
      [0.167, 0.071, -0.009, 0.004],
      [0.172, 0.08, -0.017, 0.002],
      [0.177, 0.088, -0.023, 0.001],
    ]
    // Dense sections around the edges retain a slim highlight along each spoke.
    const section = [
      [-0.89, -0.031],
      [-0.98, -0.028],
      [-1, -0.02],
      [-1, -0.009],
      [-0.975, -0.004],
      [-0.92, -0.0015],
      [-0.8, -0.0003],
      [-0.55, 0],
      [-0.27, 0],
      [0, 0],
      [0.27, 0],
      [0.55, 0],
      [0.8, -0.0003],
      [0.92, -0.0015],
      [0.975, -0.004],
      [1, -0.009],
      [1, -0.02],
      [0.98, -0.028],
      [0.89, -0.031],
    ]
    const first = this.vertices.length / 3
    stations.forEach(([radius, half, rise, drop], i) => {
      for (const [w, edge] of section) {
        const a = angle + (w * half) / radius
        this.point(radius * cos(a), radius * sin(a), z + rise + edge - w * w * drop)
      }
      if (i) this.stitch(first + (i - 1) * section.length, section.length)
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
    rims: material('Fuchs • satin black', 0x1f2022, 0.35, 0.376),
    calipers: material('Four-piston calipers', 0x343638, 0.53, 0.34),
    tire: material('Rubber', 0x171719, 0.018, 0.71),
    molded: material('Raised tyre markings', 0x2f3031, 0.05, 0.52),
    dark: material('Recesses', 0x08090b, 0.06, 0.8),
    hub: material('Steel flange', 0x313438, 0.52, 0.39),
    rotor: material('Vented rotor', 0x505054, 0.51, 0.51),
    silver: material('Polished aluminium', 0xf3f3ee, 0.76, 0.242),
    enamel: material('Red enamel', 0xcd1112, 0.21, 0.26),
    gold: material('Gilded crest', 0xf5b144, 0.46, 0.27),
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
    silver: new Batch(),
    calipers: new Batch(),
    enamel: new Batch(),
    gold: new Batch(),
  }
}

// The radial shoulder flows into a narrow bead at the polished lip.
function addTire(b: Batches, radius: number, half: number, lip: number) {
  const outside: Profile = [
    [lip - 0.011, half - 0.025],
    [lip - 0.003, half - 0.019],
    [lip + 0.001, half - 0.017],
    [lip + 0.008, half - 0.016],
    [lip + 0.017, half - 0.014],
    [lip + 0.023, half - 0.012],
    [lip + 0.027, half - 0.009],
    [radius - 0.072, half - 0.005],
    [radius - 0.066, half - 0.001],
    [radius - 0.06, half],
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
    [lip + 0.026, half - 0.0105],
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
        [lip + 0.027, half - 0.0084],
        [radius - 0.072, half - 0.0046],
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
    P: [[0, 0, 0, 5, 2.8, 5, 3.35, 4.45, 3.35, 3.1, 2.8, 2.5, 0, 2.5]],
    I: [[1.6, 0, 1.6, 5]],
    E: [
      [3.2, 5, 0, 5, 0, 0, 3.2, 0],
      [0, 2.5, 2.4, 2.5],
    ],
    R: [
      [0, 0, 0, 5, 2.7, 5, 3.2, 4.45, 3.2, 3, 2.7, 2.5, 0, 2.5],
      [1.2, 2.5, 3.4, 0],
    ],
    L: [[0, 5, 0, 0, 3.3, 0]],
    '7': [[0, 5, 3.5, 5, 1, 0]],
  }
  const emboss = (text: string, centre: number) => {
    const point = (i: number, j: number) => {
      const a = centre - (i - (text.length * 5 - 2) * 0.5) * 0.0121
      const r = radius - 0.064 + j * 0.00315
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
              [d - 0.0005, e, 0.00107, half + 0.0005, 0.0015],
              [d + Math.hypot(u - x, v - y) + 0.0005, e, 0.00107, half + 0.0005, 0.0015],
            ],
            0.00022,
          )
        }
      }
    }
  }
  emboss('PIRELLI', 1.27)
  emboss('P7', 1.27 + PI)
}

function addCrest(b: Batches, z: number) {
  // Small metal-and-enamel inlays on the lacquered centre caps.
  const plate = (batch: Batch, points: number[][], layer: number) => {
    batch.plate(
      points.map(([x, y]) => new THREE.Vector2(x * 0.0012, y * 0.0012)),
      z + layer * 0.00017,
    )
  }
  const shield = [
    [-14, 15],
    [-7, 17],
    [0, 17.6],
    [7, 17],
    [14, 15],
    [13, -4],
    [11, -9],
    [7, -13],
    [0, -17.5],
    [-7, -13],
    [-11, -9],
    [-13, -4],
  ]
  plate(b.gold, shield, 1)
  plate(
    b.dark,
    [
      [-12.9, 14],
      [-6, 15.6],
      [0, 16],
      [6, 15.6],
      [12.9, 14],
      [12.3, -4],
      [10.3, -8.5],
      [7, -12],
      [0, -16],
      [-7, -12],
      [-10.3, -8.5],
      [-12.3, -4],
    ],
    2,
  )
  plate(
    b.gold,
    [
      [-12, 14],
      [0, 15.5],
      [12, 14],
      [12, 11],
      [-12, 11],
    ],
    3,
  )
  plate(
    b.gold,
    [
      [-11.8, 10],
      [-0.55, 10],
      [-0.55, 0.6],
      [-11.8, 0.6],
    ],
    3,
  )
  plate(
    b.gold,
    [
      [0.55, -0.6],
      [11.7, -0.6],
      [11.5, -4],
      [9.7, -8.5],
      [6, -11.8],
      [0.55, -15],
    ],
    3,
  )
  for (let i = 0; i < 3; i++) {
    const y = 8.8 - i * 3
    plate(
      b.dark,
      [
        [-10.7, y],
        [-8, y - 0.55],
        [-7, y + 0.3],
        [-6.2, y - 0.65],
        [-3.5, y - 0.9],
        [-3.3, y - 1.6],
        [-8, y - 1.55],
      ],
      4,
    )
    plate(
      b.dark,
      [
        [3, -3 - i * 3],
        [10 - i * 1.5, -2.2 - i * 3],
        [9 - i * 1.5, -3.6 - i * 3],
        [3, -4 - i * 3],
      ],
      4,
    )
  }
  for (const y of [6, 1]) {
    plate(
      b.enamel,
      [
        [0.6, y],
        [11.7, y],
        [11.7, y + 2.4],
        [0.6, y + 2.4],
      ],
      3,
    )
    plate(
      b.enamel,
      [
        [-11 + (y === 1 ? 3 : 0), y - 12],
        [-0.6, y - 12],
        [-0.6, y - 9.6],
        [-11.5 + (y === 1 ? 1.6 : 0), y - 9.6],
      ],
      3,
    )
  }
  plate(
    b.gold,
    [
      [-5, 5],
      [5, 5],
      [4.7, -3.5],
      [0, -7],
      [-4.7, -3.5],
    ],
    5,
  )
  plate(
    b.dark,
    [
      [-4, 2],
      [-2, 4],
      [0, 3.5],
      [0.3, 1],
      [2, 0.4],
      [4, 2],
      [3, 0],
      [3, -3],
      [1, -5],
      [1.7, -2],
      [0, -1.5],
      [-3, -2],
      [-3, 0],
      [-2, -0.7],
      [-1, 2],
      [-3, 1.5],
    ],
    6,
  )
}

function addHub(b: Batches, z: number, turn: number) {
  const circle = (r: number, n: number, x = 0, y = 0) =>
    Array.from(
      { length: n },
      (_, i) => new THREE.Vector2(x + r * cos((i * TAU) / n), y + r * sin((i * TAU) / n)),
    )
  const holes: THREE.Vector2[][] = [circle(0.031, 36)]
  for (let i = 0; i < 5; i++) {
    const a = turn + (i * TAU) / 5
    const x = 0.065 * cos(a),
      y = 0.065 * sin(a)
    holes.push(circle(0.0155, 16, x, y))
    b.rims.lathe(
      [
        [0.013, z - 0.01],
        [0.0136, z - 0.0022],
        [0.014, z - 0.0011],
        [0.0155, z],
      ],
      16,
      x,
      y,
    )
    b.dark.lathe(
      [
        [0.008, z - 0.0092],
        [0.0132, z - 0.0092],
        [0.0136, z - 0.0018],
      ],
      16,
      x,
      y,
    )
    b.hub.lathe(
      [
        [0.0002, z + 0.012],
        [0.0099, z + 0.012],
        [0.0116, z + 0.01],
        [0.0116, z - 0.0076],
        [0.0119, z - 0.0087],
      ],
      6,
      x,
      y,
    )
    b.dark.lathe(
      [
        [0.011, z - 0.008],
        [0.013, z - 0.008],
        [0.0134, z - 0.01],
      ],
      16,
      x,
      y,
    )
  }

  b.rims.plate(circle(0.087, 80), z, holes)
  b.dark.lathe(
    [
      [0.029, z + 0.001],
      [0.031, z + 0.001],
      [0.032, z - 0.003],
    ],
    48,
  )
  b.rims.lathe(
    [
      [0.024, z + 0.006],
      [0.028, z + 0.005],
      [0.03, z + 0.003],
      [0.03, z],
    ],
    48,
  )
  b.rims.disc(0, 0, z + 0.006, 0.0242, 48)
  addCrest(b, z + 0.0061)
}

// Axial offset of the centre cap, independent of the rolled outer bead.
function dishPlane(half: number, rear: boolean) {
  return half - (rear ? 0.059 : 0.026)
}

function addAlloy(b: Batches, half: number, lip: number, rear: boolean) {
  const edge = half - 0.011
  const face = dishPlane(half, rear)
  const bowl = face - 0.019
  const angle = PI / 2 + (rear ? 0.16 : -0.11)
  b.hub.lathe([
    [lip, -edge],
    [0.185, -edge],
    [0.18, -edge + 0.01],
    [0.174, bowl - 0.039],
    [0.175, bowl - 0.007],
    [0.186, bowl - 0.004],
    [0.198, edge - 0.018],
    [lip, -edge],
  ])
  b.rims.lathe([
    [0.173, bowl - 0.056],
    [0.168, bowl - 0.03],
    [0.166, bowl - 0.02],
    [0.166, bowl - 0.008],
    [0.168, bowl - 0.003],
    [0.171, bowl],
    [0.178, bowl + 0.001],
    [0.184, bowl - 0.002],
  ])
  b.silver.lathe([
    [0.179, bowl - 0.003],
    [0.179, bowl + 0.001],
    [0.181, bowl + 0.004],
    [0.183, bowl + 0.006],
    [0.185, bowl + 0.008],
    [0.19, edge - 0.012],
    [0.193, edge - 0.007],
    [0.195, edge - 0.005],
    [0.201, edge - 0.004],
    [0.202, edge - 0.003],
    [0.203, edge - 0.001],
    [0.205, edge],
    [lip - 0.001, edge],
    [lip, edge - 0.001],
    [lip + 0.0005, edge - 0.004],
    [lip, edge - 0.017],
    [lip - 0.015, edge - 0.018],
  ])
  b.rims.lathe([
    [0.0869, face - 0.0001],
    [0.088, face - 0.0004],
    [0.09, face - 0.0015],
    [0.092, face - 0.003],
    [0.093, face - 0.005],
    [0.094, face - 0.012],
    [0.094, face - 0.032],
    [0.09, face - 0.04],
    [0.001, face - 0.04],
  ])
  for (let i = 0; i < 5; i++) b.rims.petal(angle + (i * TAU) / 5, face)
  addHub(b, face, angle + PI / 5)
  const valve = angle + (3 * PI) / 5
  const x = 0.181 * cos(valve),
    y = 0.181 * sin(valve)
  b.dark.lathe(
    [
      [0.003, bowl + 0.025],
      [0.004, bowl + 0.025],
      [0.004, bowl + 0.012],
      [0.005, bowl + 0.008],
      [0.007, bowl],
    ],
    16,
    x,
    y,
  )
  b.hub.disc(x, y, bowl + 0.0252, 0.003, 16)
}
function addBrakes(b: Batches, fixed: Batches, half: number, rear: boolean) {
  const z = dishPlane(half, rear) - 0.094
  const r = rear ? 0.1545 : 0.152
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
    const rad = 0.099 + i * 0.009
    b.hub.lathe(
      [
        [rad, z + 0.00016],
        [rad + 0.0006, z + 0.00016],
      ],
      72,
    )
  }
  // Vanes connect the two rotor plates. The dark marks follow the swept
  // drill pattern on the outer face.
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
    for (let j = 0; j < 3; j++) {
      const a = (i * TAU) / 32 + j * 0.024
      const rad = 0.106 + j * 0.017 + (i % 2) * 0.006
      b.dark.disc(rad * cos(a), rad * sin(a), z + 0.0004, 0.00285, 8)
    }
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
    const y = 0.083 * k
    path.push([y, -Math.sqrt((r - 0.014) ** 2 - y * y), w, face - d, 0.075])
  }
  c.blade(PI / 2, path, 0.004)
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
    const radius = rear ? 0.314 : 0.316,
      half = rear ? 0.1245 : 0.1065
    const lip = 0.21
    const x = rear ? 1.136 : -1.136
    const z = rear ? 0.746 : 0.716
    const moving = batches(),
      fixed = batches()
    addTire(moving, radius - 0.00025, half - 0.00025, lip)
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
