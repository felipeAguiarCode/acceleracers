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

  // Curved cast components with chamfered edges.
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

  // Each spoke is made of two halves. The two halves of the intervening
  // window are cast from the same profile to keep the scallops continuous.
  window(angle: number, side: number, face: number, lip: number, back: THREE.Vector2[]) {
    // Half of a rounded triangular opening, measured radially in mm.
    const opening = [
      [105, 0],
      [105.6, 6],
      [107.4, 11.7],
      [110.2, 17.1],
      [114, 22],
      [119, 27],
      [125, 32.3],
      [132, 37.4],
      [139, 42],
      [146, 46.2],
      [153, 49.8],
      [159, 52.4],
      [163, 53.8],
      [165.9, 54.2],
      [168.3, 53.9],
      [170.1, 52.9],
      [171.5, 51.1],
      [172.4, 48.8],
    ]
    const inner = 0.084,
      outer = lip - 0.014
    const end = Math.atan2(48.8, 172.4)
    for (let k = 1; k <= 9; k++) {
      const t = end * (1 - k / 9)
      opening.push([179.17 * cos(t), 179.17 * sin(t)])
    }
    const n = opening.length
    // Profile in millimetres from barrel to edge, then across to spine.
    const rows = [
      [-8, -47.5, 0],
      [-4, -30, 0],
      [-2, -17, 0],
      [-0.5, -7, 0],
      [0, -2.5, 0],
      [0.5, -1.6, 0],
      [2.5, -0.25, 0],
      [3.3, 0, 0],
      [3.3, 0, 0.18],
      [3.3, 0, 0.4],
      [3.3, 0, 0.6],
      [3.3, 0, 0.8],
      [3.3, 0, 1],
    ]
    const start = this.vertices.length / 3
    const clamp = (t: number) => Math.max(0, Math.min(t, 1))
    rows.forEach(([delta, depth, blend], i) => {
      for (let m = 0; m < n; m++) {
        const j = side > 0 ? n - 1 - m : m
        const [x, y] = opening[j]
        const [x0, y0] = opening[Math.max(0, j - 1)]
        const [x1, y1] = opening[Math.min(n - 1, j + 1)]
        const a = j === 0 ? PI / 2 : j === n - 1 ? -PI / 2 : Math.atan2(y1 - y0, x1 - x0)
        const r = inner + (outer - inner) * clamp((j - 4) / 12)
        const theta = (PI / 7) * Math.min(j / 4, 1, (n - 1 - j) / (n - 1 - 16))
        // A single draft angle shrinks each opening toward the barrel.
        const draft = Math.min(0, delta)
        const fillet = Math.max(0, delta)
        const u =
          (x + ((x - 142) * draft) / 39 - fillet * sin(a)) * 0.001 * (1 - blend) + r * cos(theta) * blend
        const v =
          side *
          ((y * (1 + draft / 39) + fillet * cos(a)) * 0.001 * (1 - blend) + r * sin(theta) * blend)
        const radius = Math.hypot(u, v)
        const t = clamp((radius - inner) / (outer - inner))
        // The machined surface stands proud of the silvery cast edges.
        const z = face + depth * 0.001 - (i ? 0.01 * t * t : 0)
        const px = cos(angle) * u - sin(angle) * v,
          py = sin(angle) * u + cos(angle) * v
        this.point(px, py, z)
        if (i === 0 && m < n - 1) back.push(new THREE.Vector2(px, py))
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

  // Annular casting with holes for lug sockets or spoke windows.
  plate(outline: THREE.Vector2[], z: number, holes: THREE.Vector2[][] = [], rear = false) {
    const triangles = THREE.ShapeUtils.triangulateShape(outline, holes)
    const offset = this.vertices.length / 3
    for (const v of [...outline, ...holes.flat()]) this.point(v.x, v.y, z)
    for (const [a, b, c] of triangles)
      this.triangles.push(offset + a, offset + (rear ? c : b), offset + (rear ? b : c))
  }
  // Low relief for thin lettering on the flexible sidewall.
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

function createFinishes() {
  return {
    rims: material('Nissan • diamond-cut alloy', 0xdcdde0, 0.715, 0.261),
    calipers: material('Silvia • cast calipers', 0x505156, 0.53, 0.443),
    tire: material('Rubber', 0x1c1c1e, 0.018, 0.71),
    molded: material('Raised tyre markings', 0x313234, 0.05, 0.52),
    dark: material('Recesses', 0x08090b, 0.06, 0.8),
    hub: material('Steel flange', 0x313438, 0.52, 0.39),
    rotor: material('Brake discs', 0x707073, 0.58, 0.47),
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
function addTire(b: Batches, crown: number, half: number, lip: number, size: string) {
  // The specified envelope includes the very tops of the tread and sidewall lettering.
  const radius = crown - 0.00027
  const outside: Profile = [
    [lip - 0.011, half - 0.025],
    [lip - 0.003, half - 0.019],
    [lip + 0.001, half - 0.017],
    [lip + 0.008, half - 0.016],
    [lip + 0.017, half - 0.014],
    [lip + 0.021, half - 0.012],
    [lip + 0.023, half - 0.008],
    [lip + 0.032, half - 0.006],
    [radius - 0.063, half - 0.002],
    [radius - 0.06, half - 0.0005],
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
  const inner = inside.filter((_, i) => i <= 5 || i % 2 === 0 || i === inside.length - 1)
  const sidewall: Profile = outside.map(([r, z]) => [r, z > half - 0.002 ? z - 0.0005 : z])
  b.tire.lathe([...sidewall, ...tread, ...inner], 80)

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
    // Short staggered sipes across the ribs between the four deep grooves.
    b.dark.sipe(
      a,
      [
        [crown, half * 0.49, 0.049],
        [crown, half * 0.35, 0.072],
        [crown, half * 0.23, 0.078],
      ],
      0.00425,
    )
    b.dark.sipe(
      a,
      [
        [crown, -half * 0.23, 0.028],
        [crown, -half * 0.35, 0.018],
        [crown, -half * 0.49, 0.001],
      ],
      0.00425,
    )
    b.dark.sipe(
      a,
      [
        [crown, half * 0.13, 0.015],
        [crown, 0, 0.006],
        [crown, -half * 0.1, -0.014],
      ],
      0.0023,
    )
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
        [radius - 0.063, half - 0.0016],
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
    ' ': [],
    '8': [
      [
        0.6, 2.5, 0, 3.1, 0, 4.4, 0.6, 5, 2.6, 5, 3.2, 4.4, 3.2, 3.1, 2.6, 2.5, 0.6, 2.5, 0, 1.9, 0, 0.6,
        0.6, 0, 2.6, 0, 3.2, 0.6, 3.2, 1.9, 2.6, 2.5,
      ],
    ],
    '9': [
      [0.1, 0.5, 0.6, 0, 2.5, 0, 3.2, 0.7, 3.2, 4.3, 2.5, 5, 0.7, 5, 0, 4.3, 0, 3.2, 0.7, 2.5, 3.2, 2.5],
    ],
    '0': [[0, 0.7, 0, 4.3, 0.7, 5, 2.5, 5, 3.2, 4.3, 3.2, 0.7, 2.5, 0, 0.7, 0, 0, 0.7]],
    '1': [[0.7, 4, 1.8, 5, 1.8, 0]],
    '6': [
      [3.1, 4.5, 2.6, 5, 0.7, 5, 0, 4.3, 0, 0.7, 0.7, 0, 2.5, 0, 3.2, 0.7, 3.2, 1.8, 2.5, 2.5, 0, 2.5],
    ],
    '2': [[0, 4.3, 0.8, 5, 2.6, 5, 3.2, 4.3, 3.2, 3.5, 0, 0, 3.3, 0]],
    '5': [[3.2, 5, 0.2, 5, 0.1, 2.8, 2.6, 2.8, 3.2, 2.1, 3.2, 0.7, 2.5, 0, 0.8, 0, 0, 0.5]],
    '/': [[0, 0, 3, 5]],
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
    '>': [
      [0, 5, 1.65, 2.7, 3.3, 5],
      [0.95, 5, 1.65, 4, 2.35, 5],
      [1.65, 2.7, 1.65, 0],
      [0, 0, 0, 2, 1.1, 0.2],
      [3.3, 0, 3.3, 2, 2.2, 0.2],
    ],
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
          b.molded.letterStroke(x, y, u, v, 0.0011 * scale, half)
        }
      }
    }
  }
  emboss('>YOKOHAMA', 1.34)
  emboss('ADVAN', 1.34 + PI)
  emboss(size, -0.18, 0.71)
}

function addAlloy(b: Batches, half: number, lip: number) {
  const edge = half - 0.015
  const face = half - 0.012
  const valve = -PI / 2
  const angle = valve - PI / 7
  b.hub.lathe(
    [
      [lip, -edge],
      [0.191, -edge],
      [0.184, -edge + 0.004],
      [0.179, -edge + 0.01],
      [0.175, 0.005],
      [0.173, 0.033],
      [0.17, 0.049],
      [0.189, edge - 0.018],
      [lip, -edge],
    ],
    112,
  )
  // Rolled bead and a machined outer ring around seven triangular windows.
  b.rims.lathe(
    [
      [lip - 0.014, face - 0.01],
      [lip - 0.012, face - 0.0105],
      [lip - 0.011, face - 0.0105],
      [lip - 0.01, face - 0.01],
      [lip - 0.009, edge - 0.003],
      [lip - 0.007, edge - 0.001],
      [lip - 0.005, edge],
      [lip - 0.0015, edge],
      [lip, edge - 0.0015],
      [lip, edge - 0.01],
      [lip - 0.006, edge - 0.017],
    ],
    140,
    0,
    0,
    angle,
  )
  const circle = (r: number, count: number, x = 0, y = 0, phase = 0) =>
    Array.from({ length: count }, (_, i) => {
      const t = phase + (i * TAU) / count
      return new THREE.Vector2(x + r * cos(t), y + r * sin(t))
    })
  const windows: THREE.Vector2[][] = []
  for (let i = 0; i < 7; i++) {
    const windowAt = valve + (TAU * i) / 7
    const outline: THREE.Vector2[] = []
    for (const side of [-1, 1]) b.rims.window(windowAt, side, face, lip, outline)
    windows.push(outline)
  }
  b.hub.plate(circle(0.175, 84), face - 0.0475, windows, true)
  // Four deep lug wells on a 114.3 mm pitch circle.
  const hubZ = face
  const holes = [circle(0.028, 48)]
  for (let i = 0; i < 4; i++) {
    const t = valve + (PI * i) / 2
    const x = 0.05715 * cos(t),
      y = 0.05715 * sin(t)
    holes.push(circle(0.025, 28, x, y))
    b.rims.lathe(
      [
        [0.017, hubZ - 0.018],
        [0.02, hubZ - 0.005],
        [0.0215, hubZ - 0.002],
        [0.0242, hubZ - 0.0003],
        [0.025, hubZ],
      ],
      28,
      x,
      y,
    )
    b.dark.lathe(
      [
        [0.009, hubZ - 0.021],
        [0.017, hubZ - 0.021],
        [0.0174, hubZ - 0.016],
      ],
      24,
      x,
      y,
    )
    b.hub.lathe(
      [
        [0.008, hubZ - 0.014],
        [0.013, hubZ - 0.014],
        [0.013, hubZ - 0.019],
      ],
      20,
      x,
      y,
    )
    b.silver.lathe(
      [
        [0.0001, hubZ - 0.006],
        [0.0065, hubZ - 0.006],
        [0.0095, hubZ - 0.007],
        [0.0108, hubZ - 0.008],
        [0.0108, hubZ - 0.0145],
      ],
      6,
      x,
      y,
      t,
    )
  }
  b.rims.plate(circle(0.084, 56, 0, 0, angle), hubZ, holes)
  b.rims.lathe(
    [
      [0.027, hubZ - 0.005],
      [0.027, hubZ - 0.001],
      [0.028, hubZ],
    ],
    48,
  )
  b.dark.lathe(
    [
      [0.024, hubZ - 0.003],
      [0.0275, hubZ - 0.003],
    ],
    48,
  )
  // Small polished centre cap with a shallow cone, as on the factory Nissan alloy.
  b.silver.lathe(
    [
      [0.0001, hubZ + 0.0045],
      [0.024, hubZ + 0.002],
      [0.0255, hubZ + 0.0015],
      [0.026, hubZ + 0.0005],
      [0.026, hubZ - 0.004],
    ],
    48,
  )
  const x = 0.169 * cos(valve),
    y = 0.169 * sin(valve)
  b.dark.lathe(
    [
      [0.003, edge + 0.004],
      [0.004, edge + 0.003],
      [0.004, edge - 0.012],
      [0.006, edge - 0.014],
      [0.006, edge - 0.021],
      [0.0075, edge - 0.022],
      [0.0075, edge - 0.044],
    ],
    16,
    x,
    y,
  )
  b.silver.disc(x, y, edge + 0.00415, 0.003, 16)
}

function addBrakes(b: Batches, fixed: Batches, rear: boolean) {
  const z = 0.004
  const r = rear ? 0.129 : 0.14
  const depth = rear ? 0.009 : 0.022
  const disc: Profile = [
    [0.074, z - depth],
    [0.076, z - 0.002],
    [0.078, z],
    [r - 0.001, z],
    [r, z - 0.0015],
  ]
  if (!rear)
    disc.push(
      [r, z - 0.3 * depth],
      [r - 0.012, z - 0.33 * depth],
      [r - 0.012, z - 0.66 * depth],
      [r, z - 0.69 * depth],
    )
  disc.push([r, z - 0.89 * depth], [r - 0.002, z - depth], [0.075, z - depth])
  b.rotor.lathe(disc, 80)
  b.hub.plate(
    Array.from(
      { length: 48 },
      (_, i) => new THREE.Vector2(0.076 * cos((TAU * i) / 48), 0.076 * sin((TAU * i) / 48)),
    ),
    z - depth,
    [],
    true,
  )
  b.hub.lathe(
    [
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
    const rad = 0.092 + i * (rear ? 0.011 : 0.014)
    b.hub.lathe(
      [
        [rad, z + 0.00016],
        [rad + 0.0006, z + 0.00016],
      ],
      72,
    )
  }
  // The return of the stamped shield curls behind the ventilated edge.
  // Its opening leaves room for the carrier and the sliding caliper.
  const back = z - depth - 0.006
  fixed.hub.lathe(
    [
      [0.078, back],
      [r - 0.013, back],
      [r + 0.003, back + 0.003],
      [r + 0.007, back + 0.008],
      [r + 0.007, back + 0.006],
      [r + 0.004, back + 0.001],
      [r - 0.012, back - 0.002],
      [0.077, back - 0.002],
    ],
    54,
    0,
    0,
    0.635,
    TAU - 1.27,
  )
  // Inboard face of the hub and bearing housing.
  fixed.hub.lathe(
    [
      [0.072, z - depth + 0.001],
      [0.072, back - 0.004],
      [0.065, back - 0.011],
      [0.045, back - 0.013],
      [0.037, back - 0.019],
      [0.033, back - 0.024],
      [0.033, -0.082],
      [0.028, -0.089],
      [0.0001, -0.089],
    ],
    40,
  )
  // The cooling vanes are visible along the edge of the rotor.
  if (!rear)
    for (let i = 0; i < 32; i++) {
      b.hub.lathe(
        [
          [r - 0.013, z - 0.3 * depth],
          [r - 0.002, z - 0.3 * depth],
          [r - 0.002, z - 0.7 * depth],
          [r - 0.013, z - 0.7 * depth],
        ],
        1,
        0,
        0,
        (i * TAU) / 32,
        0.032,
      )
    }
  // Slider, carrier and two guide pins are attached to the steering knuckle.
  const c = fixed.calipers
  const face = z + 0.028
  const path: Section[] = []
  const length = rear ? 0.061 : 0.073
  const sweep = (u: number) => -Math.sqrt((r - 0.012) ** 2 - u * u)
  for (const [k, w, d] of [
    [-1, 0.008, 0.014],
    [-0.94, 0.014, 0.009],
    [-0.85, 0.021, 0.006],
    [-0.68, 0.021, 0.004],
    [-0.55, 0.018, 0.004],
    [-0.48, 0.022, 0.002],
    [-0.3, 0.024, 0],
    [0, 0.024, 0],
    [0.3, 0.024, 0],
    [0.48, 0.022, 0.002],
    [0.55, 0.018, 0.004],
    [0.68, 0.021, 0.004],
    [0.85, 0.021, 0.006],
    [0.94, 0.014, 0.009],
    [1, 0.008, 0.014],
  ]) {
    const y = length * k
    path.push([y, sweep(y), w, face - d, 0.072])
  }
  c.blade(PI / 2, path, 0.005)
  for (const side of [-1, 1]) {
    const x = -sweep(length * 0.74)
    const y = side * length * 0.74
    c.lathe(
      [
        [0.004, face - 0.001],
        [0.009, face - 0.001],
        [0.0105, face - 0.002],
        [0.0105, face - 0.008],
      ],
      20,
      x,
      y,
    )
    fixed.hub.lathe(
      [
        [0.0001, face + 0.001],
        [0.005, face + 0.001],
        [0.006, face],
        [0.006, face - 0.003],
      ],
      6,
      x,
      y,
    )
    c.blade(
      PI / 2,
      [
        [-length * 0.4, sweep(length * 0.4) + 0.011 * side, 0.0015, face - 0.0005, 0.005],
        [-length * 0.31, sweep(length * 0.31) + 0.011 * side, 0.002, face + 0.002, 0.006],
        [0, sweep(0) + 0.011 * side, 0.002, face + 0.003, 0.006],
        [length * 0.31, sweep(length * 0.31) + 0.011 * side, 0.002, face + 0.002, 0.006],
        [length * 0.4, sweep(length * 0.4) + 0.011 * side, 0.0015, face - 0.0005, 0.005],
      ],
      0.001,
    )
  }
}
function parts(b: Batches, finishes: Finishes) {
  return (Object.keys(b) as (keyof Finishes)[]).flatMap((key) => {
    const geometry = b[key].geometry()
    if (!geometry.attributes.position.count) return []
    const g = key === 'rims' ? mergeVertices(geometry.deleteAttribute('normal'), 1e-6) : geometry
    if (g !== geometry) {
      g.computeVertexNormals()
      // Large and very narrow triangles meet on the turned face. Give
      // all its coplanar vertices the same normal for a continuous finish.
      const { position, normal } = g.attributes
      g.computeBoundingBox()
      const face = g.boundingBox!.max.z
      for (let i = 0; i < position.count; i++) {
        if (Math.abs(position.getZ(i) - face) < 1e-6) normal.setXYZ(i, 0, 0, 1)
      }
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
  // Share the 15 × 6J wheel geometry on all four corners. The two axle
  // designs only differ in their rotors, knuckles and calipers.
  const radius = 0.309,
    half = 0.1025,
    lip = 0.201
  const wheel = batches()
  addTire(wheel, radius, half, lip, '205/60R15 89H')
  addAlloy(wheel, half, lip)
  const wheelParts = parts(wheel, finishes)
  for (const rear of [false, true]) {
    const x = rear ? 1.2375 : -1.2375
    const z = rear ? 0.73 : 0.7325
    const moving = batches(),
      fixed = batches()
    addBrakes(moving, fixed, rear)
    const rotatingParts = [...wheelParts, ...parts(moving, finishes)]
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
        if (rear) mesh.rotateZ(0.667)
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
