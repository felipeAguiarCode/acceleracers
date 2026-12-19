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

  // Elliptical tooling across the face and a flatter inside surface give the
  // spokes their rounded, banana-shaped section without intersecting the nuts.
  spoke(angle: number, z: number) {
    const c = cos(angle),
      s = sin(angle)
    const sections = [
      // radius, tangential half width, rise, casting depth
      [0.047, 0.008, -0.004, 0.02],
      [0.054, 0.0065, 0.0001, 0.022],
      [0.061, 0.0102, 0.006, 0.024],
      [0.069, 0.0178, 0.0135, 0.03],
      [0.077, 0.021, 0.017, 0.035],
      [0.091, 0.0208, 0.02, 0.039],
      [0.106, 0.0198, 0.0205, 0.04],
      [0.12, 0.0187, 0.018, 0.04],
      [0.134, 0.018, 0.013, 0.039],
      [0.144, 0.0188, 0.007, 0.035],
      [0.151, 0.021, 0.002, 0.032],
      [0.157, 0.026, -0.001, 0.032],
      [0.163, 0.034, -0.004, 0.03],
    ]
    const rings = 12
    const start = this.vertices.length / 3
    sections.forEach(([radius, half, rise, depth], i) => {
      for (let j = 0; j < rings; j++) {
        const a = (j / rings - 0.5) * TAU
        const offset = half * sin(a)
        const arc = cos(a)
        const h = arc > 0 ? arc : -Math.sqrt(-arc)
        this.point(c * radius - s * offset, s * radius + c * offset, z + rise - depth * (1 - h) * 0.5)
      }
      if (i) this.stitch(start + (i - 1) * rings, rings)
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
    rims: material('Gunmetal • eight spoke', 0x636466, 0.67, 0.345),
    calipers: material('Front calipers', 0x4d5255, 0.53, 0.34),
    tire: material('Rubber', 0x171719, 0.018, 0.71),
    molded: material('Raised tyre markings', 0x2f3031, 0.05, 0.52),
    dark: material('Recesses', 0x08090b, 0.06, 0.8),
    hub: material('Steel flange', 0x313438, 0.52, 0.39),
    rotor: material('Brake face', 0x767678, 0.51, 0.51),
    silver: material('Polished aluminium', 0xf3f3ee, 0.828, 0.187),
    lettering: material('Crimson ring', 0xd53327, 0.39, 0.32),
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
    lettering: new Batch(),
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
    [lip + 0.03, half - 0.009],
    [radius - 0.082, half - 0.0035],
    [radius - 0.069, half - 0.0004],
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
        [lip + 0.029, half - 0.0091],
        [radius - 0.082, half - 0.0031],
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
  const emboss = (text: string, centre: number) => {
    const point = (i: number, j: number) => {
      const a = centre - (i - (text.length * 5 - 2) * 0.5) * 0.0121
      const r = radius - 0.067 + j * 0.0032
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
  emboss('YOKOHAMA', 1.34)
  emboss('ADVAN', 1.34 + PI)
}

function addHub(b: Batches, z: number, turn: number) {
  const circle = (r: number, n: number, x = 0, y = 0) =>
    Array.from(
      { length: n },
      (_, i) => new THREE.Vector2(x + r * cos((i * TAU) / n), y + r * sin((i * TAU) / n)),
    )
  const holes: THREE.Vector2[][] = [circle(0.031, 36)]
  for (let i = 0; i < 4; i++) {
    const a = turn + (i * TAU) / 4
    const x = 0.05715 * cos(a),
      y = 0.05715 * sin(a)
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
    b.hub.lathe(
      [
        [0.008, z - 0.0092],
        [0.0132, z - 0.0092],
        [0.0136, z - 0.0018],
      ],
      16,
      x,
      y,
    )
    b.silver.lathe(
      [
        [0.0002, z + 0.0064],
        [0.0099, z + 0.0064],
        [0.0116, z + 0.0043],
        [0.0116, z - 0.0076],
        [0.0119, z - 0.0087],
      ],
      6,
      x,
      y,
    )
    b.rotor.lathe(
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
  b.rims.plate(circle(0.076, 80), z, holes)

  b.rims.lathe(
    [
      [0.028, z + 0.004],
      [0.03, z + 0.004],
      [0.031, z + 0.003],
      [0.0313, z - 0.002],
    ],
    36,
  )
  b.silver.lathe(
    [
      [0.023, z + 0.014],
      [0.026, z + 0.013],
      [0.028, z + 0.011],
      [0.0285, z + 0.007],
      [0.0285, z + 0.003],
    ],
    36,
  )
  b.dark.disc(0, 0, z + 0.014, 0.0232, 36)
  b.lettering.lathe(
    [
      [0.0205, z + 0.01426],
      [0.022, z + 0.01426],
    ],
    36,
  )
  const insignia = [
    [-12, 12],
    [14, 12],
    [-6, -9],
    [10, -9],
    [12, -6],
    [11, -12],
    [-14, -12],
    [6, 9],
    [-11, 9],
    [-13, 6],
  ]
  b.silver.plate(
    insignia.map(([x, y]) => new THREE.Vector2(0.001 * x, 0.001 * y)),
    z + 0.01448,
  )
  b.silver.plate(
    [
      [-9, -1],
      [-7, 1],
      [9, 1],
      [7, -1],
    ].map(([x, y]) => new THREE.Vector2(0.001 * x, 0.001 * y)),
    z + 0.0147,
  )
}

function dishPlane(half: number, rear: boolean) {
  return half - (rear ? 0.078 : 0.059)
}

function addAlloy(b: Batches, half: number, lip: number, rear: boolean) {
  const edge = half - 0.01
  const face = dishPlane(half, rear)
  const angle = rear ? 0.097 : -0.108
  b.hub.lathe([
    [lip, -edge],
    [0.18, -edge],
    [0.165, -edge + 0.011],
    [0.162, face - 0.03],
    [0.158, face - 0.015],
    [0.164, face - 0.006],
    [0.185, edge - 0.018],
    [lip, -edge],
  ])
  b.rims.lathe([
    [0.162, face - 0.048],
    [0.157, face - 0.029],
    [0.155, face - 0.014],
    [0.155, face - 0.007],
    [0.156, face - 0.0035],
    [0.157, face - 0.002],
    [0.16, face - 0.001],
    [0.164, face - 0.0005],
    [0.168, face - 0.001],
    [0.17, face - 0.002],
  ])
  b.silver.lathe([
    [0.166, face - 0.005],
    [0.166, face],
    [0.168, face + 0.002],
    [0.169, face + 0.003],
    [0.17, face + 0.008],
    [0.176, edge - 0.013],
    [0.177, edge - 0.008],
    [0.179, edge - 0.005],
    [0.185, edge - 0.004],
    [0.186, edge - 0.003],
    [0.1865, edge - 0.001],
    [0.189, edge],
    [lip - 0.001, edge],
    [lip, edge - 0.001],
    [lip + 0.0005, edge - 0.004],
    [lip, edge - 0.017],
    [lip - 0.015, edge - 0.018],
  ])
  b.dark.lathe([
    [0.164, face + 0.0001],
    [0.166, face + 0.0001],
  ])
  b.rims.lathe(
    [
      [0.0759, face - 0.0002],
      [0.077, face - 0.001],
      [0.079, face - 0.004],
      [0.0795, face - 0.009],
      [0.0795, face - 0.026],
      [0.077, face - 0.029],
      [0.064, face - 0.03],
      [0.001, face - 0.03],
    ],
    80,
  )
  for (let i = 0; i < 8; i++) b.rims.spoke(angle + (i * PI) / 4, face)
  addHub(b, face, angle + PI / 8)
  const valve = angle - PI / 8
  const x = 0.169 * cos(valve),
    y = 0.169 * sin(valve)
  b.hub.lathe(
    [
      [0.003, face + 0.022],
      [0.004, face + 0.022],
      [0.004, face + 0.012],
      [0.006, face + 0.005],
      [0.007, face - 0.001],
    ],
    16,
    x,
    y,
  )
  b.silver.lathe(
    [
      [0.003, face + 0.022],
      [0.0035, face + 0.024],
      [0.0035, face + 0.027],
      [0.0025, face + 0.028],
    ],
    12,
    x,
    y,
  )
  b.hub.disc(x, y, face + 0.0281, 0.0025, 12)
}

// The rear axle retains its deep finned drums behind the cast wheels.
function addDrum(b: Batches, fixed: Batches, z: number) {
  b.hub.lathe(
    [
      [0.0002, z + 0.017],
      [0.068, z + 0.017],
      [0.076, z + 0.015],
      [0.095, z],
      [0.116, z - 0.002],
      [0.126, z - 0.006],
      [0.128, z - 0.012],
      [0.128, z - 0.058],
      [0.13, z - 0.06],
      [0.13, z - 0.064],
      [0.127, z - 0.065],
    ],
    64,
  )
  for (const r of [0.084, 0.092, 0.1, 0.108, 0.116])
    b.rotor.lathe(
      [
        [r, z + 0.001],
        [r + 0.0015, z + 0.001],
      ],
      48,
    )
  for (let i = 0; i < 48; i++) {
    const a = (i * TAU) / 48
    b.hub.lathe(
      [
        [0.108, z - 0.002],
        [0.124, z + 0.003],
        [0.13, z - 0.004],
        [0.13, z - 0.036],
        [0.128, z - 0.041],
      ],
      1,
      0,
      0,
      a,
      0.027,
    )
  }
  fixed.dark.lathe(
    [
      [0.119, z - 0.064],
      [0.129, z - 0.064],
      [0.129, z - 0.069],
      [0.126, z - 0.07],
      [0.0001, z - 0.07],
    ],
    64,
  )
}
function addBrakes(b: Batches, fixed: Batches, half: number, rear: boolean) {
  const z = dishPlane(half, rear) - 0.076
  if (rear) return addDrum(b, fixed, z + 0.021)
  const r = 0.1335
  b.rotor.lathe(
    [
      [0.074, z - 0.025],
      [0.076, z - 0.002],
      [0.078, z],
      [r - 0.001, z],
      [r, z - 0.0015],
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
    const y = 0.071 * k
    path.push([y, -Math.sqrt((r - 0.007) ** 2 - y * y), w, face - d, 0.075])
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
      r - 0.012,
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
    const radius = 0.31,
      half = rear ? 0.108 : 0.101
    const lip = 0.194
    const x = rear ? 1.1525 : -1.1525
    const z = 0.693
    const moving = batches(),
      fixed = batches()
    addTire(moving, radius - 0.00025, half - 0.0006, lip)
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
