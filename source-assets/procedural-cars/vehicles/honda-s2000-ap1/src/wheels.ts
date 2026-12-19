import * as THREE from 'three'

type Profile = [radius: number, z: number][]
type Section = [radius: number, offset: number, halfWidth: number, top: number, thickness: number]

const { cos, sin, PI } = Math
const TAU = 2 * PI

// Each batch is one indexed mesh, including repeated little details such as lug
// pockets, rolled beads, raised sidewall marks and tread sipes. Dimensions are in metres.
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

  private readonly seams = new Map<string, number[]>()

  // At each radius, the width is measured from the centre of a spoke to the
  // edge of its neighbouring window. Extra rows roll the face into the throat.
  spoke(angle: number, rows: [number, number, number][], sport: boolean) {
    const step = 14,
      half = PI / 5,
      base = this.vertices.length / 3
    const first = rows.findIndex(([, width]) => width < half) - 1
    const layers = [
      [0, 0],
      [0.023, -0.0007],
      [0.05, -0.0029],
      [0.065, -0.008],
      [0.118, -0.0305],
    ]
    for (const [j, [inset, drop]] of layers.entries()) {
      for (const [i, [radius, width, top]] of rows.entries()) {
        if (j > 0 && i < first) continue
        const r = radius + (0.143 - radius) * inset
        const w = width + (half - width) * inset
        const span = j === 0 ? step : 1
        for (let k = 0; k <= span; k++) {
          const t = (2 * k) / span - 1
          const a = angle + w * t
          const edge = Math.pow(t, sport ? 14 : 6)
          const crown = sport ? 0.00055 : 0.0026 * Math.min(1, Math.max(0, (radius - 0.079) / 0.017))
          const z = top + drop - crown * edge
          const x = r * cos(a),
            y = r * sin(a)
          const index = this.point(x, y, z)
          if (!j && width === half && Math.abs(t) === 1) {
            const key = [x, y, z].map((n) => Math.round(1e6 * n)).join(',')
            const ids = this.seams.get(key) ?? []
            ids.push(index)
            this.seams.set(key, ids)
          }
        }
        if (j === 0) {
          if (i > 0) this.stitch(base + (i - 1) * (step + 1), step + 1, false)
        } else if (i > first) {
          const lo =
            base +
            rows.length * (step + 1) +
            2 * (rows.length - first) * (j - 1) +
            2 * (i - first - 1)
          const a = j === 1 ? base + (i - 1) * (step + 1) : lo - 2 * (rows.length - first)
          const b = a + (j === 1 ? step : 1)
          const d = j === 1 ? step + 1 : 2
          this.triangles.push(
            a,
            lo,
            a + d,
            lo,
            lo + 2,
            a + d,
            b,
            b + d,
            lo + 1,
            b + d,
            lo + 3,
            lo + 1,
          )
        }
      }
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
  geometry() {
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.vertices, 3))
    geometry.setIndex(this.triangles)
    geometry.computeVertexNormals()
    const normals = geometry.getAttribute('normal')
    // A shared normal joins adjacent spokes on the solid hub and barrel.
    for (const indices of this.seams.values()) {
      const v = new THREE.Vector3()
      for (const i of indices) v.add(new THREE.Vector3().fromBufferAttribute(normals, i))
      v.normalize()
      for (const i of indices) normals.setXYZ(i, v.x, v.y, v.z)
    }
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
      ? material('Spoon • 17-inch SW388', 0x2f3035, 0.495, 0.37)
      : material('Honda • 16-inch five spoke', 0xe0dfe1, 0.589, 0.296),
    calipers: sport
      ? material('Spoon • blue caliper', 0x1175e8, 0.296, 0.326)
      : material('AP1 • sliding caliper', 0x817a72, 0.37, 0.411),
    enamel: sport
      ? material('Spoon • yellow enamel', 0xffd025, 0.096, 0.321)
      : material('Honda • H badge', 0x111218, 0.109, 0.32),
    tire: material('Rubber', 0x18181a, 0.024, 0.655),
    molded: sport
      ? material('Sport • white sidewall type', 0xf3efde, 0.024, 0.48)
      : material('Raised tyre markings', 0x2f3033, 0.04, 0.58),
    dark: material('Recesses', 0x08090b, 0.06, 0.8),
    hub: material('Graphite', 0x313438, 0.52, 0.39),
    rotor: material('AP1 • brake discs', 0x58565a, 0.553, 0.469),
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
function addTire(
  b: Batches,
  radius: number,
  half: number,
  lip: number,
  size: string,
  sport: boolean,
) {
  const outside: Profile = [
    [lip - 0.011, half - 0.025],
    [lip - 0.003, half - 0.019],
    [lip + 0.001, half - 0.017],
    [lip + 0.008, half - 0.014],
    [lip + 0.012, half - 0.01],
    [lip + 0.014, half - 0.006],
    [lip + 0.015, half - 0.003],
    [radius - 0.061, half - 0.0015],
    [radius - 0.057, half - 0.0006],
    [radius - 0.051, half],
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
      [radius + 0.00025, half * 0.584, 0.044],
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
        [radius - 0.061, half - 0.0013],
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
    const ring = radius - 0.043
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
  emboss(sport ? 'YOKOHAMA' : 'BRIDGESTONE', 1.51, sport ? 1.57 : 1.29)
  emboss(sport ? 'ADVAN' : 'POTENZA', 1.51 + PI, sport ? 1.59 : 1.16)
  emboss(size, -0.23, 0.656)
  emboss(sport ? 'A052' : 'S02', PI - 0.2, 0.712)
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
    '7': [[0, 5, 3.25, 5, 0.47, 0]],
    X: [
      [0, 5, 3.2, 0],
      [0, 0, 3.2, 5],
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
    '.': [[0.47, 0, 0.47, 0.21]],
    ' ': [],
  }
  const advance = (letter: string) => (letter === ' ' || letter === '.' ? 1.87 : 4.65)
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
function valve(b: Batches, r: number, a: number, z: number) {
  const x = r * cos(a),
    y = r * sin(a)
  b.dark.lathe(
    [
      [0.0033, z + 0.013],
      [0.0039, z + 0.0105],
      [0.0048, z + 0.002],
      [0.007, z - 0.005],
    ],
    14,
    x,
    y,
  )
  b.silver.lathe(
    [
      [0.00315, z + 0.014],
      [0.0036, z + 0.013],
      [0.0036, z + 0.008],
    ],
    14,
    x,
    y,
  )
  b.hub.disc(x, y, z + 0.0142, 0.00315)
}

const circle = (r: number, n: number, x = 0, y = 0) =>
  Array.from({ length: n }, (_, i) => vector(x + r * cos((TAU * i) / n), y + r * sin((TAU * i) / n)))

function stud(b: Batches, a: number, h: number) {
  const x = 0.05715 * cos(a),
    y = 0.05715 * sin(a)
  b.rims.lathe(
    [
      [0.014, h - 0.008],
      [0.0146, h - 0.003],
      [0.0161, h - 0.0007],
      [0.0168, h],
    ],
    28,
    x,
    y,
  )
  b.hub.lathe(
    [
      [0.0129, h - 0.021],
      [0.014, h - 0.008],
    ],
    28,
    x,
    y,
  )
  b.dark.disc(x, y, h - 0.0202, 0.0133, 28)
  b.silver.lathe(
    [
      [0.006, h - 0.0005],
      [0.0095, h - 0.0012],
      [0.011, h - 0.0031],
      [0.011, h - 0.013],
      [0.0116, h - 0.014],
      [0.0116, h - 0.016],
    ],
    6,
    x,
    y,
    a,
  )
  b.silver.disc(x, y, h - 0.00045, 0.0065, 12)
  b.hub.disc(x, y, h - 0.0004, 0.00325, 12)
  return circle(0.0168, 28, x, y)
}

// An unframed H on the silver centre cap matches the early US wheel.
function honda(b: Batches, h: number) {
  const p = new THREE.Path()
  p.moveTo(-17, 17)
  p.lineTo(-14, 17)
  p.lineTo(-11, 5)
  p.bezierCurveTo(-10, 1, 10, 1, 11, 5)
  p.lineTo(14, 17)
  p.lineTo(17, 17)
  p.lineTo(16, -17)
  p.lineTo(9, -17)
  p.lineTo(8, -5)
  p.bezierCurveTo(8, -2, -8, -2, -8, -5)
  p.lineTo(-9, -17)
  p.lineTo(-16, -17)
  b.enamel.plate(
    p.getPoints(12).map((t) => t.multiplyScalar(0.00122)),
    h,
  )
}
function wheelCentre(b: Batches, h: number, a: number, sport: boolean) {
  const holes = [circle(0.035, 72)]
  for (let i = 0; i < 5; i++) holes.push(stud(b, a + (TAU * i) / 5, h))
  b.rims.plate(circle(0.078, 80), h, holes)
  if (sport)
    b.rims.lathe(
      [
        [0.077, h],
        [0.0795, h + 0.001],
        [0.081, h + 0.004],
        [0.084, h + 0.011],
        [0.086, h + 0.017],
      ],
      100,
    )
  b.hub.lathe(
    [
      [0.08, h],
      [0.082, h - 0.01],
      [0.07, h - 0.018],
      [0.03, h - 0.018],
    ],
    80,
  )
  b.dark.lathe(
    [
      [0.03, h + 0.00038],
      [0.0354, h + 0.00038],
      [0.0355, h - 0.003],
    ],
    72,
  )
  if (sport) {
    b.hub.lathe(
      [
        [0.028, h - 0.008],
        [0.03, h + 0.001],
        [0.033, h + 0.001],
        [0.034, h - 0.002],
      ],
      72,
    )
    b.dark.disc(0, 0, h - 0.0068, 0.029, 64)
    b.hub.lathe(
      [
        [0.003, h - 0.0065],
        [0.017, h - 0.0065],
        [0.02, h - 0.0069],
      ],
      40,
    )
  } else {
    b.rims.lathe(
      [
        [0.0008, h + 0.0033],
        [0.02, h + 0.003],
        [0.03, h + 0.0024],
        [0.033, h + 0.0018],
        [0.0338, h + 0.001],
        [0.0338, h - 0.002],
      ],
      72,
    )
    b.rims.disc(0, 0, h + 0.0033, 0.0009)
    honda(b, h + 0.0037)
  }
}

// Five broad, swept openings on the early AP1, and a straighter edge on the
// lightweight 17-inch track wheel. The two share the 5 × 114.3 mm bolt pattern.
function alloy(b: Batches, half: number, rear: boolean, sport: boolean) {
  const rimEdge = half - 0.006
  const z = rimEdge - (rear ? 0.009 : 0.0005)
  const h = z - (sport ? 0.036 : 0.029)
  const lip = sport ? 0.226 : 0.213
  const start = (sport ? PI / 5 : PI / 2) + (rear ? 0.145 : 0)
  wheelCentre(b, h, start + (sport ? PI / 5 : 0), sport)
  const w = PI / 5
  const rows: [number, number, number][] = sport
    ? [
        [0.08, w, h + 0.004],
        [0.083, w, h + 0.014],
        [0.085, w, h + 0.018],
        [0.087, 0.48, h + 0.021],
        [0.091, 0.423, h + 0.022],
        [0.095, 0.391, h + 0.022],
        [0.107, 0.325, h + 0.022],
        [0.13, 0.239, h + 0.022],
        [0.159, 0.172, h + 0.022],
        [0.181, 0.14, h + 0.022],
        [0.188, 0.139, h + 0.022],
        [0.193, 0.145, h + 0.022],
        [0.197, 0.154, h + 0.022],
        [0.2, 0.178, h + 0.022],
        [0.202, 0.214, h + 0.022],
        [0.203, 0.253, h + 0.022],
        [0.2035, 0.316, h + 0.022],
        [0.2038, w, h + 0.022],
      ]
    : [
        [0.0745, w, h - 0.00005],
        [0.076, w, h + 0.0003],
        [0.078, w, h + 0.0015],
        [0.081, w, h + 0.005],
        [0.085, w, h + 0.011],
        [0.088, w, h + 0.016],
        [0.092, w, h + 0.02],
        [0.093, 0.535, h + 0.021],
        [0.096, 0.433, h + 0.0235],
        [0.101, 0.352, h + 0.026],
        [0.11, 0.253, h + 0.0285],
        [0.124, 0.184, h + 0.03],
        [0.143, 0.138, h + 0.0305],
        [0.159, 0.118, h + 0.0305],
        [0.174, 0.107, h + 0.03],
        [0.182, 0.106, h + 0.0285],
        [0.188, 0.119, h + 0.0275],
        [0.191, 0.137, h + 0.027],
        [0.193, 0.153, h + 0.0265],
        [0.194, 0.175, h + 0.0265],
        [0.195, 0.22, h + 0.0265],
        [0.1954, 0.35, h + 0.0265],
        [0.1955, w, h + 0.0265],
      ]
  for (let i = 0; i < 5; i++) b.rims.spoke(start + (i * TAU) / 5, rows, sport)
  const floor = h + (sport ? 0.022 : 0.0265)
  const inner = sport ? 0.201 : 0.193
  b.hub.lathe(
    [
      [lip, -rimEdge + 0.014],
      [lip - 0.005, -rimEdge],
      [lip - 0.016, -rimEdge],
      [inner, -rimEdge + 0.012],
      [inner - 0.007, h - 0.025],
      [inner - 0.004, h - 0.017],
    ],
    96,
  )
  b.rims.lathe(
    [
      [inner - 0.004, h - 0.017],
      [inner - 0.003, floor - 0.028],
      [inner, floor - 0.022],
      [inner + 0.0002, floor - 0.004],
      [inner + 0.001, floor - 0.001],
      [inner + 0.0025, floor],
      [lip - 0.012, floor + 0.0002],
      [lip - 0.007, rimEdge - 0.003],
    ],
    112,
  )
  const edge = sport ? b.rims : b.silver
  edge.lathe(
    [
      [lip - 0.008, rimEdge - 0.004],
      [lip - 0.007, rimEdge - 0.001],
      [lip - 0.005, rimEdge],
      [lip - 0.001, rimEdge],
      [lip, rimEdge - 0.0015],
      [lip, rimEdge - 0.012],
    ],
    112,
  )
  valve(b, inner - 0.007, start + PI, floor - 0.026)
  if (sport) {
    // The yellow spoke label lies on a flat strip of the casting.
    const a = start
    stamp(
      b.enamel,
      'SPOON',
      (x, y) => {
        const r = 0.154 + 0.00268 * x
        const u = 0.00217 * y
        return vector(r * cos(a) - u * sin(a), r * sin(a) + u * cos(a))
      },
      floor + 0.0005,
    )
  }
}

function brakes(moving: Batches, fixed: Batches, rear: boolean) {
  const r = rear ? 0.141 : 0.15
  const z = -0.009,
    depth = rear ? 0.012 : 0.025
  const profile: Profile = [
    [0.068, z - 0.008],
    [0.069, z - 0.001],
    [0.071, z],
    [r - 0.001, z],
    [r, z - 0.001],
  ]
  if (!rear) {
    profile.push([r, z - 0.007], [r - 0.017, z - 0.007], [r - 0.017, z - 0.018], [r, z - 0.018])
    for (let i = 0; i < 42; i++)
      moving.hub.lathe(
        [
          [r - 0.017, z - 0.007],
          [r - 0.0007, z - 0.007],
          [r - 0.0007, z - 0.018],
          [r - 0.017, z - 0.018],
        ],
        1,
        0,
        0,
        (i * TAU) / 42,
        0.044,
      )
  }
  moving.rotor.lathe(
    [...profile, [r, z - depth + 0.001], [r - 0.001, z - depth], [0.068, z - depth]],
    86,
  )
  moving.hub.lathe(
    [
      [0.014, 0.041],
      [0.058, 0.041],
      [0.064, 0.039],
      [0.07, 0.022],
      [0.074, 0.004],
      [0.078, -0.006],
      [0.08, z - 0.003],
    ],
    64,
  )
  for (let i = 0; i < 5; i++) {
    const rad = r - 0.004 - 0.012 * i
    moving.hub.lathe(
      [
        [rad, z + 0.00014],
        [rad + 0.00048, z + 0.00014],
      ],
      80,
    )
  }
  // The upright supports the caliper while the wheel and disc turn together.
  const c = fixed.calipers
  const yMax = rear ? 0.073 : 0.085
  const path: Section[] = []
  for (const k of [-1, -0.91, -0.73, -0.47, -0.2, 0.2, 0.47, 0.73, 0.91, 1]) {
    const y = k * yMax
    const x = Math.sqrt((r - 0.014) ** 2 - y * y)
    const taper = Math.abs(k) ** 5
    path.push([y, -x, 0.03 - 0.018 * taper, 0.022 - 0.01 * taper, 0.078])
  }
  c.blade(PI / 2, path, 0.005)
  const cx = r - 0.0205
  c.blade(
    PI / 2,
    [
      [-0.052, -cx, 0.01, 0.023, 0.009],
      [-0.043, -cx, 0.02, 0.026, 0.009],
      [0.043, -cx, 0.02, 0.026, 0.009],
      [0.052, -cx, 0.01, 0.023, 0.009],
    ],
    0.003,
  )
  for (const s of [-1, 1]) {
    const x = r - 0.032
    fixed.dark.disc(x, s * 0.056, 0.021, 0.0065)
    fixed.silver.disc(x, s * 0.056, 0.0212, 0.0045, 6)
    c.lathe(
      [
        [0.018, -0.052],
        [0.025, -0.054],
        [0.025, -0.061],
        [0.019, -0.066],
      ],
      20,
      r - 0.017,
      0.032 * s,
    )
  }
  stamp(fixed.enamel, 'SPOON', (x, y) => vector(cx - 0.00366 * y, 0.00333 * x), 0.02652)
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
  const stockFinish = createFinishes()
  const circuitFinish = createFinishes(true)
  const front: THREE.Group[] = [],
    spin: THREE.Group[] = []
  const stockSet: THREE.Group[] = [],
    circuitSet: THREE.Group[] = []

  const calipers: THREE.Mesh[] = [],
    decals: THREE.Mesh[] = []
  const radius = 0.316
  for (const rear of [false, true]) {
    const x = rear ? 1.2 : -1.2
    const z = rear ? 0.755 : 0.735
    const stock = batches(),
      circuit = batches()
    const baseHalf = rear ? 0.1125 : 0.1025
    const raceHalf = rear ? 0.1225 : 0.1125
    addTire(stock, radius - 0.00025, baseHalf, 0.213, rear ? '225/50R16' : '205/55R16', false)
    addTire(circuit, radius - 0.00025, raceHalf, 0.226, rear ? '245/40R17' : '225/45R17', true)
    alloy(stock, baseHalf, rear, false)
    alloy(circuit, raceHalf, rear, true)
    const originals = parts(stock, stockFinish)
    const racing = parts(circuit, circuitFinish)
    const moving = batches(),
      fixed = batches()
    brakes(moving, fixed, rear)
    const rotatingParts = parts(moving, stockFinish)
    const stationaryParts = parts(fixed, stockFinish)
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
        race = new THREE.Group()
      oem.name = 'OEM_' + name
      race.name = 'Race_' + name
      stockSet.push(oem)
      circuitSet.push(race)
      fit(rotating, rotatingParts)
      fit(oem, originals)
      fit(race, racing)
      rotating.add(oem, race)
      for (const template of stationaryParts) {
        const mesh = template.clone()
        if (rear) mesh.rotateZ(PI)
        if (side < 0) mesh.rotateX(PI)
        if (mesh.name === 'calipers') calipers.push(mesh)
        if (mesh.name === 'enamel') {
          mesh.material = circuitFinish.molded
          decals.push(mesh)
        }
        pivot.add(mesh)
      }
      if (!rear) front.push(pivot)
      spin.push(rotating)
    }
  }
  function steer(value: number) {
    const angle = THREE.MathUtils.clamp(value, -1, 1) * 0.192
    const curvature = Math.tan(angle) / 2.4
    for (const hub of front)
      hub.rotation.y = Math.atan2(2.4 * curvature, 1 - hub.position.z * curvature)
  }
  function setSport(on: boolean) {
    calipers.forEach((mesh) => (mesh.material = on ? circuitFinish.calipers : stockFinish.calipers))
    decals.forEach((mesh) => (mesh.visible = on))
    stockSet.forEach((group) => (group.visible = !on))
    circuitSet.forEach((group) => (group.visible = on))
  }
  setSport(false)
  return { front, spin, rims: stockFinish.rims, calipers: stockFinish.calipers, steer, setSport }
}
