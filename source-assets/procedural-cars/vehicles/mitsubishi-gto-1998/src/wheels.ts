import * as THREE from 'three'
import { tex } from './geometry'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'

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

  // Each spoke is made of two halves. The two halves of the intervening
  // window are cast from the same profile to keep the scallops continuous.
  window(angle: number, side: number, face: number, lip: number) {
    const opening = [
      [96, 0],
      [96.7, 5.6],
      [99.1, 10.1],
      [102.6, 14.2],
      [109.1, 19.1],
      [117, 25.6],
      [126, 32.6],
      [135, 39.1],
      [144, 45.7],
      [154, 51.7],
      [163, 56.1],
      [171, 59.8],
      [178, 62.4],
      [184, 64.1],
      [189, 64.7],
      [193.3, 64.4],
      [196.9, 63.2],
      [199.6, 61.1],
      [201.7, 58.3],
    ]
    const inner = 0.081,
      outer = lip - 0.017
    const end = Math.atan2(58.3, 201.7)
    for (let k = 1; k <= 9; k++) {
      const t = end * (1 - k / 9)
      opening.push([210 * cos(t), 210 * sin(t)])
    }
    const n = opening.length
    // Profile in millimetres from barrel to edge, then across to spine.
    const rows = [
      [3, -39, 0],
      [0.4, -26, 0],
      [0, -14, 0],
      [0.35, -8.2, 0],
      [1.6, -4.4, 0],
      [3.5, -1.9, 0],
      [6, -0.5, 0],
      [8.1, 0, 0],
      [8.1, 0, 0.12],
      [8.1, 0, 0.28],
      [8.1, 0, 0.42],
      [8.1, 0, 0.53],
      [8.1, 0, 0.63],
      [8.1, 0, 0.72],
      [8.1, 0, 0.81],
      [8.1, 0, 0.9],
      [8.1, 0, 1],
    ]
    const start = this.vertices.length / 3
    const clamp = (t: number) => Math.max(0, Math.min(t, 1))
    rows.forEach(([delta, depth, blend], i) => {
      for (let m = 0; m < n; m++) {
        const j = side > 0 ? n - 1 - m : m
        const [x, y] = opening[j]
        const [x0, y0] = opening[Math.max(0, j - 1)]
        const [x1, y1] = opening[Math.min(n - 1, j + 1)]
        const a = j === 0 ? PI / 2 : j === n - 1 ? -PI / 2 : Math.atan2(y1 - y0, x1 - x0)
        const r = inner + (outer - inner) * clamp((j - 4) / 13)
        const theta = (PI / 6) * Math.min(j / 4, 1, (n - 1 - j) / (n - 1 - 17))
        const u = (x - delta * sin(a)) * 0.001 * (1 - blend) + r * cos(theta) * blend
        const v = side * ((y + delta * cos(a)) * 0.001 * (1 - blend) + r * sin(theta) * blend)
        const radius = Math.hypot(u, v)
        const t = clamp((radius - inner) / (outer - inner))
        // The central fluting widens toward the rim and rounds off at both ends.
        const distance = 0.5 * u - 0.8660254 * Math.abs(v)
        const bulge = Math.sin(t * PI)
        const well = ((radius - 0.155) / 0.056) ** 4 + (distance / (0.008 + 0.004 * t)) ** 2
        const relief = 0.00475 * Math.exp(-1.46 * well) * bulge
        const z = face + depth * 0.001 + 0.011 * bulge - 0.008 * t - relief
        this.point(cos(angle) * u - sin(angle) * v, sin(angle) * u + cos(angle) * v, z)
      }
      if (i) this.stitch(start + (i - 1) * n, n, false)
    })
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
  facet(points: THREE.Vector3[]) {
    const base = this.vertices.length / 3
    for (const p of points) this.point(p.x, p.y, p.z)
    for (let j = 2; j < points.length; j++) this.triangles.push(base, base + j - 1, base + j)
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

// Worn concentric rings and the bright unswept track at the edge of the disc.
function rotorFinish() {
  const metal = material('Vented rotor', 0xffffff, 0.59, 0.495)
  metal.map = tex(512, 512, (c) => {
    let seed = 1672
    const unit = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
    const img = c.createImageData(512, 512)
    const pixels = img.data
    for (let y = 0; y < 512; y++)
      for (let x = 0; x < 512; x++) {
        const radius = Math.hypot(x - 256, y - 256)
        const i = (x + y * 512) * 4
        const g =
          91 + 4 * sin(radius * 1.314) + 5 * sin(radius * 0.472) + 3 * cos(radius * 2.361) + 12 * unit()
        pixels[i] = g
        pixels[i + 1] = g + 2
        pixels[i + 2] = g + 3
        pixels[i + 3] = 255
      }
    c.putImageData(img, 0, 0)
    for (let i = 0; i < 2500; i++) {
      c.lineWidth = unit() * 0.68 + 0.3
      c.strokeStyle = unit() < 0.53 ? '#19191356' : '#eaefd73d'
      c.beginPath()
      const a = TAU * unit()
      c.arc(256, 256, 137 + unit() * 110, a, a + unit() * 0.48)
      c.stroke()
    }
  })
  return metal
}
function createFinishes(sport: boolean) {
  return {
    rims: sport
      ? material('Sport • forged bronze', 0xb68b58, 0.717, 0.283)
      : material('GTO • polished silver', 0xe6e5e6, 0.918, 0.149),
    rubies: material('Three Diamonds', sport ? 0xeac38b : 0xc4181b, 0.39, 0.274),
    calipers: sport
      ? material('Sport • red calipers', 0xd90d12, 0.29, 0.308)
      : material('GTO • graphite calipers', 0x2b2b2e, 0.46, 0.359),
    tire: material('Rubber', 0x171719, 0.018, 0.71),
    molded: material('Raised tyre markings', 0x2f3031, 0.05, 0.52),
    dark: material('Recesses', 0x08090b, 0.06, 0.8),
    hub: material('Steel flange', 0x313438, 0.52, 0.39),
    rotor: rotorFinish(),
    enamel: material('MITSUBISHI • brake script', 0xf4f3ee, 0.13, 0.367),
    silver: material('Polished aluminium', 0xf3f3ee, 0.761, 0.205),
    accent: material('Valve caps', sport ? 0xda3215 : 0xaaa8a4, 0.61, 0.245),
    socket: material('Black lug seats', 0x25232a, 0.4, 0.302),
  }
}

type Finishes = ReturnType<typeof createFinishes>
type Batches = Record<keyof Finishes, Batch>
function batches(): Batches {
  return {
    rims: new Batch(),
    rubies: new Batch(),
    tire: new Batch(),
    molded: new Batch(),
    dark: new Batch(),
    rotor: new Batch(),
    hub: new Batch(),
    enamel: new Batch(),
    silver: new Batch(),
    calipers: new Batch(),
    accent: new Batch(),
    socket: new Batch(),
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
    [lip + 0.021, half - 0.012],
    [lip + 0.023, half - 0.008],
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
    // Arcuate grooves between the longitudinal drainage channels.
    for (const side of [1, -1]) {
      const wave: [number, number, number][] = [
        [radius + 0.00019, side * half * 0.206, 0.068],
        [radius + 0.00019, side * half * 0.296, 0.058],
        [radius + 0.00019, side * half * 0.396, 0.053],
        [radius + 0.00019, side * half * 0.515, 0.046],
      ]
      b.dark.sipe(a + (side < 0 ? 0.034 : 0), side < 0 ? wave.reverse() : wave, 0.004)
    }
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

  // Low-contrast embossed letters follow arcs. They export without fonts or bitmaps.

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
    '8': [
      [
        0.6, 2.5, 0, 3.1, 0, 4.4, 0.6, 5, 2.6, 5, 3.2, 4.4, 3.2, 3.1, 2.6, 2.5, 0.6, 2.5, 0, 1.9, 0, 0.6,
        0.6, 0, 2.6, 0, 3.2, 0.6, 3.2, 1.9, 2.6, 2.5,
      ],
    ],
    '2': [[0, 4.3, 0.8, 5, 2.6, 5, 3.2, 4.3, 3.2, 3.5, 0, 0, 3.3, 0]],
    '5': [[3.2, 5, 0.2, 5, 0.1, 2.8, 2.6, 2.8, 3.2, 2.1, 3.2, 0.7, 2.5, 0, 0.8, 0, 0, 0.5]],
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
      const r = radius - 0.052 + (j - 2.5) * 0.00298 * scale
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
  for (const phase of [+0.91, 1.34 + PI - 0.315]) {
    for (let k = 0; k < 3; k++) {
      const y = half + 0.00006
      const a = phase - 0.014 * k
      b.molded.blade(
        a,
        [
          [radius - 0.059, 0, 0.00154, y, 0.0015],
          [radius - 0.045, 0.005, 0.00154, y, 0.0015],
        ],
        0.00038,
      )
    }
  }
}

// A deep rolled lip and six chamfered spokes. The faces rise from the
// recessed nut seats to clear the front calipers before returning to the rim.
function forgedRing(b: Batches, lip: number, edge: number) {
  b.rims.lathe(
    [
      [0.204, 0.056],
      [0.204, 0.078],
      [0.205, 0.084],
      [0.208, 0.087],
      [0.21, 0.0876],
      [0.214, 0.0876],
      [0.216, 0.089],
      [0.217, 0.093],
      [0.22, edge - 0.01],
      [0.2215, edge - 0.006],
      [0.223, edge - 0.005],
      [0.226, edge - 0.005],
      [0.227, edge - 0.004],
      [0.228, edge - 0.001],
      [0.229, edge],
      [lip - 0.004, edge],
      [lip - 0.001, edge - 0.0008],
      [lip, edge - 0.003],
      [lip, edge - 0.012],
      [lip - 0.007, edge - 0.02],
    ],
    108,
  )
  b.socket.lathe(
    [
      [0.2231, edge - 0.00485],
      [0.2243, edge - 0.00485],
    ],
    108,
  )
}

function forgedSpokes(b: Batches, angle: number, face: number) {
  const shape: Section[] = [
    [0.077, 0, 0.031, face - 0.002, 0.019],
    [0.081, 0, 0.0288, face, 0.018],
    [0.089, 0, 0.0246, 0.0795, 0.016],
    [0.098, 0, 0.0221, 0.083, 0.015],
    [0.108, 0, 0.0207, 0.0872, 0.015],
    [0.15, 0, 0.0206, 0.1022, 0.022],
    [0.176, 0, 0.0208, 0.1107, 0.024],
    [0.182, 0, 0.021, 0.111, 0.025],
    [0.188, 0, 0.022, 0.109, 0.025],
    [0.196, 0, 0.0254, 0.1032, 0.024],
    [0.202, 0, 0.0286, 0.096, 0.022],
    [0.206, 0, 0.032, 0.0897, 0.024],
    [0.209, 0, 0.034, 0.0872, 0.027],
  ]
  for (let i = 0; i < 6; i++) {
    const a = angle + (i * TAU) / 6
    b.rims.blade(a, shape, 0.00265)
    // Small intersecting webs soften the junction at the rim.
    b.rims.blade(
      a,
      [
        [0.184, 0, 0.022, 0.092, 0.026],
        [0.2, 0, 0.031, 0.085, 0.026],
        [0.207, 0, 0.039, 0.081, 0.026],
      ],
      0.0042,
    )
  }
  b.rims.lathe(
    [
      [0.081, face],
      [0.082, face - 0.0004],
      [0.083, face - 0.0018],
      [0.083, face - 0.004],
      [0.08, face - 0.021],
      [0.072, face - 0.023],
    ],
    90,
  )
  // Paired signal-red paint bands on one spoke. A small stencil indicates the forging.
  function bar(a: number, x: number, y: number, x2: number, y2: number, thickness: number) {
    const k = Math.atan2(y2 - y, x2 - x)
    const s = sin(k) * thickness,
      c = cos(k) * thickness
    const depth = (r: number) => 0.0872 + (r - 0.108) * (0.015 / 0.042) + 0.00032
    const point = (r: number, w: number) =>
      new THREE.Vector3(r * cos(a) - w * sin(a), r * sin(a) + w * cos(a), depth(r))
    b.dark.facet([
      point(x + s, y - c),
      point(x2 + s, y2 - c),
      point(x2 - s, y2 + c),
      point(x - s, y + c),
    ])
  }
  const word = [
    [
      [0, 0],
      [0, 5],
      [3, 5],
    ],
    [
      [0, 2.55],
      [2.6, 2.55],
    ],
    [
      [4, 1],
      [4, 4],
      [5, 5],
      [6.4, 5],
      [7.4, 4],
      [7.4, 1],
      [6.4, 0],
      [5, 0],
      [4, 1],
    ],
    [
      [8.7, 0],
      [8.7, 5],
      [11.3, 5],
      [12.1, 4.3],
      [12.1, 3],
      [11.4, 2.3],
      [8.7, 2.3],
    ],
    [
      [10.4, 2.3],
      [12.2, 0],
    ],
    [
      [16.6, 4.4],
      [15.8, 5],
      [14, 5],
      [13.3, 4.3],
      [13.3, 0.7],
      [14, 0],
      [16.6, 0],
      [16.6, 2.3],
      [15.1, 2.3],
    ],
    [
      [20.9, 5],
      [18, 5],
      [18, 0],
      [20.9, 0],
    ],
    [
      [18, 2.6],
      [20.5, 2.6],
    ],
    [
      [22, 0],
      [22, 5],
      [24, 5],
      [25.4, 3.9],
      [25.4, 1.1],
      [24, 0],
      [22, 0],
    ],
  ]
  const a = angle + TAU / 6
  for (const stroke of word) {
    for (let i = 1; i < stroke.length; i++) {
      const [x, y] = stroke[i - 1],
        [u, v] = stroke[i]
      bar(
        a,
        0.109 + 0.00154 * x,
        0.00154 * y - 0.00385,
        0.109 + 0.00154 * u,
        0.00154 * v - 0.00385,
        0.00045,
      )
    }
  }
  for (const [from, to] of [
    [0.155, 0.158],
    [0.16, 0.167],
  ]) {
    const pos = (r: number, s: number) => {
      const v = new THREE.Vector2(r * cos(a) - s * 0.017 * sin(a), r * sin(a) + s * 0.017 * cos(a))
      return new THREE.Vector3(v.x, v.y, 0.10255 + (r - 0.15) * (0.0085 / 0.026))
    }
    b.accent.facet([pos(from, -1), pos(to, -1), pos(to, 1), pos(from, 1)])
  }
}

function addAlloy(b: Batches, half: number, lip: number, sport: boolean) {
  const edge = half - 0.011
  const face = sport ? 0.076 : half - 0.016
  const angle = sport ? 0.414 : -0.225
  b.hub.lathe(
    [
      [lip, -edge],
      [0.226, -edge],
      [0.216, -edge + 0.003],
      [0.209, -edge + 0.012],
      [0.199, edge - 0.085],
      [0.204, edge - 0.055],
      [0.208, edge - 0.047],
      [0.217, edge - 0.039],
      [lip - 0.007, edge - 0.017],
      [lip, -edge],
    ],
    120,
  )
  if (sport) {
    forgedRing(b, lip, edge)
    forgedSpokes(b, angle, face)
  } else {
    // Rolled lip around the six openings.
    b.rims.lathe(
      [
        [lip - 0.017, face - 0.008],
        [lip - 0.016, face - 0.0082],
        [lip - 0.015, face - 0.0082],
        [lip - 0.014, face - 0.0075],
        [lip - 0.013, edge - 0.0065],
        [lip - 0.011, edge - 0.003],
        [lip - 0.008, edge - 0.001],
        [lip - 0.005, edge - 0.0001],
        [lip - 0.003, edge],
        [lip - 0.001, edge - 0.0006],
        [lip, edge - 0.002],
        [lip, edge - 0.012],
        [lip - 0.006, edge - 0.018],
      ],
      120,
      0,
      0,
      angle,
    )
    for (let i = 0; i < 6; i++) {
      const windowAt = angle + PI / 6 + (TAU * i) / 6
      for (const side of [-1, 1]) b.rims.window(windowAt, side, face, lip)
    }
  }
  // Five exposed hardware pockets on a 114.3 mm pitch circle.
  const circle = (r: number, count: number, x = 0, y = 0, phase = 0) =>
    Array.from({ length: count }, (_, i) => {
      const t = phase + (i * TAU) / count
      return new THREE.Vector2(x + r * cos(t), y + r * sin(t))
    })
  const hubZ = face - (sport ? 0.007 : 0.01)
  const holes = [circle(0.035, 48)]
  for (let i = 0; i < 5; i++) {
    const t = angle + PI + (TAU * i) / 5
    const x = 0.05715 * cos(t),
      y = 0.05715 * sin(t)
    holes.push(circle(0.0175, 24, x, y))
    b.socket.lathe(
      [
        [0.0148, hubZ - 0.008],
        [0.015, hubZ - 0.0035],
        [0.0155, hubZ - 0.0018],
        [0.01635, hubZ - 0.00065],
        [0.01715, hubZ],
        [0.0175, hubZ],
      ],
      24,
      x,
      y,
    )
    b.dark.lathe(
      [
        [0.009, hubZ - 0.021],
        [0.015, hubZ - 0.021],
        [0.015, hubZ - 0.0035],
      ],
      24,
      x,
      y,
    )
    b.hub.lathe(
      [
        [0.008, hubZ - 0.014],
        [0.013, hubZ - 0.014],
        [0.013, hubZ - 0.019],
      ],
      20,
      x,
      y,
    )
    const boltDepth = sport ? 0.009 : -0.007
    b.silver.lathe(
      [
        [0.0001, hubZ + boltDepth],
        [0.0065, hubZ + boltDepth],
        [0.0095, hubZ + boltDepth - 0.0012],
        [0.0108, hubZ + boltDepth - 0.0028],
        [0.0108, hubZ - 0.0175],
      ],
      6,
      x,
      y,
      t,
    )
  }
  b.rims.plate(circle(0.075, 48, 0, 0, angle), hubZ, holes)
  b.rims.lathe(
    [
      [0.075, hubZ],
      [0.07535, hubZ],
      [0.076, hubZ + 0.0004],
      [0.0775, hubZ + 0.0026],
      [0.079, face - 0.002],
      [0.081, face],
    ],
    48,
    0,
    0,
    angle,
  )
  b.rims.lathe(
    [
      [0.032, hubZ - 0.004],
      [0.032, hubZ - 0.001],
      [0.033, hubZ - 0.00022],
      [0.034, hubZ],
      [0.035, hubZ],
    ],
    48,
  )
  b.dark.lathe(
    [
      [0.03, hubZ - 0.003],
      [0.0325, hubZ - 0.003],
    ],
    48,
  )
  const cap = sport ? b.socket : b.silver
  cap.lathe(
    [
      [0.0001, hubZ + 0.003],
      [0.026, hubZ + 0.003],
      [0.029, hubZ + 0.0024],
      [0.0304, hubZ + 0.001],
      [0.03085, hubZ - 0.00015],
      [0.03085, hubZ - 0.0035],
    ],
    48,
  )
  const trim = sport ? b.rims : b.silver
  trim.lathe(
    [
      [0.0265, hubZ + 0.0031],
      [0.027, hubZ + 0.00375],
      [0.0277, hubZ + 0.00368],
      [0.028, hubZ + 0.00299],
    ],
    48,
  )
  // Three lozenges share a single point at the hub centre.
  for (let j = 0; j < 3; j++) {
    const a = angle + PI / 2 + (TAU * j) / 3
    const d = 0.0106
    const points = [
      [0, 0],
      [d, 0.00595],
      [2 * d, 0],
      [d, -0.00595],
    ]
    b.rubies.plate(
      points.map(([u, v]) => new THREE.Vector2(u * cos(a) - v * sin(a), v * cos(a) + u * sin(a))),
      hubZ + 0.00338,
    )
  }
  const valve = angle - PI / 6
  const x = 0.214 * cos(valve),
    y = 0.214 * sin(valve)
  b.dark.lathe(
    [
      [0.003, edge + 0.004],
      [0.004, edge + 0.003],
      [0.004, edge - 0.012],
      [0.006, edge - 0.014],
      [0.006, edge - 0.03],
    ],
    16,
    x,
    y,
  )
  b.accent.lathe(
    [
      [0.0001, edge + 0.0047],
      [0.0037, edge + 0.0047],
      [0.0041, edge + 0.0043],
      [0.0041, edge - 0.003],
    ],
    8,
    x,
    y,
  )
  b.silver.lathe(
    [
      [0.0042, edge - 0.003],
      [0.0042, edge - 0.0045],
    ],
    10,
    x,
    y,
  )
}

// Raised lettering on the fixed caliper, constructed without external fonts.
function addBrakeMark(b: Batches, x: number, z: number) {
  const alphabet: Record<string, number[][]> = {
    M: [[0, 0, 0, 5, 1.6, 1.58, 3.2, 5, 3.2, 0]],
    I: [[0, 0, 0, 5]],
    T: [
      [0, 5, 3.2, 5],
      [1.6, 5, 1.6, 0],
    ],
    S: [
      [3.2, 4.9, 0.74, 4.9, 0, 4.25, 0, 3.25, 0.74, 2.5, 2.5, 2.5, 3.2, 1.81, 3.2, 0.75, 2.5, 0, 0, 0],
    ],
    U: [[0, 5, 0, 0.75, 0.75, 0, 2.45, 0, 3.2, 0.75, 3.2, 5]],
    B: [
      [0, 0, 0, 5, 2.45, 5, 3.2, 4.25, 3.2, 3.25, 2.45, 2.5, 0, 2.5],
      [2.45, 2.5, 3.2, 1.75, 3.2, 0.75, 2.45, 0, 0, 0],
    ],
    H: [
      [0, 0, 0, 5],
      [0, 2.5, 3.2, 2.5],
      [3.2, 0, 3.2, 5],
    ],
  }
  let cursor = -19.3
  for (const glyph of 'MITSUBISHI') {
    for (const line of alphabet[glyph]) {
      for (let i = 2; i < line.length; i += 2) {
        const a = new THREE.Vector2(x + (2.5 - line[i - 1]) * 0.00225, (cursor + line[i - 2]) * 0.0021)
        const c = new THREE.Vector2(x + (2.5 - line[i + 1]) * 0.00225, (cursor + line[i]) * 0.0021)
        const edge = c.clone().sub(a).normalize().multiplyScalar(0.00097)
        const n = new THREE.Vector2(-edge.y, edge.x)
        a.sub(edge)
        c.add(edge)
        b.enamel.plate([a.clone().sub(n), c.clone().sub(n), c.add(n), a.add(n)], z)
      }
    }
    cursor += glyph === 'I' ? 1.8 : 5
  }
}
function addBrakes(b: Batches, fixed: Batches, half: number, rear: boolean, sport: boolean) {
  const z = half - 0.092
  const r = rear ? 0.1485 : 0.157
  const depth = rear ? 0.02 : 0.03
  b.rotor.lathe(
    [
      [0.074, z - depth],
      [0.076, z - 0.002],
      [0.078, z],
      [r - 0.001, z],
      [r, z - 0.0015],
      [r, z - 0.3 * depth],
      [r - 0.012, z - 0.33 * depth],
      [r - 0.012, z - 0.66 * depth],
      [r, z - 0.69 * depth],
      [r, z - 0.89 * depth],
      [r - 0.002, z - depth],
      [0.075, z - depth],
    ],
    72,
  )
  const flangeZ = z + (sport ? 0.022 : 0.039)
  b.hub.lathe(
    [
      [0.0001, flangeZ],
      [0.069, flangeZ],
      [0.077, z + 0.014],
      [0.078, z + 0.007],
      [0.084, z + 0.003],
      [0.091, z + 0.001],
      [0.092, z - 0.012],
    ],
    64,
  )
  for (let i = 0; i < 4; i++) {
    const rad = 0.101 + i * (rear ? 0.013 : 0.017)
    b.hub.lathe(
      [
        [rad, z + 0.00016],
        [rad + 0.0006, z + 0.00016],
      ],
      72,
    )
  }
  if (sport) {
    for (let i = 0; i < 12; i++) {
      const angle = (i * TAU) / 12
      const p = (t: number, offset: number, zOffset: number) => {
        const a = angle + 0.153 * t + offset
        const radius = 0.098 + (r - 0.104) * t
        return new THREE.Vector3(cos(a) * radius, sin(a) * radius, z + zOffset)
      }
      b.dark.facet([
        p(0, -0.013, 0.00025),
        p(1, -0.008, 0.00025),
        p(1, 0.008, 0.00025),
        p(0, 0.013, 0.00025),
      ])
      b.silver.facet([
        p(0, 0.013, 0.00027),
        p(1, 0.008, 0.00027),
        p(1, 0.011, 0.00027),
        p(0, 0.018, 0.00027),
      ])
    }
  }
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
    if (key === 'rotor') {
      const p = g.attributes.position
      const coords = new Float32Array(p.count * 2)
      for (let i = 0; i < p.count; i++) {
        coords[2 * i] = 0.5 + p.getX(i) / 0.332
        coords[2 * i + 1] = 0.5 + p.getY(i) / 0.332
      }
      g.setAttribute('uv', new THREE.BufferAttribute(coords, 2))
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
  // Share the 18 × 8.5 wheel geometry on all four corners. The two axle
  // designs only differ in their rotors, knuckles and calipers.
  const radius = 0.3266,
    half = 0.1225,
    lip = 0.237
  const wheel = batches()
  addTire(wheel, radius, half, lip, '245/40ZR18')
  addAlloy(wheel, half, lip, sport)
  const wheelParts = parts(wheel, finishes)
  for (const rear of [false, true]) {
    const x = rear ? 1.235 : -1.235
    const z = rear ? 0.79 : 0.78
    const moving = batches(),
      fixed = batches()
    addBrakes(moving, fixed, half, rear, sport)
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
        if (rear) mesh.rotateZ(sport ? 0.23562 : 0.70686)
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
