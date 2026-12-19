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
    rims: material('RS • champagne mesh', 0xdfb879, 0.71, 0.343),
    calipers: material('Fixed brake calipers', 0x393c40, 0.53, 0.34),
    tire: material('Rubber', 0x171719, 0.018, 0.71),
    molded: material('Raised tyre markings', 0x2f3031, 0.05, 0.52),
    dark: material('Recesses', 0x08090b, 0.06, 0.8),
    hub: material('Steel flange', 0x313438, 0.52, 0.39),
    rotor: material('Vented rotor', 0x505054, 0.51, 0.51),
    silver: material('Polished aluminium', 0xf3f3ee, 0.761, 0.205),
    gold: material('Cap lettering', 0xffc547, 0.46, 0.29),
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
    [lip + 0.026, half - 0.008],
    [radius - 0.071, half - 0.004],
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
        [radius - 0.071, half - 0.0036],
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
  emboss('YOKOHAMA', 1.34)
  emboss('ADVAN', 1.34 + PI)
}

// The nut and emblem cover the bolt circle. Each glyph is a thin raised inlay.
function addCenterCap(b: Batches, z: number) {
  b.dark.lathe(
    [
      [0.032, z + 0.007],
      [0.049, z + 0.007],
      [0.051, z + 0.006],
      [0.051, z + 0.004],
    ],
    48,
  )
  b.silver.lathe(
    [
      [0.032, z + 0.023],
      [0.041, z + 0.023],
      [0.044, z + 0.021],
      [0.045, z + 0.018],
      [0.045, z + 0.009],
      [0.048, z + 0.006],
    ],
    6,
    0,
    0,
    PI / 6,
  )
  b.silver.lathe(
    [
      [0.029, z + 0.024],
      [0.032, z + 0.024],
      [0.035, z + 0.023],
      [0.035, z + 0.019],
    ],
    48,
  )
  b.dark.disc(0, 0, z + 0.0241, 0.03, 48)
  b.gold.lathe(
    [
      [0.027, z + 0.02433],
      [0.028, z + 0.02433],
    ],
    48,
  )
  const points = (coords: number[][], offset: number) =>
    coords.map(([x, y]) => new THREE.Vector2(0.001 * (x + offset + (y - 7) * 0.19), 0.001 * (y - 7)))
  // Compound bowls in the two Bs.
  for (const offset of [-20, -6.5]) {
    const outside = points(
      [
        [0, 0],
        [9.5, 0],
        [12, 2.5],
        [12, 5.6],
        [10.4, 7],
        [12, 8.5],
        [12, 11.5],
        [9.4, 14],
        [0, 14],
      ],
      offset,
    )
    const inside = [2.6, 8.25].map((y) =>
      points(
        [
          [4, y],
          [7.6, y],
          [8.5, y + 0.9],
          [8.5, y + 2.1],
          [7.6, y + 3],
          [4, y + 3],
        ],
        offset,
      ),
    )
    b.gold.plate(outside, z + 0.0245, inside)
  }
  b.gold.plate(
    points(
      [
        [0, 0],
        [9.5, 0],
        [12, 2.5],
        [12, 6.1],
        [10, 8.1],
        [4.9, 8.8],
        [4.1, 9.6],
        [4.1, 10.4],
        [5, 11.2],
        [11.8, 11.2],
        [11.8, 14],
        [2.6, 14],
        [0, 11.5],
        [0, 8],
        [2.5, 5.8],
        [7.2, 5.25],
        [7.9, 4.45],
        [7.9, 3.6],
        [7.2, 2.8],
        [0, 2.8],
      ],
      7,
    ),
    z + 0.0245,
  )
}

// Each pair branches from the centre cover and crosses its neighbour before
// reaching the bolted flange. The angled blades have genuinely open windows.
function addMesh(b: Batches, face: number, angle: number) {
  const count = 17
  const step = TAU / count
  for (let i = 0; i < count; i++) {
    const a = angle + i * step
    for (const side of [-1, 1]) {
      const start = a + side * step * 0.045
      const end = a + side * step * 1.25
      const x = 0.051 * cos(start),
        y = 0.051 * sin(start)
      const dx = 0.168 * cos(end) - x,
        dy = 0.168 * sin(end) - y
      const heading = Math.atan2(dy, dx)
      const along = x * cos(heading) + y * sin(heading)
      const across = y * cos(heading) - x * sin(heading)
      const length = Math.hypot(dx, dy)
      const stations = [
        [0, 0.0065, 0.004, 0.014],
        [0.09, 0.0057, 0.006, 0.016],
        [0.22, 0.005, 0.007, 0.018],
        [0.37, 0.00465, 0.006, 0.019],
        [0.55, 0.00475, 0.004, 0.019],
        [0.78, 0.0048, 0.0005, 0.017],
        [0.91, 0.0055, -0.004, 0.016],
        [0.97, 0.0064, -0.008, 0.015],
        [1, 0.009, -0.012, 0.014],
      ]
      const spans: Section[] = stations.map(([t, half, top, thick]) => [
        along + t * length,
        across - side * 0.003 * sin(t * PI),
        half,
        face + top + 0.00012 * side,
        thick,
      ])
      b.rims.blade(heading, spans, 0.00145)
    }
  }
  b.rims.lathe([
    [0.046, face + 0.002],
    [0.048, face + 0.006],
    [0.05, face + 0.007],
    [0.052, face + 0.007],
    [0.054, face + 0.006],
    [0.055, face + 0.003],
    [0.056, face - 0.001],
    [0.064, face - 0.006],
    [0.07, face - 0.008],
    [0.074, face - 0.01],
    [0.075, face - 0.012],
    [0.075, face - 0.024],
    [0.07, face - 0.032],
    [0.002, face - 0.032],
  ])
  // The narrow split marks the removable centre cover.
  b.dark.lathe(
    [
      [0.074, face - 0.012],
      [0.0754, face - 0.012],
      [0.0754, face - 0.017],
    ],
    80,
  )
  addCenterCap(b, face)
}

