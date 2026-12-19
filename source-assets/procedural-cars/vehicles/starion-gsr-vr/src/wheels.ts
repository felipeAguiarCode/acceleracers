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
      ? material('BBS • gold lattice', 0xe2a34f, 0.62, 0.306)
      : material('Starion • machined star', 0xe3e3e5, 0.641, 0.264),
    calipers: material('Starion • brake calipers', 0x48484b, 0.31, 0.261),
    enamel: material('Mitsubishi • three diamonds', 0xf22a17, 0.11, 0.305),
    tire: material('Rubber', 0x18181a, 0.024, 0.655),
    molded: material('Raised tyre markings', 0x2f3033, 0.04, 0.58),
    dark: material('Recesses', 0x08090b, 0.06, 0.8),
    hub: material('Steel flange', 0x313438, 0.52, 0.39),
    rotor: material('Vented rotor', 0x49494b, 0.51, 0.386),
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
    b.tire.lathe(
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
  emboss('YOKOHAMA', 1.45, 1.175)
  emboss('ADVAN', 1.45 + PI, 1.168)
  emboss(size, -0.23, 0.656)
  emboss('A 008', PI - 0.2, 0.67)
}

function diamonds(b: Batch, x: number, y: number, scale: number, z: number, angle = 0) {
  for (let i = 0; i < 3; i++) {
    const a = angle + (TAU * i) / 3
    b.plate(
      [
        [0, 0],
        [0.5, Math.sqrt(0.75)],
        [0, Math.sqrt(3)],
        [-0.5, Math.sqrt(0.75)],
      ].map(([u, v]) => {
        const h = v + 0.042
        return new THREE.Vector2(
          x + scale * (u * cos(a) - h * sin(a)),
          y + scale * (h * cos(a) + u * sin(a)),
        )
      }),
      z,
    )
  }
}
const vector = (x: number, y: number) => new THREE.Vector2(x, y)
const rim = (r: number, n: number, x = 0, y = 0) =>
  Array.from({ length: n }, (_, i) => vector(x + r * cos((TAU * i) / n), y + r * sin((TAU * i) / n)))
const rotate = (a: number, r: number, t: number) =>
  vector(r * cos(a) - t * sin(a), r * sin(a) + t * cos(a))

function lug(b: Batches, angle: number, z: number) {
  const x = 0.05715 * cos(angle),
    y = 0.05715 * sin(angle)
  b.hub.lathe(
    [
      [0.0115, z - 0.013],
      [0.0122, z - 0.008],
      [0.0126, z - 0.001],
      [0.0143, z + 0.0002],
    ],
    16,
    x,
    y,
  )
  b.dark.disc(x, y, z - 0.0127, 0.0122, 16)
  b.silver.lathe(
    [
      [0.00001, z + 0.002],
      [0.0089, z + 0.002],
      [0.0105, z + 0.0007],
      [0.0105, z - 0.009],
    ],
    6,
    x,
    y,
    angle,
  )
  b.rotor.disc(x, y, z + 0.0021, 0.0056, 12)
  return rim(0.0143, 16, x, y)
}
function addCap(b: Batches, z: number, sport: boolean) {
  b.hub.lathe(
    [
      [0.0001, z],
      [0.0345, z],
      [0.0351, z - 0.006],
    ],
    40,
  )
  b.silver.lathe(
    [
      [0.027, z + 0.003],
      [0.028, z + 0.004],
      [0.03, z + 0.0035],
      [0.0315, z + 0.002],
      [0.032, z - 0.001],
    ],
    40,
  )
  b.dark.disc(0, 0, z + 0.003, 0.0274, 40)
  if (sport) {
    stamp(b.rims, 'BBS', (x, y) => vector(0.00338 * x, 0.00281 * y), z + 0.0034)
  } else {
    diamonds(b.enamel, 0, -0.0047, 0.0134, z + 0.0034)
  }
}
const dishPlane = (half: number, rear: boolean) => half - (rear ? 0.052 : 0.031)

