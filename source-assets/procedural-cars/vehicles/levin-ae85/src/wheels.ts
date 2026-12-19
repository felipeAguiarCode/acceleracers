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

  private readonly blends: [idx: number, nx: number, ny: number, nz: number, weight: number][] = []

  // Oval cast spokes swell towards the barrel and blend into the hub.
  spoke(angle: number, sections: Section[]) {
    const c = cos(angle),
      s = sin(angle),
      n = 24
    const first = this.vertices.length / 3
    sections.forEach(([r, offset, half, top, thick], i) => {
      for (let k = 0; k < n; k++) {
        const t = (k * TAU) / n
        const u = offset + half * sin(t)
        const z = top - thick * 0.5 * (1 - cos(t))
        const index = this.point(c * r - s * u, s * r + c * u, z)
        // Ease the highlights into the face of the casting over a 5 mm fillet.
        const rho = Math.hypot(r, u)
        const root =
          THREE.MathUtils.smoothstep(z, 0.03, 0.036) *
          (1 - THREE.MathUtils.smoothstep(z, 0.041, 0.047)) *
          (1 - THREE.MathUtils.smoothstep(rho, 0.079, 0.089))
        if (root > 0) this.blends.push([index, 0, 0, 1, root])
        const toe = THREE.MathUtils.smoothstep(rho, 0.152, 0.159)
        if (toe > 0) {
          const nz = THREE.MathUtils.smoothstep(z, 0.052, 0.061)
          const nr = -Math.sqrt(1 - nz * nz) / rho
          this.blends.push([index, (c * r - s * u) * nr, (s * r + c * u) * nr, nz, toe])
        }
      }
      if (i) this.stitch(first + (i - 1) * n, n)
    })
    const end = first + (sections.length - 1) * n
    for (let k = 1; k < n - 1; k++) {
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

  // The four wide bridges on the SR wheel cover have a slight compound
  // curvature. The section follows a radius and turns down at either edge.
  bridge(direction: number, rows: [number, number, number][]) {
    const section = [
      [-1, -0.0046],
      [-1, -0.0025],
      [-0.991, -0.0012],
      [-0.974, -0.00048],
      [-0.951, 0],
      [-0.89, 0.00038],
      [-0.65, 0.0009],
      [-0.35, 0.00125],
      [0, 0.00136],
      [0.35, 0.00125],
      [0.65, 0.0009],
      [0.89, 0.00038],
      [0.951, 0],
      [0.974, -0.00048],
      [0.991, -0.0012],
      [1, -0.0025],
      [1, -0.0046],
      [0.98, -0.0051],
      [0.89, -0.0051],
      [0, -0.004],
      [-0.89, -0.0051],
      [-0.98, -0.0051],
    ]
    const n = section.length
    for (let i = 0; i < rows.length; i++) {
      const [r, halfAngle, z] = rows[i]
      for (const [a, dz] of section) {
        const theta = direction + a * halfAngle
        this.point(r * cos(theta), r * sin(theta), z + dz)
      }
      if (i > 0) this.stitch(this.vertices.length / 3 - 2 * n, n)
    }
  }
  // Roll the sheared edge of a non-circular opening into the steel disk.
  fold(outlines: [THREE.Vector2[], number][]) {
    for (let i = 0; i < outlines.length; i++) {
      const [line, z] = outlines[i]
      for (const p of line) this.point(p.x, p.y, z)
      if (i > 0) this.stitch(this.vertices.length / 3 - line.length * 2, line.length)
    }
  }

  geometry() {
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.vertices, 3))
    geometry.setIndex(this.triangles)
    geometry.computeVertexNormals()
    const normal = geometry.getAttribute('normal')
    const v = new THREE.Vector3(),
      target = new THREE.Vector3()
    for (const [idx, x, y, z, w] of this.blends) {
      v.fromBufferAttribute(normal, idx)
        .lerp(target.set(x, y, z), w)
        .normalize()
      normal.setXYZ(idx, v.x, v.y, v.z)
    }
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
      ? material('Sport • satin graphite', 0x666561, 0.56, 0.372)
      : material('SR • silver wheel cover', 0xc8cbcd, 0.555, 0.365),
    drum: material('Rear brake drums', 0x505057, 0.58, 0.502),
    edge: material('Turned rim edge', 0xdededd, 0.75, 0.256),
    enamel: material('Red enamel', 0xb5120d, 0.2, 0.234),
    calipers: material('SR • sliding calipers', 0x505156, 0.53, 0.443),
    tire: material('Rubber', 0x1c1c1e, 0.018, 0.71),
    molded: material('Raised tyre markings', 0x343639, 0.05, 0.52),
    dark: material('Recesses', 0x08090b, 0.06, 0.8),
    hub: material('Pressed steel', sport ? 0x313438 : 0x191c22, sport ? 0.52 : 0.32, 0.428),
    rotor: material('Front brake discs', 0x707073, 0.58, 0.47),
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
    drum: new Batch(),
    hub: new Batch(),
    silver: new Batch(),
    calipers: new Batch(),
  }
}

