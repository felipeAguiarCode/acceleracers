import * as THREE from 'three'

type Profile = [radius: number, z: number][]
type Section = [radius: number, offset: number, halfWidth: number, top: number, thickness: number]

const { cos, sin, PI } = Math
const TAU = 2 * PI

const SPOKE_PAIRS = 7
const BORE_RADIUS = 0.05
const CAP_LEVEL = 0.074
const HUB_LIP = 0.078
const SPOKE_PHASE = PI / 2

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

  // Sweep each window into a raised ridge. The inner end flares around the
  // lug recess and the outer end disappears into the rim's rolled flange.
  forgedStar(outline: THREE.Vector2[], centre: THREE.Vector2[]) {
    const n = outline.length
    const first = this.vertices.length / 3
    const normals = outline.map((_, i) => {
      const t = outline[(i + 1) % n]
        .clone()
        .sub(outline[(i + n - 1) % n])
        .normalize()
      return new THREE.Vector2(t.y, -t.x)
    })
    const top = (p: THREE.Vector2) => {
      const r = p.length()
      const rise = THREE.MathUtils.smoothstep(r, HUB_LIP, 0.121)
      const fall = THREE.MathUtils.smoothstep(r, 0.129, 0.207)
      return 0.105 + rise * 0.005 - fall * 0.015
    }
    const back = (p: THREE.Vector2) =>
      0.032 + 0.035 * THREE.MathUtils.smoothstep(p.length(), HUB_LIP, 0.106)
    let loop = 0
    const ring = (f: (i: number) => [THREE.Vector2, number]) => {
      for (let i = 0; i < n; i++) {
        const [p, z] = f(i)
        this.point(p.x, p.y, z)
      }
      if (loop) this.stitch(first + (loop - 1) * n, n)
      loop++
    }
    for (const t of [0, 0.016, 0.046, 0.09, 0.15, 0.22, 0.29, 0.38, 0.5, 0.62, 0.76, 0.88, 1]) {
      ring((i) => {
        const p = centre[i].clone().lerp(outline[i], t)
        return [p, top(p)]
      })
    }
    for (const [d, fall] of [
      [0.00115, 0.00024],
      [0.0022, 0.0009],
      [0.00295, 0.0019],
      [0.0033, 0.0034],
      [0.0035, 0.006],
      [0.00365, 0.014],
    ]) {
      ring((i) => [outline[i].clone().addScaledVector(normals[i], d), top(outline[i]) - fall])
    }
    for (const [d, rise] of [
      [0.0045, 0.006],
      [0.0043, 0.002],
      [0.0035, 0],
    ]) {
      ring((i) => [outline[i].clone().addScaledVector(normals[i], d), back(outline[i]) + rise])
    }
    for (const t of [0.9, 0.7, 0.46, 0.27, 0.19, 0.11, 0.04, 0]) {
      ring((i) => {
        const p = centre[i].clone().lerp(outline[i], t)
        return [p, back(p)]
      })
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
    rims: material('22B • forged gold BBS', 0xedbb6a, 0.61, 0.3),
    edge: material('Gold rim lip', 0xefc478, 0.66, 0.26),
    enamel: material('STi centre cap', 0xf42964, 0.21, 0.31),
    lettering: material('Caliper lettering', 0xfbf8eb, 0.035, 0.35),
    calipers: material('22B • red calipers', 0xd51a21, 0.27, 0.39),
    tire: material('Rubber', 0x1c1c1e, 0.018, 0.71),
    molded: material('Raised tyre markings', 0x313234, 0.05, 0.52),
    dark: material('Recesses', 0x08090b, 0.06, 0.8),
    hub: material('Steel flange', 0x313438, 0.52, 0.39),
    rotor: material('Brake discs', 0x63656a, 0.62, 0.45),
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
    lettering: new Batch(),
    calipers: new Batch(),
  }
}

