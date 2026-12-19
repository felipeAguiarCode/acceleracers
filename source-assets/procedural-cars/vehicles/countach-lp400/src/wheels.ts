import * as THREE from 'three'

type Profile = [radius: number, z: number][]
type Section = [radius: number, offset: number, halfWidth: number, top: number, thickness: number]

const { cos, sin, PI } = Math
const TAU = 2 * PI

// Each batch is one indexed mesh, including repeated little details such as lug
// sockets, cooling passages, raised sidewall marks and tread sipes. Dimensions are in metres.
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
    rims: material('Campagnolo • magnesio', 0xe1e2e0, 0.54, 0.335),
    calipers: material('Pinze • antracite', 0x353638, 0.44, 0.34),
    tire: material('Pneumatico', 0x19191b, 0.018, 0.68),
    molded: material('Rilievi', 0x252528, 0.01, 0.52),
    dark: material('Incavi', 0x08090b, 0.06, 0.81),
    hub: material('Mozzo', 0x343539, 0.62, 0.38),
    rotor: material('Disco • ghisa', 0x232529, 0.29, 0.6),
    silver: material('Finitura lucida', 0xe6e8e9, 0.85, 0.175),
    lettering: material('Firma', 0x100f0f, 0.26, 0.4),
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

// The tall 1970s sidewall balloons beyond the lip of the narrow rim.
function addTire(b: Batches, radius: number, half: number, lip: number) {
  const outside: Profile = [
    [lip - 0.011, half - 0.033],
    [lip - 0.003, half - 0.027],
    [lip + 0.001, half - 0.023],
    [lip + 0.008, half - 0.018],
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
  for (const fraction of [0.54, 0.27, 0, -0.27, -0.54]) {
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
  b.tire.lathe([...outside, ...tread, ...inside], 96)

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
    M: [[0, 0, 0, 5, 1.7, 2, 3.4, 5, 3.4, 0]],
    I: [[1.5, 0, 1.5, 5]],
    C: [[3, 5, 0.6, 5, 0, 4.3, 0, 0.6, 0.6, 0, 3, 0]],
    H: [
      [0, 0, 0, 5],
      [0, 2.5, 3, 2.5],
      [3, 0, 3, 5],
    ],
    E: [
      [3, 5, 0, 5, 0, 0, 3, 0],
      [0, 2.5, 2.5, 2.5],
    ],
    L: [[0, 5, 0, 0, 3, 0]],
    N: [[0, 0, 0, 5, 3, 0, 3, 5]],
    X: [
      [0, 0, 3, 5],
      [0, 5, 3, 0],
    ],
    W: [[0, 5, 0.6, 0, 2, 3, 3.4, 0, 4, 5]],
  }
  const emboss = (text: string, centre: number) => {
    const point = (i: number, j: number) => {
      const a = centre - (i - (text.length * 5 - 2) * 0.5) * 0.0091
      const r = radius - 0.066 + j * 0.0024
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
              [d - 0.0005, e, 0.00075, half + 0.0005, 0.0015],
              [d + Math.hypot(u - x, v - y) + 0.0005, e, 0.00075, half + 0.0005, 0.0015],
            ],
            0.00022,
          )
        }
      }
    }
  }
  emboss('MICHELIN', 1.1)
  emboss('XWX', 1.1 + PI)
}