// The radial shoulder flows into a narrow bead at the polished lip.
function addTire(b: Batches, crown: number, half: number, lip: number, size: string) {
  // The specified envelope includes the very tops of the tread and sidewall lettering.
  const radius = crown - 0.00027
  const shoulder = Math.min(half * 0.375, 0.034)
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
    [radius, half - shoulder],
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
      [radius + 0.00025, half - shoulder, 0.019],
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

  if (lip < 0.19) {
    // Moulding ridges in the taller 155 SR13 sidewall.
    for (const d of [0.035, 0.0375, 0.04, 0.043]) {
      const z = half - 0.006 + (d - 0.026) * 0.143
      b.tire.lathe(
        [
          [lip + d - 0.001, z - 0.00065],
          [lip + d - 0.00025, z + 0.00045],
          [lip + d + 0.00034, z + 0.00048],
          [lip + d + 0.001, z - 0.00025],
        ],
        96,
      )
    }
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
    R: [
      [0, 0, 0, 5, 2.5, 5, 3.2, 4.3, 3.2, 3.1, 2.5, 2.5, 0, 2.5],
      [1.2, 2.5, 3.3, 0],
    ],
    A: [
      [0, 0, 1.3, 5, 2.1, 5, 3.4, 0],
      [0.6, 1.7, 2.8, 1.7],
    ],
    D: [[0, 0, 0, 5, 2.2, 5, 3.1, 4, 3.1, 1, 2.2, 0, 0, 0]],
    '3': [
      [0, 4.5, 0.55, 5, 2.4, 5, 3.2, 4.2, 3.2, 3, 2.6, 2.5, 1.3, 2.5],
      [2.6, 2.5, 3.2, 1.95, 3.2, 0.7, 2.5, 0, 0.55, 0, 0, 0.55],
    ],
    S: [
      [
        3.2, 4.5, 2.6, 5, 0.6, 5, 0, 4.3, 0, 3.1, 0.6, 2.5, 2.6, 2.5, 3.2, 1.9, 3.2, 0.7, 2.6, 0, 0.6, 0,
        0, 0.5,
      ],
    ],
    L: [[0, 5, 0, 0, 3.2, 0]],
    I: [
      [0.3, 5, 2.9, 5],
      [1.6, 5, 1.6, 0],
      [0.3, 0, 2.9, 0],
    ],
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
  emboss(lip < 0.19 ? 'RADIAL' : 'ADVAN', 1.34 + PI)
  emboss(size, -0.18, 0.71)
}

function circle(radius: number, n: number, x = 0, y = 0) {
  return Array.from(
    { length: n },
    (_, i) => new THREE.Vector2(x + radius * cos((TAU * i) / n), y + radius * sin((TAU * i) / n)),
  )
}

// Oval slots punched through the pressed-metal disk behind the trim.
function vent(direction: number, extra: number) {
  const radius = 0.122
  return Array.from({ length: 28 }, (_, i) => {
    const theta = (TAU * i) / 28
    const r = radius + (0.011 + extra) * cos(theta)
    const offset = (0.019 + extra) * sin(theta)
    return new THREE.Vector2(
      r * cos(direction) - offset * sin(direction),
      r * sin(direction) + offset * cos(direction),
    )
  })
}

function steelBarrel(b: Batches, lip: number) {
  b.hub.lathe(
    [
      [lip, -0.062],
      [lip - 0.002, -0.064],
      [lip - 0.007, -0.065],
      [0.159, -0.061],
      [0.154, -0.053],
      [0.151, -0.046],
      [0.145, -0.035],
      [0.144, -0.031],
      [0.144, 0.024],
      [0.145, 0.033],
      [0.149, 0.04],
      [0.153, 0.043],
    ],
    96,
  )
  b.rims.lathe(
    [
      [0.146, 0.035],
      [0.148, 0.039],
      [0.151, 0.042],
      [0.155, 0.044],
      [0.158, 0.045],
      [0.16, 0.046],
      [0.161, 0.048],
      [0.1618, 0.054],
      [0.163, 0.059],
      [0.165, 0.062],
      [0.166, 0.063],
      [0.169, 0.064],
      [0.172, 0.064],
      [0.173, 0.0638],
      [lip, 0.062],
      [lip, 0.06],
      [0.174, 0.058],
      [0.169, 0.055],
      [0.168, 0.048],
      [0.166, 0.046],
      [0.166, -0.052],
      [0.172, -0.056],
      [lip, -0.062],
    ],
    96,
  )
  b.edge.lathe(
    [
      [0.165, 0.0618],
      [0.166, 0.0636],
      [0.167, 0.0641],
      [0.17, 0.0645],
      [0.172, 0.0641],
      [0.1735, 0.0636],
      [0.174, 0.0629],
    ],
    96,
  )
  b.rims.lathe(
    [
      [0.144, 0.032],
      [0.146, 0.041],
      [0.147, 0.043],
      [0.148, 0.044],
      [0.15, 0.0448],
      [0.153, 0.0445],
      [0.156, 0.044],
      [0.157, 0.043],
    ],
    96,
  )
  b.hub.lathe([
    [0.031, 0.031],
    [0.035, 0.033],
    [0.066, 0.033],
    [0.07, 0.035],
    [0.075, 0.041],
    [0.08, 0.046],
    [0.084, 0.048],
    [0.09, 0.048],
    [0.095, 0.046],
    [0.099, 0.043],
    [0.105, 0.039],
  ])
  const slots: THREE.Vector2[][] = [circle(0.105, 80)]
  for (let i = 0; i < 12; i++) {
    const angle = (TAU * i) / 12
    const hole = vent(angle, 0.003)
    slots.push(hole)
    b.hub.fold([
      [vent(angle, 0), 0.031],
      [vent(angle, 0), 0.036],
      [vent(angle, 0.0006), 0.0376],
      [vent(angle, 0.0016), 0.03865],
      [hole, 0.039],
    ])
  }
  b.hub.plate(circle(0.139, 96), 0.039, slots)
  b.hub.lathe(
    [
      [0.139, 0.039],
      [0.141, 0.0375],
      [0.143, 0.034],
      [0.144, 0.027],
    ],
    96,
  )
  // Snap-in rubber stem on the outer bead seat.
  const x = 0.155 * cos(-PI / 4),
    y = 0.155 * sin(-PI / 4)
  b.dark.lathe(
    [
      [0.0036, 0.051],
      [0.005, 0.05],
      [0.006, 0.047],
      [0.006, 0.042],
    ],
    20,
    x,
    y,
  )
  b.hub.lathe(
    [
      [0.0027, 0.065],
      [0.0035, 0.062],
      [0.0036, 0.05],
    ],
    16,
    x,
    y,
  )
  b.dark.lathe(
    [
      [0.003, 0.072],
      [0.004, 0.071],
      [0.004, 0.063],
      [0.003, 0.062],
    ],
    12,
    x,
    y,
  )
  b.dark.disc(x, y, 0.072, 0.003, 12)
}

// Four dark shouldered nuts on a 114.3 mm pitch circle. The painted trim
// curves inward to form a pair of concentric chamfers around each socket.
function capSockets(b: Batches, face: number) {
  const holes: THREE.Vector2[][] = []
  for (let i = 0; i < 4; i++) {
    const a = PI / 4 + (TAU * i) / 4
    const x = 0.05715 * cos(a),
      y = 0.05715 * sin(a)
    holes.push(circle(0.0215, 36, x, y))
    b.rims.lathe(
      [
        [0.016, 0.049],
        [0.016, 0.064],
        [0.0165, 0.068],
        [0.0175, 0.071],
        [0.018, 0.073],
        [0.019, 0.075],
        [0.0205, face - 0.0002],
        [0.0215, face],
      ],
      36,
      x,
      y,
    )
    b.dark.lathe(
      [
        [0.007, 0.044],
        [0.016, 0.044],
        [0.0163, 0.051],
      ],
      24,
      x,
      y,
    )
    b.edge.lathe(
      [
        [0.008, 0.052],
        [0.011, 0.05],
        [0.011, 0.043],
      ],
      24,
      x,
      y,
    )
    b.hub.lathe(
      [
        [0.005, 0.0615],
        [0.009, 0.0615],
        [0.0109, 0.06],
        [0.011, 0.052],
        [0.01, 0.049],
      ],
      6,
      x,
      y,
    )
    b.edge.lathe(
      [
        [0.004, 0.0612],
        [0.005, 0.0618],
        [0.0055, 0.0613],
      ],
      16,
      x,
      y,
    )
    b.hub.disc(x, y, 0.0614, 0.004, 16)
  }
  b.rims.plate(circle(0.082, 96), face, holes)
}

// Period wordmark on the centre, modelled as recessed dark strokes rather
// than a bitmap. The short crossbar on each T projects over the stem.
function capScript(b: Batches, z: number) {
  const glyphs: Record<string, number[][]> = {
    T: [
      [0.1, 4.5, 3.7, 4.5],
      [1.9, 4.5, 1.9, 0],
    ],
    O: [[0.7, 0, 0.1, 0.8, 0.1, 3.7, 0.7, 4.5, 3.1, 4.5, 3.7, 3.7, 3.7, 0.8, 3.1, 0, 0.7, 0]],
    Y: [
      [0, 4.5, 1.9, 2.2, 3.8, 4.5],
      [1.9, 2.4, 1.9, 0],
    ],
    A: [
      [0, 0, 1.5, 4.5, 2.3, 4.5, 3.8, 0],
      [0.6, 1.45, 3.2, 1.45],
    ],
  }
  for (const [i, glyph] of Array.from('TOYOTA').entries()) {
    const x = (n: number) => 0.00194 * (i * 5.25 - 15 + n)
    const y = (n: number) => 0.00182 * (n - 2.25)
    for (const path of glyphs[glyph]) {
      for (let j = 2; j < path.length; j += 2)
        b.dark.letterStroke(x(path[j - 2]), y(path[j - 1]), x(path[j]), y(path[j + 1]), 0.001, z)
    }
  }
}

function silverCover(b: Batches) {
  const face = 0.076
  capSockets(b, face)
  capScript(b, face + 0.00044)
  b.rims.lathe(
    [
      [0.082, face],
      [0.086, 0.0759],
      [0.089, 0.0756],
      [0.091, 0.0748],
      [0.0925, 0.0735],
      [0.093, 0.072],
      [0.094, 0.071],
      [0.095, 0.0706],
      [0.096, 0.0706],
      [0.097, 0.0709],
      [0.098, 0.0713],
      [0.099, 0.0711],
      [0.1, 0.07],
      [0.101, 0.068],
      [0.101, 0.059],
      [0.099, 0.055],
      [0.095, 0.053],
      [0.084, 0.05],
      [0.079, 0.045],
    ],
    96,
  )
  b.edge.lathe(
    [
      [0.094, 0.0711],
      [0.095, 0.07085],
      [0.096, 0.07085],
      [0.097, 0.0711],
    ],
    96,
  )
  for (let i = 0; i < 4; i++)
    b.rims.bridge((i * PI) / 2, [
      [0.097, 0.361, 0.067],
      [0.1, 0.348, 0.068],
      [0.102, 0.337, 0.068],
      [0.104, 0.329, 0.0676],
      [0.109, 0.321, 0.0668],
      [0.115, 0.31, 0.065],
      [0.123, 0.298, 0.062],
      [0.13, 0.292, 0.0575],
      [0.135, 0.286, 0.053],
      [0.14, 0.284, 0.048],
      [0.144, 0.286, 0.043],
      [0.146, 0.29, 0.039],
      [0.147, 0.293, 0.034],
      [0.148, 0.295, 0.03],
    ])
}

function rearDrum(b: Batches, fixed: Batches) {
  // Cast-iron bell and the rolled backing plate stay separate so the drum
  // can rotate with the wheel while the axle and housing remain stationary.
  b.drum.lathe(
    [
      [0.031, 0.029],
      [0.068, 0.029],
      [0.071, 0.027],
      [0.073, 0.022],
      [0.075, 0.015],
      [0.079, 0.011],
      [0.086, 0.01],
      [0.101, 0.009],
      [0.108, 0.007],
      [0.112, 0.004],
      [0.113, 0.001],
      [0.113, -0.034],
      [0.114, -0.037],
      [0.117, -0.039],
      [0.117, -0.044],
      [0.115, -0.046],
      [0.101, -0.046],
      [0.1, -0.043],
      [0.1, 0.002],
      [0.077, 0.003],
      [0.068, 0.022],
      [0.031, 0.022],
    ],
    88,
  )
  for (const r of [0.084, 0.089, 0.094, 0.099])
    b.drum.lathe(
      [
        [r - 0.001, 0.009],
        [r, 0.011],
        [r + 0.001, 0.011],
        [r + 0.002, 0.009],
      ],
      76,
    )
  fixed.hub.lathe(
    [
      [0.034, -0.042],
      [0.091, -0.042],
      [0.1, -0.045],
      [0.109, -0.046],
      [0.116, -0.047],
      [0.114, -0.05],
      [0.095, -0.053],
      [0.041, -0.053],
      [0.039, -0.055],
      [0.034, -0.063],
      [0.032, -0.088],
      [0.026, -0.091],
      [0.0005, -0.091],
    ],
    60,
  )
  fixed.hub.disc(0, 0, -0.042, 0.034, 60)
}

function addAlloy(b: Batches, half: number, lip: number) {
  const edge = half - 0.015
  // From the inboard bead seat to the outer step of the dish.
  b.hub.lathe(
    [
      [lip, -edge + 0.004],
      [lip, -edge + 0.001],
      [lip - 0.001, -edge],
      [lip - 0.004, -edge - 0.0006],
      [lip - 0.007, -edge],
      [0.184, -edge + 0.004],
      [0.181, -edge + 0.008],
      [0.175, -0.05],
      [0.168, -0.043],
      [0.162, -0.038],
      [0.159, -0.035],
      [0.158, -0.028],
      [0.158, 0.038],
      [0.15815, 0.043],
      [0.15825, 0.047],
    ],
    96,
  )
  b.rims.lathe(
    [
      [0.15825, 0.047],
      [0.1585, 0.053],
      [0.159, 0.057],
      [0.16, 0.059],
      [0.161, 0.06],
      [0.163, 0.0605],
      [0.1645, 0.061],
      [0.1655, 0.062],
      [0.166, 0.064],
      [0.1665, 0.0675],
      [0.1675, 0.069],
      [0.169, 0.07],
      [0.172, 0.0705],
      [0.178, 0.0708],
      [0.182, 0.0715],
      [0.185, 0.073],
      [0.187, 0.075],
      [0.188, 0.078],
      [0.189, 0.08],
      [0.19, 0.0815],
      [0.192, 0.082],
      [0.195, 0.082],
      [0.196, 0.081],
      [0.197, 0.078],
      [lip - 0.003, 0.075],
      [lip - 0.007, 0.072],
      [lip - 0.007, -0.073],
      [lip, -edge + 0.004],
    ],
    96,
  )
  b.edge.lathe(
    [
      [0.1884, 0.077],
      [0.1893, 0.079],
      [0.19, 0.0807],
      [0.192, 0.0827],
      [0.193, 0.083],
      [0.194, 0.0828],
      [0.1947, 0.0821],
      [0.1957, 0.082],
      [0.1964, 0.083],
      [0.1975, 0.0835],
      [lip - 0.002, 0.0835],
      [lip - 0.0007, 0.083],
      [lip, 0.0823],
      [lip, 0.08],
      [lip - 0.001, 0.078],
      [lip - 0.005, 0.076],
    ],
    96,
  )
  const face = 0.041
  const loop = (r: number, count: number, x = 0, y = 0) =>
    Array.from(
      { length: count },
      (_, i) => new THREE.Vector2(x + r * cos((TAU * i) / count), y + r * sin((TAU * i) / count)),
    )
  const holes: THREE.Vector2[][] = [loop(0.0325, 48)]
  // Four recessed nuts on a 114.3 mm pitch circle.
  for (let i = 0; i < 4; i++) {
    const a = (i * PI) / 2,
      x = 0.05715 * cos(a),
      y = 0.05715 * sin(a)
    holes.push(loop(0.014, 24, x, y))
    b.rims.lathe(
      [
        [0.012, 0.032],
        [0.012, 0.038],
        [0.0125, 0.0395],
        [0.013, 0.0405],
        [0.014, face],
      ],
      24,
      x,
      y,
    )
    b.dark.lathe(
      [
        [0.007, 0.03],
        [0.012, 0.03],
        [0.012, 0.036],
      ],
      24,
      x,
      y,
    )
    b.silver.lathe(
      [
        [0.0084, 0.039],
        [0.011, 0.036],
        [0.011, 0.031],
        [0.01, 0.03],
      ],
      24,
      x,
      y,
    )
    b.silver.lathe(
      [
        [0.0062, 0.0515],
        [0.008, 0.0515],
        [0.009, 0.0505],
        [0.009, 0.038],
        [0.008, 0.036],
      ],
      6,
      x,
      y,
    )
    b.hub.lathe(
      [
        [0.0046, 0.049],
        [0.006, 0.0495],
        [0.0062, 0.0515],
      ],
      6,
      x,
      y,
    )
    b.dark.disc(x, y, 0.0492, 0.0057, 16)
  }
  b.rims.plate(loop(0.08, 80), face, holes)
  b.rims.lathe(
    [
      [0.08, face],
      [0.0815, 0.0407],
      [0.083, 0.04],
      [0.0845, 0.038],
      [0.085, 0.036],
      [0.085, 0.029],
      [0.084, 0.024],
      [0.082, 0.023],
      [0.068, 0.015],
    ],
    80,
  )
  const sections: Section[] = [
    [0.056, 0, 0.006, 0.04, 0.012],
    [0.058, 0, 0.01, 0.0425, 0.017],
    [0.061, 0, 0.013, 0.0465, 0.02],
    [0.065, 0, 0.0145, 0.0505, 0.024],
    [0.071, 0, 0.0155, 0.054, 0.027],
    [0.081, 0, 0.016, 0.057, 0.029],
    [0.085, 0, 0.0162, 0.058, 0.03],
    [0.091, 0, 0.0164, 0.059, 0.031],
    [0.106, 0, 0.017, 0.061, 0.0315],
    [0.125, 0, 0.018, 0.0618, 0.032],
    [0.14, 0, 0.0185, 0.0618, 0.0335],
    [0.148, 0, 0.0195, 0.0616, 0.0355],
    [0.153, 0, 0.021, 0.0613, 0.0375],
    [0.156, 0, 0.023, 0.061, 0.0395],
    [0.159, 0, 0.026, 0.06, 0.04],
    [0.163, 0, 0.027, 0.059, 0.041],
  ]
  for (let i = 0; i < 8; i++) b.rims.spoke(((i + 0.5) * PI) / 4, sections)
  // Small raised size stamp on the casting, between two spokes.
  const stamp = (angle: number, strokes: number[][]) => {
    const x = (u: number, v: number) => 0.001 * ((67 + v) * cos(angle) + u * sin(angle))
    const y = (u: number, v: number) => 0.001 * ((67 + v) * sin(angle) - u * cos(angle))
    for (const p of strokes) {
      for (let i = 2; i < p.length; i += 2) {
        b.rims.letterStroke(
          x(p[i - 2], p[i - 1]),
          y(p[i - 2], p[i - 1]),
          x(p[i], p[i + 1]),
          y(p[i], p[i + 1]),
          0.00046,
          face + 0.00048,
        )
      }
    }
  }
  stamp(PI / 4, [
    [-7, 4, -4, 4, -2, 2, -4, 0, -7, 0, -7, 4],
    [-4, 0, -2, -4],
    [-7, 0, -7, -4],
    [0, 3, 2, 4, 2, -4],
    [9, 4, 5, 4, 5, 0, 8, 0, 9, -1, 9, -3, 8, -4, 5, -4],
  ])
  stamp((-3 * PI) / 4, [
    [-6, 4, -8, 4, -9, 2, -9, -3, -8, -4, -6, -4, -5, -3, -5, -1, -6, 0, -9, 0],
    [-3, -4, -3, -3.6],
    [3, 4, -1, 4, -1, 0, 2, 0, 3, -1, 3, -3, 2, -4, -1, -4],
    [9, 4, 9, -3, 8, -4, 6, -4, 5, -3],
  ])

  // The centre cap has a black tapered skirt and an enamel insert.
  b.rims.lathe(
    [
      [0.03, 0.036],
      [0.031, 0.0405],
      [0.0325, face],
    ],
    48,
  )
  b.hub.lathe(
    [
      [0.018, 0.081],
      [0.02, 0.081],
      [0.021, 0.0805],
      [0.0225, 0.079],
      [0.0235, 0.076],
      [0.026, 0.063],
      [0.028, 0.054],
      [0.03, 0.049],
      [0.031, 0.046],
      [0.031, 0.041],
      [0.03, 0.035],
    ],
    48,
  )
  b.dark.lathe(
    [
      [0.015, 0.081],
      [0.018, 0.0818],
      [0.019, 0.0817],
      [0.02, 0.081],
      [0.02, 0.08],
    ],
    48,
  )
  for (let k = 0; k < 4; k++) {
    const a = PI / 4 + (k * PI) / 2
    b.hub.lathe(
      [
        [0.0001, 0.052],
        [0.003, 0.051],
        [0.008, 0.048],
        [0.01, 0.044],
        [0.011, 0.04],
      ],
      20,
      0.031 * cos(a),
      0.031 * sin(a),
    )
  }
  b.enamel.disc(0, 0, 0.0816, 0.0176, 48)
  for (let i = 0; i < 3; i++) {
    const a = (i * TAU) / 3 + PI / 2,
      x = 0.0085 * cos(a),
      y = 0.0085 * sin(a)
    b.dark.lathe(
      [
        [0.0023, 0.08185],
        [0.0045, 0.08185],
        [0.0045, 0.0815],
      ],
      16,
      x,
      y,
    )
    b.dark.blade(
      a,
      [
        [0.004, 0, 0.0004, 0.082, 0.0008],
        [0.008, 0.001, 0.001, 0.082, 0.0008],
        [0.01, 0.002, 0.0004, 0.082, 0.0008],
      ],
      0.00015,
    )
  }
  // Short valve with a knurled dust cap at the base of the dish.
  const vy = -0.172
  b.dark.lathe(
    [
      [0.003, 0.075],
      [0.006, 0.074],
      [0.0065, 0.071],
      [0.0065, 0.069],
    ],
    16,
    0,
    vy,
  )
  b.silver.lathe(
    [
      [0.002, 0.085],
      [0.003, 0.084],
      [0.003, 0.074],
      [0.004, 0.073],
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
    10,
    0,
    vy,
  )
  b.hub.disc(0, vy, 0.09, 0.002, 10)
}
function frontDisc(b: Batches, fixed: Batches) {
  const z = -0.008
  const r = 0.117
  const depth = 0.012
  const disc: Profile = [
    [0.074, z - depth],
    [0.076, z - 0.002],
    [0.078, z],
    [r - 0.001, z],
    [r, z - 0.0015],
  ]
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
    const rad = 0.092 + i * 0.007
    b.hub.lathe(
      [
        [rad, z + 0.00016],
        [rad + 0.0006, z + 0.00016],
      ],
      72,
    )
  }
  // The return of the stamped shield curls behind the solid disk.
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
  // Slider, carrier and two guide pins are attached to the steering knuckle.
  const c = fixed.calipers
  const face = z + 0.028
  const path: Section[] = []
  const length = 0.066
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

export function createWheels(parent: THREE.Group, sport = false) {
  const finishes = createFinishes(sport)
  const front: THREE.Group[] = [],
    spin: THREE.Group[] = []
  // The two sets share axle spacing and PCD. Each wheel's centre height is
  // the tyre radius. A different sidewall accommodates the 15-inch option.
  const radius = sport ? 0.294 : 0.292
  const wheel = batches()
  if (sport) {
    addTire(wheel, radius, 0.0975, 0.201, '195/55R15 85H')
    addAlloy(wheel, 0.0975, 0.201)
  } else {
    addTire(wheel, radius, 0.0775, 0.175, '155SR13')
    steelBarrel(wheel, 0.175)
    silverCover(wheel)
  }
  const wheelParts = parts(wheel, finishes)
  for (const rear of [false, true]) {
    const x = rear ? 1.2 : -1.2
    const z = rear ? 0.675 : 0.6775
    const moving = batches(),
      fixed = batches()
    if (rear) rearDrum(moving, fixed)
    else frontDisc(moving, fixed)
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
        if (rear) mesh.rotateZ(sport ? 0.667 : -0.145)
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
