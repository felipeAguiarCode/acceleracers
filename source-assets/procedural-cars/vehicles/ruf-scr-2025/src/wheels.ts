import * as THREE from 'three'

type Profile = [radius: number, z: number][]
type Section = [radius: number, offset: number, halfWidth: number, top: number, thickness: number]

const { cos, sin, PI } = Math
const TAU = 2 * PI

// Each batch is one indexed mesh, including repeated little details such as center-lock
// teeth, rolled beads, raised sidewall marks and tread sipes. Dimensions are in metres.
class Batch {
  private readonly vertices: number[] = []
  private readonly triangles: number[] = []
  private readonly faceNormals: [number, number, number, number][] = []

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

  // Both the apertures and the enamel badges use explicit outlines.
  plate(outline: THREE.Vector2[], z: number, holes: THREE.Vector2[][] = []) {
    const triangles = THREE.ShapeUtils.triangulateShape(outline, holes)
    const offset = this.vertices.length / 3
    for (const v of [...outline, ...holes.flat()]) this.point(v.x, v.y, z)
    for (const [a, b, c] of triangles) this.triangles.push(offset + a, offset + b, offset + c)
  }
  wall(low: THREE.Vector2[], z0: number, high: THREE.Vector2[], z1: number) {
    const start = this.vertices.length / 3
    for (const p of low) this.point(p.x, p.y, z0)
    for (const p of high) this.point(p.x, p.y, z1)
    this.stitch(start, low.length)
  }
  backplate(outline: THREE.Vector2[], z: number, holes: THREE.Vector2[][]) {
    const first = this.triangles.length
    this.plate(outline, z, holes)
    for (let i = first; i < this.triangles.length; i += 3) {
      const a = this.triangles[i]
      this.triangles[i] = this.triangles[i + 1]
      this.triangles[i + 1] = a
    }
  }
  // The long triangles around the slots would otherwise introduce diagonal
  // highlights. Use the exact derivative of the dish at the machined face.
  dish(depth: number, face: number) {
    for (let i = 0; i < this.vertices.length; i += 3) {
      const r = Math.hypot(this.vertices[i], this.vertices[i + 1])
      const t = THREE.MathUtils.clamp((0.232 - r) / 0.185, 0, 1)
      if (this.vertices[i + 2] === face) {
        const slope = (6 * depth * t * (1 - t)) / 0.185
        const z = 1 / Math.hypot(slope, 1)
        this.faceNormals.push([
          i / 3,
          (-slope * z * this.vertices[i]) / r,
          (-slope * z * this.vertices[i + 1]) / r,
          z,
        ])
      }
      this.vertices[i + 2] -= depth * t * t * (3 - 2 * t)
    }
  }
  geometry() {
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.vertices, 3))
    geometry.setIndex(this.triangles)
    geometry.computeVertexNormals()
    for (const [i, x, y, z] of this.faceNormals) geometry.getAttribute('normal').setXYZ(i, x, y, z)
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
      ? material('RUF • satin gold', 0xc89b5a, 0.68, 0.341)
      : material('RUF • forged silver', 0xe5e6ea, 0.61, 0.268),
    calipers: material('RUF • brake calipers', 0xfcc013, 0.1, 0.272),
    enamel: material('RUF • enamel', 0xf4efdf, 0.11, 0.305),
    tire: material('Rubber', 0x18181a, 0.024, 0.655),
    molded: material('Raised tyre markings', 0x2f3033, 0.04, 0.58),
    dark: material('Recesses', 0x08090b, 0.06, 0.8),
    hub: material('Graphite', 0x313438, 0.52, 0.39),
    rotor: material('Carbon ceramic rotor', 0x797471, 0.39, 0.52),
    silver: material('Polished aluminium', 0xf3f3ee, 0.761, 0.205),
  }
}

