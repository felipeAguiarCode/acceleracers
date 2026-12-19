import * as THREE from 'three'

type Profile = [radius: number, z: number][]
type Section = [radius: number, offset: number, halfWidth: number, top: number, thickness: number]

const { cos, sin, PI } = Math
const TAU = 2 * PI

// The gently scalloped centre stays flat around the five lug seats.
function hubRadius(p: THREE.Vector2) {
  const c = cos(5 * (Math.atan2(p.y, p.x) - PI / 2))
  return 0.0785 - 0.012 * (1 + c)
}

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

  // One continuous casting. The metal between each pair of lug holes
  // flows into a rounded shoulder, which rolls down into the window.
  star(outline: THREE.Vector2[], centre: THREE.Vector2[], zHub: number) {
    const n = outline.length,
      first = this.vertices.length / 3
    const normals = outline.map((_, i) => {
      const t = outline[(i + 1) % n]
        .clone()
        .sub(outline[(i + n - 1) % n])
        .normalize()
      return new THREE.Vector2(t.y, -t.x)
    })
    const top = (p: THREE.Vector2) => {
      const r = p.length()
      const lift = THREE.MathUtils.smoothstep(r, hubRadius(p) + 0.001, 0.147)
      const convexity = 0.0018 * lift * (0.5 + 0.5 * cos(5 * (Math.atan2(p.y, p.x) - PI / 2)))
      return zHub + lift * 0.021 + convexity - 0.003 * THREE.MathUtils.smoothstep(r, 0.16, 0.193)
    }
    const back = (p: THREE.Vector2) =>
      0.023 + 0.018 * THREE.MathUtils.smoothstep(p.length(), 0.08, 0.139)
    let loop = 0
    const ring = (f: (i: number) => [THREE.Vector2, number]) => {
      for (let i = 0; i < n; i++) {
        const [p, z] = f(i)
        this.point(p.x, p.y, z)
      }
      if (loop) this.stitch(first + (loop - 1) * n, n)
      loop++
    }
    // Non-uniform sampling follows the changes of curvature at the roots.
    for (const t of [
      0, 0.01, 0.025, 0.05, 0.082, 0.122, 0.171, 0.23, 0.3, 0.38, 0.47, 0.56, 0.65, 0.74, 0.82, 0.89,
      0.95, 1,
    ]) {
      ring((i) => {
        const p = centre[i].clone().lerp(outline[i], t)
        return [p, top(p)]
      })
    }
    for (const [d, fall] of [
      [0.002, 0.00025],
      [0.004, 0.0008],
      [0.006, 0.0018],
      [0.008, 0.0033],
      [0.01, 0.006],
      [0.0115, 0.0095],
      [0.0122, 0.014],
      [0.0125, 0.021],
    ]) {
      ring((i) => [outline[i].clone().addScaledVector(normals[i], d), top(outline[i]) - fall])
    }
    for (const [d, rise] of [
      [0.012, 0.009],
      [0.011, 0.004],
      [0.009, 0.001],
      [0.006, 0],
    ]) {
      ring((i) => {
        const r = outline[i].length()
        const toe =
          0.0055 *
          THREE.MathUtils.smoothstep(r, 0.134, 0.164) *
          (1 - THREE.MathUtils.smoothstep(r, 0.176, 0.189))
        return [
          outline[i].clone().addScaledVector(normals[i], d + toe * (1 - rise / 0.011)),
          back(outline[i]) + rise,
        ]
      })
    }
    for (const t of [0.93, 0.76, 0.6, 0.4, 0.23, 0.12, 0]) {
      ring((i) => {
        const p = centre[i].clone().lerp(outline[i], t)
        return [p, back(p)]
      })
    }
  }

  // Stamped arc details on the metal cap. The two bands have separate
  // thickness curves so the central gull-wing pinches to a fine point.
  badgeBand(path: THREE.Vector2[], width: (i: number) => number, z: number, closed = false) {
    const n = path.length
    for (let i = 0; i <= n - (closed ? 0 : 1); i++) {
      const p = path[i % n]
      const tangent = path[closed ? (i + 1) % n : Math.min(i + 1, n - 1)]
        .clone()
        .sub(path[closed ? (i + n - 1) % n : Math.max(i - 1, 0)])
        .normalize()
      const w = width(i % n)
      for (const [k, h] of [
        [-1, -0.00044],
        [-0.67, 0.0001],
        [0, 0.00038],
        [0.67, 0.0001],
        [1, -0.00044],
      ]) {
        this.point(p.x - tangent.y * w * k, p.y + tangent.x * w * k, z + h)
      }
      if (i) this.stitch(this.vertices.length / 3 - 10, 5, false)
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

  // Annular casting with holes for lug sockets or spoke windows.
  plate(outline: THREE.Vector2[], z: number, holes: THREE.Vector2[][] = [], rear = false) {
    const triangles = THREE.ShapeUtils.triangulateShape(outline, holes)
    const offset = this.vertices.length / 3
    for (const v of [...outline, ...holes.flat()]) this.point(v.x, v.y, z)
    for (const [a, b, c] of triangles)
      this.triangles.push(offset + a, offset + (rear ? c : b), offset + (rear ? b : c))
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

function createFinishes() {
  return {
    rims: material('FD3S • silver alloy', 0xd7d7d8, 0.563, 0.34),
    edge: material('Turned rim edge', 0xdbdcde, 0.74, 0.25),
    enamel: material('Mazda centre cap', 0x757373, 0.52, 0.287),
    calipers: material('FD3S • cast calipers', 0x66686b, 0.53, 0.443),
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
    edge: new Batch(),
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
    [lip + 0.026, half - 0.006],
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
  b.tire.lathe([...sidewall, ...tread, ...inner], 96)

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
    Z: [[0, 5, 3.2, 5, 0, 0, 3.2, 0]],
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

function circle(radius: number, n: number, x = 0, y = 0) {
  return Array.from(
    { length: n },
    (_, i) => new THREE.Vector2(x + radius * cos((TAU * i) / n), y + radius * sin((TAU * i) / n)),
  )
}

// Five spokes share their contour at each valley. Coordinates are along the
// spoke centre line and across its face. The 12.5 mm rolled edge is added later.
function castOutline() {
  const a = PI / 5
  const curve = [
    [0.085 * cos(a), 0.085 * sin(a)],
    [0.0698, 0.0486],
    [0.0714, 0.0468],
    [0.0735, 0.0443],
    [0.0762, 0.0416],
    [0.0805, 0.0385],
    [0.085, 0.0357],
    [0.092, 0.0327],
    [0.102, 0.0298],
    [0.12, 0.0264],
    [0.14, 0.0237],
    [0.157, 0.0213],
    [0.167, 0.0202],
    [0.173, 0.0195],
    [0.1775, 0.0185],
    [0.181, 0.0165],
    [0.184, 0.013],
    [0.186, 0.009],
    [0.187, 0.0045],
  ]
  const half = curve.slice().reverse()
  const points = [...curve.map(([r, w]) => [r, -w]), [0.1873, 0], ...half.slice(0, -1)]
  return Array.from({ length: 5 }, (_, i) => {
    const angle = PI / 2 + (TAU * i) / 5
    return points.map(
      ([r, w]) => new THREE.Vector2(r * cos(angle) - w * sin(angle), r * sin(angle) + w * cos(angle)),
    )
  }).flat()
}

function addFace(b: Batches) {
  const face = 0.0695
  const outline = castOutline()
  const centre = outline.map((p) => p.clone().setLength(hubRadius(p)))
  const holes = [circle(0.0321, 64)]
  for (let i = 0; i < 5; i++) {
    const a = -PI / 2 + (TAU * i) / 5
    const x = 0.05715 * cos(a),
      y = 0.05715 * sin(a)
    holes.push(circle(0.0196, 24, x, y))
    b.rims.lathe(
      [
        [0.012, 0.041],
        [0.013, 0.05],
        [0.014, 0.059],
        [0.015, 0.064],
        [0.016, 0.0668],
        [0.017, 0.0685],
        [0.018, 0.0692],
        [0.01895, face - 0.00005],
        [0.0196, face],
      ],
      24,
      x,
      y,
    )
    b.dark.lathe(
      [
        [0.003, 0.0418],
        [0.0121, 0.0418],
        [0.0125, 0.047],
      ],
      24,
      x,
      y,
    )
    b.silver.lathe(
      [
        [0.008, 0.048],
        [0.0108, 0.046],
        [0.011, 0.042],
        [0.01, 0.04],
      ],
      24,
      x,
      y,
    )
    b.silver.lathe(
      [
        [0.0052, 0.063],
        [0.007, 0.0628],
        [0.008, 0.062],
        [0.0096, 0.0604],
        [0.0096, 0.047],
        [0.008, 0.045],
      ],
      6,
      x,
      y,
    )
    b.edge.disc(x, y, 0.06305, 0.0057, 16)
  }
  b.rims.plate(centre.slice(), face, holes)
  b.rims.star(outline, centre, face)
  b.hub.plate(centre.slice(), 0.023, [], true)
  // Satin silver removable cap, hairline dark reveal and the 1997 winged M.
  b.dark.lathe(
    [
      [0.029, 0.0693],
      [0.0321, 0.0694],
      [0.0321, 0.067],
    ],
    64,
  )
  b.rims.lathe(
    [
      [0.024, 0.0714],
      [0.028, 0.0713],
      [0.03, 0.0708],
      [0.0308, 0.0698],
      [0.031, 0.067],
    ],
    64,
  )
  b.rims.disc(0, 0, 0.0714, 0.0241, 64)
  const oval = Array.from({ length: 72 }, (_, i) => {
    const t = (TAU * i) / 72
    return new THREE.Vector2(0.0223 * cos(t), 0.0175 * sin(t) * (1 + 0.183 * cos(t) ** 2))
  })
  b.enamel.badgeBand(oval, () => 0.00125, 0.07167, true)
  const wing = Array.from({ length: 31 }, (_, i) => {
    const f = i / 15 - 1
    return new THREE.Vector2(0.0206 * f, -0.0041 + 0.0138 * (1 - (1 - Math.abs(f)) ** 2.2))
  })
  b.enamel.badgeBand(wing, (i) => 0.0015 + 0.0008 * (1 - Math.abs(i / 15 - 1)), 0.0719)
}
function addAlloy(b: Batches, half: number, lip: number) {
  const edge = half - 0.0125
  b.hub.lathe(
    [
      [lip, -edge + 0.006],
      [lip, -edge + 0.002],
      [lip - 0.002, -edge],
      [lip - 0.006, -edge],
      [lip - 0.009, -edge + 0.002],
      [0.196, -0.097],
      [0.188, -0.089],
      [0.184, -0.048],
      [0.177, -0.036],
      [0.169, -0.03],
      [0.165, -0.023],
      [0.164, -0.017],
      [0.164, 0.04],
      [0.1645, 0.052],
    ],
    96,
  )
  b.rims.lathe(
    [
      [0.1645, 0.052],
      [0.165, 0.055],
      [0.166, 0.058],
      [0.169, 0.06],
      [0.174, 0.061],
      [0.181, 0.062],
      [0.184, 0.063],
      [0.187, 0.0645],
      [0.189, 0.067],
      [0.19, 0.071],
      [0.1915, 0.084],
      [0.193, 0.09],
      [0.195, 0.094],
      [0.197, 0.0965],
      [0.199, 0.0975],
      [0.202, 0.0978],
      [0.204, 0.098],
      [0.208, 0.099],
      [0.211, 0.097],
      [0.21, 0.094],
      [0.207, 0.091],
      [lip - 0.009, 0.086],
      [lip - 0.009, -edge + 0.009],
      [lip, -edge + 0.006],
    ],
    112,
  )
  b.edge.lathe(
    [
      [0.199, 0.0973],
      [0.201, 0.0981],
      [0.203, 0.0985],
      [0.204, 0.099],
      [0.205, 0.101],
      [0.206, 0.102],
      [0.209, 0.1025],
      [0.211, 0.1023],
      [0.213, 0.101],
      [lip, 0.099],
      [lip, 0.096],
      [0.211, 0.094],
      [0.208, 0.092],
    ],
    112,
  )
  addFace(b)
  // Short metal stem with a black knurled cap at the foot of the dish.
  const vy = -0.177
  b.dark.lathe(
    [
      [0.003, 0.071],
      [0.005, 0.07],
      [0.006, 0.068],
      [0.0068, 0.063],
      [0.0068, 0.061],
    ],
    16,
    0,
    vy,
  )
  b.silver.lathe(
    [
      [0.002, 0.087],
      [0.003, 0.086],
      [0.003, 0.068],
      [0.004, 0.067],
    ],
    16,
    0,
    vy,
  )
  b.hub.lathe(
    [
      [0.002, 0.09],
      [0.004, 0.089],
      [0.004, 0.084],
      [0.003, 0.083],
    ],
    12,
    0,
    vy,
  )
  b.hub.disc(0, vy, 0.09, 0.002, 12)
}

function addBrakes(b: Batches, fixed: Batches, rear: boolean) {
  const z = 0.009
  const r = 0.147
  const depth = rear ? 0.018 : 0.022
  const disc: Profile = [
    [0.074, z - depth],
    [0.076, z - 0.002],
    [0.078, z],
    [r - 0.001, z],
    [r, z - 0.0015],
  ]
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
    const rad = 0.095 + i * 0.016
    b.hub.lathe(
      [
        [rad, z + 0.00016],
        [rad + 0.00034, z + 0.00016],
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
  const length = rear ? 0.065 : 0.077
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
    const mesh = new THREE.Mesh(geometry, finishes[key])
    mesh.name = key
    return [mesh]
  })
}

export function createWheels(parent: THREE.Group) {
  const finishes = createFinishes()
  const front: THREE.Group[] = [],
    spin: THREE.Group[] = []
  // Share the 16 × 8J wheel geometry on all four corners. The two axle
  // designs only differ in their rotors, knuckles and calipers.
  const radius = 0.315,
    half = 0.1125,
    lip = 0.214
  const wheel = batches()
  addTire(wheel, radius, half, lip, '225/50ZR16')
  addAlloy(wheel, half, lip)
  const wheelParts = parts(wheel, finishes)
  for (const rear of [false, true]) {
    const x = rear ? 1.2125 : -1.2125
    const z = 0.73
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
        if (rear) mesh.rotateZ(0.383)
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
