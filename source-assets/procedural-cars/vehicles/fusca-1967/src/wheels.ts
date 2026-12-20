import { smooth, bell, tex } from './geometry'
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

  stamp(angle: number, halfAngle: number, wide: boolean) {
    const start = this.vertices.length / 3
    const count = 40
    const loft = [
      [1.03, -0.016, 0],
      [1, -0.006, 0],
      [1, -0.0035, 0],
      [1.019, -0.0022, 0],
      [1.045, -0.0007, 0],
      [1.076, -0.0001, 0],
      [1.087, 0, 0],
      [1.11, 0, 0.26],
      [1.11, 0, 0.48],
      [1.11, 0, 0.72],
      [1.11, 0, 1],
    ]
    const inner = 0.126,
      outer = 0.161
    const exposure = wide ? 0.788 : 0.604
    const signed = (value: number) => Math.sign(value) * Math.abs(value) ** exposure
    for (const [row, [k, d, w]] of loft.entries()) {
      for (let j = 0; j < count; j++) {
        const a = (TAU * j) / count
        const x = cos(a),
          y = sin(a)
        const r = 0.145 + (wide ? 0.0098 : 0.00885) * k * signed(x)
        const u = ((wide ? 0.037 : 0.0272) * k * signed(y)) / r
        const edge = Math.max(Math.abs(x), Math.abs(y))
        const target = (inner + outer) / 2 + (0.5 * (outer - inner) * x) / edge
        const theta = angle + u * (1 - w) + (w * halfAngle * y) / edge
        const radius = r * (1 - w) + target * w
        const t = (radius - inner) / (outer - inner)
        const z = (wide ? 0.045 : 0.059) - 0.026 * t + 0.0032 * sin(t * PI)
        this.point(radius * cos(theta), radius * sin(theta), z + d)
      }
      if (row) this.stitch(start + (row - 1) * count, count)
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

  // A shallow pressed ridge gives the monogram a bright edge from one
  // direction and a shadow from the other, even on a completely chrome cap.
  bevel(outline: THREE.Vector2[], z: number) {
    const n = outline.length
    const start = this.vertices.length / 3
    const clockwise = THREE.ShapeUtils.isClockWise(outline)
    for (const lift of [0, 0.00058, 0.00115]) {
      for (let i = 0; i < n; i++) {
        const v = outline[i]
        const a = v
          .clone()
          .sub(outline[(i + n - 1) % n])
          .normalize()
        const b = outline[(i + 1) % n].clone().sub(v).normalize()
        a.add(b).normalize()
        const inset = (clockwise ? -1 : 1) * (0.00115 - lift)
        this.point(v.x + inset * a.y, v.y - inset * a.x, z + lift)
      }
    }
    for (let i = 0; i < 2 * n; i++) {
      const j = (i + 1) % n === 0 ? i - n + 1 : i + 1
      if (clockwise)
        this.triangles.push(
          i + start,
          i + start + n,
          j + start,
          j + start,
          i + start + n,
          j + start + n,
        )
      else
        this.triangles.push(
          i + start,
          j + start,
          i + start + n,
          j + start,
          j + start + n,
          i + start + n,
        )
    }
    this.plate(outline, z + 0.00115)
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

// One small, deterministic texture for the rubber compound. Fine grain and
// patches of abraded rubber use the same local coordinates on all four tyres.
let compound: THREE.CanvasTexture | undefined
function rubberGrain() {
  return (compound ??= tex(384, 384, (ctx) => {
    const field = ctx.createImageData(384, 384)
    let seed = 198467
    const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
    const sample = new Float32Array(64 * 64).map(() => random() - 0.5)
    const at = (x: number, y: number) => sample[(x & 63) + 64 * (y & 63)]
    const noise = (x: number, y: number) => {
      const i = Math.floor(x),
        j = Math.floor(y),
        u = x - i,
        v = y - j
      return (
        ((1 - u) * at(i, j) + u * at(i + 1, j)) * (1 - v) +
        ((1 - u) * at(i, j + 1) + u * at(i + 1, j + 1)) * v
      )
    }
    for (let j = 0; j < 384; j++)
      for (let i = 0; i < 384; i++) {
        const k = (i + 384 * j) * 4
        const d = Math.hypot(i - 192, j - 192)
        const dust = 22 * noise(i / 6, j / 6) + 15 * noise(i / 24, j / 24)
        const wear = smooth(140, 164, d)
        const level = 204 + dust + (random() - 0.5) * (41 + 18 * wear) + 10 * wear
        field.data[k] = level + 3 * wear
        field.data[k + 1] = level
        field.data[k + 2] = level - 4 * wear
        field.data[k + 3] = 255
      }
    ctx.putImageData(field, 0, 0)
  }))
}

function createFinishes(style: Style) {
  const stock = style === 'plain',
    black = style === 'black'
  return {
    rims: stock
      ? material('Typ 1 • disco grafite', 0x46464a, 0.235, 0.41)
      : black
        ? material('Black • cinco pétalas', 0x252529, 0.42, 0.286)
        : material('Rally • aço prata', 0xadaea9, 0.43, 0.35),
    rimEdge: stock
      ? material('Typ 1 • aro marfim', 0xe7dfce, 0.093, 0.337)
      : black
        ? material('Black • borda polida', 0xd8d6d0, 0.831, 0.215)
        : material('Rally • aro largo', 0xb8b9b5, 0.41, 0.325),
    cap: material('Calota VW cromada', 0xe2e1de, 0.957, 0.116),
    enamel: material(
      'VW • monograma',
      black ? 0xcc9c64 : 0xafb0b1,
      black ? 0.67 : 0.967,
      black ? 0.28 : 0.157,
    ),
    wall: material('Faixa branca', 0xd3cfc3, 0.006, 0.699),
    calipers: material('Typ 1 • pinça', black ? 0x915f30 : 0x46464a, 0.39, 0.39),
    tire: material('Rubber', 0x353435, 0.006, 0.787),
    molded: material('Raised tyre markings', style === 'rally' ? 0xb9b5a8 : 0x373636, 0.015, 0.685),
    ridge: material('Tyre ribbing', 0x302e2c, 0.007, 0.72),
    dark: material('Recesses', 0x100f10, 0.01, 0.91),
    hub: material('Steel flange', 0x363940, 0.49, 0.39),
    rotor: material('Front disc', 0x616061, 0.58, 0.414),
    drum: material('Brake drum', 0x2c2c30, 0.46, 0.586),
    silver: material('Polished aluminium', 0xd1cfca, 0.74, 0.254),
  }
}
type Finishes = ReturnType<typeof createFinishes>
type Batches = Record<keyof Finishes, Batch>
function batches(finishes: Finishes): Batches {
  return Object.fromEntries(Object.keys(finishes).map((key) => [key, new Batch()])) as Batches
}

// The radial shoulder flows into a narrow bead at the polished lip.
function addTire(
  b: Batches,
  radius: number,
  half: number,
  lip: number,
  size: string,
  style: Style,
) {
  const directional = style === 'black'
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

  // Fine transverse mould lines and a double shoulder rib.
  for (const [r, z] of [
    [0.282, half - 0.00295],
    [0.285, half - 0.00363],
    [0.288, half - 0.00455],
  ]) {
    b.ridge.lathe(
      [
        [r - 0.00065, z - 0.00051],
        [r, z + 0.00029],
        [r + 0.0006, z - 0.00038],
      ],
      96,
    )
  }
  for (let i = 0; i < 126; i++) {
    const a = (i * TAU) / 126
    b.ridge.lathe(
      [
        [0.282, half - 0.00312],
        [0.2918, half - 0.00588],
      ],
      1,
      0,
      0,
      a,
      0.00165,
    )
  }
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
    b.ridge.lathe([
      [r - 0.0012, z - 0.00065],
      [r, z + 0.0009],
      [r + 0.0012, z + 0.00045],
    ])
  }
  for (let i = 0; i < 24; i++) {
    const a = (i * TAU) / 24
    b.ridge.lathe(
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
    b.ridge.lathe(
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
          b.molded.letterStroke(x, y, u, v, 0.00096 * scale, half + 0.00012)
        }
      }
    }
  }

  emboss(
    directional ? 'PIRELLI' : style === 'rally' ? 'GOODYEAR' : 'CONTINENTAL',
    1.43,
    style === 'rally' ? 1.12 : 0.756,
  )
  emboss(
    directional ? 'P ZERO' : style === 'rally' ? 'EAGLE GT' : 'CLASSIC',
    1.43 + PI,
    style === 'rally' ? 1.08 : 0.71,
  )
  emboss(size, -0.18, 0.71)
  emboss(directional ? 'R16' : 'R15', PI - 0.085, 0.72)
}

function addBadge(b: Batches, r: number, z: number, black: boolean) {
  const ring = black ? b.enamel : b.cap
  ring.lathe(
    [
      [r * 0.894, z - 0.00015],
      [r * 0.928, z + 0.001],
      [r * 0.99, z + 0.001],
      [r * 1.027, z + 0.0001],
      [r * 1.073, z - 0.0025],
    ],
    64,
  )
  const mark = b.enamel
  mark.lathe(
    [
      [r * 0.809, z + 0.00005],
      [r * 0.837, z + 0.00056],
      [r * 0.912, z + 0.00056],
      [r * 0.926, z + 0.0002],
    ],
    64,
  )
  const shape = (xs: number[][]) => {
    mark.bevel(
      xs.map(([x, y]) => new THREE.Vector2(x * r, y * r)),
      z - 0.00012,
    )
  }
  shape([
    [-0.502, 0.684],
    [-0.34, 0.771],
    [0, 0.292],
    [0.34, 0.771],
    [0.502, 0.684],
    [0.069, 0.068],
    [-0.069, 0.068],
  ])
  shape([
    [-0.823, 0.238],
    [-0.699, 0.429],
    [-0.336, -0.469],
    [-0.067, -0.087],
    [0.067, -0.087],
    [0.336, -0.469],
    [0.699, 0.429],
    [0.823, 0.238],
    [0.397, -0.765],
    [0.268, -0.813],
    [0, -0.384],
    [-0.268, -0.813],
    [-0.397, -0.765],
  ])
}
function addCap(b: Batches, wide: boolean) {
  const top = wide ? 0.1 : 0.093
  const radius = wide ? 0.043 : 0.042
  const flange = wide ? 0.044 : 0.058
  b.dark.lathe([
    [0.12, flange - 0.001],
    [0.126, flange],
    [0.1278, flange - 0.0005],
    [0.1283, flange - 0.009],
  ])
  b.cap.lathe(
    [
      [0.00001, top],
      [radius, top],
      [radius + 0.001, top - 0.0005],
      [radius + 0.002, top - 0.0015],
      [radius + 0.003, top - 0.0019],
      [radius + 0.004, top - 0.0019],
      [radius + 0.0055, top - 0.0008],
      [radius + 0.006, top + 0.0006],
      [radius + 0.0067, top + 0.0018],
      [radius + 0.008, top + 0.0021],
      [radius + 0.0095, top + 0.00238],
      [radius + 0.012, top + 0.0022],
      [0.069, top + 0.00069],
      [0.082, top - 0.00109],
      [0.095, top - 0.0038],
      [0.106, top - (wide ? 0.0115 : 0.0085)],
      [0.114, top - (wide ? 0.019 : 0.0145)],
      [0.119, top - (wide ? 0.026 : 0.02)],
      [0.122, top - (wide ? 0.039 : 0.026)],
      [0.123, wide ? 0.054 : 0.062],
      [0.124, wide ? 0.052 : 0.061],
      [0.126, wide ? 0.051 : 0.0603],
      [0.1268, wide ? 0.049 : 0.0585],
      [0.1267, wide ? 0.046 : 0.0569],
      [0.125, wide ? 0.042 : 0.056],
    ],
    96,
  )
  addBadge(b, radius, top, false)
}
function addLugs(b: Batches, a: number) {
  const z = 0.054
  const ring = (r: number, n: number, x = 0, y = 0) =>
    Array.from(
      { length: n },
      (_, i) => new THREE.Vector2(x + r * cos((TAU * i) / n), y + r * sin((TAU * i) / n)),
    )
  const holes = [ring(0.0325, 52)]
  for (let i = 0; i < 5; i++) {
    const t = a + (TAU * (i + 0.5)) / 5,
      x = 0.063 * cos(t),
      y = 0.063 * sin(t)
    holes.push(ring(0.014, 24, x, y))
    b.hub.lathe(
      [
        [0.011, z - 0.014],
        [0.0112, z - 0.004],
        [0.01285, z - 0.002],
        [0.014, z],
      ],
      24,
      x,
      y,
    )
    b.dark.disc(x, y, z - 0.013, 0.0116)
    b.silver.lathe(
      [
        [0.0001, z + 0.0008],
        [0.008, z + 0.0008],
        [0.009, z],
        [0.009, z - 0.012],
      ],
      6,
      x,
      y,
      t,
    )
    b.hub.disc(x, y, z + 0.001, 0.0048, 6)
  }
  b.rims.plate(ring(0.081, 80), z, holes)
  b.hub.lathe(
    [
      [0.00001, z + 0.009],
      [0.029, z + 0.009],
      [0.032, z + 0.006],
      [0.033, z + 0.003],
      [0.033, z - 0.01],
    ],
    48,
  )
  b.enamel.lathe(
    [
      [0.026, z + 0.009],
      [0.027, z + 0.0091],
      [0.028, z + 0.009],
    ],
    48,
  )
  addBadge(b, 0.021, z + 0.009, true)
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
  const stock = style === 'plain',
    black = style === 'black',
    wide = style === 'rally'
  const edge = stock ? 0.068 : wide ? 0.078 : 0.079
  const a = PI / 2 + (rear ? -0.146 : 0.025)
  const barrel = black ? 0.177 : 0.162
  b.hub.lathe([
    [lip, -edge + 0.01],
    [lip, -edge + 0.002],
    [lip - 0.001, -edge],
    [lip - 0.006, -edge],
    [lip - 0.008, -edge + 0.003],
    [barrel + 0.002, -edge + 0.013],
    [barrel, -0.028],
    [barrel, 0.016],
    [barrel + 0.001, 0.022],
  ])
  if (black) {
    b.rims.lathe([
      [0.081, 0.054],
      [0.082, 0.054],
      [0.083, 0.052],
      [0.084, 0.045],
      [0.084, 0.018],
      [0.082, 0.016],
      [0.066, 0.016],
    ])
    b.hub.lathe([
      [0.165, 0.026],
      [0.165, 0.031],
      [0.17, 0.035],
      [0.176, 0.036],
      [0.177, 0.033],
      [0.178, 0.012],
    ])
    b.rimEdge.lathe([
      [0.169, 0.035],
      [0.173, 0.039],
      [0.176, 0.042],
      [0.18, 0.05],
      [0.186, 0.061],
      [0.19, 0.067],
      [0.199, 0.073],
      [0.204, 0.078],
      [0.207, 0.079],
      [0.211, 0.079],
      [0.213, 0.077],
      [0.214, 0.075],
      [lip - 0.001, 0.064],
    ])
    b.enamel.lathe([
      [0.185, 0.0597],
      [0.186, 0.062],
      [0.189, 0.0665],
      [0.19, 0.0675],
    ])
    b.enamel.lathe([
      [lip - 0.013, 0.0767],
      [lip - 0.011, 0.079],
      [lip - 0.009, 0.07925],
    ])
    const root: Section[] = [
      [0.069, 0, 0.034, 0.054, 0.029],
      [0.083, 0, 0.041, 0.054, 0.031],
      [0.095, 0, 0.047, 0.053, 0.033],
      [0.105, 0, 0.048, 0.052, 0.036],
      [0.123, 0, 0.044, 0.049, 0.035],
      [0.138, 0, 0.04, 0.046, 0.031],
      [0.151, 0, 0.038, 0.042, 0.031],
      [0.158, 0, 0.036, 0.04, 0.028],
      [0.168, 0, 0.031, 0.037, 0.025],
      [0.175, 0, 0.024, 0.035, 0.021],
    ]
    const blade: Section[] = [
      [0.073, 0, 0.019, 0.055, 0.012],
      [0.082, 0, 0.025, 0.057, 0.011],
      [0.098, 0, 0.031, 0.06, 0.014],
      [0.111, 0, 0.033, 0.062, 0.017],
      [0.135, 0, 0.029, 0.064, 0.024],
      [0.147, 0, 0.025, 0.063, 0.024],
      [0.157, 0, 0.019, 0.061, 0.024],
      [0.164, 0, 0.012, 0.056, 0.021],
      [0.168, 0, 0.006, 0.047, 0.015],
      [0.169, 0, 0.002, 0.04, 0.009],
    ]
    for (let i = 0; i < 5; i++) {
      const t = a + (TAU * i) / 5
      b.rims.blade(t, root, 0.0045)
      b.rims.blade(t, blade, 0.006)
      for (const sign of [1, -1]) {
        b.enamel.blade(
          t,
          blade
            .slice(1, -1)
            .map(([r, mid, width, z]) => [
              r,
              mid + sign * (width - 0.004),
              0.00075,
              z - 0.00015,
              0.003,
            ]),
          0.0005,
        )
      }
    }
    addLugs(b, a)
    addValve(b, a + PI / 5, 0.197, 0.07)
  } else {
    const level = wide ? 0.019 : 0.033
    b.hub.lathe(
      [
        [0.0001, 0.031],
        [0.105, 0.031],
        [0.12, 0.029],
        [0.122, level - 0.006],
        [0.13, level - 0.01],
      ],
      72,
    )
    const count = stock ? 10 : 5
    for (let i = 0; i < count; i++) b.rims.stamp(a + (i * TAU) / count, PI / count, wide)
    b.rims.lathe([
      [0.12, level + 0.018],
      [0.123, level + 0.023],
      [0.126, level + 0.026],
      [0.127, level + 0.0244],
      [0.127, level + 0.019],
    ])
    b.rims.lathe([
      [0.159, level],
      [0.161, level],
      [0.162, level + 0.001],
      [0.164, level + 0.003],
    ])
    b.rimEdge.lathe(
      [
        [0.16, level - 0.004],
        [0.161, level + 0.005],
        [0.162, level + 0.008],
        [0.164, level + 0.011],
        [0.168, level + 0.013],
        [0.174, level + 0.014],
        [0.18, edge - 0.019],
        [0.185, edge - 0.016],
        [0.19, edge - 0.013],
        [0.191, edge - 0.009],
        [0.1915, edge - 0.005],
        [0.193, edge - 0.002],
        [0.196, edge],
        [0.199, edge],
        [0.2, edge - 0.002],
        [0.201, edge - 0.01],
        [lip - 0.001, edge - 0.02],
      ],
      96,
    )
    if (wide) {
      b.cap.lathe([
        [lip - 0.016, edge - 0.014],
        [lip - 0.011, edge - 0.009],
        [lip - 0.009, edge - 0.004],
        [lip - 0.007, edge],
        [lip - 0.005, edge + 0.0008],
        [lip - 0.003, edge + 0.0008],
        [lip - 0.001, edge - 0.002],
      ])
    } else {
      // The white stripe is inset from the bead and conforms to the rounded rubber.
      b.wall.lathe(
        [
          [0.2195, 0.0676],
          [0.2199, 0.0685],
          [0.225, 0.0694],
          [0.2295, 0.07026],
          [0.2317, 0.07073],
          [0.2321, 0.07077],
          [0.2324, 0.06946],
        ],
        96,
      )
      b.ridge.lathe([
        [0.207, 0.066],
        [0.208, 0.06754],
        [0.209, 0.06737],
        [0.2108, 0.067],
      ])
      b.ridge.lathe([
        [0.2413, 0.0748],
        [0.242, 0.07584],
        [0.243, 0.0762],
        [0.244, 0.0761],
      ])
    }
    // The mounting circle sits beneath a snap-on domed cover.
    b.hub.lathe(
      [
        [0.046, 0.007],
        [0.09, 0.007],
        [0.096, 0.016],
        [0.108, 0.016],
        [0.115, 0.008],
        [0.12, 0.007],
        [0.125, 0.025],
        [0.126, level + 0.018],
      ],
      72,
    )
    for (let i = 0; i < 5; i++) {
      const t = a + (TAU * i) / 5
      b.hub.lathe(
        [
          [0.011, 0.017],
          [0.005, 0.016],
          [0.004, 0.011],
          [0.004, 0.006],
          [0.005, 0.004],
          [0.011, 0.004],
        ],
        12,
        0.1025 * cos(t),
        0.1025 * sin(t),
      )
    }
    addCap(b, wide)
    // A single crimped wheel weight straddles the rolled rim.
    const at = a + (rear ? -0.759 : 0.352)
    b.hub.lathe(
      [
        [lip - 0.012, edge - 0.003],
        [lip - 0.01, edge + 0.001],
        [lip - 0.006, edge + 0.0014],
        [lip - 0.004, edge - 0.001],
      ],
      9,
      0,
      0,
      at - 0.091,
      0.182,
    )
    b.silver.lathe(
      [
        [lip - 0.011, edge - 0.002],
        [lip - 0.008, edge + 0.002],
        [lip - 0.003, edge + 0.002],
        [lip - 0.001, edge + 0.001],
        [lip + 0.0004, edge - 0.002],
        [lip + 0.0004, edge - 0.005],
      ],
      4,
      0,
      0,
      at - 0.02,
      0.04,
    )
    addValve(b, a + 2.83, 0.178, edge - 0.018)
  }
}
function addBrakes(b: Batches, fixed: Batches, rear: boolean, style: Style) {
  const sport = style === 'black'
  // The dust plate is fixed to the hub, visible through the ventilation slots.
  // Its outturned flange sits just inside the taper of the rear bead seat.
  const shield = sport ? 0.165 : 0.157
  fixed.dark.lathe(
    [
      [0.082, -0.034],
      [0.104, -0.034],
      [0.112, -0.039],
      [0.132, -0.04],
      [0.14, -0.044],
      [shield - 0.008, -0.045],
      [shield - 0.005, -0.044],
      [shield - 0.003, -0.042],
      [shield, -0.042],
      [shield, -0.047],
      [0.141, -0.047],
      [0.11, -0.042],
      [0.082, -0.038],
    ],
    64,
  )
  if (rear || style === 'plain') {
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
  const r = sport ? 0.143 : 0.127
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
// Bake the small contact shadows in the steel pressing. A subtle darkening
// under the rolled lip gives depth even with a diffuse studio reflection.
function finishSurface(
  g: THREE.BufferGeometry,
  material: THREE.MeshStandardMaterial,
  part: keyof Finishes,
  style: Style,
) {
  const rubber = part === 'tire'
  const side = rubber || part === 'ridge' || part === 'molded' || part === 'dark'
  const face = part === 'rims' && style !== 'black'
  const edge = part === 'rimEdge'
  if (!side && !face && !edge && part !== 'wall') return
  const p = g.getAttribute('position')
  const uv = rubber ? new Float32Array(p.count * 2) : null
  const rgb = new Uint8Array(p.count * 3)
  const half = style === 'black' ? 0.092 : style === 'rally' ? 0.09 : 0.083
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      r = Math.hypot(x, y)
    let v = 1
    if (side && r > 0.202) {
      // Compression at rest spreads the shoulder and flattens the tread
      // over a short patch. The maximum section and hub height stay fixed.
      const pressure = smooth(0.26, 0.313, -y)
      const flex = 0.00215 * bell(r, 0.288, 0.022) * pressure
      const dy = (0.315 + y) * smooth(0.305, 0.3137, -y)
      p.setXYZ(i, x, y - dy, z + Math.sign(z) * flex)
      if (uv) {
        const tread = smooth(0.29, 0.31, r)
        const scale = (1 + (0.5 - z / (2 * half)) * tread * 0.175) / 0.724
        uv[2 * i] = 0.5 + x * scale
        uv[2 * i + 1] = 0.5 + y * scale
        v = 0.56 + 0.44 * smooth(0.197, 0.233, r)
        v *= 1 - 0.29 * bell(r, 0.239, 0.003)
        v *= 1 - 0.23 * bell(r, 0.251, 0.0024)
        v *= 1 - 0.18 * bell(r, 0.276, 0.0015)
        v *= 1 - 0.58 * tread * (1 - smooth(0.308, 0.314, r))
        v *= 1 - 0.16 * pressure
      }
    } else if (face) {
      const t = (r - 0.126) / 0.035
      const drop = (style === 'plain' ? 0.059 : 0.045) - 0.026 * t + 0.0032 * sin(t * PI) - z
      v = (1 - 0.53 * bell(r, 0.125, 0.0065)) * (1 - 0.61 * bell(r, 0.162, 0.0062))
      v *= 1 - 0.9 * smooth(0.0003, 0.009, drop)
    } else if (edge) {
      const sport = style === 'black'
      v =
        (1 - 0.53 * bell(r, sport ? 0.169 : 0.161, 0.009)) *
        (1 - 0.28 * bell(r, sport ? 0.191 : 0.19, 0.004))
      v *= 1 - 0.39 * bell(r, sport ? 0.215 : 0.201, 0.002)
    } else if (part === 'wall') {
      v =
        0.976 +
        0.016 * sin(x * 472 + z * 915) * sin(y * 81) -
        0.11 * bell(r, 0.2196, 0.0007) -
        0.14 * bell(r, 0.2323, 0.0006)
    }
    rgb[3 * i] = rgb[3 * i + 1] = rgb[3 * i + 2] = Math.round(v * 255)
  }
  if (rubber && uv) {
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
    material.map = rubberGrain()
    g.computeVertexNormals()
  }
  if (rubber || face || edge || part === 'wall') {
    g.setAttribute('color', new THREE.BufferAttribute(rgb, 3, true))
    material.vertexColors = true
  }
}

function parts(b: Batches, finishes: Finishes, style: Style) {
  return (Object.keys(b) as (keyof Finishes)[]).flatMap((key) => {
    const geometry = b[key].geometry()
    if (!geometry.attributes.position.count) return []
    const g = key === 'rims' ? mergeVertices(geometry.deleteAttribute('normal'), 1e-6) : geometry
    if (g !== geometry) {
      g.computeVertexNormals()
      // Triangulation of the five lug holes makes long thin faces. Keep
      // their normals perpendicular to the flat machined centre.
      const { position, normal } = g.attributes
      const cap = style === 'black' ? 0.054 : 0
      for (let i = 0; i < position.count; i++) {
        const r = Math.hypot(position.getX(i), position.getY(i))
        if (Math.abs(position.getZ(i) - cap) < 1e-6 && r <= 0.073001) normal.setXYZ(i, 0, 0, 1)
      }
      geometry.dispose()
    }
    finishSurface(g, finishes[key], key, style)
    const mesh = new THREE.Mesh(g, finishes[key])
    mesh.name = key
    return [mesh]
  })
}

export function createWheels(parent: THREE.Group, style: Style = 'plain') {
  const sport = style === 'black'
  const finishes = createFinishes(style)
  const front: THREE.Group[] = []
  for (const rear of [false, true]) {
    const radius = 0.315,
      half = sport ? 0.092 : style === 'plain' ? 0.083 : 0.09
    const lip = sport ? 0.215 : 0.201
    const x = rear ? 1.163 : -1.237
    const z = rear ? 0.66 : 0.665
    const moving = batches(finishes),
      fixed = batches(finishes)
    const size = sport ? '185/60R16' : style === 'plain' ? '165R15' : '180/70R15'
    addTire(moving, radius - 0.00025, half - 0.00025, lip, size, style)
    addWheel(moving, lip, rear, style)
    addBrakes(moving, fixed, rear, style)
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
    }
  }
  return { front }
}