// Generate five properly cut sockets in the centre of the wheel. The hubcap
// and each of the hexagonal heads have their own machined shoulder.
function addHub(b: Batches, z: number, turn: number) {
  const circle = (r: number, n: number, x = 0, y = 0) =>
    Array.from(
      { length: n },
      (_, i) => new THREE.Vector2(x + r * cos((i * TAU) / n), y + r * sin((i * TAU) / n)),
    )
  const holes: THREE.Vector2[][] = [circle(0.034, 64)]
  for (let i = 0; i < 5; i++) {
    const a = turn + (i * TAU) / 5
    const x = 0.059 * cos(a),
      y = 0.059 * sin(a)
    holes.push(circle(0.0175, 24, x, y))
    b.rims.lathe(
      [
        [0.015, z - 0.01],
        [0.0156, z - 0.0022],
        [0.016, z - 0.0011],
        [0.0175, z],
      ],
      24,
      x,
      y,
    )
    b.hub.lathe(
      [
        [0.008, z - 0.0092],
        [0.0152, z - 0.0092],
        [0.0156, z - 0.0018],
      ],
      24,
      x,
      y,
    )
    b.silver.lathe(
      [
        [0.0002, z + 0.0009],
        [0.0099, z + 0.0009],
        [0.0116, z - 0.0007],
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
  b.rims.plate(circle(0.079, 80), z, holes)
  const index = turn + PI / 5
  b.dark.disc(0.058 * cos(index), 0.058 * sin(index), z + 0.00021, 0.0043, 12)
  b.rims.lathe(
    [
      [0.025, z + 0.006],
      [0.031, z + 0.006],
      [0.033, z + 0.004],
      [0.0342, z - 0.0006],
      [0.0342, z - 0.0045],
    ],
    64,
  )
  b.hub.lathe(
    [
      [0.018, z + 0.0056],
      [0.027, z + 0.0062],
      [0.028, z + 0.006],
      [0.0289, z + 0.0054],
    ],
    48,
  )
  b.silver.lathe(
    [
      [0.019, z + 0.016],
      [0.021, z + 0.0156],
      [0.024, z + 0.013],
      [0.026, z + 0.01],
      [0.027, z + 0.007],
      [0.027, z + 0.0047],
    ],
    48,
  )
  b.rims.disc(0, 0, z + 0.016, 0.0195, 48)
  b.hub.lathe(
    [
      [0.0177, z + 0.01616],
      [0.0187, z + 0.01616],
    ],
    48,
  )
  const bull = [
    [-15, 1],
    [-13, 4],
    [-10, 5],
    [-8, 7],
    [-9, 9],
    [-6, 8],
    [-4, 6],
    [1, 7],
    [7, 6],
    [10, 7],
    [12, 6],
    [14, 2],
    [13, -2],
    [11, -4],
    [14, -8],
    [12, -8],
    [8, -5],
    [7, -2],
    [5, -4],
    [4, -9],
    [2, -9],
    [3, -3],
    [2, -1],
    [-2, -2],
    [-5, -1],
    [-7, -4],
    [-7, -8],
    [-9, -8],
    [-9, -4],
    [-8, 0],
    [-12, -4],
    [-14, -4],
    [-10, 1],
    [-9, 3],
    [-12, 1],
  ]
  b.lettering.plate(
    bull.map(([x, y]) => new THREE.Vector2(x * 0.00093, y * 0.00094)),
    z + 0.01632,
  )
}

function dishPlane(half: number, rear: boolean) {
  return half - (rear ? 0.059 : 0.032)
}

function addAlloy(b: Batches, half: number, lip: number, rear: boolean) {
  const edge = half - 0.022
  const face = dishPlane(half, rear)
  const angle = rear ? 1.187 : 1.912
  const throat = 0.144
  // Rolled bead and the smoothly machined bowl of the single-piece casting.
  b.hub.lathe([
    [lip, -half + 0.022],
    [lip - 0.016, -half + 0.022],
    [0.156, -half + 0.035],
    [0.155, face - 0.032],
    [0.151, face - 0.027],
    [0.16, face - 0.017],
    [lip - 0.006, edge - 0.014],
    [lip, -half + 0.022],
  ])
  b.rims.lathe([
    [throat + 0.004, face - 0.045],
    [throat, face - 0.024],
    [throat, face - 0.017],
    [throat + 0.001, face - 0.014],
    [0.148, face - 0.01],
    [0.153, face - 0.006],
    [0.158, face - 0.003],
    [0.165, edge - 0.012],
    [lip - 0.024, edge - 0.01],
    [lip - 0.019, edge - 0.008],
    [lip - 0.016, edge - 0.004],
    [lip - 0.014, edge - 0.002],
    [lip - 0.011, edge - 0.001],
    [lip - 0.006, edge - 0.001],
    [lip - 0.004, edge - 0.0005],
    [lip - 0.001, edge - 0.0005],
    [lip + 0.0004, edge - 0.002],
    [lip + 0.0004, edge - 0.01],
  ])
  b.silver.lathe(
    [
      [lip - 0.006, edge - 0.0012],
      [lip - 0.004, edge + 0.0001],
      [lip - 0.001, edge + 0.0004],
      [lip + 0.0003, edge - 0.0007],
    ],
    96,
  )
  b.rims.lathe(
    [
      [0.0788, face - 0.0004],
      [0.0798, face + 0.0003],
      [0.081, face + 0.0029],
      [0.082, face + 0.004],
      [0.084, face + 0.0041],
      [0.092, face + 0.001],
      [0.104, face - 0.0023],
      [0.106, face - 0.0027],
      [0.107, face - 0.0036],
      [0.108, face - 0.0054],
      [0.108, face - 0.029],
      [0.106, face - 0.039],
      [0.001, face - 0.039],
    ],
    80,
  )
  b.hub.lathe(
    [
      [0.1076, face - 0.016],
      [0.1077, face - 0.038],
      [0.106, face - 0.042],
      [0.002, face - 0.042],
    ],
    72,
  )
  // Fifteen short cast webs form ring-shaped ventilation slots. Each end flares
  // and rolls onto the hub or barrel. A tapered outer edge deepens the recess.
  for (let i = 0; i < 15; i++) {
    const a = angle + (i * TAU) / 15 + PI / 15
    b.rims.blade(
      a,
      [
        [0.1063, 0, 0.0092, face - 0.004, 0.031],
        [0.108, 0, 0.00715, face - 0.00415, 0.031],
        [0.1104, 0, 0.0056, face - 0.0048, 0.03],
        [0.115, 0, 0.0051, face - 0.0051, 0.029],
        [0.1365, 0, 0.00515, face - 0.0097, 0.027],
        [0.141, 0, 0.00575, face - 0.0101, 0.027],
        [0.1445, 0, 0.0079, face - 0.0107, 0.026],
        [0.1478, 0, 0.0105, face - 0.0112, 0.025],
      ],
      0.00145,
    )
  }
  addHub(b, face, angle)
  const a = angle - TAU / 10
  const x = 0.157 * cos(a),
    y = 0.157 * sin(a)
  b.hub.lathe(
    [
      [0.004, face + 0.001],
      [0.008, face - 0.002],
      [0.009, face - 0.007],
    ],
    24,
    x,
    y,
  )
  b.silver.lathe(
    [
      [0.002, face + 0.016],
      [0.0036, face + 0.016],
      [0.0045, face + 0.014],
      [0.0045, face + 0.006],
      [0.005, face + 0.005],
      [0.005, face - 0.003],
    ],
    16,
    x,
    y,
  )
  b.hub.disc(x, y, face + 0.0163, 0.0025, 16)
}

function addBrakes(b: Batches, fixed: Batches, half: number, rear: boolean) {
  const z = dishPlane(half, rear) - 0.076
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
    const radius = rear ? 0.335 : 0.322,
      half = rear ? 0.1225 : 0.1075
    const lip = rear ? 0.198 : 0.196
    const x = rear ? 1.225 : -1.225
    const z = rear ? 0.76 : 0.75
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