type Finishes = ReturnType<typeof createFinishes>
type Batches = Record<keyof Finishes, Batch>
function batches(): Batches {
  return {
    rims: new Batch(),
    enamel: new Batch(),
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
    [lip + 0.008, half - 0.014],
    [lip + 0.012, half - 0.01],
    [lip + 0.014, half - 0.006],
    [lip + 0.015, half - 0.003],
    [radius - 0.052, half - 0.0015],
    [radius - 0.049, half - 0.0006],
    [radius - 0.044, half],
    [radius - 0.034, half],
    [radius - 0.031, half - 0.00115],
    [radius - 0.027, half - 0.0032],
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
    // Alternating sipes in the two centre ribs.
    const middle: [number, number, number][] = [
      [radius + 0.00021, half * 0.143, 0.09],
      [radius + 0.00021, 0, 0.078],
      [radius + 0.00021, -half * 0.143, 0.09],
    ]
    b.dark.sipe(a, middle, 0.0035)
    for (const s of [1, -1]) {
      const offset = (s + 1) * 0.015
      b.dark.sipe(
        a,
        [
          [radius + 0.00021, (0.36 * s + 0.143) * half, offset + (s > 0 ? 0.048 : 0.077)],
          [radius + 0.00021, (0.36 * s - 0.143) * half, offset + (s > 0 ? 0.077 : 0.048)],
        ],
        0.0056,
      )
    }
    b.dark.sipe(
      a + 0.034,
      cut.map(([r, z, t]) => [r, -z, t]),
      0.0054,
    )
  }
  for (const [r, z] of [
    [radius - 0.029, half - 0.00212],
    [lip + 0.014, half - 0.007],
    [lip + 0.015, half - 0.003],
  ]) {
    b.tire.lathe([
      [r - 0.0012, z - 0.00065],
      [r, z + 0.0009],
      [r + 0.0012, z + 0.00045],
    ])
  }
  for (let i = 0; i < 24; i++) {
    const a = (i * TAU) / 24
    b.tire.lathe(
      [
        [lip + 0.013, half - 0.0082],
        [lip + 0.015, half - 0.0029],
        [radius - 0.052, half - 0.0013],
      ],
      2,
      0,
      0,
      a,
      0.0035,
    )
    b.tire.lathe(
      [
        [radius - 0.029, half - 0.00195],
        [radius - 0.027, half - 0.003],
      ],
      2,
      0,
      0,
      a + 0.02,
      0.006,
    )
  }

  // Molded sidewall lettering uses a radial transform. Size, maker and
  // product series all survive material-only GLB export.
  const emboss = (text: string, center: number, scale = 1) => {
    const ring = radius - 0.039
    stamp(
      b.molded,
      text,
      (x, y) => {
        const r = ring + y * 0.00314 * scale
        const a = center - (x * 0.00355 * scale) / ring
        return new THREE.Vector2(r * cos(a), r * sin(a))
      },
      half + 0.00048,
    )
  }
  emboss('MICHELIN', 1.45, 1.175)
  emboss('PILOT SPORT', 1.45 + PI, 1.08)
  emboss(size, -0.23, 0.656)
  emboss('CUP 2', PI - 0.2, 0.735)
}

