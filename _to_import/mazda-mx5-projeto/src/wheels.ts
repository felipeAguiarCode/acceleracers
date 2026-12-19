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

  // Sweep rounded sections from the centre of the wheel into the barrel.
  // Points are tuples of radius, half width, outside height, underside height.
  spoke(angle: number, sections: [number, number, number, number][], ridge: number) {
    const c = cos(angle),
      s = sin(angle)
    const arc = 14,
      loop = arc + 3
    const start = this.vertices.length / 3
    sections.forEach(([r, w, top, bottom], i) => {
      const point = (u: number, z: number) => this.point(r * c - u * s, r * s + u * c, z)
      point(-w * 0.91, bottom)
      for (let j = 0; j <= arc; j++) {
        const theta = (PI * j) / arc
        const edge = Math.sign(j - arc / 2) * ridge
        const u = -cos(theta) * (1 - ridge) + edge
        point(w * u, bottom + (top - bottom) * (0.31 + 0.69 * sin(theta)))
      }
      point(w * 0.91, bottom)
      if (i) this.stitch(start + (i - 1) * loop, loop)
    })
    const end = start + (sections.length - 1) * loop
    for (let i = 1; i < loop - 1; i++) {
      this.triangles.push(start, start + i, start + i + 1, end, end + i + 1, end + i)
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
      ? material('Eight spoke • gunmetal', 0x59595c, 0.518, 0.345)
      : material('Mazda • 14-inch Daisy', 0xdedee0, 0.553, 0.32),
    calipers: material('NA6 • sliding caliper', 0x656061, 0.37, 0.411),
    enamel: sport
      ? material('Eight spoke • red enamel', 0xe32114, 0.096, 0.321)
      : material('Mazda • wordmark', 0x111218, 0.109, 0.32),
    tire: material('Rubber', 0x18181a, 0.024, 0.655),
    molded: sport
      ? material('Sport • white sidewall type', 0xf3efde, 0.024, 0.48)
      : material('Raised tyre markings', 0x2f3033, 0.04, 0.58),
    dark: material('Recesses', 0x08090b, 0.06, 0.8),
    hub: material('Graphite', 0x313438, 0.52, 0.39),
    rotor: material('NA6 • brake discs', 0x58565a, 0.553, 0.469),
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
  emboss(sport ? 'YOKOHAMA' : 'BRIDGESTONE', 1.48, sport ? 1.52 : 1.23)
  emboss(sport ? 'ADVAN' : 'SF325', 1.48 + PI, sport ? 1.59 : 1.16)
  emboss(size, -0.23, 0.656)
  emboss(sport ? 'A052' : 'RADIAL', PI - 0.2, 0.712)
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
// Raised lowercase Mazda wordmark on the original removable centre disc.
function wordmark(b: Batch, z: number) {
  const part = (ox: number, path: string, holes: string[] = []) => {
    const contour = (data: string) =>
      data.split(' ').map((v) => {
        const [x, y] = v.split(',').map(Number)
        return vector((x + ox - 23.35) * 0.001055, (3.5 - y) * 0.001055)
      })
    b.plate(contour(path), z, holes.map(contour))
  }
  part(
    0,
    '0,7 0,0 10,0 11,0.3 12,1.6 12,7 9.5,7 9.5,2.2 9.1,1.7 7.1,1.7 7.1,7 4.7,7 4.7,1.7 2.4,1.7 2.4,7',
  )
  for (const x of [12.6, 38]) {
    part(
      x,
      '0.65,0 6.8,0 8,0.66 8.5,2 8.5,7 1.8,7 0.55,6.5 0,5.4 0,4.1 0.6,3 1.8,2.6 6.05,2.6 6.05,2.16 5.55,1.66 0.65,1.66',
      ['2.6,4.05 2.32,4.37 2.32,4.97 2.69,5.36 6.09,5.36 6.09,4.05'],
    )
  }
  part(21.65, '0,0 7.2,0 7.2,1.57 3.5,5.3 7.2,5.3 7.2,7 0,7 0,5.31 3.65,1.68 0,1.68')
  part(29.28, '2.35,0 5.88,0 5.88,-1.7 8.27,-1.7 8.27,7 2.2,7 0.8,6.42 0,4.91 0,2.24 0.71,0.65', [
    '2.89,1.8 2.3,2.5 2.3,4.42 2.97,5.22 5.88,5.22 5.88,1.8',
  ])
}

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

// OEM 14 x 5.5 wheel, recessed sidewalls and seven fluted petals.
function daisy(b: Batches, lip: number) {
  b.hub.lathe(
    [
      [lip, -0.068],
      [lip - 0.003, -0.078],
      [0.173, -0.078],
      [0.162, -0.074],
      [0.159, -0.06],
      [0.157, 0.017],
      [0.151, 0.025],
    ],
    92,
  )
  b.rims.lathe(
    [
      [0.149, 0.024],
      [0.15, 0.033],
      [0.154, 0.035],
      [0.159, 0.035],
      [0.162, 0.039],
      [0.164, 0.052],
      [0.165, 0.059],
      [0.166, 0.066],
      [0.17, 0.071],
      [0.174, 0.074],
      [0.18, 0.075],
      [lip, 0.074],
      [lip, 0.068],
    ],
    104,
  )
  b.silver.lathe(
    [
      [0.179, 0.0747],
      [0.182, 0.0758],
      [0.187, 0.0756],
      [lip, 0.0745],
      [lip, 0.069],
    ],
    104,
  )
  b.rims.lathe(
    [
      [0.068, 0.078],
      [0.072, 0.078],
      [0.078, 0.0773],
      [0.085, 0.074],
      [0.091, 0.068],
      [0.094, 0.06],
      [0.094, 0.044],
      [0.091, 0.035],
      [0.077, 0.033],
      [0.065, 0.032],
    ],
    80,
  )
  b.dark.lathe(
    [
      [0.065, 0.079],
      [0.069, 0.079],
      [0.07, 0.076],
    ],
    80,
  )
  b.rims.disc(0, 0, 0.084, 0.001, 32)
  b.rims.lathe(
    [
      [0.00092, 0.084],
      [0.015, 0.08392],
      [0.027, 0.08365],
      [0.045, 0.083],
      [0.06, 0.0814],
      [0.066, 0.0803],
      [0.067, 0.079],
      [0.067, 0.0765],
    ],
    80,
  )
  wordmark(b.enamel, 0.08427)
  b.dark.blade(
    -PI / 2,
    [
      [0.066, 0, 0.007, 0.0793, 0.001],
      [0.072, 0, 0.006, 0.0783, 0.003],
    ],
    0.0003,
  )
  for (let i = 0; i < 7; i++) {
    const angle = PI / 2 + (TAU * i) / 7
    b.rims.spoke(
      angle,
      [
        [0.07, 0.016, 0.077, 0.042],
        [0.073, 0.02, 0.079, 0.042],
        [0.079, 0.022, 0.08, 0.037],
        [0.089, 0.026, 0.081, 0.036],
        [0.111, 0.0258, 0.08, 0.034],
        [0.131, 0.0252, 0.076, 0.03],
        [0.147, 0.025, 0.068, 0.029],
        [0.157, 0.0257, 0.059, 0.029],
        [0.163, 0.028, 0.047, 0.032],
        [0.166, 0.028, 0.045, 0.034],
      ],
      0.17,
    )
    // Polished central ridge with a tapered point at the hub.
    b.silver.blade(
      angle,
      [
        [0.074, 0, 0.002, 0.07975, 0.002],
        [0.079, 0, 0.0037, 0.0807, 0.002],
        [0.089, 0, 0.004, 0.0817, 0.002],
        [0.111, 0, 0.0042, 0.0807, 0.002],
        [0.131, 0, 0.0048, 0.0767, 0.002],
        [0.147, 0, 0.0052, 0.0687, 0.002],
        [0.157, 0, 0.0054, 0.0597, 0.002],
        [0.163, 0, 0.0056, 0.0477, 0.002],
        [0.165, 0, 0.006, 0.046, 0.002],
      ],
      0.00057,
    )
  }
  valve(b, 0.156, PI / 2 + (5 * PI) / 7, 0.037)
}

// Period Japanese racing wheel. The 4 x 100 fasteners sit between
// four pairs of rounded spokes, inside a stepped, polished lip.
function eightSpoke(b: Batches, lip: number) {
  b.hub.lathe(
    [
      [lip, -0.069],
      [lip - 0.004, -0.086],
      [0.18, -0.086],
      [0.174, -0.073],
      [0.171, 0.012],
      [0.161, 0.027],
    ],
    96,
  )
  b.rims.lathe(
    [
      [0.161, 0.027],
      [0.167, 0.032],
      [0.17, 0.038],
      [0.172, 0.049],
      [0.175, 0.051],
      [0.179, 0.053],
    ],
    96,
  )
  b.silver.lathe(
    [
      [0.1725, 0.0488],
      [0.1735, 0.051],
      [0.176, 0.053],
      [0.178, 0.064],
      [0.18, 0.071],
      [0.183, 0.072],
      [0.184, 0.074],
      [0.185, 0.08],
      [0.188, 0.083],
      [0.194, 0.084],
      [0.199, 0.084],
      [lip, 0.082],
      [lip, 0.077],
    ],
    112,
  )
  b.hub.lathe(
    [
      [0.182, 0.0717],
      [0.183, 0.0724],
      [0.184, 0.0747],
    ],
    112,
  )
  b.rims.lathe(
    [
      [0.028, 0.066],
      [0.032, 0.069],
      [0.039, 0.069],
      [0.055, 0.066],
      [0.064, 0.058],
      [0.066, 0.044],
      [0.066, 0.031],
      [0.064, 0.029],
    ],
    64,
  )
  b.rims.disc(0, 0, 0.064, 0.034)
  b.dark.lathe(
    [
      [0.024, 0.069],
      [0.026, 0.07],
      [0.028, 0.069],
      [0.029, 0.064],
    ],
    64,
  )
  b.hub.lathe(
    [
      [0.021, 0.075],
      [0.022, 0.0746],
      [0.024, 0.073],
      [0.025, 0.068],
    ],
    56,
  )
  b.dark.disc(0, 0, 0.075, 0.0212, 56)
  const edge = [
    [-15, 7],
    [-10, 7],
    [-7, -1],
    [-3, 7],
    [3, 7],
    [6.5, -1],
    [10, 7],
    [15, 7],
    [9, -7],
    [5, -7],
    [0, 1],
    [-5, -7],
    [-9, -7],
  ]
  b.enamel.plate(
    edge.map(([x, y]) => vector(x * 0.001, y * 0.001)),
    0.0753,
  )
  for (let i = 0; i < 4; i++) {
    const angle = PI / 2 + (i * PI) / 2
    const x = 0.05 * cos(angle),
      y = 0.05 * sin(angle)
    b.dark.disc(x, y, 0.0691, 0.01425, 32)
    b.hub.lathe(
      [
        [0.012, 0.069],
        [0.013, 0.0699],
        [0.0141, 0.0694],
        [0.016, 0.064],
      ],
      32,
      x,
      y,
    )
    b.silver.lathe(
      [
        [0.007, 0.076],
        [0.009, 0.0742],
        [0.0108, 0.0725],
        [0.0108, 0.067],
      ],
      6,
      x,
      y,
      angle,
    )
    b.silver.disc(x, y, 0.076, 0.007, 6)
    b.hub.disc(x, y, 0.07615, 0.0037, 8)
  }
  for (let i = 0; i < 8; i++) {
    b.rims.spoke(
      PI / 8 + (i * PI) / 4,
      [
        [0.036, 0.009, 0.067, 0.041],
        [0.044, 0.013, 0.0685, 0.039],
        [0.056, 0.016, 0.07, 0.035],
        [0.072, 0.018, 0.071, 0.03],
        [0.096, 0.0195, 0.07, 0.029],
        [0.133, 0.0198, 0.066, 0.028],
        [0.154, 0.0197, 0.061, 0.024],
        [0.164, 0.02, 0.056, 0.024],
        [0.173, 0.022, 0.049, 0.025],
        [0.175, 0.021, 0.048, 0.027],
      ],
      0,
    )
  }
  valve(b, 0.173, -PI / 4, 0.055)
}

// The NA6 has ventilated 235 mm front discs and solid 231 mm rear discs.
function brakes(moving: Batches, fixed: Batches, rear: boolean) {
  const r = rear ? 0.1155 : 0.1175
  const z = -0.004
  const depth = rear ? 0.009 : 0.018
  const profile: Profile = [
    [0.056, z - 0.009],
    [0.058, z - 0.001],
    [0.061, z],
    [r - 0.001, z],
    [r, z - 0.001],
  ]
  if (!rear) {
    profile.push([r, z - 0.005], [r - 0.012, z - 0.005], [r - 0.012, z - 0.013], [r, z - 0.013])
    for (let i = 0; i < 36; i++)
      moving.hub.lathe(
        [
          [r - 0.012, z - 0.005],
          [r - 0.0007, z - 0.005],
          [r - 0.0007, z - 0.013],
          [r - 0.012, z - 0.013],
        ],
        1,
        0,
        0,
        (i * TAU) / 36,
        0.058,
      )
  }
  moving.rotor.lathe(
    [...profile, [r, z - depth + 0.001], [r - 0.001, z - depth], [0.056, z - depth]],
    80,
  )
  moving.hub.lathe(
    [
      [0.01, 0.043],
      [0.049, 0.043],
      [0.057, 0.04],
      [0.058, 0.018],
      [0.062, 0.004],
      [0.066, 0.002],
      [0.068, z - 0.003],
    ],
    64,
  )
  for (let i = 0; i < 3; i++) {
    const rad = r - 0.005 - 0.013 * i
    moving.hub.lathe(
      [
        [rad, z + 0.00011],
        [rad + 0.00045, z + 0.00011],
      ],
      72,
    )
  }
  // Cast sliding caliper and its carrier tabs remain attached to the knuckle.
  const c = fixed.calipers
  const yMax = rear ? 0.056 : 0.063
  const path: Section[] = []
  for (const k of [-1, -0.91, -0.73, -0.47, -0.2, 0.2, 0.47, 0.73, 0.91, 1]) {
    const y = k * yMax
    const x = Math.sqrt((r - 0.01) ** 2 - y * y)
    const taper = Math.abs(k) ** 5
    path.push([y, -x, 0.023 - 0.015 * taper, 0.017 - 0.01 * taper, 0.061])
  }
  c.blade(PI / 2, path, 0.004)
  c.blade(
    PI / 2,
    [
      [-0.036, -0.102, 0.009, 0.018, 0.009],
      [-0.031, -0.102, 0.016, 0.021, 0.009],
      [0.031, -0.102, 0.016, 0.021, 0.009],
      [0.036, -0.102, 0.009, 0.018, 0.009],
    ],
    0.002,
  )
  for (const s of [-1, 1]) {
    const x = r - 0.022
    fixed.dark.disc(x, s * 0.043, 0.018, 0.0065)
    fixed.silver.disc(x, s * 0.043, 0.0182, 0.0045, 6)
  }
  c.lathe(
    [
      [0.019, -0.042],
      [0.023, -0.044],
      [0.023, -0.049],
      [0.019, -0.052],
    ],
    20,
    r - 0.014,
    0,
  )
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
  // A 195/50 R15 tyre preserves the nominal rolling radius of the 185/60 R14.
  const stock = batches(),
    circuit = batches()
  const radius = 0.289
  addTire(stock, radius - 0.00025, 0.0925, 0.188, '185/60R14', false)
  addTire(circuit, radius - 0.00025, 0.0975, 0.201, '195/50R15', true)
  daisy(stock, 0.188)
  eightSpoke(circuit, 0.201)
  const originals = parts(stock, stockFinish)
  const racing = parts(circuit, circuitFinish)
  for (const rear of [false, true]) {
    const x = rear ? 1.133 : -1.133
    const z = rear ? 0.714 : 0.705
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
        pivot.add(mesh)
      }
      if (!rear) front.push(pivot)
      spin.push(rotating)
    }
  }
  function steer(value: number) {
    const angle = THREE.MathUtils.clamp(value, -1, 1) * 0.23
    const curvature = Math.tan(angle) / 2.266
    for (const hub of front)
      hub.rotation.y = Math.atan2(2.266 * curvature, 1 - hub.position.z * curvature)
  }
  function setSport(on: boolean) {
    stockSet.forEach((group) => (group.visible = !on))
    circuitSet.forEach((group) => (group.visible = on))
  }
  setSport(false)
  return { front, spin, rims: stockFinish.rims, calipers: stockFinish.calipers, steer, setSport }
}