function dishPlane(half: number, rear: boolean) {
  return half - (rear ? 0.051 : 0.036)
}

function addAlloy(b: Batches, half: number, lip: number, rear: boolean) {
  const edge = half - 0.011
  const face = dishPlane(half, rear)
  const bowl = face - 0.012
  const angle = PI / 2 + (rear ? 0.11 : -0.036)
  b.hub.lathe([
    [lip, -edge],
    [0.186, -edge],
    [0.178, -edge + 0.01],
    [0.174, bowl - 0.031],
    [0.175, bowl - 0.007],
    [0.186, bowl - 0.004],
    [0.198, edge - 0.018],
    [lip, -edge],
  ])
  b.rims.lathe([
    [0.171, bowl - 0.04],
    [0.163, bowl - 0.029],
    [0.162, bowl - 0.007],
    [0.163, bowl - 0.001],
    [0.164, bowl + 0.001],
    [0.166, bowl + 0.001],
    [0.168, bowl],
    [0.169, bowl - 0.005],
  ])
  b.silver.lathe([
    [0.1675, bowl - 0.003],
    [0.168, bowl + 0.0004],
    [0.169, bowl + 0.0015],
    [0.17, bowl + 0.0017],
    [0.172, bowl + 0.0005],
    [0.18, bowl + 0.0005],
    [0.182, bowl + 0.001],
    [0.183, bowl + 0.003],
    [0.184, bowl + 0.006],
    [0.185, bowl + 0.009],
    [0.191, edge - 0.012],
    [0.193, edge - 0.008],
    [0.195, edge - 0.006],
    [0.2, edge - 0.005],
    [0.202, edge - 0.003],
    [0.2025, edge - 0.001],
    [0.205, edge],
    [lip - 0.001, edge],
    [lip, edge - 0.001],
    [lip, edge - 0.004],
    [lip, edge - 0.017],
    [lip - 0.015, edge - 0.018],
  ])
  addMesh(b, face, angle)
  // Individual six-point screws seat against a dark washer on the flange.
  const bolts = 34
  for (let i = 0; i < bolts; i++) {
    const a = angle + (i * TAU) / bolts
    const x = 0.176 * cos(a),
      y = 0.176 * sin(a)
    b.hub.disc(x, y, bowl + 0.001, 0.0058, 10)
    b.silver.lathe(
      [
        [0.002, bowl + 0.0055],
        [0.0038, bowl + 0.0055],
        [0.0048, bowl + 0.0048],
        [0.0048, bowl + 0.0006],
      ],
      6,
      x,
      y,
      a,
    )
    b.dark.disc(x, y, bowl + 0.0056, 0.00195, 6)
  }
  const valve = angle + (TAU * 8.5) / bolts
  const x = 0.181 * cos(valve),
    y = 0.181 * sin(valve)
  b.dark.lathe(
    [
      [0.003, bowl + 0.024],
      [0.004, bowl + 0.024],
      [0.004, bowl + 0.012],
      [0.005, bowl + 0.008],
      [0.007, bowl],
    ],
    16,
    x,
    y,
  )
  b.silver.lathe(
    [
      [0.002, bowl + 0.027],
      [0.003, bowl + 0.026],
      [0.003, bowl + 0.023],
    ],
    12,
    x,
    y,
  )
  b.hub.disc(x, y, bowl + 0.0272, 0.002, 12)
}

function addBrakes(b: Batches, fixed: Batches, half: number, rear: boolean) {
  const z = dishPlane(half, rear) - 0.08
  const r = rear ? 0.137 : 0.138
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
      const rad = 0.098 + j * 0.014 + (i % 2) * 0.004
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
    const y = 0.071 * k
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
    const radius = 0.312,
      half = rear ? 0.1135 : 0.1075
    const lip = 0.211
    const x = rear ? 1.215 : -1.215
    const z = 0.716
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