// Stencil outlines are part of the geometry, including in an offline GLB.
function stamp(b: Batch, text: string, toPoint: (x: number, y: number) => THREE.Vector2, z: number) {
  const glyphs: Record<string, number[][]> = {
    B: [
      [0, 0, 0, 5, 2.49, 5, 3.2, 4.25, 3.2, 3.2, 2.49, 2.5, 3.2, 1.8, 3.2, 0.7, 2.49, 0, 0, 0],
      [0, 2.5, 2.49, 2.5],
    ],
    K: [
      [0, 0, 0, 5],
      [3.2, 5, 0, 2.5, 3.2, 0],
    ],
    H: [
      [0, 0, 0, 5],
      [3.2, 0, 3.2, 5],
      [0, 2.5, 3.2, 2.5],
    ],
    M: [[0, 0, 0, 5, 1.6, 1.87, 3.2, 5, 3.2, 0]],
    V: [[0, 5, 1.6, 0, 3.2, 5]],
    N: [[0, 0, 0, 5, 3.2, 0, 3.2, 5]],
    '6': [
      [
        3.1, 4.77, 2.4, 5, 0.7, 5, 0, 4.3, 0, 0.7, 0.7, 0, 2.5, 0, 3.2, 0.7, 3.2, 1.9, 2.5, 2.6, 0,
        2.6,
      ],
    ],
    I: [[1.5, 0, 1.5, 5]],
    T: [
      [0, 5, 3.2, 5],
      [1.6, 5, 1.6, 0],
    ],
    O: [[0.7, 0, 0, 0.7, 0, 4.3, 0.7, 5, 2.5, 5, 3.2, 4.3, 3.2, 0.7, 2.5, 0, 0.7, 0]],
    E: [
      [3.2, 5, 0, 5, 0, 0, 3.2, 0],
      [0, 2.5, 2.75, 2.5],
    ],
    L: [[0, 5, 0, 0, 3.2, 0]],
    F: [
      [3.2, 5, 0, 5, 0, 0],
      [0, 2.5, 2.5, 2.5],
    ],
    U: [[0, 5, 0, 0.8, 0.8, 0, 2.4, 0, 3.2, 0.8, 3.2, 5]],
    S: [
      [
        3.2, 4.5, 2.6, 5, 0.7, 5, 0, 4.3, 0, 3.25, 0.7, 2.5, 2.5, 2.5, 3.2, 1.8, 3.2, 0.7, 2.5, 0,
        0.65, 0, 0, 0.5,
      ],
    ],
    P: [[0, 0, 0, 5, 2.5, 5, 3.2, 4.3, 3.2, 3.1, 2.5, 2.5, 0, 2.5]],
    D: [[0, 0, 0, 5, 2.2, 5, 3.2, 4, 3.2, 1, 2.2, 0, 0, 0]],
    '0': [[0, 0.7, 0, 4.3, 0.7, 5, 2.5, 5, 3.2, 4.3, 3.2, 0.7, 2.5, 0, 0.7, 0, 0, 0.7]],
    '1': [[0.7, 4, 1.8, 5, 1.8, 0]],
    '2': [[0, 4.3, 0.8, 5, 2.6, 5, 3.2, 4.3, 3.2, 3.5, 0, 0, 3.3, 0]],
    '3': [
      [
        0, 4.4, 0.7, 5, 2.5, 5, 3.2, 4.3, 3.2, 3.1, 2.5, 2.5, 3.2, 1.9, 3.2, 0.7, 2.5, 0, 0.7, 0, 0,
        0.6,
      ],
      [2.5, 2.5, 1.1, 2.5],
    ],
    '4': [[2.6, 0, 2.6, 5, 2.3, 5, 0, 1.6, 3.3, 1.6]],
    '5': [[3.2, 5, 0.2, 5, 0.1, 2.8, 2.6, 2.8, 3.2, 2.1, 3.2, 0.7, 2.5, 0, 0.8, 0, 0, 0.5]],
    '8': [
      [0, 0.7, 0, 4.3, 0.7, 5, 2.5, 5, 3.2, 4.3, 3.2, 0.7, 2.5, 0, 0.7, 0, 0, 0.7],
      [0, 2.5, 3.2, 2.5],
    ],
    '9': [[0, 0, 1.8, 0, 3.2, 1.6, 3.2, 4.3, 2.5, 5, 0.7, 5, 0, 4.3, 0, 3.15, 0.7, 2.4, 3.2, 2.4]],
    '/': [[0, 0, 3, 5]],
    Z: [[0, 5, 3.2, 5, 0, 0, 3.2, 0]],
    R: [
      [0, 0, 0, 5, 2.55, 5, 3.2, 4.3, 3.2, 3.1, 2.55, 2.5, 0, 2.5],
      [1.3, 2.5, 3.25, 0],
    ],
    A: [
      [0, 0, 1.26, 5, 2.05, 5, 3.3, 0],
      [0.52, 1.76, 2.77, 1.76],
    ],
    C: [[3.2, 4.3, 2.5, 5, 0.7, 5, 0, 4.3, 0, 0.7, 0.7, 0, 2.5, 0, 3.2, 0.7]],
    G: [[3.2, 4.3, 2.5, 5, 0.7, 5, 0, 4.3, 0, 0.7, 0.7, 0, 2.5, 0, 3.2, 0.7, 3.2, 2.2, 1.5, 2.2]],
    Y: [
      [0, 5, 1.72, 2.36, 3.44, 5],
      [1.72, 2.36, 1.72, 0],
    ],
    ' ': [],
  }
  const advance = (letter: string) => (letter === ' ' ? 1.87 : 4.65)
  let cur = -Array.from(text).reduce((length, char) => length + advance(char), 0) / 2
  for (const char of text) {
    for (const line of glyphs[char]) {
      for (let i = 2; i < line.length; i += 2) {
        const x = line[i - 2],
          y = line[i - 1],
          u = line[i],
          v = line[i + 1]
        const a = Math.atan2(v - y, u - x)
        const outline = (x: number, y: number, k: number, l: number) =>
          toPoint(
            cur + x + 0.46 * (k * cos(a) - l * sin(a)) + 0.12 * y,
            y - 2.5 + 0.46 * (k * sin(a) + l * cos(a)),
          )
        b.plate(
          [
            outline(x, y, -0.52, -1),
            outline(u, v, 0.52, -1),
            outline(u, v, 0.52, 1),
            outline(x, y, -0.52, 1),
          ],
          z,
        )
      }
    }
    cur += advance(char)
  }
}

