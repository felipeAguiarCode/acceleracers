import * as THREE from 'three'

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
      ? material('Ford GT • graphite six-spoke', 0x58595d, 0.65, 0.312)
      : material('Ford GT • BBS forged silver', 0xd9d9d9, 0.635, 0.258),
    calipers: material('Brembo • Rosso', 0xdb1310, 0.31, 0.261),
    enamel: material('GT • white enamel', 0xf9faf6, 0.11, 0.305),
    tire: material('Rubber', 0x18181a, 0.024, 0.655),
    molded: material('Raised tyre markings', 0x2f3033, 0.04, 0.58),
    dark: material('Recesses', 0x08090b, 0.06, 0.8),
    hub: material('Steel flange', 0x313438, 0.52, 0.39),
    rotor: material('Vented rotor', 0x8c8b88, 0.51, 0.386),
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
    [lip + 0.017, half - 0.01],
    [lip + 0.023, half - 0.006],
    [lip + 0.024, half - 0.003],
    [radius - 0.068, half - 0.0015],
    [radius - 0.064, half - 0.0006],
    [radius - 0.06, half],
    [radius - 0.051, half],
    [radius - 0.042, half - 0.00115],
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
    [radius - 0.038, half - 0.00212],
    [lip + 0.021, half - 0.007],
    [lip + 0.024, half - 0.003],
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
        [lip + 0.019, half - 0.0082],
        [lip + 0.024, half - 0.0029],
        [radius - 0.068, half - 0.0013],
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

  // Molded sidewall lettering uses a radial transform. Size, maker and
  // product series all survive material-only GLB export.
  const emboss = (text: string, center: number, scale = 1) => {
    const ring = radius - 0.055
    stamp(
      b.molded,
      text,
      (x, y) => {
        const r = ring + y * 0.0037 * scale
        const a = center - (x * 0.00355 * scale) / ring
        return new THREE.Vector2(r * cos(a), r * sin(a))
      },
      half + 0.00048,
    )
  }
  emboss('GOODYEAR', 1.45, 1.097)
  emboss('EAGLE F1', 1.45 + PI, 1.057)
  emboss(size, -0.23, 0.656)
  emboss('SUPERCAR', PI - 0.2, 0.67)
}

function gtMark(b: Batch, x: number, y: number, scale: number, z: number, angle = 0) {
  // Block GT emblem with a square open counter, as on the alloy centre caps.
  const plate = (outline: number[]) => {
    const points: THREE.Vector2[] = []
    for (let i = 0; i < outline.length; i += 2) {
      const u = (outline[i] - 14.5) * scale,
        v = (outline[i + 1] - 4.5) * scale
      points.push(
        new THREE.Vector2(x + u * cos(angle) - v * sin(angle), y + u * sin(angle) + v * cos(angle)),
      )
    }
    b.plate(points, z)
  }
  plate([
    14, 9, 1.2, 9, 0, 7.8, 0, 1.2, 1.2, 0, 14, 0, 14, 5.4, 7.2, 5.4, 7.2, 3.65, 11, 3.65, 11, 2, 3, 2,
    3, 6.8, 14, 6.8,
  ])
  plate([15, 9, 29, 9, 29, 6.75, 23.6, 6.75, 23.6, 0, 20.4, 0, 20.4, 6.75, 15, 6.75])
}

function addCenterCap(b: Batches, z: number) {
  b.dark.disc(0, 0, z + 0.00005, 0.0298, 40)
  b.rims.disc(0, 0, z + 0.0005, 0.0269, 40)
  b.silver.lathe(
    [
      [0.0267, z + 0.00045],
      [0.0275, z + 0.001],
      [0.0284, z + 0.00085],
      [0.0287, z - 0.0003],
    ],
    40,
  )
  gtMark(b.dark, 0, -0.00215, 0.00146, z + 0.00124)
  stamp(b.dark, 'FORD', (x, y) => new THREE.Vector2(0.00154 * x, 0.00945 + 0.00091 * y), z + 0.00135)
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
  addCenterCap(b, z)
}

const dishPlane = (half: number, rear: boolean) => half - (rear ? 0.05 : 0.029)

