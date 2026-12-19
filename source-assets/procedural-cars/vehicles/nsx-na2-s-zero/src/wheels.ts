import * as THREE from 'three'

type ForkSection = [radius: number, inside: number, outside: number, top: number, thickness: number]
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

  // Sweep a half-spoke with a rounded outer edge. As the two legs meet,
  // the inner wall terminates and their upper faces become continuous.
  fork(angle: number, side: number, sections: ForkSection[]) {
    const c = cos(angle),
      s = sin(angle)
    const b = 0.0027
    const first = this.vertices.length / 3
    sections.forEach(([r, inner, outer, z, thickness], i) => {
      const floor = z - thickness
      const joined = inner === 0
      const pair = (y: number, height: number) =>
        this.point(r * c - side * y * s, r * s + side * y * c, height)
      pair(inner + b, floor)
      pair(inner, joined ? floor : floor + b)
      pair(inner, joined ? z : z - b)
      pair(inner + b * 0.25, joined ? z : z - b * 0.25)
      pair(inner + b, z)
      pair(outer - b, z)
      pair(outer - b * 0.25, z - b * 0.25)
      pair(outer, z - b)
      pair(outer, floor + b)
      pair(outer - b, floor)
      if (i === 0) return
      const prev = first + (i - 1) * 10
      for (let j = 0; j < 10; j++) {
        if (j === 1 && joined && sections[i - 1][1] === 0) continue
        const left = prev + j,
          right = prev + ((j + 1) % 10)
        const a = side === 1 ? left : right,
          d = side === 1 ? right : left
        this.triangles.push(a, a + 10, d, d, a + 10, d + 10)
      }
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

function createFinishes(sport = false) {
  return {
    rims: sport
      ? material('Circuit • satin bronze', 0xc0864b, 0.69, 0.328)
      : material('BBS • Washi Gray', 0x8a8b8f, 0.62, 0.293),
    calipers: material('Fixed brake calipers', 0x837762, 0.46, 0.34),
    tire: material('Rubber', 0x171719, 0.018, 0.71),
    molded: material('Raised tyre markings', 0x2a2b2e, 0.05, 0.52),
    dark: material('Recesses', 0x08090b, 0.06, 0.8),
    hub: material('Steel flange', 0x313438, 0.52, 0.39),
    rotor: material('Vented rotor', 0x656666, 0.52, 0.43),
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
    [lip + 0.025, half - 0.008],
    [radius - 0.068, half - 0.004],
    [radius - 0.064, half - 0.001],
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
        [radius - 0.068, half - 0.0036],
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
    '2': [[0, 4.3, 0.8, 5, 2.6, 5, 3.2, 4.3, 3.2, 3.5, 0, 0, 3.3, 0]],
    '4': [[2.6, 0, 2.6, 5, 2.3, 5, 0, 1.6, 3.3, 1.6]],
    '7': [[0, 5, 3.2, 5, 1.2, 0]],
    '5': [[3.2, 5, 0.2, 5, 0.1, 2.8, 2.6, 2.8, 3.2, 2.1, 3.2, 0.7, 2.5, 0, 0.8, 0, 0, 0.5]],
    '6': [[2.8, 5, 1.6, 5, 0, 3, 0, 0.6, 0.7, 0, 2.5, 0, 3.2, 0.7, 3.2, 2.1, 2.6, 2.8, 0.1, 2.8]],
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
      const r = radius - 0.055 + (j - 2.5) * 0.00315 * scale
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

function addCenterCap(b: Batches, z: number) {
  b.rims.disc(0, 0, z + 0.0005, 0.0286, 48)
  b.hub.lathe(
    [
      [0.0284, z + 0.0004],
      [0.0294, z + 0.0004],
      [0.03, z - 0.002],
    ],
    48,
  )
  const path = [
    [-13, 12],
    [-10, 12],
    [-8, 4],
    [-7, 3],
    [-5, 2],
    [5, 2],
    [7, 3],
    [8, 4],
    [10, 12],
    [13, 12],
    [11, -12],
    [6, -12],
    [6, -6],
    [5, -3],
    [3, -2],
    [-3, -2],
    [-5, -3],
    [-6, -6],
    [-6, -12],
    [-11, -12],
  ]
  b.dark.plate(
    path.map(([x, y]) => new THREE.Vector2(x * 0.00125, y * 0.00125)),
    z + 0.00086,
  )
}

function addHub(b: Batches, z: number, angle: number) {
  const ring = (r: number, n: number, x = 0, y = 0) =>
    Array.from(
      { length: n },
      (_, i) => new THREE.Vector2(x + r * cos((TAU * i) / n), y + r * sin((TAU * i) / n)),
    )
  const holes = [ring(0.029, 48)]
  for (let i = 0; i < 5; i++) {
    const a = angle + (TAU * i) / 5
    const x = 0.05715 * cos(a),
      y = 0.05715 * sin(a)
    holes.push(ring(0.0186, 20, x, y))
    b.rims.lathe(
      [
        [0.015, z - 0.015],
        [0.0157, z - 0.004],
        [0.016, z - 0.002],
        [0.017, z - 0.0006],
        [0.0186, z],
      ],
      20,
      x,
      y,
    )
    b.dark.lathe(
      [
        [0.0001, z - 0.014],
        [0.0147, z - 0.014],
        [0.0157, z - 0.0042],
      ],
      16,
      x,
      y,
    )
    b.silver.lathe(
      [
        [0.0001, z - 0.002],
        [0.0091, z - 0.002],
        [0.0115, z - 0.004],
        [0.0115, z - 0.013],
      ],
      6,
      x,
      y,
      a,
    )
    b.silver.lathe(
      [
        [0.0001, z - 0.001],
        [0.0075, z - 0.0012],
        [0.009, z - 0.002],
        [0.009, z - 0.005],
      ],
      12,
      x,
      y,
    )
  }
  b.rims.plate(ring(0.078, 80), z, holes)
  addCenterCap(b, z)
}

function dishPlane(half: number, rear: boolean) {
  return half - (rear ? 0.021 : 0.018)
}

// Ten tapered spokes each divide into a fork at the inner end. The open
// triangles between the roots expose the brake hat behind the forged centre.
function addBbsSpokes(rim: Batch, base: number, face: number, lip: number) {
  const fork = lip * 0.612
  const profile: ForkSection[] = [
    [0.075, 0.012, 0.028, face - 0.005, 0.031],
    [0.0796, 0.0121, 0.0277, face - 0.0003, 0.03],
    [0.085, 0.0115, 0.027, face + 0.001, 0.027],
    [fork - 0.026, 0.0056, 0.0209, face + 0.0034, 0.025],
    [fork - 0.016, 0.0022, 0.0176, face + 0.0042, 0.024],
    [fork - 0.013, 0, 0.0164, face + 0.0044, 0.0238],
    [fork - 0.005, 0, 0.0136, face + 0.0049, 0.023],
    [fork + 0.004, 0, 0.0109, face + 0.0054, 0.022],
    [fork + 0.014, 0, 0.00935, face + 0.006, 0.021],
    [lip - 0.049, 0, 0.009, face + 0.0064, 0.021],
    [lip - 0.034, 0, 0.0091, face + 0.0059, 0.022],
    [lip - 0.025, 0, 0.0099, face + 0.0047, 0.023],
    [lip - 0.021, 0, 0.0116, face + 0.0035, 0.028],
    [lip - 0.017, 0, 0.015, face + 0.002, 0.032],
    [lip - 0.014, 0, 0.019, face - 0.001, 0.033],
  ]
  for (let i = 0; i < 10; i++) {
    const a = base + (i * TAU) / 10
    for (const s of [-1, 1]) rim.fork(a, s, profile)
  }
}

function addCircuitSpokes(rim: Batch, base: number, face: number, lip: number) {
  for (let i = 0; i < 6; i++) {
    rim.blade(
      base + (i * TAU) / 6,
      [
        [0.075, 0, 0.022, face - 0.004, 0.028],
        [0.08, 0, 0.028, face - 0.0005, 0.031],
        [0.086, 0, 0.023, face + 0.0007, 0.029],
        [0.096, 0, 0.0203, face + 0.0029, 0.026],
        [0.131, 0, 0.0188, face + 0.0098, 0.025],
        [lip - 0.053, 0, 0.0192, face + 0.012, 0.024],
        [lip - 0.04, 0, 0.0192, face + 0.0124, 0.024],
        [lip - 0.032, 0, 0.0193, face + 0.0116, 0.025],
        [lip - 0.025, 0, 0.0204, face + 0.008, 0.028],
        [lip - 0.02, 0, 0.0236, face + 0.004, 0.034],
        [lip - 0.013, 0, 0.0318, face - 0.003, 0.036],
      ],
      0.0039,
    )
  }
}

function addAlloy(b: Batches, half: number, lip: number, rear: boolean, sport: boolean) {
  const face = dishPlane(half, rear) - (sport ? 0.005 : 0)
  const angle = PI / 2 + (rear ? 0.146 : -0.065)
  const edge = half - 0.011
  b.hub.lathe([
    [lip, -edge],
    [lip - 0.009, -edge],
    [lip - 0.02, -edge + 0.012],
    [lip - 0.024, face - 0.034],
    [lip - 0.021, face - 0.014],
    [lip - 0.009, edge - 0.01],
    [lip, -edge],
  ])
  b.rims.lathe([
    [lip - 0.023, face + 0.0015],
    [lip - 0.021, face + 0.0008],
    [lip - 0.019, face - 0.0005],
    [lip - 0.017, face - 0.001],
    [lip - 0.014, face - 0.001],
    [lip - 0.011, face + 0.0004],
    [lip - 0.009, edge - 0.001],
    [lip - 0.007, edge],
    [lip - 0.002, edge],
    [lip - 0.001, edge - 0.0003],
    [lip, edge - 0.002],
    [lip, edge - 0.012],
    [lip - 0.008, edge - 0.018],
  ])
  if (sport)
    b.silver.lathe([
      [lip - 0.004, edge + 0.00012],
      [lip - 0.002, edge + 0.00014],
      [lip - 0.001, edge - 0.0002],
      [lip, edge - 0.0018],
    ])
  // A narrow unpainted reveal surrounds the recessed centre plate.
  b.rims.lathe([
    [0.078, face - 0.011],
    [0.0788, face - 0.01],
    [0.079, face - 0.008],
    [0.0794, face - 0.003],
    [0.0803, face - 0.001],
    [0.0816, face - 0.0003],
    [0.083, face],
    [0.0843, face - 0.0004],
    [0.0852, face - 0.0016],
    [0.0853, face - 0.009],
    [0.0839, face - 0.022],
    [0.077, face - 0.034],
    [0.069, face - 0.042],
  ])
  b.dark.lathe([
    [0.0776, face - 0.0119],
    [0.0786, face - 0.0119],
    [0.0789, face - 0.0106],
  ])
  b.rims.lathe([
    [0.075, face - 0.034],
    [0.078, face - 0.02],
    [0.078, face - 0.012],
    [0.0784, face - 0.011],
  ])
  addHub(b, face - 0.011, angle)
  if (sport) addCircuitSpokes(b.rims, angle, face, lip)
  else addBbsSpokes(b.rims, angle + PI / 10, face, lip)
  const valve = angle + PI + (sport ? PI / 6 : 0)
  const x = (lip - 0.021) * cos(valve),
    y = (lip - 0.021) * sin(valve)
  b.dark.lathe(
    [
      [0.0029, face + 0.009],
      [0.0035, face + 0.008],
      [0.0035, face + 0.002],
      [0.005, face + 0.001],
      [0.0062, face],
      [0.0062, face - 0.009],
    ],
    16,
    x,
    y,
  )
  b.hub.disc(x, y, face + 0.0091, 0.003, 16)
}

function addBrakes(b: Batches, fixed: Batches, half: number, rear: boolean) {
  const z = dishPlane(half, rear) - 0.075
  const r = rear ? 0.1515 : 0.149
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
    const rad = 0.108 + i * 0.012
    b.hub.lathe(
      [
        [rad, z + 0.00016],
        [rad + 0.00042, z + 0.00016],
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
  const bronze = createFinishes(true)
  const front: THREE.Group[] = [],
    spin: THREE.Group[] = []
  const stockSet: THREE.Group[] = [],
    circuitSet: THREE.Group[] = []
  // Both designs fit the original staggered section widths and tyre sizes.
  // Tyres and rotors spin with the wheel, calipers stay on the upright.
  for (const rear of [false, true]) {
    const radius = rear ? 0.3139 : 0.29995
    const half = rear ? 0.1225 : 0.1075
    const lip = rear ? 0.224 : 0.2113
    const x = rear ? 1.265 : -1.265
    const z = rear ? 0.765 : 0.755
    const moving = batches(),
      fixed = batches()
    const stock = batches(),
      circuit = batches()
    addTire(moving, radius - 0.00025, half - 0.00025, lip, rear ? '245/40ZR17' : '215/45ZR16')
    addAlloy(stock, half, lip, rear, false)
    addAlloy(circuit, half, lip, rear, true)
    addBrakes(moving, fixed, half, rear)
    const rotatingParts = parts(moving, finishes)
    const stationaryParts = parts(fixed, finishes)
    const alloys = parts(stock, finishes)
    const racing = parts(circuit, bronze)

    for (const side of [1, -1]) {
      const pivot = new THREE.Group(),
        rotating = new THREE.Group()
      const name = (rear ? 'R' : 'F') + (side > 0 ? 'L' : 'R')
      pivot.name = 'Hub_' + name
      rotating.name = 'Wheel_' + name
      pivot.position.set(x, radius, side * z)
      parent.add(pivot)
      pivot.add(rotating)
      const fit = (target: THREE.Group, templates: THREE.Mesh[]) => {
        for (const template of templates) {
          const mesh = template.clone()
          if (side < 0) mesh.rotateY(PI)
          target.add(mesh)
        }
      }
      const bbs = new THREE.Group(),
        sixSpoke = new THREE.Group()
      bbs.name = 'BBS_' + name
      sixSpoke.name = 'Circuit_' + name
      stockSet.push(bbs)
      circuitSet.push(sixSpoke)
      fit(rotating, rotatingParts)
      fit(bbs, alloys)
      fit(sixSpoke, racing)
      rotating.add(bbs, sixSpoke)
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

  function steer(value: number) {
    const angle = THREE.MathUtils.clamp(value, -1, 1) * 0.321
    const curvature = Math.tan(angle) / 2.53
    for (const hub of front)
      hub.rotation.y = Math.atan2(2.53 * curvature, 1 - hub.position.z * curvature)
  }

  function setSport(on: boolean) {
    stockSet.forEach((group) => (group.visible = !on))
    circuitSet.forEach((group) => (group.visible = on))
    finishes.calipers.color.setHex(on ? 0xba1c15 : 0x837762)
  }

  setSport(false)
  return { front, spin, rims: finishes.rims, calipers: finishes.calipers, steer, setSport }
}
