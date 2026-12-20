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

  // The opening and the outer boundary share an angular coordinate.
  // Millimetre sections roll into the disc like a stamped-steel flange.
  port(angle: number, halfAngle: number, variant: 'large' | 'small' | 'pressed') {
    const steel = variant === 'pressed'
    const narrow = variant === 'small'
    const start = this.vertices.length / 3
    const count = 32
    const loft = [
      [1.09, -19, 0],
      [1, -8, 0],
      [1, -4, 0],
      [1.035, -2.2, 0],
      [1.079, -0.85, 0],
      [1.13, -0.16, 0],
      [1.16, 0, 0],
      [1.16, 0, 0.28],
      [1.16, 0, 0.5],
      [1.16, 0, 0.75],
      [1.16, 0, 1],
    ]
    const low = steel ? 93 : 73,
      high = steel ? 143 : 166
    const center = steel ? 118 : narrow ? 121 : 126
    const length = steel ? 17 : narrow ? 32 : 27
    const width = steel ? 18 : narrow ? 6.6 : 34
    const exposure = steel ? 0.93 : narrow ? 0.38 : 0.68
    const signed = (k: number) => Math.sign(k) * Math.abs(k) ** exposure
    for (const [step, [scale, depth, fraction]] of loft.entries()) {
      for (let i = 0; i < count; i++) {
        const phi = (i * TAU) / count
        const along = signed(cos(phi)),
          side = signed(sin(phi))
        const innerR = center + length * scale * along
        const innerTheta =
          (width * side * scale * (steel ? 1 : narrow ? 1 - 0.06 * along : 1 + 0.085 * along)) /
          innerR
        const edge = Math.max(Math.abs(cos(phi)), Math.abs(sin(phi)))
        const bound = (high + low) * 0.5 + ((high - low) * 0.5 * cos(phi)) / edge
        const aBound = (halfAngle * sin(phi)) / edge
        const theta = angle + innerTheta * (1 - fraction) + aBound * fraction
        const radius = innerR * (1 - fraction) + bound * fraction
        const s = (radius - low) / (high - low)
        const z = steel ? 51 - 24 * s - 2.4 * sin(PI * s) : 70 - 4 * s + 5.1 * sin(PI * s)
        this.point(radius * 0.001 * cos(theta), radius * 0.001 * sin(theta), (z + depth) * 0.001)
      }
      if (step) this.stitch(start + (step - 1) * count, count)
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
  const plain = style === 'plain',
    fiber = style === 'fiber'
  return {
    rims: plain
      ? material('Mille • calota prata', 0xc8ced3, 0.48, 0.32)
      : fiber
        ? material('Mille • aço estampado', 0x393d43, 0.55, 0.39)
        : material('Mille • rally branco', 0xf8f8ef, 0.21, 0.27),
    emblem: material(
      fiber ? 'Fibra • detalhe amarelo' : 'FIAT • vermelho',
      fiber ? 0xffbe0b : 0xaa0018,
      0.23,
      0.266,
    ),
    calipers: material('Mille • pinça dianteira', plain || fiber ? 0x55585f : 0xe52218, 0.39, 0.39),
    tire: material('Rubber', 0x181819, 0.018, 0.71),
    molded: material('Raised tyre markings', 0x38393d, 0.045, 0.56),
    dark: material('Recesses', 0x08090b, 0.06, 0.8),
    hub: material('Steel flange', 0x30343a, 0.52, 0.39),
    rotor: material('Front disc', 0x626970, 0.588, 0.404),
    drum: material('Rear drum', 0x27252a, 0.43, 0.61),
    silver: material('Polished aluminium', 0xf3f3ee, 0.66, 0.23),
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
    drum: new Batch(),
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

  emboss(directional ? 'PIRELLI' : 'BRIDGESTONE', 1.42, 1.064)
  emboss(directional ? 'RALLY' : 'POTENZA', 1.42 + PI, 1.12)
  emboss(size, -0.18, 0.71)
  emboss(directional ? 'R14' : 'R13', PI - 0.085, 0.72)
}

function addCenterCap(b: Batches, z: number, style: Style) {
  const diameter = style === 'fiber' ? 0.042 : 0.049
  const r = diameter / 2
  b.hub.lathe(
    [
      [0.0001, z],
      [r + 0.006, z],
      [r + 0.007, z - 0.001],
      [r + 0.007, z - 0.012],
    ],
    56,
  )
  b.silver.lathe(
    [
      [r - 0.003, z + 0.0015],
      [r, z + 0.002],
      [r + 0.0012, z + 0.003],
      [r + 0.003, z + 0.003],
      [r + 0.004, z + 0.002],
      [r + 0.005, z - 0.001],
    ],
    56,
  )
  if (style === 'fiber') {
    b.hub.lathe(
      [
        [0.001, z + 0.004],
        [0.009, z + 0.004],
        [0.01, z + 0.003],
        [0.012, z + 0.002],
        [0.019, z + 0.002],
        [0.021, z],
      ],
      36,
    )
    b.emblem.lathe(
      [
        [0.015, z + 0.0022],
        [0.017, z + 0.0022],
      ],
      40,
    )
    b.silver.lathe(
      [
        [0.0001, z + 0.005],
        [0.006, z + 0.005],
        [0.007, z + 0.003],
      ],
      6,
    )
  } else {
    b.emblem.lathe(
      [
        [0.0001, z + 0.003],
        [r - 0.004, z + 0.0029],
        [r, z + 0.002],
      ],
      48,
    )
    const letter = (outline: number[][]) => {
      b.silver.plate(
        outline.map(([x, y]) => new THREE.Vector2(0.001 * x, 0.001 * y)),
        z + 0.0035,
      )
    }
    letter([
      [-16, 12],
      [-7, 12],
      [-7, 9],
      [-12, 9],
      [-11.5, 2],
      [-8, 2],
      [-8, -1],
      [-11, -1],
      [-10.5, -12],
      [-14, -12],
    ])
    letter([
      [-6, 12],
      [-2.8, 12],
      [-2.4, -12],
      [-5.1, -12],
    ])
    letter([
      [-1, 12],
      [6, 12],
      [7, 7],
      [7, -12],
      [4, -12],
      [4, -1],
      [1.85, -1],
      [1.85, -12],
      [-1, -12],
    ])
    b.emblem.plate(
      [
        [1.85, 9],
        [3.8, 9],
        [4, 2],
        [1.85, 2],
      ].map(([x, y]) => new THREE.Vector2(x * 0.001, y * 0.001)),
      z + 0.0037,
    )
    letter([
      [7.5, 12],
      [16, 12],
      [15.7, 9],
      [13.5, 9],
      [12, -12],
      [9, -12],
      [10, 9],
      [7.8, 9],
    ])
  }
}

function addHub(b: Batches, z: number, angle: number, style: Style) {
  const ring = (r: number, n: number, x = 0, y = 0) =>
    Array.from(
      { length: n },
      (_, i) => new THREE.Vector2(x + r * cos((TAU * i) / n), y + r * sin((TAU * i) / n)),
    )
  const holes = [ring(0.027, 48)]
  for (let i = 0; i < 4; i++) {
    const a = angle + (TAU * i) / 4
    const x = 0.049 * cos(a),
      y = 0.049 * sin(a)
    holes.push(ring(0.018, 20, x, y))
    b.rims.lathe(
      [
        [0.015, z - 0.015],
        [0.0157, z - 0.004],
        [0.016, z - 0.002],
        [0.017, z - 0.0006],
        [0.018, z],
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
    const bolt = style === 'plain' ? b.hub : b.silver
    bolt.lathe(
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
    bolt.lathe(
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
  b.rims.plate(ring(0.073, 80), z, holes)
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

function addWheel(b: Batches, lip: number, rear: boolean, style: Style) {
  const steel = style === 'fiber',
    stock = style === 'plain'
  const hubHeight = stock ? 0.07 : steel ? 0.049 : 0.056
  const a = PI / 2 + (rear ? -0.197 : 0.053)
  const edge = stock ? 0.067 : steel ? 0.065 : 0.072
  const barrel = lip - (stock ? 0.022 : 0.019)
  b.hub.lathe([
    [lip, -edge + 0.009],
    [lip, -edge + 0.002],
    [lip - 0.001, -edge],
    [lip - 0.005, -edge],
    [lip - 0.008, -edge + 0.003],
    [barrel, -edge + 0.012],
    [barrel - 0.004, -0.023],
    [barrel - 0.004, 0.016],
    [barrel, 0.024],
    [barrel + 0.002, edge - 0.008],
  ])
  const shoulder = stock ? 0.166 : steel ? 0.143 : barrel + 0.001
  b.rims.lathe([
    [shoulder, stock ? 0.066 : steel ? 0.027 : 0.041],
    [shoulder + 0.0015, stock ? 0.066 : edge - 0.008],
    [lip - 0.009, edge - 0.004],
    [lip - 0.007, edge - 0.001],
    [lip - 0.005, edge],
    [lip - 0.003, edge],
    [lip - 0.002, edge - 0.0015],
    [lip - 0.001, edge - 0.002],
    [lip - 0.001, edge - 0.004],
    [lip - 0.002, edge - 0.011],
  ])
  b.hub.lathe([
    [0.072, hubHeight - 0.022],
    [0.072, hubHeight - 0.004],
    [0.073, hubHeight - 0.002],
  ])
  // Rolled transitions cover the angle between the stamped slots and the round hub.
  if (steel || stock) {
    const r = steel ? 0.093 : 0.073,
      z = steel ? 0.051 : 0.07
    b.rims.lathe([
      [r - 0.004, z - 0.0016],
      [r + 0.004, z - 0.0031],
    ])
    b.rims.lathe([
      [shoulder - 0.006, stock ? 0.064 : 0.025],
      [shoulder + 0.003, stock ? 0.064 : 0.025],
    ])
  }
  addHub(b, hubHeight, a + PI / 4, style)
  if (stock) {
    const sector = TAU / 5
    const half = 0.378
    for (let i = 0; i < 5; i++) {
      const center = a + i * sector
      b.rims.port(center + sector * 0.5, half, 'large')
      b.rims.port(center, sector * 0.5 - half, 'small')
    }
    b.hub.lathe([
      [0.071, 0.045],
      [0.086, 0.042],
      [0.091, 0.037],
      [0.094, 0.029],
      [0.099, 0.021],
    ])
    b.dark.lathe([
      [0.099, 0.021],
      [0.138, 0.015],
      [0.152, 0.025],
    ])
  } else if (steel) {
    b.rims.lathe([
      [0.072, hubHeight - 0.003],
      [0.073, hubHeight],
      [0.075, hubHeight + 0.0002],
      [0.077, 0.0502],
      [0.08, 0.0515],
      [0.084, 0.052],
      [0.09, 0.0519],
      [0.093, 0.051],
    ])
    for (let i = 0; i < 12; i++) b.rims.port(a + (i * TAU) / 12, PI / 12, 'pressed')
    b.emblem.lathe(
      [
        [lip - 0.0072, edge - 0.001],
        [lip - 0.005, edge + 0.0003],
      ],
      84,
    )
  } else {
    b.rims.lathe([
      [0.073, hubHeight],
      [0.074, 0.057],
      [0.076, 0.061],
      [0.077, 0.062],
      [0.078, 0.062],
      [0.079, 0.06],
      [0.079, 0.029],
      [0.073, 0.027],
    ])
    b.rims.lathe([
      [barrel, 0.021],
      [barrel, 0.063],
      [barrel + 0.002, 0.065],
      [lip - 0.011, 0.066],
      [lip - 0.009, edge - 0.004],
    ])
    const beam: Section[] = [
      [0.074, 0, 0.021, 0.061, 0.021],
      [0.08, 0, 0.018, 0.066, 0.024],
      [0.094, 0, 0.014, 0.072, 0.025],
      [0.109, 0, 0.0125, 0.075, 0.026],
      [0.124, 0, 0.011, 0.076, 0.024],
      [0.147, 0, 0.011, 0.074, 0.024],
      [0.159, 0, 0.012, 0.071, 0.022],
      [0.169, 0, 0.016, 0.066, 0.023],
      [0.174, 0, 0.018, 0.062, 0.022],
    ]
    for (let i = 0; i < 10; i++) b.rims.blade(a + (i * TAU) / 10, beam, 0.0035)
    for (const offset of [0, PI]) {
      b.emblem.lathe(
        [
          [lip - 0.009, edge - 0.0037],
          [lip - 0.007, edge - 0.00075],
          [lip - 0.004, edge + 0.00025],
        ],
        9,
        0,
        0,
        a + offset - 0.21,
        0.42,
      )
    }
  }
  addValve(b, stock ? a + 0.329 : a, lip - 0.013, edge - 0.003)
}
function addBrakes(b: Batches, fixed: Batches, rear: boolean, sport: boolean) {
  if (rear) {
    b.drum.lathe(
      [
        [0.0001, 0.029],
        [0.061, 0.029],
        [0.064, 0.026],
        [0.067, 0.015],
        [0.072, 0.011],
        [0.089, 0.011],
        [0.092, 0.009],
        [0.093, 0.004],
        [0.093, -0.026],
        [0.097, -0.027],
        [0.097, -0.03],
        [0.064, -0.032],
        [0.0001, -0.032],
      ],
      64,
    )
    for (let i = 0; i < 28; i++)
      b.drum.blade(
        (TAU * i) / 28,
        [
          [0.066, 0, 0.0015, 0.017, 0.006],
          [0.091, 0, 0.0015, 0.013, 0.006],
        ],
        0.0005,
      )
    return
  }
  const z = -0.008
  const r = sport ? 0.132 : 0.119
  const hat = 0.069
  const vented = sport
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
      [0.0001, 0.023],
      [0.062, 0.023],
      [0.063, 0.021],
      [0.063, z + 0.012],
      [0.064, z + 0.006],
      [0.065, z + 0.002],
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
  const length = 0.069
  const thick = 0.026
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
function parts(b: Batches, finishes: Finishes, style: Style) {
  return (Object.keys(b) as (keyof Finishes)[]).flatMap((key) => {
    const geometry = b[key].geometry()
    if (!geometry.attributes.position.count) return []
    const g = key === 'rims' ? mergeVertices(geometry.deleteAttribute('normal'), 1e-6) : geometry
    if (g !== geometry) {
      g.computeVertexNormals()
      // Triangulation of the four lug holes makes long thin faces. Keep
      // their normals perpendicular to the flat machined centre.
      const { position, normal } = g.attributes
      const cap = style === 'plain' ? 0.07 : style === 'fiber' ? 0.049 : 0.056
      for (let i = 0; i < position.count; i++) {
        const r = Math.hypot(position.getX(i), position.getY(i))
        if (Math.abs(position.getZ(i) - cap) < 1e-6 && r <= 0.073001) normal.setXYZ(i, 0, 0, 1)
      }
      geometry.dispose()
    }
    const mesh = new THREE.Mesh(g, finishes[key])
    mesh.name = key
    return [mesh]
  })
}

export function createWheels(parent: THREE.Group, style: Style = 'plain') {
  const sport = style === 'rescue'
  const finishes = createFinishes(style)
  const front: THREE.Group[] = [],
    spin: THREE.Group[] = []
  for (const rear of [false, true]) {
    const radius = 0.279,
      half = sport ? 0.0865 : 0.0825
    const lip = sport ? 0.189 : 0.176
    const x = rear ? 1.247 : -1.115
    const z = 0.667
    const moving = batches(),
      fixed = batches()
    const size = sport ? '175/60R14' : '165/70R13'
    addTire(moving, radius - 0.00025, half - 0.00025, lip, size, sport)
    addWheel(moving, lip, rear, style)
    addBrakes(moving, fixed, rear, sport)
    const rotatingParts = parts(moving, finishes, style)
    const stationaryParts = parts(fixed, finishes, style)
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
