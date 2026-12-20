import type { Style } from './car'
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

  // One half of the void between the spokes. Work in millimetres here
  // so that the soft cast corners are easy to tune. The last rows meet
  // the adjoining half at the centreline, producing a continuous crown.
  window(angle: number, side: number) {
    const outline = [
      [91, 0],
      [91.8, 7],
      [94.2, 13.3],
      [98, 18.7],
      [103, 23.3],
      [108.6, 27.1],
      [115.4, 30.2],
      [126, 34.6],
      [139, 39.6],
      [148, 42.4],
      [154, 43.8],
      [158.1, 43.9],
      [161.8, 43.2],
      [164.9, 41.5],
      [167.3, 38.7],
      [168.9, 35.2],
    ]
    const radius = Math.hypot(168.9, 35.2),
      end = Math.atan2(35.2, 168.9)
    for (let j = 1; j <= 6; j++) {
      const a = end * (1 - j / 6)
      outline.push([radius * cos(a), radius * sin(a)])
    }
    const n = outline.length
    const start = this.vertices.length / 3
    const radii = [81, 88, 98, 111, 125, 139, 151, 161, 168, 174, 178, 181, 183, 184]
    const rows = [
      [1.2, -30, 1],
      [1.2, -30, 0.5],
      [1.2, -30, 0],
      [0, -15, 0],
      [0.06, -7, 0],
      [0.65, -4, 0],
      [1.5, -2.15, 0],
      [2.9, -0.79, 0],
      [4.4, -0.18, 0],
      [5.5, 0, 0],
      [5.5, 0, 0.24],
      [5.5, 0, 0.6],
      [5.5, 0, 1],
    ]
    rows.forEach(([delta, depth, t], i) => {
      for (let k = 0; k < n; k++) {
        const j = side > 0 ? n - 1 - k : k
        const [x, y] = outline[j]
        const [x0, y0] = outline[Math.max(0, j - 1)]
        const [x1, y1] = outline[Math.min(n - 1, j + 1)]
        const a = j === 0 ? PI / 2 : j === n - 1 ? -PI / 2 : Math.atan2(y1 - y0, x1 - x0)
        const r = radii[Math.min(Math.max(j - 4, 0), radii.length - 1)]
        const theta = (PI / 7) * Math.min(j / 4, 1, (n - 1 - j) / 4)
        const u = ((x - delta * sin(a)) * (1 - t) + r * cos(theta) * t) * 0.001
        const v = ((y + delta * cos(a)) * (1 - t) + r * sin(theta) * t) * side * 0.001
        const w = (Math.hypot(u, v) - 0.081) / 0.103
        const distance = Math.abs(u * sin(PI / 7) - Math.abs(v) * cos(PI / 7))
        const bow = 0.006 * w + 0.009 * sin(PI * w)
        const ridge = 0.0025 * Math.exp(-((distance / 0.013) ** 2)) * sin(PI * w)
        this.point(
          u * cos(angle) - v * sin(angle),
          u * sin(angle) + v * cos(angle),
          0.071 + 0.001 * depth + bow + ridge,
        )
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

function createFinishes(style: Style) {
  const spoon = style === 'spoon'
  const stock = style === 'plain'
  return {
    rims: stock
      ? material('Honda • Championship White', 0xf5f2e3, 0.18, 0.248)
      : spoon
        ? material('Spoon • SW388', 0x212329, 0.515, 0.354)
        : material('Mugen • MF10 bronze', 0xb78757, 0.724, 0.276),
    emblem: material(
      stock ? 'Honda • Red H' : spoon ? 'SW388 • yellow mark' : 'Mugen • red mark',
      stock ? 0xd00a19 : spoon ? 0xffdf13 : 0xf60a1f,
      0.15,
      0.28,
    ),
    calipers: stock
      ? material('Nissin • grey calipers', 0x666b6c, 0.425, 0.51)
      : spoon
        ? material('Spoon • blue calipers', 0x156ee7, 0.346, 0.282)
        : material('Mugen • red calipers', 0xe4211b, 0.282, 0.315),
    tire: material('Rubber', 0x171719, 0.018, 0.71),
    molded: material('Raised tyre markings', 0x343539, 0.045, 0.56),
    dark: material('Recesses', 0x08090b, 0.06, 0.8),
    hub: material('Steel flange', 0x313438, 0.52, 0.39),
    rotor: material('Vented rotor', 0x626970, 0.588, 0.404),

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

    silver: new Batch(),
    calipers: new Batch(),
  }
}

// The radial shoulder flows into a narrow bead at the polished lip.
function addTire(
  b: Batches,
  radius: number,
  half: number,
  lip: number,
  size: string,
  directional: boolean,
) {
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
    if (directional) {
      // Swept V pattern across the central ribs. Leave the grooves open
      // between each pair and alternate wide and narrow channels.
      const y = radius + 0.000245,
        sign = i % 2 === 0 ? 1 : 0
      const edge = 0.18 * half - 0.005,
        mid = 0.18 * half + 0.005,
        tip = 0.54 * half - 0.005
      for (const side of [-1, 1]) {
        const shoulder: [number, number, number][] = [
          [y, tip * side, 0.054],
          [y, (tip + mid) * 0.5 * side, 0.075],
          [y, mid * side, 0.113],
        ]
        b.dark.sipe(a, side === 1 ? shoulder : shoulder.reverse(), 0.0042 + sign * 0.0026)
      }
      if (sign)
        b.dark.sipe(
          a,
          [
            [y, edge, 0.141],
            [y, edge * 0.4, 0.173],
            [y, 0.0, 0.187],
            [y, -edge * 0.4, 0.173],
            [y, -edge, 0.141],
          ],
          0.0066,
        )
    } else if (i % 2 === 0) {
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
      a + (directional ? 0 : 0.034),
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
    B: [
      [0, 0, 0, 5, 2.3, 5, 3.1, 4.4, 3.1, 3.2, 2.3, 2.6, 0, 2.6],
      [2.3, 2.6, 3.2, 2, 3.2, 0.7, 2.45, 0, 0, 0],
    ],
    K: [
      [0, 0, 0, 5],
      [0, 2, 3, 5],
      [1, 3, 3.15, 0],
    ],
    '0': [[0, 0.7, 0, 4.3, 0.7, 5, 2.5, 5, 3.2, 4.3, 3.2, 0.7, 2.5, 0, 0.7, 0, 0, 0.7]],
    '1': [[0.7, 4, 1.8, 5, 1.8, 0]],
    '4': [[2.45, 0, 2.45, 5, 0, 1.66, 3.35, 1.66]],
    '3': [
      [
        0, 0.5, 0.7, 0, 2.5, 0, 3.2, 0.7, 3.2, 1.8, 2.52, 2.5, 0.98, 2.5, 2.52, 2.5, 3.2, 3.2, 3.2,
        4.3, 2.5, 5, 0.7, 5, 0, 4.5,
      ],
    ],
    '6': [
      [
        3.1, 4.5, 2.6, 5, 0.8, 5, 0, 4.2, 0, 0.7, 0.7, 0, 2.6, 0, 3.2, 0.7, 3.2, 2, 2.6, 2.6, 0,
        2.6,
      ],
    ],
    '9': [
      [
        0.1, 0.5, 0.6, 0, 2.4, 0, 3.2, 0.8, 3.2, 4.3, 2.5, 5, 0.7, 5, 0, 4.3, 0, 3, 0.6, 2.4, 3.2,
        2.4,
      ],
    ],
    '7': [[0, 5, 3.2, 5, 0.68, 0]],
    '8': [
      [
        0.7, 2.5, 0, 3.2, 0, 4.3, 0.7, 5, 2.5, 5, 3.2, 4.3, 3.2, 3.2, 2.5, 2.5, 0.7, 2.5, 0, 1.8, 0,
        0.7, 0.7, 0, 2.5, 0, 3.2, 0.7, 3.2, 1.8, 2.5, 2.5,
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
    G: [
      [3.2, 4.35, 2.55, 5, 0.7, 5, 0, 4.28, 0, 0.72, 0.7, 0, 2.55, 0, 3.2, 0.7, 3.2, 2.3, 1.6, 2.3],
    ],
    D: [[0, 0, 0, 5, 2, 5, 3.2, 3.8, 3.2, 1.2, 2, 0, 0, 0]],
    Y: [
      [0, 5, 1.6, 2.6, 3.2, 5],
      [1.6, 2.6, 1.6, 0],
    ],
    A: [
      [0, 0, 1.6, 5, 3.2, 0],
      [0.5, 1.6, 2.7, 1.6],
    ],
    F: [
      [0, 0, 0, 5, 3, 5],
      [0, 2.5, 2.4, 2.5],
    ],
    S: [
      [
        3.1, 4.3, 2.4, 5, 0.7, 5, 0, 4.3, 0, 3.1, 0.6, 2.5, 2.6, 2.5, 3.2, 1.9, 3.2, 0.7, 2.5, 0,
        0.7, 0, 0, 0.7,
      ],
    ],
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
  emboss(directional ? 'BRIDGESTONE' : 'YOKOHAMA', 1.42, 1.064)
  emboss(directional ? 'POTENZA' : 'ADVAN', 1.42 + PI, 1.12)
  emboss(size, -0.18, 0.71)
  emboss(directional ? 'RE010' : 'AD09', PI - 0.085, 0.72)
}

function addCenterCap(b: Batches, z: number, style: Style) {
  const cap = style === 'plain' ? b.rims : b.dark
  cap.disc(0, 0, z + 0.0005, 0.0286, 48)
  b.hub.lathe(
    [
      [0.0284, z + 0.0004],
      [0.0294, z + 0.0004],
      [0.03, z - 0.002],
    ],
    48,
  )
  if (style === 'spoon') {
    b.hub.lathe(
      [
        [0.0001, z + 0.0007],
        [0.019, z + 0.0007],
        [0.022, z + 0.002],
        [0.024, z + 0.0022],
        [0.026, z + 0.00055],
      ],
      44,
    )
    b.silver.lathe(
      [
        [0.0001, z + 0.0042],
        [0.008, z + 0.0042],
        [0.009, z + 0.0034],
        [0.009, z + 0.0006],
      ],
      16,
    )
    b.hub.lathe(
      [
        [0.009, z + 0.0025],
        [0.012, z + 0.0031],
        [0.014, z + 0.002],
        [0.015, z + 0.0008],
      ],
      6,
    )
    b.emblem.lathe(
      [
        [0.023, z + 0.00234],
        [0.024, z + 0.00234],
      ],
      11,
      0,
      0,
      0.27,
      1.2,
    )
    return
  }
  if (style === 'mugen') {
    // The MF10 cap has a pair of diagonal flashes at the centre.
    b.rims.lathe(
      [
        [0.021, z + 0.0008],
        [0.022, z + 0.0015],
        [0.024, z + 0.0015],
        [0.025, z + 0.00085],
      ],
      40,
    )
    for (let i = -2; i <= 2; i++) {
      const x = i * 0.006
      const batch = i <= -1 ? b.emblem : b.silver
      batch.letterStroke(x - 0.0036, -0.007, x + 0.0036, 0.007, 0.00238, z + 0.00122)
    }
    return
  }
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
  b.emblem.plate(
    path.map(([x, y]) => new THREE.Vector2(x * 0.00125, y * 0.00125)),
    z + 0.00086,
  )
}

function addHub(b: Batches, z: number, angle: number, style: Style) {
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
  addCenterCap(b, z, style)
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

// The cast OEM wheel is a continuous seven-window face. The two race
// wheels use forged spokes, chamfered before joining their inner barrels.
function addAlloy(b: Batches, lip: number, rear: boolean, style: Style) {
  const sport = style !== 'plain'
  const spoon = style === 'spoon'
  const edge = sport ? 0.095 : 0.087
  const angle = PI / 2 + (rear ? -0.104 : 0.051)
  const shoulder = sport ? 0.074 : 0.077
  const face = sport ? 0.069 : 0.071
  const cap = face - 0.006
  const throat = sport ? (spoon ? 0.174 : 0.184) : 0.1725
  const inner = lip - 0.017
  // Internal relief clears the caliper. Barrel and rolled edge share a seam.
  b.hub.lathe([
    [lip, -edge + 0.01],
    [lip - 0.001, -edge + 0.002],
    [lip - 0.003, -edge],
    [lip - 0.01, -edge],
    [lip - 0.012, -edge + 0.002],
    [throat + 0.006, -edge + 0.015],
    [throat - 0.004, -0.032],
    [throat - 0.004, 0.022],
    [throat - 0.002, 0.036],
    [throat, shoulder - 0.027],
  ])
  // A narrow groove encircles the rolled lip.
  b.rims.lathe(
    [
      [inner, shoulder],
      [inner + 0.001, shoulder + 0.00042],
      [inner + 0.0018, shoulder + 0.0015],
      [inner + 0.0024, shoulder + 0.0032],
      [lip - 0.0125, edge - 0.005],
      [lip - 0.011, edge - 0.0027],
      [lip - 0.0095, edge - 0.0015],
      [lip - 0.0072, edge - 0.0009],
      [lip - 0.006, edge - 0.0013],
      [lip - 0.0054, edge - 0.0017],
      [lip - 0.0045, edge - 0.0018],
      [lip - 0.004, edge - 0.0005],
      [lip - 0.003, edge],
      [lip - 0.0015, edge],
      [lip, edge - 0.0015],
      [lip, edge - 0.009],
      [lip - 0.002, edge - 0.012],
      [lip - 0.007, edge - 0.014],
    ],
    80,
    0,
    0,
    angle,
  )
  b.rims.lathe(
    [
      [0.078, cap],
      [0.07845, cap + 0.0006],
      [0.07865, cap + 0.001],
      [0.07895, face - 0.0014],
      [0.0794, face - 0.0004],
      [0.0805, face],
      [0.081, face],
    ],
    80,
    0,
    0,
    angle,
  )
  b.rims.lathe([
    [0.077, cap - 0.028],
    [0.077, cap - 0.016],
    [0.0776, cap - 0.007],
    [0.078, cap],
  ])
  addHub(b, cap, angle, style)
  if (sport) {
    b.rims.lathe([
      [0.0788, face],
      [0.0804, face + 0.00035],
      [0.0819, face - 0.0007],
      [0.0827, face - 0.002],
      [0.0828, cap - 0.024],
      [0.081, cap - 0.03],
      [0.073, cap - 0.032],
    ])
    b.rims.lathe([
      [throat, shoulder - 0.027],
      [throat, shoulder - 0.006],
      [throat + 0.001, shoulder - 0.002],
      [throat + 0.0026, shoulder - 0.0005],
      [throat + 0.004, shoulder],
      [inner, shoulder],
    ])
    const spokes = spoon ? 5 : 10
    const sw: Section[] = [
      [0.078, 0, 0.035, face - 0.002, 0.029],
      [0.082, 0, 0.034, face + 0.001, 0.029],
      [0.088, 0, 0.03, face + 0.004, 0.028],
      [0.096, 0, 0.026, face + 0.006, 0.026],
      [0.11, 0, 0.0235, face + 0.01, 0.025],
      [0.129, 0, 0.022, face + 0.013, 0.025],
      [0.152, 0, 0.02, face + 0.014, 0.024],
      [0.163, 0, 0.02, face + 0.013, 0.024],
      [0.17, 0, 0.021, face + 0.011, 0.023],
      [0.175, 0, 0.024, face + 0.007, 0.023],
      [0.179, 0, 0.026, face + 0.004, 0.021],
    ]
    const mf: Section[] = [
      [0.078, 0, 0.0219, face - 0.002, 0.026],
      [0.083, 0, 0.0209, face + 0.0004, 0.026],
      [0.088, 0, 0.0173, face + 0.004, 0.026],
      [0.093, 0, 0.0135, face + 0.008, 0.026],
      [0.102, 0, 0.0108, face + 0.012, 0.026],
      [0.117, 0, 0.009, face + 0.014, 0.026],
      [0.137, 0, 0.0089, face + 0.014, 0.025],
      [0.16, 0, 0.0096, face + 0.011, 0.026],
      [0.174, 0, 0.01, face + 0.0084, 0.024],
      [0.182, 0, 0.011, face + 0.007, 0.024],
      [0.188, 0, 0.0145, face + 0.004, 0.024],
    ]
    for (let i = 0; i < spokes; i++) {
      const phi = angle + ((i + 0.5) * TAU) / spokes
      b.rims.blade(phi, spoon ? sw : mf, spoon ? 0.005 : 0.00295)
    }
    if (!spoon) {
      b.silver.lathe(
        [
          [lip - 0.006, edge - 0.00085],
          [lip - 0.0054, edge - 0.00112],
          [lip - 0.0047, edge - 0.00126],
        ],
        96,
      )
    }
  } else {
    b.hub.lathe(
      [
        [0.077, cap - 0.026],
        [0.081, face - 0.03],
      ],
      80,
      0,
      0,
      angle,
    )
    b.hub.lathe(
      [
        [throat, shoulder - 0.027],
        [inner, shoulder - 0.03],
        [lip - 0.005, edge - 0.013],
      ],
      80,
      0,
      0,
      angle,
    )
    for (let j = 0; j < 7; j++) {
      for (const side of [-1, 1]) b.rims.window(angle + (j * TAU) / 7, side)
    }
  }
  addValve(b, angle, inner + 0.005, edge - 0.006)
}

function addBrakes(b: Batches, fixed: Batches, rear: boolean, sport: boolean) {
  const z = 0.012
  const r = sport ? (rear ? 0.141 : 0.152) : rear ? 0.13 : 0.141
  const hat = 0.083
  const vented = sport || !rear
  const thickness = vented ? 0.023 : 0.01
  const section: Profile = [
    [hat - 0.006, z - 0.003],
    [hat - 0.003, z],
    [hat + 0.001, z],
    [r - 0.002, z],
    [r - 0.00045, z - 0.0002],
    [r, z - 0.001],
    [r, z - 0.0065],
  ]
  if (vented) {
    section.push([r - 0.009, z - 0.0068], [r - 0.009, z - 0.016], [r, z - 0.0165])
    for (let i = 0; i < 36; i++)
      b.hub.lathe(
        [
          [r - 0.01, z - 0.0065],
          [r - 0.001, z - 0.0065],
          [r - 0.001, z - 0.0165],
          [r - 0.01, z - 0.0165],
        ],
        1,
        0,
        0,
        (i * TAU) / 36,
        0.031,
      )
  }
  section.push([r, z - thickness + 0.001], [r - 0.001, z - thickness], [hat - 0.005, z - thickness])
  b.rotor.lathe(section, 72)
  // Narrow radial variations in the surface show the pads' swept region.
  for (const rMark of [hat + 0.001, hat + 0.004, r - 0.017, r - 0.007, r - 0.002]) {
    b.hub.lathe(
      [
        [rMark, z + 0.000065],
        [rMark + 0.00043, z + 0.000065],
      ],
      72,
    )
  }
  b.hub.lathe(
    [
      [0.0001, 0.05],
      [0.076, 0.05],
      [0.077, 0.047],
      [0.077, z + 0.012],
      [0.0775, z + 0.006],
      [0.079, z + 0.002],
      [hat, z + 0.001],
      [hat, z - 0.003],
      [hat - 0.005, z - thickness],
      [0.0001, z - thickness],
    ],
    64,
  )
  if (sport) {
    // Shallow curved slots on the performance discs.
    for (let i = 0; i < 12; i++) {
      b.dark.blade(
        (i * PI) / 6,
        [
          [hat + 0.005, 0, 0.001, z + 0.00025, 0.001],
          [r - 0.039, 0.003, 0.0015, z + 0.00025, 0.001],
          [r - 0.02, 0.012, 0.0015, z + 0.00025, 0.001],
          [r - 0.007, 0.022, 0.001, z + 0.00025, 0.001],
        ],
        0.00022,
      )
    }
  }
  const cast = fixed.calipers
  const face = z + 0.025
  const length = rear ? 0.063 : 0.074
  const thick = rear ? 0.023 : 0.028
  const path: Section[] = []
  for (const [k, w, d] of [
    [-1, 0.007, 0.015],
    [-0.89, 0.015, 0.009],
    [-0.72, 0.022, 0.002],
    [-0.55, 0.024, 0],
    [-0.32, 0.024, 0.003],
    [0, 0.022, 0.004],
    [0.32, 0.024, 0.003],
    [0.55, 0.024, 0],
    [0.72, 0.022, 0.002],
    [0.89, 0.015, 0.009],
    [1, 0.007, 0.015],
  ]) {
    const y = k * length
    path.push([y, -Math.sqrt((r - 0.008) ** 2 - y * y), (w * thick) / 0.025, face - d, 0.066])
  }
  cast.blade(PI / 2, path, 0.0045)
  const mark = r - 0.012
  cast.blade(
    PI / 2,
    [
      [-0.041, -mark, 0.006, face - 0.001, 0.009],
      [-0.031, -mark, 0.013, face + 0.003, 0.011],
      [0.031, -mark, 0.013, face + 0.003, 0.011],
      [0.041, -mark, 0.006, face - 0.001, 0.009],
    ],
    0.003,
  )
  if (sport) {
    // A pair of fine enamel lines follows the pad bridge.
    for (const dy of [-0.004, 0.004]) {
      fixed.silver.letterStroke(mark + dy, -0.023, mark + dy, 0.023, 0.00155, face + 0.00325)
    }
  }
  for (const sign of [-1, 1]) {
    const x = r - 0.018
    cast.lathe(
      [
        [0.00001, face + 0.002],
        [0.0125, face + 0.002],
        [0.014, face],
        [0.0145, face - 0.006],
      ],
      20,
      x,
      sign * length * 0.52,
    )
    fixed.silver.lathe(
      [
        [0.00001, face + 0.003],
        [0.0045, face + 0.003],
        [0.0049, face + 0.002],
        [0.0049, face - 0.005],
      ],
      6,
      x + 0.013,
      sign * length * 0.68,
    )
    fixed.hub.disc(x + 0.013, sign * length * 0.68, face + 0.0031, 0.00235, 6)
  }
}
function parts(b: Batches, finishes: Finishes, sport: boolean) {
  return (Object.keys(b) as (keyof Finishes)[]).flatMap((key) => {
    const geometry = b[key].geometry()
    if (!geometry.attributes.position.count) return []
    const g = key === 'rims' ? mergeVertices(geometry.deleteAttribute('normal'), 1e-6) : geometry
    if (g !== geometry) {
      g.computeVertexNormals()
      // Triangulation of the five lug holes makes long thin faces. Keep
      // their normals perpendicular to the flat machined centre.
      const { position, normal } = g.attributes
      const cap = sport ? 0.063 : 0.065
      for (let i = 0; i < position.count; i++) {
        const r = Math.hypot(position.getX(i), position.getY(i))
        if (Math.abs(position.getZ(i) - cap) < 1e-6 && r <= 0.078001) normal.setXYZ(i, 0, 0, 1)
      }
      geometry.dispose()
    }
    const mesh = new THREE.Mesh(g, finishes[key])
    mesh.name = key
    return [mesh]
  })
}

export function createWheels(parent: THREE.Group, style: Style = 'plain') {
  const sport = style !== 'plain'
  const spoon = style === 'spoon'
  const finishes = createFinishes(style)
  const front: THREE.Group[] = [],
    spin: THREE.Group[] = []
  for (const rear of [false, true]) {
    const radius = sport ? (spoon ? 0.293 : 0.2955) : 0.298,
      half = sport ? 0.1025 : 0.0975
    const lip = style === 'mugen' ? 0.213 : 0.201
    const x = rear ? 1.31 : -1.31
    const z = 0.74
    const moving = batches(),
      fixed = batches()
    const size = sport ? (spoon ? '205/50R15' : '205/45R16') : '195/55R15'
    addTire(moving, radius - 0.00025, half - 0.00025, lip, size, !sport)
    addAlloy(moving, lip, rear, style)
    addBrakes(moving, fixed, rear, sport)
    const rotatingParts = parts(moving, finishes, sport)
    const stationaryParts = parts(fixed, finishes, sport)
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
