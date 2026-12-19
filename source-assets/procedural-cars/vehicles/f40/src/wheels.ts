import * as THREE from 'three'

type Profile = [radius: number, z: number][]
type Section = [radius: number, offset: number, halfWidth: number, top: number, thickness: number]

const { cos, sin, PI } = Math
const TAU = 2 * PI

// Each batch is one indexed mesh, including repeated little details such as lug
// sockets, brake vents, rim bolts and tyre sipes. Dimensions are in metres.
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

  lathe(profile: Profile, count = 96, x = 0, y = 0, start = 0, span = TAU) {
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

  // Speedline star. Each spoke has a flat web, a raised perimeter and a
  // recessed cast face. The five roots meet at the flats of a pentagon.
  spoke(angle: number, z: number) {
    const c = cos(angle),
      s = sin(angle)
    const vertex = (x: number, y: number, height: number) =>
      this.point(x * c - y * s, x * s + y * c, z + height)
    const root = 0.074
    const width = root * Math.tan(PI / 5)
    const n = 16
    const first = this.vertices.length / 3
    for (let j = 0; j <= n; j++) {
      const y = width * ((2 * j) / n - 1)
      const mult = 0.0668 / Math.hypot(root, y)
      vertex(root * mult, y * mult, -0.00004)
    }
    for (let j = 0; j <= n; j++) vertex(root, width * ((2 * j) / n - 1), 0)
    this.stitch(first, n + 1, false)

    // In local XY the outline winds counterclockwise. Walking from the
    // perimeter toward the centre of a spoke therefore uses reversed rings.
    const rings = [
      [0, -0.034],
      [0, -0.0045],
      [0.00055, -0.0018],
      [0.0017, -0.0004],
      [0.0035, 0],
      [0.006, 0],
      [0.007, -0.00035],
      [0.0115, -0.0049],
      [0.013, -0.0053],
    ]
    const start = this.vertices.length / 3
    for (const [offset, height] of rings) {
      const inner = root + offset - 0.0035
      const outer = 0.163 - offset * 0.95
      const base = width + 0.003 - offset * 1.22
      const tip = 0.028 - offset * 0.7
      const y = tip * 0.8
      const arc: [number, number][] = [
        [inner, -base + 0.003],
        [inner, base - 0.003],
        [inner + 0.002, base],
        [inner + 0.008, base - 0.002],
        [outer - 0.009, tip + 0.001],
        [outer - 0.003, tip + 0.0005],
        [outer - 0.001, tip],
        [outer, y],
        [outer + 0.0017, y * 0.45],
        [outer + 0.002, 0],
        [outer + 0.0017, -y * 0.45],
        [outer, -y],
        [outer - 0.001, -tip],
        [outer - 0.003, -tip - 0.0005],
        [outer - 0.009, -tip - 0.001],
        [inner + 0.008, -base + 0.002],
        [inner + 0.002, -base],
      ]
      const index = this.vertices.length / 3
      for (const [x, y] of arc) vertex(x, y, height)
      if (index > start) this.stitch(index - arc.length, arc.length)
    }
    const end = this.vertices.length / 3 - 17
    const center = vertex(0.118, 0, -0.0053)
    for (let k = 0; k < 17; k++) this.triangles.push(center, end + ((k + 1) % 17), end + k)
  }

  wire(points: THREE.Vector3[], radius: number) {
    const path = new THREE.CatmullRomCurve3(points)
    const tube = new THREE.TubeGeometry(path, points.length * 4, radius, 7, false)
    const offset = this.vertices.length / 3
    const attribute = tube.attributes.position
    for (let i = 0; i < attribute.count; i++) {
      this.point(attribute.getX(i), attribute.getY(i), attribute.getZ(i))
    }
    for (const index of tube.index!.array) this.triangles.push(offset + index)
    tube.dispose()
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
    rims: material('Speedline • argento', 0xe4e6e9, 0.65, 0.31),
    calipers: material('Pinze • antracite', 0x353638, 0.44, 0.34),
    tire: material('Pneumatico', 0x17181c, 0.03, 0.63),
    molded: material('Rilievi', 0x24262a, 0.01, 0.52),
    dark: material('Incavi', 0x060709, 0.06, 0.81),
    hub: material('Mozzo', 0x38383b, 0.62, 0.38),
    rotor: material('Disco • ghisa', 0x5c5a58, 0.45, 0.51),
    silver: material('Finitura lucida', 0xe6e8e9, 0.85, 0.175),
    lettering: material('Firma', 0xffeed7, 0.25, 0.44),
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

function addTire(b: Batches, radius: number, half: number, lip: number) {
  const outside: Profile = [
    [lip - 0.012, half - 0.027],
    [lip - 0.004, half - 0.013],
    [lip + 0.001, half - 0.009],
    [lip + 0.005, half - 0.008],
    [lip + 0.011, half - 0.005],
    [lip + 0.015, half - 0.004],
    [lip + 0.017, half - 0.005],
    [radius - 0.049, half - 0.001],
    [radius - 0.038, half],
    [radius - 0.026, half - 0.002],
    [radius - 0.015, half - 0.006],
    [radius - 0.007, half - 0.012],
    [radius - 0.002, half - 0.021],
    [radius, half - 0.03],
  ]
  const tread: Profile = []
  for (const fraction of [0.52, 0.15, -0.15, -0.52]) {
    const z = half * fraction
    tread.push(
      [radius, z + 0.005],
      [radius - 0.001, z + 0.004],
      [radius - 0.005, z + 0.0035],
      [radius - 0.005, z - 0.0035],
      [radius - 0.001, z - 0.004],
      [radius, z - 0.005],
    )
    b.dark.lathe(
      [
        [radius - 0.003, z + 0.0037],
        [radius - 0.003, z - 0.0037],
      ],
      88,
    )
  }
  const inside: Profile = [...outside].reverse().map(([r, z]) => [r, -z])
  b.tire.lathe([...outside, ...tread, ...inside], 108)

  for (let n = 0; n < 72; n++) {
    const a = (n * TAU) / 72 + sin(n * 2.3) * 0.006
    const cut: [number, number, number][] = [
      [radius + 0.00025, half * 0.555, 0.05],
      [radius + 0.00025, half - 0.03, 0.019],
      [radius - 0.00175, half - 0.021, 0.011],
      [radius - 0.00675, half - 0.012, 0.005],
      [radius - 0.01475, half - 0.006, 0.002],
      [radius - 0.02575, half - 0.002, 0],
    ]
    b.dark.sipe(a, cut.slice().reverse(), 0.005)
    b.dark.sipe(
      a + 0.027,
      cut.map(([r, z, t]) => [r, -z, t]),
      0.005,
    )
  }

  // Repeat a small moulded "P ZERO" on opposite arcs, using strokes in the
  // sidewall plane so exported wheels do not depend on a font or canvas.
  const pitch = 0.019
  const lettering: [number, number][][] = [
    [
      [0, 0],
      [0, 5],
      [3, 5],
      [3, 2.5],
      [0, 2.5],
    ],
    [
      [5, 5],
      [8, 5],
      [5, 0],
      [8, 0],
    ],
    [
      [12, 5],
      [9.5, 5],
      [9.5, 0],
      [12, 0],
    ],
    [
      [9.5, 2.5],
      [11.5, 2.5],
    ],
    [
      [13.5, 0],
      [13.5, 5],
      [16.5, 5],
      [16.5, 2.5],
      [13.5, 2.5],
    ],
    [
      [15, 2.5],
      [16.5, 0],
    ],
    [
      [18, 0],
      [18, 5],
      [21, 5],
      [21, 0],
      [18, 0],
    ],
  ]
  for (const center of [PI * 0.35, PI * 1.35]) {
    const point = ([x, y]: [number, number]) => {
      const a = center - (x - 10.5 + y * 0.24) * pitch
      const r = radius - 0.0427 + y * 0.00203
      return [cos(a) * r, sin(a) * r]
    }
    for (const line of lettering) {
      for (let i = 1; i < line.length; i++) {
        const [x, y] = point(line[i - 1]),
          [x2, y2] = point(line[i])
        const angle = Math.atan2(y2 - y, x2 - x)
        const u = x * cos(angle) + y * sin(angle),
          v = y * cos(angle) - x * sin(angle)
        const len = Math.hypot(x2 - x, y2 - y)
        b.molded.blade(
          angle,
          [
            [u - 0.0009, v, 0.0011, half + 0.0006, 0.002],
            [u + len + 0.0009, v, 0.0011, half + 0.0006, 0.002],
          ],
          0.00026,
        )
      }
    }
  }
  // Mould marks, narrow witness rings and a chevron index band.
  for (const [r, z] of [
    [radius - 0.046, half - 0.0006],
    [radius - 0.03, half - 0.0012],
    [lip + 0.011, half - 0.005],
  ]) {
    b.molded.lathe([
      [r - 0.0011, z - 0.0002],
      [r, z + 0.00095],
      [r + 0.0012, z - 0.0002],
    ])
  }
  for (let i = 0; i < 4; i++) {
    const a = (i * PI) / 2
    for (let j = 0; j < 13; j++) {
      b.molded.lathe(
        [
          [radius - 0.044, half - 0.0003],
          [radius - 0.037, half + 0.00045],
          [radius - 0.032, half - 0.00062],
        ],
        2,
        0,
        0,
        a + j * 0.018,
        0.011,
      )
    }
  }
}

// The rear outer half of the three-piece rim is visibly deeper.
function dishPlane(half: number, rear: boolean) {
  return half - (rear ? 0.083 : 0.046)
}

function addAlloy(b: Batches, half: number, lip: number, rear: boolean) {
  const z = half - 0.009
  const face = dishPlane(half, rear)
  const angle = PI / 2 + (rear ? 0.138 : -0.12)
  // Anodised inner barrel, machined lip, centre casting and inner register.
  b.hub.lathe([
    [lip - 0.004, -half + 0.019],
    [lip - 0.02, -half + 0.019],
    [0.19, -half + 0.03],
    [0.19, face - 0.029],
    [0.186, face - 0.016],
    [0.202, face - 0.012],
    [lip, face - 0.012],
    [lip, -half + 0.019],
  ])
  b.silver.lathe(
    [
      [0.189, face - 0.015],
      [0.192, face - 0.008],
      [0.198, face - 0.006],
      [0.203, face - 0.003],
      [0.205, face + 0.004],
      [0.2055, z - 0.019],
      [0.2065, z - 0.014],
      [0.209, z - 0.008],
      [0.215, z - 0.002],
      [lip - 0.007, z],
      [lip - 0.002, z],
      [lip + 0.0004, z - 0.002],
      [lip + 0.0008, z - 0.005],
      [lip, z - 0.014],
    ],
    100,
  )
  b.hub.lathe(
    [
      [0.2033, face - 0.003],
      [0.2051, face + 0.0005],
    ],
    100,
  )
  b.rims.lathe(
    [
      [0.188, face - 0.029],
      [0.161, face - 0.029],
      [0.158, face - 0.026],
      [0.158, face - 0.007],
      [0.1588, face - 0.003],
      [0.16, face - 0.001],
      [0.162, face],
      [0.164, face],
      [0.165, face - 0.001],
      [0.1668, face - 0.004],
      [0.1695, face - 0.005],
      [0.191, face - 0.005],
      [0.193, face - 0.006],
      [0.194, face - 0.01],
      [0.191, face - 0.025],
      [0.188, face - 0.029],
    ],
    100,
  )
  b.rims.lathe(
    [
      [0.0001, face - 0.018],
      [0.049, face - 0.018],
      [0.052, face - 0.017],
      [0.055, face - 0.015],
      [0.059, face - 0.008],
      [0.063, face - 0.0025],
      [0.065, face - 0.0005],
      [0.067, face],
      [0.068, face - 0.00035],
    ],
    80,
  )
  b.rims.lathe(
    [
      [0.0001, face - 0.026],
      [0.087, face - 0.026],
      [0.09, face - 0.032],
      [0.087, face - 0.041],
      [0.0001, face - 0.041],
    ],
    60,
  )
  for (let n = 0; n < 5; n++) b.rims.spoke(angle + (n * TAU) / 5, face)

  // Twenty-five separate assembly fasteners with dished washers.
  for (let n = 0; n < 25; n++) {
    const a = angle + ((n + 0.5) * TAU) / 25
    const x = cos(a) * 0.179,
      y = sin(a) * 0.179
    b.hub.lathe(
      [
        [0.003, face - 0.003],
        [0.0065, face - 0.003],
        [0.007, face - 0.006],
      ],
      12,
      x,
      y,
    )
    b.silver.lathe(
      [
        [0.0001, face + 0.002],
        [0.004, face + 0.002],
        [0.0055, face + 0.0004],
        [0.0055, face - 0.004],
      ],
      6,
      x,
      y,
    )
    b.hub.disc(x, y, face + 0.00215, 0.0021, 6)
  }
  // Valve stem just inside the flange, at the edge of one spoke.
  const valveAngle = angle + 0.29
  const vx = 0.199 * cos(valveAngle),
    vy = 0.199 * sin(valveAngle)
  b.hub.lathe(
    [
      [0.0001, face + 0.024],
      [0.0044, face + 0.024],
      [0.0047, face + 0.023],
      [0.0047, face + 0.007],
      [0.0068, face + 0.004],
      [0.0076, face - 0.007],
    ],
    16,
    vx,
    vy,
  )
  b.silver.lathe(
    [
      [0.0048, face + 0.01],
      [0.0048, face + 0.0085],
    ],
    16,
    vx,
    vy,
  )

  // Single centre lock with a hollow spindle, steel retaining pin and loop.
  b.silver.lathe(
    [
      [0.023, face - 0.007],
      [0.04, face - 0.007],
      [0.043, face - 0.009],
      [0.044, face - 0.014],
      [0.047, face - 0.015],
      [0.048, face - 0.019],
    ],
    48,
  )
  b.hub.lathe(
    [
      [0.024, face - 0.005],
      [0.041, face - 0.005],
      [0.042, face - 0.008],
    ],
    48,
  )
  b.silver.lathe(
    [
      [0.021, face + 0.014],
      [0.0375, face + 0.014],
      [0.041, face + 0.01],
      [0.041, face - 0.003],
      [0.039, face - 0.006],
    ],
    6,
  )
  b.hub.lathe(
    [
      [0.0205, face + 0.005],
      [0.0205, face + 0.019],
      [0.023, face + 0.021],
      [0.026, face + 0.021],
      [0.028, face + 0.019],
      [0.028, face + 0.013],
    ],
    40,
  )
  b.dark.disc(0, 0, face + 0.0051, 0.021, 40)
  const clip = [
    [0, -0.028, 0.019],
    [0, 0.028, 0.019],
    [0.001, 0.038, 0.009],
    [0.007, 0.045, 0.006],
    [0.016, 0.042, 0.008],
    [0.015, 0.031, 0.014],
    [0.023, 0.022, 0.018],
    [0.03, 0.012, 0.014],
    [0.031, -0.004, 0.014],
    [0.02, -0.03, 0.015],
  ]
  b.silver.wire(
    clip.map(
      ([x, y, dz]) =>
        new THREE.Vector3(x * cos(angle) - y * sin(angle), x * sin(angle) + y * cos(angle), face + dz),
    ),
    0.0018,
  )
}

function addBrakes(b: Batches, fixed: Batches, half: number, rear: boolean) {
  const r = 0.162,
    z = dishPlane(half, rear) - 0.081
  b.rotor.lathe([
    [0.088, z - 0.027],
    [0.09, z - 0.002],
    [0.091, z],
    [r - 0.002, z],
    [r, z - 0.002],
    [r, z - 0.031],
    [r - 0.002, z - 0.033],
    [0.089, z - 0.033],
  ])
  b.hub.lathe([
    [0.001, z + 0.013],
    [0.073, z + 0.013],
    [0.079, z + 0.011],
    [0.085, z + 0.004],
    [0.096, z + 0.003],
    [0.098, z],
    [0.098, z - 0.018],
  ])
  for (let i = 0; i < 15; i++) {
    const a = (i * TAU) / 15
    b.silver.disc(cos(a) * 0.088, sin(a) * 0.088, z + 0.0045, 0.0047, 8)
    b.hub.disc(cos(a) * 0.088, sin(a) * 0.088, z + 0.0047, 0.0028, 6)
    for (let j = 0; j < 5; j++) {
      const distance = r - 0.01 - 0.009 * j
      const angle = a + j * 0.031
      b.dark.disc(cos(angle) * distance, sin(angle) * distance, z + 0.00026, 0.0038, 9)
    }
    b.hub.sipe(
      a,
      [
        [0.111, z + 0.00022, 0.21],
        [r - 0.014, z + 0.00022, 0.405],
      ],
      0.007,
    )
  }
  for (let k = 0; k < 6; k++) {
    const radius = 0.107 + k * 0.009
    b.hub.lathe(
      [
        [radius, z + 0.00016],
        [radius + 0.0004, z + 0.00016],
      ],
      80,
    )
  }
  // The caliper clamps the rotor and remains fixed to the steering knuckle.
  const c = fixed.calipers
  const size = rear ? 0.87 : 1
  const face = z + 0.035
  const path: Section[] = []
  for (const [s, width, depth] of [
    [-1, 0.01, 0.014],
    [-0.89, 0.024, 0.007],
    [-0.72, 0.032, 0.002],
    [-0.35, 0.034, 0],
    [0, 0.031, 0],
    [0.35, 0.034, 0],
    [0.72, 0.032, 0.002],
    [0.89, 0.024, 0.007],
    [1, 0.01, 0.014],
  ]) {
    const y = size * s * 0.089
    path.push([y, -Math.sqrt((r - 0.01) ** 2 - y * y), width, face - depth, 0.083])
  }
  c.blade(PI / 2, path, 0.006)
  for (let i = -1; i <= 1; i++) {
    c.lathe(
      [
        [0.0001, face + 0.002],
        [0.02, face + 0.002],
        [0.024, face - 0.003],
        [0.025, face - 0.011],
      ],
      24,
      r - 0.016 - i * i * 0.012,
      i * 0.056 * size,
    )
  }
  for (const d of [-1, 1]) {
    fixed.hub.disc(r - 0.028, 0.067 * size * d, face, 0.005, 12)
    fixed.silver.disc(r - 0.028, 0.067 * size * d, face + 0.0005, 0.003, 6)
    const stripe = r - 0.017 + d * 0.005
    fixed.lettering.blade(PI / 2, [
      [-0.046, -stripe, 0.0003, face + 0.003, 0.001],
      [-0.025, -stripe, 0.002, face + 0.003, 0.001],
      [0.028, -stripe, 0.002, face + 0.003, 0.001],
      [0.05, -stripe, 0.0003, face + 0.003, 0.001],
    ])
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
    const radius = rear ? 0.333 : 0.314,
      half = rear ? 0.1675 : 0.1225
    const lip = 0.227
    const x = rear ? 1.225 : -1.225
    const z = rear ? 0.803 : 0.797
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