function addSpokes(
  b: Batches,
  angle: number,
  face: number,
  edge: number,
  lip: number,
  sport: boolean,
) {
  const outer = lip - 0.015
  // Forged pairs have a narrow root on either side of each web. Their
  // transverse bow carries the shoulder up out of the recessed rear hub.
  if (!sport) {
    const end = Math.sqrt(outer * outer - (outer * 0.38) ** 2)
    for (let i = 0; i < 5; i++) {
      const a = angle + ((i + 0.5) * TAU) / 5
      for (const side of [-1, 1]) {
        const points: Section[] = []
        const rise = edge - face
        for (const [t, off, w, h, depth] of [
          [0, 0.01, 0.0125, -0.004, 0.026],
          [0.026, 0.0118, 0.0141, -0.0015, 0.028],
          [0.063, 0.0144, 0.015, 0.0002, 0.03],
          [0.112, 0.017, 0.0146, 0.001, 0.033],
          [0.19, 0.0213, 0.01375, 0.002, 0.032],
          [0.35, 0.031, 0.01285, 0.004, 0.029],
          [0.56, 0.0465, 0.01256, 0.005, 0.025],
          [0.735, 0.0585, 0.0126, 0.0044, 0.024],
          [0.875, 0.067, 0.0131, 0.0014, 0.023],
          [0.94, 0.071, 0.0145, -0.001, 0.023],
          [0.975, 0.073, 0.016, -0.002, 0.026],
          [1, 0.074, 0.018, -0.003, 0.028],
          [1.032, 0.075, 0.021, -0.006, 0.031],
        ]) {
          const r = 0.071 + (end - 0.071) * t
          const offset = side * (off + (0.38 * outer - 0.074) * t)
          const z = face + rise * Math.sin(Math.min(1, t * 1.063) * PI * 0.5) + h
          points.push([r, offset, w, z, depth])
        }
        b.rims.blade(a, points, 0.0034)
      }
    }
  } else {
    for (let i = 0; i < 6; i++) {
      const a = angle + (TAU * i) / 6
      const path: Section[] = []
      for (const [t, w, h] of [
        [0, 0.028, -0.003],
        [0.05, 0.032, 0.0006],
        [0.13, 0.03, 0.001],
        [0.27, 0.026, 0.002],
        [0.58, 0.0238, 0.004],
        [0.8, 0.023, 0.003],
        [0.935, 0.024, 0.001],
        [0.976, 0.027, -0.002],
        [1.015, 0.032, -0.005],
      ]) {
        path.push([
          0.073 + (outer - 0.073) * t,
          0,
          w,
          face + (edge - face) * Math.sin((t * PI) / 2) + h,
          0.035 - 0.009 * t,
        ])
      }
      b.rims.blade(a, path, 0.004)
    }
  }
}

// Stencil outlines are part of the geometry, including in an offline GLB.
function stamp(b: Batch, text: string, toPoint: (x: number, y: number) => THREE.Vector2, z: number) {
  const glyphs: Record<string, number[][]> = {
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

function addAlloy(b: Batches, half: number, lip: number, rear: boolean, sport: boolean) {
  const face = dishPlane(half, rear)
  const angle = PI / 2 + (sport ? (rear ? 0.118 : -0.057) : rear ? 0.293 : -0.303)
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
    [lip - 0.025, face - 0.028],
    [lip - 0.023, edge - 0.015],
    [lip - 0.022, edge - 0.008],
    [lip - 0.02, edge - 0.004],
    [lip - 0.017, edge - 0.002],
    [lip - 0.012, edge - 0.001],
    [lip - 0.009, edge - 0.0004],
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
  addSpokes(b, angle, face, edge, lip, sport)
  const valve = angle + (sport ? PI / 6 : 0)
  const base = edge - 0.0035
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
  const z = dishPlane(half, rear) - 0.075
  const r = rear ? 0.1675 : 0.1775
  const depth = rear ? 0.028 : 0.032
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
  // Staggered rows of cross-drilling follow the swept braking surface.
  for (let i = 0; i < 26; i++) {
    const a = (TAU * i) / 26
    for (let j = 0; j < 4; j++) {
      const theta = a + 0.041 * j
      const rr = r - 0.0118 - j * 0.017
      b.dark.disc(rr * cos(theta), rr * sin(theta), z + 0.00032, 0.00275, 8)
    }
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
    const y = (rear ? 0.083 : 0.099) * k
    path.push([y, -Math.sqrt((r - 0.014) ** 2 - y * y), w * 1.23, face - d, 0.075])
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
  gtMark(fixed.enamel, cx, 0, 0.00213, face + 0.0065, PI * 0.5)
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
    fixed.silver.disc(r - 0.022, 0.055 * side, face + 0.0064, 0.0035, 6)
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
  const graphite = createFinishes(true)
  const front: THREE.Group[] = [],
    spin: THREE.Group[] = []
  const stockSet: THREE.Group[] = [],
    circuitSet: THREE.Group[] = []
  // Both designs share staggered Goodyears and a five-lug mounting pattern.
  // Tyres and rotors spin with the wheel, calipers stay on the upright.
  for (const rear of [false, true]) {
    const radius = rear ? 0.363 : 0.329
    const half = rear ? 0.1575 : 0.1175
    const lip = rear ? 0.2501 : 0.2376
    const x = rear ? 1.355 : -1.355
    const z = rear ? 0.809 : 0.8
    const moving = batches(),
      fixed = batches()
    const stock = batches(),
      circuit = batches()
    addTire(moving, radius - 0.00025, half - 0.00025, lip, rear ? '315/40ZR19' : '235/45ZR18')
    addAlloy(stock, half, lip, rear, false)
    addAlloy(circuit, half, lip, rear, true)
    addBrakes(moving, fixed, half, rear)
    const rotatingParts = parts(moving, finishes)
    const stationaryParts = parts(fixed, finishes)
    const alloys = parts(stock, finishes)
    const racing = parts(circuit, graphite)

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
        graphiteWheel = new THREE.Group()
      oem.name = 'OEM_' + name
      graphiteWheel.name = 'Graphite_' + name
      stockSet.push(oem)
      circuitSet.push(graphiteWheel)
      fit(rotating, rotatingParts)
      fit(oem, alloys)
      fit(graphiteWheel, racing)
      rotating.add(oem, graphiteWheel)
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
    const curvature = Math.tan(angle) / 2.71
    for (const hub of front)
      hub.rotation.y = Math.atan2(2.71 * curvature, 1 - hub.position.z * curvature)
  }

  function setSport(on: boolean) {
    stockSet.forEach((group) => (group.visible = !on))
    circuitSet.forEach((group) => (group.visible = on))
  }

  setSport(false)
  return { front, spin, rims: finishes.rims, calipers: finishes.calipers, steer, setSport }
}
