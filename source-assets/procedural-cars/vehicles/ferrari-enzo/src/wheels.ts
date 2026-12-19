import * as THREE from 'three'
import { smooth } from './geometry'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'

type Profile = [radius: number, z: number][]
type Section = [radius: number, offset: number, halfWidth: number, top: number, thickness: number]

const { cos, sin, PI } = Math
const TAU = 2 * PI

// Each batch is one indexed mesh, including repeated little details such as wheel
// fittings, rolled beads, raised sidewall marks and tread sipes. Dimensions are in metres.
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

  // One half spoke. Radial stations in millimetres give the outer tangent,
  // the opening between the ribs, the depth of the pocket and the edge roll.
  // The spoke is continuous at its root, then forks into two rounded beams.
  fork(angle: number, side: number, face: number, rim: number, rear: boolean) {
    const bisector = sin(PI / 5)
    const stations = [
      [68, 68 * bisector, 0, 0, 0],
      [74, 74 * bisector, 0, 0, 0],
      [79, 79 * bisector, 0, 0.8, 0],
      [84, 84 * bisector, 0, 2, 0.4],
      [88, 88 * bisector, 0, 4, 2],
      [90, 90 * bisector, 0, 5, 5],
      [91, 91 * bisector, 0, 5.5, 9],
      [91.7, 49.5, 0, 6, 13],
      [93.5, 45.5, 0, 7.5, 18],
      [97, 41.6, 0, 10, 25],
      [102, 38.7, 0, 14, 30],
      [110, 35.6, 0, 21, 31],
      [116, 33.7, 0, 25, 31],
      [121, 32.8, 0, 30, 31],
      [121.8, 32.6, 4, 30, 31],
      [124, 32.1, 7.3, 30, 31],
      [127, 31.6, 9.6, 30, 31],
      [131, 31, 10.9, 30, 31],
      [135, 30.5, 11.3, 30, 31],
      [145, 29.3, 11.1, 30, 31],
      [160, 27.9, 10.6, 30, 31],
      [180, 26.7, 10.1, 30, 31],
      [202, 25.3, 9.6, 30, 31],
      [218, 24.8, 9.3, 30, 31],
      [224, 24.8, 9.2, 30, 31],
      [228, 25, 9, 30, 31],
      [233, 25.4, 8.6, 30, 31],
      [237, 25, 7.2, 30, 31],
      [239, 24.6, 4, 30, 31],
      [241, 23.5, 0, 30, 31],
      [243, 22.6, 0, 30, 31],
    ]
    const c = cos(angle),
      s = sin(angle)
    const radialFillet = [68, 74, 80, 86, 92, 97, 102, 108, 114]
    const pocket = [0, 0, 0.95, 3.1, 6, 10, 14, 19, 24.5]
    const radialWeight = [0, 0.15, 0.35, 0.58, 0.81, 1]
    const webWeight = [0, 0.095, 0.23, 0.418, 0.657, 1]
    const pocketWeight = [1, 0.752, 0.406, 0.144, 0.028, 0.001]
    for (const [i, [r, out, hole, depth, fall]] of stations.entries()) {
      // The inner fillet stretches towards the hub, well past the
      // start of the slot. Loft over a quarter circle at the deep edge.
      const theta = PI * 0.5 * Math.max(0, Math.min(1, (r - 97) / 36))
      const wellY = r >= 135 ? hole : 11.3 * sin(theta)
      const wellR = r >= 135 ? r : i < 9 ? radialFillet[i] : 133 - 12 * cos(theta)
      const wellDepth = i < 9 ? pocket[i] : 30
      const t = (r - 68) / 175
      const root = smooth(68, 106, r)
      const end = smooth(217, 244, r)
      const z = face + t * (rim - face) + (rear ? 0.009 : 0.0115) * sin(PI * t) + 0.0022 * end
      const inTop = Math.min(17.3 - 4.5 * t, out - 9)
      const outTop = out - 6
      // Flat central web recedes behind the twin bright outer ridges.
      const profile = [
        [hole, depth],
        [hole + 0.1 * (inTop - hole), depth * 0.74],
        [hole + 0.22 * (inTop - hole), depth * 0.36],
        [hole + 0.42 * (inTop - hole), depth * 0.111],
        [hole + 0.68 * (inTop - hole), depth * 0.026],
        [inTop, depth * 0.003],
        [inTop + 0.48 * (outTop - inTop), 0],
        [outTop, 0.49 * root],
        [out - 4, 1.35 * root],
        [out - 2.2, 3.1 * root],
        [out - 1.0, 5.1 * root],
        [out - 0.34, fall * 0.321],
        [out - 0.12, fall * 0.58],
        [out, fall],
      ]
      const web = 1 - smooth(75, 96, r)
      const hub = 1 - smooth(68, 86, r)
      const match = 1 - smooth(91, 102, r)
      const f = smooth(84, 102, r)
      for (let j = 0; j < profile.length; j++) {
        const frac = j / (profile.length - 1)
        const v = profile[j][0]
        const sideways = j > 6 ? outTop + ((out - outTop) * (j - 7)) / 6 : v
        const webY = r * sin((PI / 5) * frac)
        const y = web * webY + (1 - web) * (v * f + sideways * (1 - f))
        const relief = smooth(0.56, 1, frac) * fall + depth * (1 - smooth(0, 0.41, frac))
        const eased = relief * match + profile[j][1] * (1 - match)
        profile[j][0] = y
        profile[j][1] = eased * (1 - hub)
      }
      const radii = profile.map(() => r)
      const w = smooth(74, 92, r)
      for (let j = 0; j < 6; j++) {
        const q = radialWeight[j]
        const ratio = webWeight[j]
        const frac = pocketWeight[j]
        const throatY = wellY + (inTop - wellY) * ratio
        radii[j] = r + (wellR - r) * (1 - q)
        profile[j][0] = profile[j][0] * (1 - w) + throatY * w
        profile[j][1] = profile[j][1] * (1 - w) + wellDepth * frac * w
      }
      if (side < 0) {
        profile.reverse()
        radii.reverse()
      }
      for (const [j, [v, d]] of profile.entries()) {
        const u = Math.sqrt(radii[j] ** 2 - v * v) * 0.001
        const y = v * 0.001 * side
        this.point(u * c - y * s, u * s + y * c, z - 0.001 * d)
      }
      if (i) this.stitch(this.vertices.length / 3 - 2 * profile.length, profile.length, false)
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

function createFinishes(sport: boolean) {
  return {
    rims: sport
      ? material('Sport • Antracite', 0x50555c, 0.593, 0.261)
      : material('Enzo • Argento', 0xe3e6e9, 0.677, 0.275),
    emblem: material('Cavallino • Giallo', 0xffcb04, 0.112, 0.307),
    calipers: sport
      ? material('Ferrari • yellow calipers', 0xffb604, 0.299, 0.291)
      : material('Ferrari • red calipers', 0xdb0911, 0.311, 0.288),
    tire: material('Rubber', 0x171719, 0.018, 0.71),
    molded: material('Raised tyre markings', 0x343539, 0.045, 0.56),
    dark: material('Recesses', 0x08090b, 0.06, 0.8),
    hub: material('Steel flange', 0x313438, 0.52, 0.39),
    rotor: material('Carbon ceramic rotor', 0x47484b, 0.33, 0.51),
    enamel: material('Ferrari • brake script', sport ? 0x11110e : 0xfffdf7, 0.13, 0.367),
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
    enamel: new Batch(),
    silver: new Batch(),
    calipers: new Batch(),
  }
}

// The radial shoulder flows into a narrow bead at the polished lip.
function addTire(b: Batches, radius: number, half: number, lip: number, size: string) {
  // Both wheels seat a 19-inch rim inside a different sidewall height.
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
      72,
    )
  }
  const inside: Profile = [...outside].reverse().map(([r, z]) => [r, -z])
  // The inner sidewall is largely hidden inside the wells.
  const inner = inside.filter((_, i) => i % 2 === 0 || i === inside.length - 1)
  b.tire.lathe([...outside, ...tread, ...inner], 72)

  for (let i = 0; i < 62; i++) {
    const a = (i * TAU) / 62 + 0.005 * sin(2.01 * i)
    const cut: [number, number, number][] = [
      [radius, half * 0.589, 0.044],
      [radius, half - 0.034, 0.019],
      [radius - 0.00175, half - 0.024, 0.009],
      [radius - 0.00675, half - 0.016, 0],
      [radius - 0.01375, half - 0.01, -0.002],
      [radius - 0.02275, half - 0.006, -0.003],
    ]
    b.dark.sipe(a, cut.slice().reverse(), 0.0054)
    if (i % 2 === 0) {
      const tangent = radius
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
      a + 0.034,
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

  // Sidewall marks are real curves, so no fonts or external textures are required.

  const alphabet: Record<string, number[][]> = {
    '0': [[0, 0.7, 0, 4.3, 0.7, 5, 2.5, 5, 3.2, 4.3, 3.2, 0.7, 2.5, 0, 0.7, 0, 0, 0.7]],
    '1': [[0.7, 4, 1.8, 5, 1.8, 0]],
    '4': [[2.45, 0, 2.45, 5, 0, 1.66, 3.35, 1.66]],
    '3': [
      [
        0, 0.5, 0.7, 0, 2.5, 0, 3.2, 0.7, 3.2, 1.8, 2.52, 2.5, 0.98, 2.5, 2.52, 2.5, 3.2, 3.2, 3.2, 4.3,
        2.5, 5, 0.7, 5, 0, 4.5,
      ],
    ],
    '9': [
      [0.1, 0.5, 0.6, 0, 2.4, 0, 3.2, 0.8, 3.2, 4.3, 2.5, 5, 0.7, 5, 0, 4.3, 0, 3, 0.6, 2.4, 3.2, 2.4],
    ],
    '2': [[0, 4.3, 0.8, 5, 2.6, 5, 3.2, 4.3, 3.2, 3.5, 0, 0, 3.3, 0]],
    '5': [[3.2, 5, 0.2, 5, 0.1, 2.8, 2.6, 2.8, 3.2, 2.1, 3.2, 0.7, 2.5, 0, 0.8, 0, 0, 0.5]],
    '/': [[0, 0, 3, 5]],
    Z: [[0, 5, 3.3, 5, 0, 0, 3.3, 0]],
    R: [
      [0, 0, 0, 5, 2.5, 5, 3.2, 4.3, 3.2, 3.1, 2.5, 2.5, 0, 2.5],
      [1.2, 2.5, 3.3, 0],
    ],
    B: [
      [0, 0, 0, 5, 2.2, 5, 3.2, 4.2, 3.2, 3, 2.3, 2.5, 0, 2.5, 2.3, 2.5, 3.2, 2, 3.2, 0.7, 2.4, 0, 0, 0],
    ],
    U: [[0, 5, 0, 0.8, 0.8, 0, 2.4, 0, 3.2, 0.8, 3.2, 5]],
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
    G: [[3.2, 4.35, 2.55, 5, 0.7, 5, 0, 4.28, 0, 0.72, 0.7, 0, 2.55, 0, 3.2, 0.7, 3.2, 2.3, 1.6, 2.3]],
    D: [[0, 0, 0, 5, 2, 5, 3.2, 3.8, 3.2, 1.2, 2, 0, 0, 0]],
    A: [
      [0, 0, 1.6, 5, 3.2, 0],
      [0.5, 1.6, 2.7, 1.6],
    ],
    S: [
      [
        3.1, 4.3, 2.4, 5, 0.7, 5, 0, 4.3, 0, 3.1, 0.6, 2.5, 2.6, 2.5, 3.2, 1.9, 3.2, 0.7, 2.5, 0, 0.7, 0,
        0, 0.7,
      ],
    ],
    ' ': [],
    N: [[0, 0, 0, 5, 3, 0, 3, 5]],
    O: [[0, 0.8, 0, 4.2, 0.8, 5, 2.3, 5, 3.1, 4.2, 3.1, 0.8, 2.3, 0, 0.8, 0, 0, 0.8]],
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
  emboss('BRIDGESTONE', 1.48, 1.08)
  emboss('POTENZA', 1.48 + PI, 1.08)
  emboss(size, -0.16, 0.72)
  emboss('RE050 SCUDERIA', PI - 0.08, 0.62)
}

function circle(r: number, n: number, x = 0, y = 0) {
  return Array.from(
    { length: n },
    (_, i) => new THREE.Vector2(x + r * cos((i * TAU) / n), y + r * sin((i * TAU) / n)),
  )
}

// Small black silhouette in the yellow centre medallion. Keep the outline
// in the wheel's local plane so the mark rolls with the locking nut.
function cavallino(b: Batches, z: number) {
  const p = [
    [0, -19],
    [-4, -18],
    [-3, -16],
    [5, -13],
    [4, -9],
    [1, -7],
    [1, -11],
    [-4, -12],
    [-9, -14],
    [-10, -12],
    [-7, -10],
    [-3, -10],
    [-4, -6],
    [-3, -1],
    [-6, 4],
    [-10, 3],
    [-13, -1],
    [-14, 1],
    [-10, 6],
    [-6, 7],
    [-10, 8],
    [-13, 6],
    [-16, 6],
    [-14, 8],
    [-10, 10],
    [-5, 9],
    [-3, 11],
    [-5, 14],
    [-10, 12],
    [-11, 14],
    [-8, 16],
    [-6, 19],
    [-4, 17],
    [-2, 17],
    [3, 14],
    [2, 15],
    [6, 12],
    [4, 12],
    [7, 10],
    [3, 11],
    [1, 8],
    [4, 5],
    [6, 1],
    [8, 2],
    [9, 7],
    [11, 10],
    [15, 11],
    [13, 8],
    [16, 8],
    [14, 6],
    [16, 4],
    [13, 4],
    [12, 7],
    [10, 4],
    [10, 0],
    [7, -2],
    [6, -6],
    [9, -12],
    [8, -15],
    [3, -17],
  ]
  b.dark.plate(
    p.map(([x, y]) => new THREE.Vector2(x * 0.00106, y * 0.00106)),
    z,
  )
}
function addCentreLock(b: Batches, face: number, angle: number) {
  b.rims.lathe(
    [
      [0.048, face - 0.032],
      [0.049, face - 0.015],
      [0.051, face - 0.009],
      [0.055, face - 0.003],
      [0.06, face - 0.0008],
      [0.064, face + 0.0001],
      [0.068, face],
    ],
    130,
    0,
    0,
    angle,
  )
  b.dark.lathe(
    [
      [0.037, face - 0.0125],
      [0.051, face - 0.0125],
      [0.052, face - 0.035],
    ],
    48,
  )
  b.silver.lathe(
    [
      [0.038, face - 0.004],
      [0.044, face - 0.004],
      [0.046, face - 0.006],
      [0.0465, face - 0.011],
      [0.045, face - 0.015],
    ],
    48,
  )
  // Hexagonal chromed nut turned around the hub axis.
  b.silver.lathe(
    [
      [0.025, face + 0.015],
      [0.038, face + 0.015],
      [0.0415, face + 0.011],
      [0.042, face + 0.009],
      [0.042, face - 0.006],
    ],
    6,
    0,
    0,
    angle,
  )
  b.hub.lathe(
    [
      [0.025, face + 0.016],
      [0.029, face + 0.016],
      [0.0305, face + 0.0155],
      [0.0315, face + 0.012],
    ],
    48,
  )
  b.silver.lathe(
    [
      [0.024, face + 0.0165],
      [0.025, face + 0.017],
      [0.026, face + 0.017],
      [0.027, face + 0.0155],
    ],
    48,
  )
  b.emblem.disc(0, 0, face + 0.01654, 0.0245, 48)
  cavallino(b, face + 0.01665)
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

function addAlloy(b: Batches, half: number, lip: number, rear: boolean) {
  const rim = half - 0.006
  const face = rear ? 0.111 : 0.103
  const angle = PI / 2 + (rear ? -0.137 : 0.109)
  b.hub.lathe(
    [
      [lip, -rim],
      [0.226, -rim],
      [0.222, -rim + 0.009],
      [0.222, rim - 0.044],
      [0.223, rim - 0.032],
      [0.2305, rim - 0.024],
      [lip, -rim],
    ],
    80,
  )
  b.rims.lathe(
    [
      [0.222, rim - 0.044],
      [0.222, rim - 0.032],
      [0.2226, rim - 0.024],
      [0.224, rim - 0.019],
      [0.226, rim - 0.017],
      [0.2275, rim - 0.016],
      [0.2284, rim - 0.014],
      [0.2295, rim - 0.009],
      [0.231, rim - 0.005],
      [0.234, rim - 0.0024],
      [0.238, rim - 0.0009],
      [0.243, rim],
      [lip - 0.003, rim - 0.0002],
      [lip - 0.001, rim - 0.0008],
      [lip, rim - 0.003],
      [lip, rim - 0.015],
      [0.238, rim - 0.021],
    ],
    80,
  )
  b.hub.lathe(
    [
      [0.046, face - 0.023],
      [0.068, face - 0.027],
      [0.076, face - 0.036],
      [0.076, face - 0.06],
      [0.0001, face - 0.06],
    ],
    50,
  )
  for (let j = 0; j < 5; j++) {
    const a = angle + (j * TAU) / 5
    for (const side of [1, -1]) b.rims.fork(a, side, face, rim, rear)
  }
  addCentreLock(b, face, angle)
  // Visible retaining screw on the centerlock collar.
  const u = 0.035 * cos(angle - PI / 2),
    v = 0.035 * sin(angle - PI / 2)
  b.silver.lathe(
    [
      [0.003, face + 0.017],
      [0.005, face + 0.017],
      [0.006, face + 0.016],
      [0.006, face + 0.012],
    ],
    12,
    u,
    v,
  )
  b.hub.disc(u, v, face + 0.0168, 0.0033, 6)
  addValve(b, angle + PI, 0.2255, rim - 0.016)
}

// Separate raised italic lettering follows the face of the fixed calliper.
function addBrakeMark(b: Batches, x: number, z: number) {
  const paths = [
    [
      [0, 0],
      [0, 12],
      [51, 12],
    ],
    [
      [0, 6],
      [6, 6],
    ],
    [
      [9, 4],
      [15, 4],
      [15, 6.5],
      [13.5, 8],
      [10.5, 8],
      [9, 6.5],
      [9, 1.5],
      [10.5, 0],
      [15, 0],
    ],
    [
      [18, 0],
      [18, 8],
    ],
    [
      [18, 5.5],
      [20, 8],
      [23, 8],
    ],
    [
      [25, 0],
      [25, 8],
    ],
    [
      [25, 5.5],
      [27, 8],
      [30, 8],
    ],
    [
      [33, 8],
      [37, 8],
      [38, 7],
      [38, 0],
    ],
    [
      [38, 5],
      [33, 5],
      [32, 4],
      [32, 1],
      [33, 0],
      [38, 0],
    ],
    [
      [41, 0],
      [41, 8],
    ],
    [
      [41, 5.5],
      [43, 8],
      [46, 8],
    ],
    [
      [49, 0],
      [49, 8],
    ],
    [
      [49, 9.3],
      [49, 9.6],
    ],
  ]
  for (const path of paths) {
    for (let i = 1; i < path.length; i++) {
      const [a, c] = path[i - 1],
        [u, v] = path[i]
      b.enamel.letterStroke(
        x - (c - 6) * 0.00142,
        (a - 26 + c * 0.09) * 0.00142,
        x - (v - 6) * 0.00142,
        (u - 26 + v * 0.09) * 0.00142,
        0.00096,
        z,
      )
    }
  }
}
// Separate the braking annulus from its edge so the rotor has real bores.
// Each countersink opens onto the dark gap between the two cooling faces.
function drillRotor(b: Batches, radius: number, z: number) {
  const holes = [circle(0.078, 80)]
  for (let i = 0; i < 20; i++) {
    for (let j = 0; j < 4; j++) {
      const a = (i * TAU) / 20 + 0.037 * j + 0.014 * j * j + 0.0255
      const r = 0.102 + (j * (radius - 0.112)) / 3
      const x = cos(a) * r,
        y = sin(a) * r
      holes.push(circle(0.0034, 7, x, y))
      b.hub.lathe(
        [
          [0.0026, z - 0.009],
          [0.0026, z - 0.001],
          [0.0034, z],
        ],
        7,
        x,
        y,
      )
      b.dark.disc(x, y, z - 0.0088, 0.0028, 7)
    }
  }
  b.rotor.plate(circle(radius - 0.001, 72), z, holes)
}
function addBrakes(b: Batches, fixed: Batches, rear: boolean) {
  const z = rear ? 0.054 : 0.043
  const r = 0.19
  const inner: Profile = [
    [0.074, z - 0.025],
    [0.076, z - 0.002],
    [0.078, z],
  ]
  b.rotor.lathe(inner, 72)
  drillRotor(b, r, z)
  b.rotor.lathe(
    [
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
  // Ten small hexagonal bobbins fasten the floating disc to the bell.
  for (let i = 0; i < 10; i++) {
    const a = (TAU * (i + 0.5)) / 10
    const x = 0.085 * cos(a),
      y = 0.085 * sin(a)
    b.hub.disc(x, y, z + 0.0036, 0.0055, 10)
    b.silver.lathe(
      [
        [0.0022, z + 0.0055],
        [0.0037, z + 0.0055],
        [0.004, z + 0.003],
      ],
      6,
      x,
      y,
      a,
    )
    b.dark.disc(x, y, z + 0.0052, 0.00235, 6)
  }
  for (let i = 0; i < 4; i++) {
    const rad = 0.095 + (i * (r - 0.111)) / 3
    b.hub.lathe(
      [
        [rad, z + 0.00016],
        [rad + 0.0006, z + 0.00016],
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
    const y = (rear ? 0.074 : 0.089) * k
    path.push([y, -Math.sqrt((r - 0.014) ** 2 - y * y), w, face - d, 0.075])
  }
  c.blade(PI / 2, path, 0.006)
  const mark = r - 0.018
  c.blade(
    PI / 2,
    [
      [-0.051, -mark, 0.006, face, 0.008],
      [-0.043, -mark, 0.013, face + 0.006, 0.012],
      [0.043, -mark, 0.013, face + 0.006, 0.012],
      [0.051, -mark, 0.006, face, 0.008],
    ],
    0.002,
  )
  addBrakeMark(fixed, mark, face + 0.0064)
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
    const g = key === 'rims' ? mergeVertices(geometry.deleteAttribute('normal'), 1e-6) : geometry
    if (g !== geometry) {
      g.computeVertexNormals()
      geometry.dispose()
    }
    const mesh = new THREE.Mesh(g, finishes[key])
    mesh.name = key
    return [mesh]
  })
}

export function createWheels(parent: THREE.Group, sport = false) {
  const finishes = createFinishes(sport)
  const front: THREE.Group[] = [],
    spin: THREE.Group[] = []
  for (const rear of [false, true]) {
    const radius = rear ? 0.36205 : 0.32705,
      half = rear ? 0.1725 : 0.1225,
      lip = 0.249
    const x = rear ? 1.325 : -1.325
    const z = rear ? 0.825 : 0.83
    const moving = batches(),
      fixed = batches()
    const size = rear ? '345/35ZR19' : '245/35ZR19'
    addTire(moving, radius, half, lip, size)
    addAlloy(moving, half, lip, rear)
    addBrakes(moving, fixed, rear)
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