// The inset dark channels and the five open windows belong to the same casting.
// Each aperture is slightly narrower in the rear face of the cast web.
function starFace(b: Batches, face: number, angle: number) {
  const dark = face - 0.0065,
    back = face - 0.024
  const recess: THREE.Vector2[] = []
  const windows: THREE.Vector2[][] = []
  const sockets: THREE.Vector2[][] = []
  for (let k = 0; k < 5; k++) {
    const a = angle + (TAU * k) / 5
    const offset = a + PI / 5
    sockets.push(lug(b, a, dark))
    for (const [r, t] of [
      [0.071, -0.0158],
      [0.074, -0.013],
      [0.157, -0.013],
      [0.16, -0.011],
      [0.16, 0.011],
      [0.157, 0.013],
      [0.074, 0.013],
      [0.071, 0.0158],
      [0.055, 0.035],
    ])
      recess.push(rotate(a, r, t))
    const hole = (inset: number) => {
      const r0 = 0.091 + inset,
        r1 = 0.163 - inset
      const curve: THREE.Vector2[] = []
      curve.push(rotate(offset, r0, -0.014 + inset), rotate(offset, r0 + 0.001, -0.018 + inset))
      for (const [r, t] of [
        [0.148 - inset, -0.047 + inset],
        [0.151 - inset, -0.047 + inset],
        [0.155 - inset, -0.045 + inset],
      ])
        curve.push(rotate(offset, r, t))
      const theta = 0.269 - inset / 0.154
      for (let j = 0; j <= 12; j++) curve.push(rotate(offset + theta * (j / 6 - 1), r1, 0))
      for (const [r, t] of [
        [0.155 - inset, 0.045 - inset],
        [0.151 - inset, 0.047 - inset],
        [0.148 - inset, 0.047 - inset],
      ])
        curve.push(rotate(offset, r, t))
      curve.push(rotate(offset, r0 + 0.001, 0.018 - inset), rotate(offset, r0, 0.014 - inset))
      return curve
    }
    const mouth = hole(0)
    windows.push(mouth)
    b.rims.wall(hole(0.003), face - 0.0027, mouth, face)
    b.hub.wall(hole(0.009), back, hole(0.003), face - 0.0027)
  }
  b.rims.plate(rim(0.176, 100), face, [recess, ...windows])
  b.hub.wall(recess, dark, recess, face)
  b.hub.plate(recess, dark, [...sockets, rim(0.031, 40)])
  addCap(b, dark + 0.002, false)
  b.rims.backplate(rim(0.176, 100), back, windows)
}
function raceFace(b: Batches, face: number, angle: number) {
  const holes: THREE.Vector2[][] = [rim(0.032, 40)]
  for (let i = 0; i < 5; i++) holes.push(lug(b, angle + (i * TAU) / 5, face + 0.006))
  b.rims.plate(rim(0.077, 70), face + 0.006, holes)
  b.rims.lathe([
    [0.073, face + 0.004],
    [0.077, face + 0.006],
    [0.079, face + 0.004],
    [0.079, face - 0.015],
    [0.067, face - 0.026],
  ])
  addCap(b, face + 0.006, true)
  // Two opposed sets of fine branched spokes create open diamonds.
  for (let i = 0; i < 20; i++) {
    for (const dir of [-1, 1]) {
      const a = angle + ((i + 0.5) * TAU) / 20
      const pts: Section[] = []
      for (const [t, w, h] of [
        [0, 0.005, 0],
        [0.127, 0.0036, -0.004],
        [0.27, 0.0037, -0.005],
        [0.43, 0.0039, -0.004],
        [0.65, 0.004, 0.001],
        [0.84, 0.0045, 0.004],
        [0.971, 0.0057, 0.004],
        [1, 0.006, 0.003],
      ]) {
        const r = 0.072 + t * 0.088
        pts.push([r, dir * (t * 0.077 + 0.0012), w, face + h + 0.00042 * dir, 0.013])
      }
      b.rims.blade(a, pts, 0.00155)
    }
  }
  b.rims.lathe([
    [0.165, face - 0.017],
    [0.165, face + 0.002],
    [0.167, face + 0.005],
    [0.182, face + 0.006],
    [0.185, face + 0.004],
    [0.186, face - 0.008],
  ])
  for (let i = 0; i < 30; i++) {
    const a = (i * TAU) / 30
    const x = 0.176 * cos(a),
      y = 0.176 * sin(a)
    b.hub.disc(x, y, face + 0.0065, 0.0049, 10)
    b.silver.lathe(
      [
        [0.0001, face + 0.008],
        [0.0033, face + 0.008],
        [0.0041, face + 0.007],
        [0.0042, face + 0.005],
      ],
      6,
      x,
      y,
      a,
    )
  }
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

function addAlloy(b: Batches, half: number, lip: number, rear: boolean, sport: boolean) {
  const angle = PI / 2 + (rear ? 0.391 : -0.411)
  const edge = half - 0.007
  const face = dishPlane(half, rear)
  b.hub.lathe([
    [lip, -edge],
    [lip - 0.009, -edge],
    [lip - 0.019, -edge + 0.004],
    [lip - 0.024, -edge + 0.01],
    [lip - 0.024, face - 0.029],
    [lip - 0.016, face],
    [lip, edge - 0.013],
    [lip, -edge],
  ])
  b.silver.lathe(
    [
      [0.17, face - 0.021],
      [0.174, face - 0.003],
      [0.175, face],
      [0.177, face + 0.001],
      [0.18, face + 0.005],
      [0.185, face + 0.009],
      [0.189, edge - 0.012],
      [0.192, edge - 0.007],
      [0.195, edge - 0.006],
      [0.198, edge - 0.004],
      [0.201, edge - 0.003],
      [0.203, edge - 0.001],
      [lip - 0.004, edge],
      [lip - 0.002, edge - 0.0003],
      [lip, edge - 0.001],
      [lip, edge - 0.011],
      [lip - 0.007, edge - 0.019],
    ],
    100,
  )
  for (const r of [0.194, 0.202]) {
    b.rotor.lathe([
      [r, edge - (r < 0.2 ? 0.006 : 0.002)],
      [r + 0.001, edge - (r < 0.2 ? 0.005 : 0.001)],
    ])
  }
  if (sport) raceFace(b, face, angle)
  else starFace(b, face, angle)
  const pos = angle + PI / 5
  const x = 0.19 * cos(pos),
    y = 0.19 * sin(pos)
  b.dark.lathe(
    [
      [0.0029, edge + 0.007],
      [0.0035, edge + 0.006],
      [0.0035, edge],
      [0.005, edge - 0.005],
      [0.0062, edge - 0.022],
    ],
    12,
    x,
    y,
  )
  b.hub.disc(x, y, edge + 0.0071, 0.003, 12)
}

function addBrakes(b: Batches, fixed: Batches, half: number, rear: boolean) {
  const z = dishPlane(half, rear) - 0.063
  const r = rear ? 0.129 : 0.138
  const depth = rear ? 0.019 : 0.022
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
    const rad = 0.095 + i * 0.0075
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
    for (let j = 0; j < 2; j++) {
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
    const y = (rear ? 0.065 : 0.075) * k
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
  diamonds(fixed.enamel, cx, 0, 0.0073, face + 0.0065, PI * 0.5)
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
  const gold = createFinishes(true)
  const front: THREE.Group[] = [],
    spin: THREE.Group[] = []
  const stockSet: THREE.Group[] = [],
    circuitSet: THREE.Group[] = []
  // Both designs share staggered Yokohamas and a five-lug mounting pattern.
  // Tyres and rotors spin with the wheel, calipers stay on the upright.
  for (const rear of [false, true]) {
    const radius = rear ? 0.3157 : 0.31595
    const half = rear ? 0.1125 : 0.1025
    const lip = 0.212
    const x = rear ? 1.2175 : -1.2175
    const z = rear ? 0.7125 : 0.7325
    const moving = batches(),
      fixed = batches()
    const stock = batches(),
      circuit = batches()
    addTire(moving, radius - 0.00025, half - 0.00025, lip, rear ? '225/50R16' : '205/55R16')
    addAlloy(stock, half, lip, rear, false)
    addAlloy(circuit, half, lip, rear, true)
    addBrakes(moving, fixed, half, rear)
    // Duplicate only the inscription batch so a change of livery can
    // switch between embossed road markings and white competition lettering.
    const letters = moving.molded
    moving.molded = new Batch()
    stock.molded = letters
    circuit.molded = letters
    gold.molded.name = 'Advan • race markings'
    gold.molded.color.setHex(0xeae8da)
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
    const curvature = Math.tan(angle) / 2.435
    for (const hub of front)
      hub.rotation.y = Math.atan2(2.435 * curvature, 1 - hub.position.z * curvature)
  }

  function setSport(on: boolean) {
    stockSet.forEach((group) => (group.visible = !on))
    circuitSet.forEach((group) => (group.visible = on))
  }

  setSport(false)
  return { front, spin, rims: finishes.rims, calipers: finishes.calipers, steer, setSport }
}
