import * as THREE from 'three'

type TriSection = [radius: number, halfArc: number, phase: number, top: number]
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

  // Each arm is cast as one domed surface, curving into the rounded lips
  // around the three brake openings. Section widths are angles in radians.
  spoke(base: number, profile: TriSection[]) {
    const start = this.vertices.length / 3
    const steps = 16
    const count = steps + 13
    profile.forEach(([r, a, phase, z], j) => {
      const at = (t: number, h: number) =>
        this.point(r * cos(base + phase + t), r * sin(base + phase + t), z + h)
      const fillet = 0.009 / r
      const bulge = Math.min(1, Math.max(0, (r - 0.079) * 55), Math.max(0, (0.188 - r) * 90))
      at(-a, -0.033)
      at(-a + fillet * 0.23, -0.016)
      at(-a + fillet * 0.42, -0.008)
      at(-a + fillet * 0.62, -0.0048)
      at(-a + fillet * 0.82, -0.003)
      at(-a + fillet * 1.09, -0.00155)
      for (let k = 0; k <= steps; k++) {
        const u = (2 * k) / steps - 1
        at((a - 1.55 * fillet) * u, 0.0035 * bulge * (1 - u * u))
      }
      at(a - fillet * 1.09, -0.00155)
      at(a - fillet * 0.82, -0.003)
      at(a - fillet * 0.62, -0.0048)
      at(a - fillet * 0.42, -0.008)
      at(a - fillet * 0.23, -0.016)
      at(a, -0.033)
      if (j) this.stitch(start + (j - 1) * count, count)
    })
  }

  ellipse(x: number, y: number, rx: number, ry: number, z: number, stroke: number) {
    const n = 36
    for (const [p, h] of [
      [-1, 0],
      [-0.75, 0.00055],
      [0.5, 0.0006],
      [1, 0],
    ]) {
      for (let i = 0; i < n; i++) {
        const a = (i * TAU) / n
        this.point(x + (rx + stroke * p) * cos(a), y + (ry + stroke * p) * sin(a), z + h)
      }
      if (p !== -1) this.stitch(this.vertices.length / 3 - 2 * n, n)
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

function createFinishes(sport = false) {
  return {
    rims: sport
      ? material('Rally • white tarmac', 0xfbf9f0, 0.156, 0.315)
      : material('ST205 • silver tri-spoke', 0xc8c9cc, 0.564, 0.303),
    red: material('Rally • red lettering', 0xd20914, 0.14, 0.36),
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
    red: new Batch(),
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
  const layer = z + 0.00086
  // The three overlapping chromed ellipses sit over a recessed centre cap.
  b.dark.ellipse(0, 0, 0.021, 0.0138, layer, 0.0022)
  b.dark.ellipse(0, 0.0059, 0.0167, 0.0069, layer, 0.0019)
  b.dark.ellipse(0, 0, 0.0058, 0.0133, layer, 0.0021)
  b.silver.ellipse(0, 0, 0.021, 0.0138, layer + 0.00065, 0.001)
  b.silver.ellipse(0, 0.0059, 0.0167, 0.0069, layer + 0.0007, 0.0009)
  b.silver.ellipse(0, 0, 0.0058, 0.0133, layer + 0.00077, 0.0011)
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
    const x = 0.05 * cos(a),
      y = 0.05 * sin(a)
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

const dishPlane = (half: number) => half - 0.016

function addStockSpokes(rim: Batch, base: number, face: number) {
  const profile: TriSection[] = [
    [0.079, 1.04, -0.03, face - 0.003],
    [0.083, 1.025, -0.03, face + 0.0006],
    [0.085, 0.96, -0.028, face + 0.0014],
    [0.088, 0.886, -0.025, face + 0.0021],
    [0.092, 0.797, -0.019, face + 0.0038],
    [0.101, 0.683, -0.011, face + 0.0058],
    [0.114, 0.568, -0.007, face + 0.0077],
    [0.132, 0.457, -0.003, face + 0.0083],
    [0.147, 0.386, 0.001, face + 0.0085],
    [0.161, 0.338, 0.005, face + 0.0078],
    [0.172, 0.313, 0.009, face + 0.0065],
    [0.179, 0.319, 0.012, face + 0.0054],
    [0.184, 0.338, 0.013, face + 0.004],
    [0.186, 0.349, 0.013, face + 0.0027],
    [0.1875, 0.361, 0.014, face + 0.00186],
    [0.1891, 0.382, 0.014, face + 0.00135],
    [0.191, 0.402, 0.014, face - 0.0019],
  ]
  for (let i = 0; i < 3; i++) rim.spoke(base + (i * TAU) / 3, profile)
}

// Stencil outlines are part of the geometry, including in an offline GLB.
function stamp(b: Batch, text: string, toPoint: (x: number, y: number) => THREE.Vector2, z: number) {
  const glyphs: Record<string, number[][]> = {
    O: [[0.7, 0, 0, 0.7, 0, 4.3, 0.7, 5, 2.5, 5, 3.2, 4.3, 3.2, 0.7, 2.5, 0, 0.7, 0]],
    '.': [[0, 0.3, 0.8, 0.3]],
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
    I: [[0, 5, 0, 0]],
    N: [[0, 0, 0, 5, 3.2, 0, 3.2, 5]],
    G: [[3.2, 4.3, 2.5, 5, 0.7, 5, 0, 4.3, 0, 0.7, 0.7, 0, 2.5, 0, 3.2, 0.7, 3.2, 2.2, 1.5, 2.2]],
    T: [
      [0, 5, 3.6, 5],
      [1.8, 5, 1.8, 0],
    ],
    Y: [
      [0, 5, 1.72, 2.36, 3.44, 5],
      [1.72, 2.36, 1.72, 0],
    ],
    ' ': [],
  }
  const advance = (letter: string) =>
    letter === 'I' ? 1.68 : letter === '.' ? 2.13 : letter === ' ' ? 1.87 : 4.65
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
            cur + x + 0.395 * (k * cos(a) - l * sin(a)) + 0.12 * y,
            y - 2.5 + 0.395 * (k * sin(a) + l * cos(a)),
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

function addRallySpokes(b: Batches, base: number, face: number, edge: number) {
  for (let i = 0; i < 15; i++) {
    const a = base + (i * TAU) / 15
    b.rims.blade(
      a,
      [
        [0.078, 0, 0.0161, face - 0.003, 0.027],
        [0.084, 0, 0.0155, face + 0.0008, 0.027],
        [0.09, 0, 0.0125, face + 0.0037, 0.024],
        [0.109, 0, 0.0099, face + 0.0071, 0.023],
        [0.136, 0, 0.0089, face + 0.009, 0.021],
        [0.157, 0, 0.0085, face + 0.0092, 0.021],
        [0.17, 0, 0.0084, face + 0.0081, 0.022],
        [0.176, 0, 0.0093, face + 0.0074, 0.024],
        [0.18, 0, 0.011, face + 0.0061, 0.025],
        [0.185, 0, 0.0137, face + 0.004, 0.027],
        [0.189, 0, 0.017, face + 0.0021, 0.03],
      ],
      0.0023,
    )
  }
  b.rims.lathe(
    [
      [0.179, face - 0.007],
      [0.179, edge - 0.004],
      [0.18, edge - 0.001],
      [0.182, edge + 0.0005],
      [0.184, edge + 0.0009],
      [0.2, edge + 0.0009],
      [0.2015, edge + 0.0004],
      [0.204, edge - 0.0001],
      [0.205, face + 0.001],
    ],
    96,
  )
  for (let i = 0; i < 3; i++) {
    const a = base + (i * TAU) / 3
    stamp(
      b.red,
      'O.Z. RACING',
      (x, y) => {
        const r = 0.192 + y * 0.0025
        const t = a - x * 0.0157
        return new THREE.Vector2(r * cos(t), r * sin(t))
      },
      edge + 0.00128,
    )
  }
}

function addAlloy(b: Batches, half: number, lip: number, rear: boolean, sport: boolean) {
  const face = dishPlane(half) - (sport ? 0.005 : 0)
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
  if (sport) addRallySpokes(b, angle, face, edge)
  else addStockSpokes(b.rims, angle, face)
  const valve = angle + PI
  const base = sport ? edge + 0.001 : face
  const x = (lip - 0.021) * cos(valve),
    y = (lip - 0.021) * sin(valve)
  b.dark.lathe(
    [
      [0.0029, base + 0.009],
      [0.0035, base + 0.008],
      [0.0035, base + 0.002],
      [0.005, base + 0.001],
      [0.0062, base],
      [0.0062, base - 0.009],
    ],
    16,
    x,
    y,
  )
  b.hub.disc(x, y, base + 0.0091, 0.003, 16)
}

function addBrakes(b: Batches, fixed: Batches, half: number, rear: boolean) {
  const z = dishPlane(half) - 0.075
  const r = 0.1575
  const depth = rear ? 0.016 : 0.028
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
    const y = (rear ? 0.057 : 0.077) * k
    path.push([y, -Math.sqrt((r - 0.014) ** 2 - y * y), w, face - d, 0.075])
  }
  c.blade(PI / 2, path, 0.004)
  if (!rear) {
    c.blade(
      PI / 2,
      [
        [-0.046, -0.14, 0.013, face + 0.006, 0.014],
        [0.046, -0.14, 0.013, face + 0.006, 0.014],
      ],
      0.002,
    )
    stamp(
      fixed.silver,
      'TOYOTA',
      (x, y) => new THREE.Vector2(0.14 - 0.0028 * y, 0.00294 * x),
      face + 0.0063,
    )
  }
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
  const white = createFinishes(true)
  const front: THREE.Group[] = [],
    spin: THREE.Group[] = []
  const stockSet: THREE.Group[] = [],
    circuitSet: THREE.Group[] = []
  // Both designs share the 215/50R16 tyres and 5 x 100 mounting pattern.
  // Tyres and rotors spin with the wheel, calipers stay on the upright.
  for (const rear of [false, true]) {
    const radius = 0.3107
    const half = 0.1075
    const lip = 0.2113
    const x = rear ? 1.2675 : -1.2675
    const z = rear ? 0.7425 : 0.755
    const moving = batches(),
      fixed = batches()
    const stock = batches(),
      circuit = batches()
    addTire(moving, radius - 0.00025, half - 0.00025, lip, '215/50R16')
    addAlloy(stock, half, lip, rear, false)
    addAlloy(circuit, half, lip, rear, true)
    addBrakes(moving, fixed, half, rear)
    const rotatingParts = parts(moving, finishes)
    const stationaryParts = parts(fixed, finishes)
    const alloys = parts(stock, finishes)
    const racing = parts(circuit, white)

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
        rallyWheel = new THREE.Group()
      oem.name = 'OEM_' + name
      rallyWheel.name = 'Rally_' + name
      stockSet.push(oem)
      circuitSet.push(rallyWheel)
      fit(rotating, rotatingParts)
      fit(oem, alloys)
      fit(rallyWheel, racing)
      rotating.add(oem, rallyWheel)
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
    const curvature = Math.tan(angle) / 2.535
    for (const hub of front)
      hub.rotation.y = Math.atan2(2.535 * curvature, 1 - hub.position.z * curvature)
  }

  function setSport(on: boolean) {
    stockSet.forEach((group) => (group.visible = !on))
    circuitSet.forEach((group) => (group.visible = on))
    finishes.calipers.color.setHex(on ? 0xba1c15 : 0x837762)
  }

  setSport(false)
  return { front, spin, rims: finishes.rims, calipers: finishes.calipers, steer, setSport }
}