// The radial shoulder flows into a narrow bead at the polished lip.
function addTire(b: Batches, crown: number, half: number, lip: number, size: string) {
  // The specified envelope includes the very tops of the tread and sidewall lettering.
  const radius = crown - 0.00027
  const outside: Profile = [
    [lip - 0.011, half - 0.021],
    [lip - 0.004, half - 0.014],
    [lip + 0.001, half - 0.011],
    [lip + 0.005, half - 0.011],
    [lip + 0.009, half - 0.009],
    [lip + 0.012, half - 0.005],
    [lip + 0.016, half - 0.003],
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
    [lip + 0.008, half - 0.0095],
    [lip + 0.012, half - 0.005],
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
        [lip + 0.01, half - 0.007],
        [lip + 0.014, half - 0.0036],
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
    '0': [[0, 0.7, 0, 4.3, 0.7, 5, 2.5, 5, 3.2, 4.3, 3.2, 0.7, 2.5, 0, 0.7, 0, 0, 0.7]],
    '1': [[0.7, 4, 1.8, 5, 1.8, 0]],
    '2': [[0, 4.3, 0.8, 5, 2.6, 5, 3.2, 4.3, 3.2, 3.5, 0, 0, 3.3, 0]],
    '5': [[3.2, 5, 0.2, 5, 0.1, 2.8, 2.6, 2.8, 3.2, 2.1, 3.2, 0.7, 2.5, 0, 0.8, 0, 0, 0.5]],
    '/': [[0, 0, 3, 5]],
    Z: [[0, 5, 3.2, 5, 0, 0, 3.2, 0]],
    R: [
      [0, 0, 0, 5, 2.5, 5, 3.2, 4.3, 3.2, 3.1, 2.5, 2.5, 0, 2.5],
      [1.2, 2.5, 3.3, 0],
    ],
    O: [[0, 0.8, 0, 4.2, 0.8, 5, 2.3, 5, 3.1, 4.2, 3.1, 0.8, 2.3, 0, 0.8, 0, 0, 0.8]],
    P: [[0, 0, 0, 5, 2.5, 5, 3.2, 4.5, 3.2, 3.2, 2.5, 2.6, 0, 2.6]],
    I: [[1.6, 5, 1.6, 0]],
    E: [
      [3.1, 0, 0, 0, 0, 5, 3.1, 5],
      [0, 2.5, 2.75, 2.5],
    ],
    L: [[0, 5, 0, 0, 3.1, 0]],
    '3': [
      [0, 4.5, 0.5, 5, 2.6, 5, 3.2, 4.4, 3.2, 3.3, 2.5, 2.6, 1, 2.6],
      [2.5, 2.6, 3.2, 1.9, 3.2, 0.7, 2.5, 0, 0.65, 0, 0, 0.55],
    ],
    '4': [[2.45, 0, 2.45, 5, 0, 1.7, 3.1, 1.7]],
    '7': [[0, 5, 3.1, 5, 0.55, 0]],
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
  emboss('PIRELLI', 1.45)
  emboss('P ZERO', 1.45 + PI)
  emboss(size, -0.18, 0.71)
}

function circle(radius: number, n: number, x = 0, y = 0) {
  return Array.from(
    { length: n },
    (_, i) => new THREE.Vector2(x + radius * cos((TAU * i) / n), y + radius * sin((TAU * i) / n)),
  )
}

// One half of a fork, from the broad opening between pairs to the much
// tighter opening within each Y. The angle decreases towards the fork.
function spokeOutline() {
  const curve = [
    [0.087, PI / SPOKE_PAIRS],
    [0.0875, 0.366],
    [0.089, 0.31],
    [0.091, 0.275],
    [0.095, 0.239],
    [0.101, 0.216],
    [0.114, 0.196],
    [0.128, 0.184],
    [0.141, 0.175],
    [0.157, 0.166],
    [0.174, 0.159],
    [0.189, 0.155],
    [0.197, 0.1545],
    [0.203, 0.154],
    [0.206, 0.151],
    [0.208, 0.145],
    [0.209, 0.136],
    [0.209, 0.126],
    [0.207, 0.116],
    [0.204, 0.112],
    [0.198, 0.111],
    [0.191, 0.11],
    [0.18, 0.109],
    [0.167, 0.109],
    [0.15, 0.106],
    [0.133, 0.102],
    [0.12, 0.097],
    [0.111, 0.089],
    [0.104, 0.076],
    [0.099, 0.055],
    [0.096, 0.032],
  ]
  const reflected = [...curve].reverse().slice(0, -1)
  const points = [...curve.map(([r, w]) => [r, -w]), [0.095, 0], ...reflected]
  return Array.from({ length: SPOKE_PAIRS }, (_, i) => {
    const angle = SPOKE_PHASE + (TAU * i) / SPOKE_PAIRS
    return points.map(([r, w]) => new THREE.Vector2(r * cos(angle + w), r * sin(angle + w)))
  }).flat()
}
function addFace(b: Batches) {
  const outline = spokeOutline()
  const centre = outline.map((p) => p.clone().setLength(HUB_LIP))
  const holes = [circle(0.0302, 64)]
  // Five recessed lug bores on a 100 mm pitch circle.
  for (let i = 0; i < 5; i++) {
    const a = PI / 2 + (TAU * i) / 5
    const x = BORE_RADIUS * cos(a),
      y = BORE_RADIUS * sin(a)
    const r = 0.015
    holes.push(circle(r, 24, x, y))
    b.rims.lathe(
      [
        [r - 0.004, 0.042],
        [r - 0.0031, 0.063],
        [r - 0.0026, 0.07],
        [r - 0.0021, 0.0723],
        [r - 0.0013, 0.0736],
        [r, CAP_LEVEL],
      ],
      24,
      x,
      y,
    )
    b.dark.disc(x, y, 0.047, r - 0.0035, 24)
    b.dark.lathe(
      [
        [r - 0.0035, 0.047],
        [r - 0.00325, 0.055],
      ],
      24,
      x,
      y,
    )
    b.silver.lathe(
      [
        [0.007, 0.052],
        [0.011, 0.051],
        [0.011, 0.047],
      ],
      24,
      x,
      y,
    )
    b.silver.lathe(
      [
        [0.004, 0.078],
        [0.0076, 0.0776],
        [0.0098, 0.0756],
        [0.0098, 0.051],
        [0.007, 0.049],
      ],
      6,
      x,
      y,
    )
    b.silver.disc(x, y, 0.078, 0.004, 6)
  }
  b.rims.plate(circle(0.066, 98), CAP_LEVEL, holes)
  b.rims.lathe(
    [
      [0.032, 0.0739],
      [0.033, 0.0745],
      [0.034, 0.075],
      [0.035, 0.0744],
      [0.0358, 0.0739],
    ],
    64,
  )
  b.rims.lathe(
    [
      [0.066, CAP_LEVEL],
      [0.068, 0.0742],
      [0.0698, 0.0751],
      [0.0709, 0.0768],
      [0.0714, 0.079],
      [0.072, 0.086],
      [0.0737, 0.101],
      [0.0746, 0.103],
      [0.0758, 0.1043],
      [0.077, 0.1049],
      [HUB_LIP + 0.0002, 0.105],
    ],
    98,
  )
  b.rims.forgedStar(outline, centre)
  b.hub.plate(centre.slice(), 0.032, [], true)
  b.dark.lathe(
    [
      [0.028, 0.0739],
      [0.0302, 0.0739],
      [0.0302, 0.072],
    ],
    60,
  )
  b.edge.lathe(
    [
      [0.024, 0.0763],
      [0.0274, 0.0761],
      [0.0284, 0.0759],
      [0.0292, 0.0747],
      [0.0292, 0.0731],
    ],
    60,
  )
  b.hub.disc(0, 0, 0.0764, 0.0245, 64)
  // Small, slanted STi script on the pressed cap.
  const script = [
    [
      [-0.004, 0.0065],
      [-0.016, 0.0065],
      [-0.018, 0.0045],
      [-0.018, 0.0014],
      [-0.016, 0],
      [-0.007, 0],
      [-0.005, -0.0014],
      [-0.005, -0.0045],
      [-0.007, -0.0065],
      [-0.019, -0.0065],
    ],
    [
      [-0.001, 0.0065],
      [0.012, 0.0065],
    ],
    [
      [0.0055, 0.006],
      [0.0055, -0.0065],
    ],
    [
      [0.016, 0.0065],
      [0.016, 0.0055],
    ],
    [
      [0.016, 0.002],
      [0.016, -0.0065],
    ],
  ]
  for (const line of script) {
    for (let j = 1; j < line.length; j++) {
      const [x, y] = line[j - 1],
        [u, v] = line[j]
      b.enamel.letterStroke(x + 0.24 * y, y, u + 0.24 * v, v, 0.00155, 0.0768)
    }
  }
}

function addAlloy(b: Batches, half: number, lip: number) {
  const edge = half - 0.007
  b.hub.lathe(
    [
      [lip, -edge + 0.006],
      [lip, -edge + 0.002],
      [lip - 0.002, -edge],
      [lip - 0.006, -edge],
      [lip - 0.009, -edge + 0.002],
      [0.208, -0.103],
      [0.2, -0.087],
      [0.196, -0.044],
      [0.187, -0.028],
      [0.183, -0.021],
      [0.183, 0.033],
      [0.184, 0.047],
    ],
    96,
  )
  b.rims.lathe(
    [
      [0.184, 0.047],
      [0.1843, 0.052],
      [0.185, 0.057],
      [0.187, 0.061],
      [0.19, 0.065],
      [0.195, 0.068],
      [0.198, 0.071],
      [0.199, 0.075],
      [0.1999, 0.087],
      [0.201, 0.094],
      [0.202, 0.098],
      [0.2035, 0.1],
      [0.205, 0.1015],
      [0.208, 0.1022],
      [0.21, 0.1025],
      [0.214, 0.1024],
      [0.217, 0.099],
      [lip - 0.007, 0.093],
      [lip - 0.007, -edge + 0.009],
      [lip, -edge + 0.006],
    ],
    112,
  )
  b.edge.lathe(
    [
      [0.209, 0.1021],
      [0.211, 0.1027],
      [0.213, 0.1039],
      [0.214, 0.1057],
      [0.215, 0.108],
      [0.2165, 0.109],
      [0.219, 0.1099],
      [0.222, 0.1097],
      [0.224, 0.1085],
      [lip, 0.107],
      [lip, 0.104],
      [0.224, 0.101],
      [0.216, 0.098],
    ],
    112,
  )
  addFace(b)
  const y = -0.193
  b.dark.lathe(
    [
      [0.003, 0.083],
      [0.005, 0.082],
      [0.006, 0.08],
      [0.0068, 0.072],
      [0.0068, 0.065],
    ],
    16,
    0,
    y,
  )
  b.silver.lathe(
    [
      [0.002, 0.101],
      [0.003, 0.1],
      [0.003, 0.081],
      [0.004, 0.08],
    ],
    16,
    0,
    y,
  )
  b.hub.lathe(
    [
      [0.002, 0.104],
      [0.004, 0.103],
      [0.004, 0.098],
      [0.003, 0.097],
    ],
    12,
    0,
    y,
  )
  b.hub.disc(0, y, 0.104, 0.002, 12)
}

function addCaliperLettering(b: Batch, x: number, height: number, rear: boolean) {
  const letters = [
    [[3.1, 4.9, 0.55, 4.9, 0, 4.35, 0, 3.1, 0.55, 2.5, 2.55, 2.5, 3.1, 2, 3.1, 0.5, 2.5, 0, 0, 0]],
    [[0, 5, 0, 0.7, 0.7, 0, 2.4, 0, 3.1, 0.7, 3.1, 5]],
    [
      [0, 0, 0, 5, 2.5, 5, 3.1, 4.3, 3.1, 3, 2.5, 2.5, 0, 2.5],
      [2.5, 2.5, 3.1, 2, 3.1, 0.7, 2.5, 0, 0, 0],
    ],
    [
      [0, 0, 1.3, 5, 1.8, 5, 3.1, 0],
      [0.48, 1.5, 2.6, 1.5],
    ],
    [
      [0, 0, 0, 5, 2.5, 5, 3.1, 4.5, 3.1, 3, 2.5, 2.5, 0, 2.5],
      [1.1, 2.5, 3.1, 0],
    ],
    [[0, 5, 0, 0.7, 0.7, 0, 2.4, 0, 3.1, 0.7, 3.1, 5]],
  ]
  const scale = rear ? 0.00196 : 0.00244
  for (const [idx, paths] of letters.entries()) {
    for (const path of paths) {
      const point = (i: number) => [
        x + (path[i + 1] - 2.5) * scale,
        (13.05 - idx * 4.6 - path[i]) * scale,
      ]
      for (let k = 2; k < path.length; k += 2) {
        const [a, b0] = point(k - 2),
          [c, d] = point(k)
        b.letterStroke(a, b0, c, d, 0.37 * scale, height)
      }
    }
  }
}

function addBrakes(b: Batches, fixed: Batches, rear: boolean) {
  const z = 0.009
  const r = rear ? 0.145 : 0.147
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
  const face = z + 0.036
  const path: Section[] = []
  const length = rear ? 0.068 : 0.087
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
  addCaliperLettering(fixed.lettering, -sweep(0) - 0.0025, face + 0.0007, rear)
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
        [-length * 0.4, sweep(length * 0.4) + 0.014 * side, 0.0015, face - 0.0005, 0.005],
        [-length * 0.31, sweep(length * 0.31) + 0.014 * side, 0.002, face + 0.002, 0.006],
        [0, sweep(0) + 0.014 * side, 0.002, face + 0.003, 0.006],
        [length * 0.31, sweep(length * 0.31) + 0.014 * side, 0.002, face + 0.002, 0.006],
        [length * 0.4, sweep(length * 0.4) + 0.014 * side, 0.0015, face - 0.0005, 0.005],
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
  // Share the 17 × 8.5J wheel geometry on all four corners. The two axle
  // designs only differ in their rotors, knuckles and calipers.
  const radius = 0.31,
    half = 0.1175,
    lip = 0.226
  const wheel = batches()
  addTire(wheel, radius, half, lip, '235/40ZR17')
  addAlloy(wheel, half, lip)
  const wheelParts = parts(wheel, finishes)
  for (const rear of [false, true]) {
    const x = rear ? 1.26 : -1.26
    const z = rear ? 0.75 : 0.74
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
        mesh.rotateZ(rear ? 0.16 : -0.213)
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