const vector = (x: number, y: number) => new THREE.Vector2(x, y)
const rim = (r: number, n: number) =>
  Array.from({ length: n }, (_, i) => vector(r * cos((TAU * i) / n), r * sin((TAU * i) / n)))
const rotate = (a: number, x: number, y: number) =>
  vector(x * cos(a) - y * sin(a), x * sin(a) + y * cos(a))

// Joined, italic RUF lettering cut directly in the enamel.
function ruf(b: Batch, x: number, y: number, z: number, width: number, angle: number) {
  // Match the single flowing outline of the RUF badge on the engine cover.
  const contour = new THREE.Path()
  contour.moveTo(0, 90)
  contour.lineTo(63, 0)
  contour.lineTo(137, 0)
  contour.bezierCurveTo(171, 0, 155, 51, 114, 53)
  contour.lineTo(121, 65)
  contour.quadraticCurveTo(120, 59, 128, 49)
  contour.lineTo(163, 0)
  contour.lineTo(197, 0)
  contour.lineTo(162, 50)
  contour.bezierCurveTo(143, 78, 179, 78, 198, 48)
  contour.lineTo(232, 0)
  contour.lineTo(327, 0)
  contour.lineTo(311, 21)
  contour.lineTo(250, 21)
  contour.lineTo(242, 33)
  contour.lineTo(297, 33)
  contour.lineTo(282, 54)
  contour.lineTo(225, 54)
  contour.bezierCurveTo(191, 103, 136, 107, 105, 77)
  contour.lineTo(74, 50)
  contour.lineTo(46, 90)
  const eye = new THREE.Path()
  eye.moveTo(94, 21)
  eye.lineTo(84, 35)
  eye.lineTo(108, 35)
  eye.bezierCurveTo(121, 35, 129, 21, 116, 21)
  const scale = width / 327
  const points = (p: THREE.Path) =>
    p
      .getPoints(7)
      .map((v) => rotate(angle, (v.x - 163.5) * scale, (46 - v.y) * scale).add(vector(x, y)))
  b.plate(points(contour), z, [points(eye)])
}
function centreLock(b: Batches, z: number) {
  b.dark.lathe(
    [
      [0.001, z + 0.003],
      [0.044, z + 0.003],
      [0.046, z + 0.002],
      [0.048, z - 0.002],
      [0.048, z - 0.012],
    ],
    64,
  )
  b.hub.lathe(
    [
      [0.026, z + 0.005],
      [0.034, z + 0.005],
      [0.035, z + 0.004],
      [0.035, z + 0.002],
    ],
    48,
  )
  b.silver.lathe(
    [
      [0.044, z + 0.0032],
      [0.0447, z + 0.0032],
    ],
    64,
  )
  const crown = (size: number) =>
    Array.from({ length: 48 }, (_, i) => {
      const r = size * ((i + 1) % 4 < 2 ? 1 : 0.91),
        a = (i * TAU) / 48
      return vector(r * cos(a), r * sin(a))
    })
  b.dark.wall(crown(0.035).reverse(), z + 0.004, crown(0.035).reverse(), z + 0.011)
  b.dark.plate(crown(0.035), z + 0.011)
  b.hub.lathe(
    [
      [0.021, z + 0.012],
      [0.022, z + 0.013],
      [0.024, z + 0.012],
      [0.026, z + 0.011],
    ],
    48,
  )
  b.dark.disc(0, 0, z + 0.012, 0.0215, 48)
  ruf(b.enamel, 0, 0, z + 0.0125, 0.0385, 0)
  for (const [i, text] of ['LOOSEN', 'REMOVE'].entries()) {
    stamp(
      b.silver,
      text,
      (x, y) => {
        const a = PI * (0.5 + i) - x * 0.082,
          r = 0.0395 + y * 0.00068
        return vector(r * cos(a), r * sin(a))
      },
      z + 0.0033,
    )
  }
}

// Two different through-openings alternate around the wheel. Each long slot
// splits one of the five spokes. A round-over meets the recessed barrel.
function slot(a: number, d: number) {
  const shape: THREE.Vector2[] = []
  const width = 0.0127 - d
  for (const side of [1, -1]) {
    const r = side === 1 ? 0.197 : 0.092
    for (let j = 0; j <= 10; j++) {
      const t = PI * (j / 10 - 0.5)
      shape.push(rotate(a, r + side * width * cos(t), side * width * sin(t)))
    }
    for (let j = 1; j < 6; j++) shape.push(rotate(a, r - (side * 0.105 * j) / 6, side * width))
  }
  return shape
}
function opening(a: number, d: number) {
  const contour: THREE.Vector2[] = []
  // First half of the window from its rounded root to the outer circular edge.
  const arc = 0.395 - d / 0.228,
    r = 0.23 - d
  const p = vector(0.074 + d, 0),
    q = vector(0.092 + d, -0.031 + d),
    s = vector(0.176, -0.099 + d),
    t = vector(r * cos(arc), -r * sin(arc))
  const segment = (p: THREE.Vector2, q: THREE.Vector2, r: THREE.Vector2, n: number) => {
    for (let j = 0; j < n; j++) {
      const u = j / n
      contour.push(
        p
          .clone()
          .multiplyScalar((1 - u) ** 2)
          .addScaledVector(q, 2 * u * (1 - u))
          .addScaledVector(r, u * u),
      )
    }
  }
  segment(p, vector(0.074 + d, -0.018 + d * 0.5), q, 7)
  segment(q, vector(0.134 + d * 0.45, -0.065 + d), s, 5)
  segment(s, vector(0.199 - d * 0.67, -0.118 + d * 1.15), t, 7)
  const other = contour
    .slice(1)
    .reverse()
    .map((p) => vector(p.x, -p.y))
  for (let j = 0; j <= 16; j++) contour.push(rotate(arc * (j / 8 - 1), r, 0))
  return [...contour, ...other].map((p) => rotate(a, p.x, p.y))
}

function addAlloy(b: Batches, half: number, lip: number, rear: boolean, sport: boolean) {
  const angle = rear ? 0.076 : -0.505
  const edge = half - 0.009
  const face = edge - 0.001
  const outer = rim(0.247, 120)
  const windows = [rim(0.047, 60)]
  const back = [rim(0.047, 60)]
  for (let j = 0; j < 5; j++) {
    for (const kind of [slot, opening]) {
      const a = angle + (j * TAU) / 5 + (kind === slot ? 0 : PI / 5)
      const hole = kind(a, 0),
        bevel = kind(a, 0.0024),
        deep = kind(a, kind === slot ? 0.0029 : 0.0065)
      windows.push(hole)
      back.push(deep)
      const highlight = kind(a, 0.0015)
      b.rims.wall(highlight, face - 0.00055, hole, face)
      b.rims.wall(bevel, face - 0.0022, highlight, face - 0.00055)
      const pocket = sport ? b.hub : b.rims
      pocket.wall(deep, face - 0.022, bevel, face - 0.0022)
    }
  }
  b.rims.plate(outer, face, windows)
  b.rims.backplate(outer, face - 0.022, back)
  b.rims.wall(rim(0.047, 60), face - 0.022, rim(0.047, 60), face)
  // A shallow negative dish on the front, with more relief on the wider rears.
  for (const surface of [b.hub, b.rims]) surface.dish(rear ? 0.034 : 0.018, face)
  centreLock(b, face - (rear ? 0.034 : 0.018))
  const lipMaterial = sport ? b.hub : b.rims
  lipMaterial.lathe(
    [
      [0.2463, face - 0.0002],
      [0.247, face],
      [0.248, edge - 0.0012],
      [lip, edge - 0.003],
      [lip, edge - 0.015],
      [lip - 0.001, -edge + 0.003],
      [lip - 0.009, -edge],
      [lip - 0.02, -edge],
      [lip - 0.023, -edge + 0.009],
      [lip - 0.023, face - 0.024],
      [0.231, face - 0.022],
    ],
    120,
  )
  b.silver.lathe(
    [
      [0.2476, edge - 0.001],
      [0.2489, edge - 0.0014],
      [0.2496, edge - 0.0024],
    ],
    100,
  )
  const p = angle + PI * 0.6,
    x = 0.221 * cos(p),
    y = 0.221 * sin(p)
  b.dark.lathe(
    [
      [0.0028, face + 0.006],
      [0.0036, face + 0.004],
      [0.0048, face - 0.005],
      [0.006, face - 0.024],
    ],
    12,
    x,
    y,
  )
  b.silver.disc(x, y, face + 0.0061, 0.0032, 10)
}

function addBrakes(b: Batches, fixed: Batches, half: number, rear: boolean) {
  const z = half - (rear ? 0.112 : 0.096)
  const r = rear ? 0.175 : 0.19
  const depth = rear ? 0.028 : 0.034
  b.rotor.lathe(
    [
      [0.074, z - 0.025],
      [0.076, z - 0.002],
      [0.078, z],
      [r - 0.001, z],
      [r, z - 0.0015],
      [r, z - depth * 0.31],
      [r - 0.012, z - depth * 0.35],
      [r - 0.012, z - depth * 0.68],
      [r, z - depth * 0.71],
      [r, z - depth * 0.91],
      [r - 0.002, z - depth],
      [0.075, z - depth],
    ],
    72,
  )
  b.hub.lathe(
    [
      [0.0001, z + 0.052],
      [0.069, z + 0.052],
      [0.077, z + 0.014],
      [0.078, z + 0.007],
      [0.084, z + 0.003],
      [0.091, z + 0.001],
      [0.092, z - 0.012],
    ],
    64,
  )
  for (let i = 0; i < 4; i++) {
    const rad = 0.117 + i * 0.014
    b.hub.lathe(
      [
        [rad, z + 0.00016],
        [rad + 0.00027, z + 0.00016],
      ],
      72,
    )
  }
  // Staggered rows of cross-drilling follow the swept braking surface.
  for (let i = 0; i < 23; i++) {
    const a = (TAU * i) / 23
    for (let j = 0; j < 4; j++) {
      const theta = a + 0.041 * j
      const rr = r - 0.0118 - j * 0.018
      b.dark.disc(rr * cos(theta), rr * sin(theta), z + 0.00032, 0.00256, 8)
    }
  }
  // The bell floats on a ring of shouldered drive bobbins.
  b.hub.lathe(
    [
      [0.082, z + 0.012],
      [0.092, z + 0.008],
      [0.093, z + 0.005],
      [0.106, z + 0.0035],
      [0.107, z + 0.002],
      [0.107, z - 0.005],
    ],
    64,
  )
  for (let i = 0; i < 10; i++) {
    const a = (i * TAU) / 10,
      x = 0.099 * cos(a),
      y = 0.099 * sin(a)
    b.silver.lathe(
      [
        [0.0001, z + 0.008],
        [0.007, z + 0.008],
        [0.008, z + 0.006],
        [0.008, z + 0.002],
      ],
      12,
      x,
      y,
    )
    b.hub.disc(x, y, z + 0.0081, 0.0045, 6)
    b.dark.disc(x, y, z + 0.0082, 0.0026, 6)
  }
  // The cooling vanes are visible along the edge of the rotor.
  for (let i = 0; i < 32; i++) {
    b.hub.lathe(
      [
        [r - 0.013, z - depth * 0.306],
        [r - 0.002, z - depth * 0.306],
        [r - 0.002, z - depth * 0.735],
        [r - 0.013, z - depth * 0.735],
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
    const y = (rear ? 0.096 : 0.125) * k
    path.push([y, -Math.sqrt((r - 0.014) ** 2 - y * y), w * 1.48, face - d, 0.094])
  }
  c.blade(PI / 2, path, 0.004)
  const cx = r - 0.0195
  c.blade(
    PI / 2,
    [
      [-0.058, -cx, 0.009, face + 0.004, 0.015],
      [-0.049, -cx, 0.0165, face + 0.006, 0.015],
      [0.049, -cx, 0.0165, face + 0.006, 0.015],
      [0.058, -cx, 0.009, face + 0.004, 0.015],
    ],
    0.0035,
  )
  ruf(fixed.dark, cx, 0, face + 0.0066, 0.091, PI / 2)
  // Three opposing piston pairs at the front, two at the rear.
  for (const offset of rear ? [-0.039, 0.039] : [-0.068, 0, 0.068]) {
    const x = Math.sqrt((r - 0.018) ** 2 - offset ** 2)
    for (const side of [1, -1]) {
      const h = face - 0.044 + side * 0.045
      c.lathe(
        [
          [0.001, h + 0.003],
          [0.021, h + 0.003],
          [0.026, h - 0.002],
          [0.027, h - 0.019],
        ],
        20,
        x,
        offset,
      )
    }
  }
  for (const side of [-1, 1]) {
    fixed.silver.disc(r - 0.024, 0.052 * side, face + 0.0064, 0.0045, 6)
    fixed.dark.disc(r - 0.024, 0.052 * side, face + 0.0066, 0.0021, 6)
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
  const gold = createFinishes(true)
  const front: THREE.Group[] = [],
    spin: THREE.Group[] = []
  const stockSet: THREE.Group[] = [],
    circuitSet: THREE.Group[] = []
  // Both designs share staggered Michelins and a central locking nut.
  // Tyres and rotors spin with the wheel, calipers stay on the upright.
  for (const rear of [false, true]) {
    const radius = rear ? 0.3328 : 0.32355
    const half = rear ? 0.1525 : 0.1175
    const lip = 0.25
    const x = rear ? 1.171 : -1.171
    const z = rear ? 0.744 : 0.738
    const moving = batches(),
      fixed = batches()
    const stock = batches(),
      circuit = batches()
    addTire(moving, radius - 0.00025, half - 0.00025, lip, rear ? '305/30ZR19' : '235/35ZR19')
    addAlloy(stock, half, lip, rear, false)
    addAlloy(circuit, half, lip, rear, true)
    addBrakes(moving, fixed, half, rear)
    const rotatingParts = parts(moving, finishes)
    const stationaryParts = parts(fixed, finishes)
    const alloys = parts(stock, finishes)
    const racing = parts(circuit, gold)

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
      const oem = new THREE.Group(),
        goldWheel = new THREE.Group()
      oem.name = 'OEM_' + name
      goldWheel.name = 'Race_' + name
      stockSet.push(oem)
      circuitSet.push(goldWheel)
      fit(rotating, rotatingParts)
      fit(oem, alloys)
      fit(goldWheel, racing)
      rotating.add(oem, goldWheel)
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
    const curvature = Math.tan(angle) / 2.342
    for (const hub of front)
      hub.rotation.y = Math.atan2(2.342 * curvature, 1 - hub.position.z * curvature)
  }

  function setSport(on: boolean) {
    stockSet.forEach((group) => (group.visible = !on))
    circuitSet.forEach((group) => (group.visible = on))
  }

  setSport(false)
  return { front, spin, rims: finishes.rims, calipers: finishes.calipers, steer, setSport }
}
