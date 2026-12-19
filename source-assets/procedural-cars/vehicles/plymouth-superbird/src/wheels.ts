import * as THREE from 'three'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'

type Profile = [radius: number, z: number][]
type Section = [radius: number, offset: number, halfWidth: number, top: number, thickness: number]

const { cos, sin, PI } = Math
const TAU = 2 * PI

// Each batch is one indexed mesh, including repeated little details such as rim
// bolts, rolled beads, raised sidewall marks and tread sipes. Dimensions are in metres.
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

  // The steel wheel is pierced ten times. Transition from each rounded
  // cut-out through its turned flange to the edges of the 36 degree sector.
  opening(angle: number) {
    const start = this.vertices.length / 3
    const n = 40
    const rings = [
      [0, -0.008, 0],
      [0, -0.003, 0],
      [0.0005, -0.0009, 0],
      [0.0017, 0.00035, 0],
      [0.004, 0.00137, 0],
      [0.006, 0.00143, 0],
      [0.0075, 0.00044, 0],
      [0.0085, 0, 0],
      [0.0085, 0, 0.28],
      [0.0085, 0, 0.63],
      [0.0085, 0, 1],
    ]
    rings.forEach(([expand, dz, blend], i) => {
      for (let j = 0; j < n; j++) {
        const a = (TAU * j) / n,
          ca = cos(a),
          sa = sin(a)
        const limit = Math.max(Math.abs(ca), Math.abs(sa))
        const delta = ((ca < 0 ? 0.035 : 0.02) * ca) / limit
        const r0 = 0.127 + ca * (0.01145 + expand) * (1 - 0.23 * ca)
        const t0 = (sa * (0.0205 + expand)) / 0.127
        const r = r0 * (1 - blend) + (0.127 + delta) * blend
        const q = angle + t0 * (1 - blend) + (((PI / 10) * sa) / limit) * blend
        const rise = (r - 0.092) / 0.055
        this.point(r * cos(q), r * sin(q), 0.08 - 0.039 * rise * rise + dz)
      }
      if (i) this.stitch(start + (i - 1) * n, n)
    })
  }

  // Rounded, tapered cast spokes. Each ring forms a slightly crowned
  // oval rather than a flat bar.
  castSpoke(angle: number) {
    const start = this.vertices.length / 3
    const stations = [
      [0.052, 0.026, 0.065, 0.033],
      [0.065, 0.022, 0.069, 0.032],
      [0.076, 0.021, 0.073, 0.032],
      [0.095, 0.02, 0.076, 0.031],
      [0.126, 0.022, 0.08, 0.036],
      [0.156, 0.026, 0.08, 0.041],
      [0.174, 0.029, 0.076, 0.043],
      [0.187, 0.032, 0.069, 0.04],
      [0.194, 0.034, 0.063, 0.037],
      [0.201, 0.036, 0.059, 0.035],
    ]
    const n = 24
    stations.forEach(([r, half, z, d], i) => {
      for (let j = 0; j < n; j++) {
        const q = (TAU * j) / n
        const dy = half * sin(q)
        this.point(
          r * cos(angle) - dy * sin(angle),
          r * sin(angle) + dy * cos(angle),
          z + d * (cos(q) - 1) * 0.5,
        )
      }
      if (i) this.stitch(start + (i - 1) * n, n)
    })
  }

  // Raised lettering follows the sidewall. The strokes are complete
  // silhouettes, so circular letters and punched counters stay open.
  badge(outline: THREE.Vector2[], holes: THREE.Vector2[][], z: number) {
    this.plate(outline, z, holes)
    for (const ring of [outline, ...holes]) {
      const start = this.vertices.length / 3
      for (const depth of [z - 0.00165, z]) for (const p of ring) this.point(p.x, p.y, depth)
      this.stitch(start, ring.length)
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

  // Triangulate a face with optional drilled holes or a raised insignia.
  plate(outline: THREE.Vector2[], z: number, holes: THREE.Vector2[][] = []) {
    const triangles = THREE.ShapeUtils.triangulateShape(outline, holes)
    const offset = this.vertices.length / 3
    for (const v of [...outline, ...holes.flat()]) this.point(v.x, v.y, z)
    for (const [a, b, c] of triangles) this.triangles.push(offset + a, offset + b, offset + c)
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

function createFinishes(sport: boolean) {
  return {
    rims: sport
      ? material('Forged • Graphite', 0x5f5e5d, 0.532, 0.36)
      : material('Mopar Rallye • Argent', 0xd1cfd0, 0.525, 0.312),
    emblem: material('White tyre lettering', 0xf8eee0, 0.03, 0.614),
    drum: material('Rear brake drum', 0x191713, 0.141, 0.613),
    cap: material('Satin centre cap', 0xbabcc0, 0.458, 0.311),
    calipers: sport
      ? material('Sport • red calipers', 0xd71620, 0.29, 0.315)
      : material('Cast brake calipers', 0x2c2d2e, 0.425, 0.51),
    tire: material('Rubber', 0x171719, 0.018, 0.71),
    molded: material('Raised tyre markings', 0x343539, 0.045, 0.56),
    dark: material('Recesses', 0x08090b, 0.06, 0.8),
    hub: material('Steel flange', 0x313438, 0.52, 0.39),
    rotor: material(
      'Vented rotor',
      sport ? 0x626970 : 0x24232a,
      sport ? 0.588 : 0.226,
      sport ? 0.404 : 0.644,
    ),

    silver: material('Chrome trim', 0xf7f7f5, 0.736, 0.137),
  }
}

type Finishes = ReturnType<typeof createFinishes>
type Batches = Record<keyof Finishes, Batch>
function batches(): Batches {
  return {
    rims: new Batch(),
    emblem: new Batch(),
    drum: new Batch(),
    cap: new Batch(),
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
function addTire(b: Batches, radius: number, half: number, lip: number, size: string, rear: boolean) {
  // Scale the bead detail to use the same outside diameter on either rim.
  const belt = (radius - 0.069 - lip) / 0.031
  const outside: Profile = [
    [lip - 0.012, half - 0.041],
    [lip - 0.004, half - 0.033],
    [lip + 0.003, half - 0.029],
    [lip + 0.009 * belt, half - 0.024],
    [lip + 0.016 * belt, half - 0.014],
    [lip + 0.022 * belt, half - 0.007],
    [lip + 0.023 * belt, half - 0.0048],
    [lip + 0.025 * belt, half - 0.0043],
    [radius - 0.069, half - 0.0015],
    [radius - 0.064, half],
    [radius - 0.056, half],
    [radius - 0.048, half],
    [radius - 0.04, half - 0.0021],
    [radius - 0.032, half - 0.0045],
    [radius - 0.023, half - 0.007],
    [radius - 0.014, half - 0.011],
    [radius - 0.007, half - 0.017],
    [radius - 0.002, half - 0.025],
    [radius, half - 0.035],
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

  const directional = lip > 0.22
  for (let i = 0; i < 66; i++) {
    const a = (i * TAU) / 66 + 0.005 * sin(2.01 * i)
    const cut: [number, number, number][] = [
      [radius + 0.00025, half * 0.589, 0.044],
      [radius + 0.00025, half - 0.035, 0.019],
      [radius - 0.00175, half - 0.025, 0.009],
      [radius - 0.00675, half - 0.017, 0],
      [radius - 0.01375, half - 0.011, -0.002],
      [radius - 0.02275, half - 0.007, -0.003],
    ]
    b.dark.sipe(a, cut.slice().reverse(), 0.0054)
    if (directional) {
      // Swept V pattern across the central ribs. Leave the grooves open
      // between each pair and alternate wide and narrow channels.
      const y = radius + 0.000245,
        sign = i % 2 === 0 ? 1 : 0
      const edge = 0.18 * half - 0.005,
        mid = 0.18 * half + 0.005,
        tip = 0.54 * half - 0.005
      for (const side of [-1, 1]) {
        const shoulder: [number, number, number][] = [
          [y, tip * side, 0.054],
          [y, (tip + mid) * 0.5 * side, 0.075],
          [y, mid * side, 0.113],
        ]
        b.dark.sipe(a, side === 1 ? shoulder : shoulder.reverse(), 0.0042 + sign * 0.0026)
      }
      if (sign)
        b.dark.sipe(
          a,
          [
            [y, edge, 0.141],
            [y, edge * 0.4, 0.173],
            [y, 0.0, 0.187],
            [y, -edge * 0.4, 0.173],
            [y, -edge, 0.141],
          ],
          0.0066,
        )
    } else if (i % 2 === 0) {
      const tangent = radius + 0.00017
      b.dark.sipe(
        a,
        [
          [tangent, 0.43 * half, -0.009],
          [tangent, 0.29 * half, 0.015],
          [tangent, 0.245 * half, 0.032],
        ],
        0.0037,
      )
      b.dark.sipe(
        a,
        [
          [tangent, -0.245 * half, 0.105],
          [tangent, -0.29 * half, 0.086],
          [tangent, -0.43 * half, 0.06],
        ],
        0.0037,
      )
    }
    b.dark.sipe(
      a + (directional ? 0 : 0.034),
      cut.map(([r, z, t]) => [r, -z, t]),
      0.0054,
    )
  }

  for (const [r, z] of [
    [lip + 0.023 * belt, half - 0.00445],
    [radius - 0.039, half - 0.0021],
    [radius - 0.073, half - 0.0027],
  ]) {
    b.molded.lathe([
      [r - 0.0012, z - 0.00065],
      [r, z + 0.0009],
      [r + 0.0012, z + 0.00041],
    ])
  }
  for (let i = 0; i < 28; i++) {
    const a = (TAU * i) / 28
    b.molded.lathe(
      [
        [lip + 0.023 * belt, half - 0.0043],
        [lip + 0.025 * belt, half - 0.0039],
        [radius - 0.069, half - 0.00132],
      ],
      2,
      0,
      0,
      a,
      0.0047,
    )
  }
  // The large white letters sit near the maximum section width.
  const white = b.emblem
  // The rear fender covers the tire crown, so park its markings at 3 and 9 o'clock.
  const phase = rear ? -0.012 : PI * 0.5 + 0.168
  lettering(white, 'GOOD^YEAR', phase, 0.0203, 0.043, half + 0.00107, radius - 0.056)
  lettering(
    white,
    directional ? 'EAGLE  GT' : 'POLYGLAS GT - F60-15',
    phase + PI,
    directional ? 0.019 : 0.01365,
    directional ? 0.044 : 0.025,
    half + 0.0011,
    radius - 0.056,
  )
  lettering(
    b.molded,
    directional ? size : 'NYLON',
    phase - PI / 2,
    0.009,
    0.0132,
    half + 0.00076,
    radius - 0.056,
  )
  lettering(b.molded, 'TUBELESS', phase + PI / 2, 0.0085, 0.013, half + 0.00071, radius - 0.056)
}

function addValve(b: Batches, angle: number, r: number, z: number) {
  const x = r * cos(angle),
    y = r * sin(angle)
  b.dark.lathe(
    [
      [0.003, z + 0.013],
      [0.004, z + 0.012],
      [0.004, z + 0.003],
      [0.005, z + 0.002],
      [0.006, z],
      [0.006, z - 0.006],
    ],
    12,
    x,
    y,
  )
  b.silver.lathe(
    [
      [0.0038, z + 0.01],
      [0.0042, z + 0.0093],
      [0.0042, z + 0.003],
    ],
    12,
    x,
    y,
  )
  b.hub.disc(x, y, z + 0.013, 0.0031)
}

function addBrakes(b: Batches, fixed: Batches, rear: boolean, sport: boolean) {
  if (rear && !sport) {
    b.drum.lathe([
      [0.0001, 0.017],
      [0.084, 0.017],
      [0.094, 0.015],
      [0.131, 0.014],
      [0.141, 0.011],
      [0.144, 0.005],
      [0.144, -0.051],
      [0.137, -0.055],
      [0.13, -0.055],
    ])
    for (let i = 0; i < 32; i++)
      b.drum.lathe(
        [
          [0.144, 0.006],
          [0.148, 0.002],
          [0.149, -0.049],
          [0.144, -0.05],
        ],
        1,
        0,
        0,
        (TAU * i) / 32,
        0.061,
      )
    fixed.dark.lathe(
      [
        [0.131, -0.052],
        [0.126, -0.057],
        [0.103, -0.061],
        [0.001, -0.061],
      ],
      56,
    )
    return
  }
  const z = sport ? 0.006 : -0.017
  const r = sport ? (rear ? 0.141 : 0.152) : 0.139
  const hat = 0.083
  const vented = sport || !rear
  const thickness = vented ? 0.023 : 0.01
  const section: Profile = [
    [hat - 0.006, z - 0.003],
    [hat - 0.003, z],
    [hat + 0.001, z],
    [r - 0.002, z],
    [r - 0.00045, z - 0.0002],
    [r, z - 0.001],
    [r, z - 0.0065],
  ]
  if (vented) {
    section.push([r - 0.009, z - 0.0068], [r - 0.009, z - 0.016], [r, z - 0.0165])
    for (let i = 0; i < 36; i++)
      b.hub.lathe(
        [
          [r - 0.01, z - 0.0065],
          [r - 0.001, z - 0.0065],
          [r - 0.001, z - 0.0165],
          [r - 0.01, z - 0.0165],
        ],
        1,
        0,
        0,
        (i * TAU) / 36,
        0.031,
      )
  }
  section.push([r, z - thickness + 0.001], [r - 0.001, z - thickness], [hat - 0.005, z - thickness])
  b.rotor.lathe(section, 72)
  // Narrow radial variations in the surface show the pads' swept region.
  for (const rMark of [hat + 0.001, hat + 0.004, r - 0.017, r - 0.007, r - 0.002]) {
    b.hub.lathe(
      [
        [rMark, z + 0.000065],
        [rMark + 0.00043, z + 0.000065],
      ],
      72,
    )
  }
  b.hub.lathe(
    [
      [0.0001, 0.05],
      [0.076, 0.05],
      [0.077, 0.047],
      [0.077, z + 0.012],
      [0.0775, z + 0.006],
      [0.079, z + 0.002],
      [hat, z + 0.001],
      [hat, z - 0.003],
      [hat - 0.005, z - thickness],
      [0.0001, z - thickness],
    ],
    64,
  )
  if (sport) {
    // Shallow curved slots on the performance discs.
    for (let i = 0; i < 12; i++) {
      b.dark.blade(
        (i * PI) / 6,
        [
          [hat + 0.005, 0, 0.001, z + 0.00025, 0.001],
          [r - 0.039, 0.003, 0.0015, z + 0.00025, 0.001],
          [r - 0.02, 0.012, 0.0015, z + 0.00025, 0.001],
          [r - 0.007, 0.022, 0.001, z + 0.00025, 0.001],
        ],
        0.00022,
      )
    }
  }
  const cast = fixed.calipers
  const face = z + 0.025
  const length = rear ? 0.063 : 0.074
  const thick = rear ? 0.023 : 0.028
  const path: Section[] = []
  for (const [k, w, d] of [
    [-1, 0.007, 0.015],
    [-0.89, 0.015, 0.009],
    [-0.72, 0.022, 0.002],
    [-0.55, 0.024, 0],
    [-0.32, 0.024, 0.003],
    [0, 0.022, 0.004],
    [0.32, 0.024, 0.003],
    [0.55, 0.024, 0],
    [0.72, 0.022, 0.002],
    [0.89, 0.015, 0.009],
    [1, 0.007, 0.015],
  ]) {
    const y = k * length
    path.push([y, -Math.sqrt((r - 0.008) ** 2 - y * y), (w * thick) / 0.025, face - d, 0.066])
  }
  cast.blade(PI / 2, path, 0.0045)
  const mark = r - 0.012
  cast.blade(
    PI / 2,
    [
      [-0.041, -mark, 0.006, face - 0.001, 0.009],
      [-0.031, -mark, 0.013, face + 0.003, 0.011],
      [0.031, -mark, 0.013, face + 0.003, 0.011],
      [0.041, -mark, 0.006, face - 0.001, 0.009],
    ],
    0.003,
  )
  if (sport) {
    // A pair of fine enamel lines follows the pad bridge.
    for (const dy of [-0.004, 0.004]) {
      fixed.silver.letterStroke(mark + dy, -0.023, mark + dy, 0.023, 0.00155, face + 0.00325)
    }
  }
  for (const sign of [-1, 1]) {
    const x = r - 0.018
    cast.lathe(
      [
        [0.00001, face + 0.002],
        [0.0125, face + 0.002],
        [0.014, face],
        [0.0145, face - 0.006],
      ],
      20,
      x,
      sign * length * 0.52,
    )
    fixed.silver.lathe(
      [
        [0.00001, face + 0.003],
        [0.0045, face + 0.003],
        [0.0049, face + 0.002],
        [0.0049, face - 0.005],
      ],
      6,
      x + 0.013,
      sign * length * 0.68,
    )
    fixed.hub.disc(x + 0.013, sign * length * 0.68, face + 0.0031, 0.00235, 6)
  }
}
function parts(b: Batches, finishes: Finishes, sport: boolean) {
  return (Object.keys(b) as (keyof Finishes)[]).flatMap((key) => {
    const geometry = b[key].geometry()
    if (!geometry.attributes.position.count) return []
    const g = key === 'rims' ? mergeVertices(geometry.deleteAttribute('normal'), 1e-6) : geometry
    if (g !== geometry) {
      g.computeVertexNormals()
      // Triangulation of the five lug holes makes long thin faces. Keep
      // their normals perpendicular to the flat machined centre.
      const { position, normal } = g.attributes
      const cap = sport ? 0.059 : 0.081
      for (let i = 0; i < position.count; i++) {
        const r = Math.hypot(position.getX(i), position.getY(i))
        if (Math.abs(position.getZ(i) - cap) < 1e-6 && r <= 0.078001) normal.setXYZ(i, 0, 0, 1)
      }
      geometry.dispose()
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
  for (const rear of [false, true]) {
    const radius = 0.334,
      half = sport ? (rear ? 0.1485 : 0.129) : 0.122
    const lip = sport ? 0.2255 : 0.2025
    const x = rear ? 1.471 : -1.471
    const z = rear ? 0.7455 : 0.758
    const moving = batches(),
      fixed = batches()
    const size = sport ? (rear ? '295/35R17' : '255/45R17') : 'F60-15'
    addTire(moving, radius - 0.00025, half - 0.00025, lip, size, rear)
    addAlloy(moving, lip, rear, sport)
    addBrakes(moving, fixed, rear, sport)
    const rotatingParts = parts(moving, finishes, sport)
    const stationaryParts = parts(fixed, finishes, sport)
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

// Coordinates are local to a 10 unit cap height. Counters (inner rings)
// have reversed winding because the punching die cuts into the letter.
const ring = [
  [2, 0, 0, 2, 0, 8, 2, 10, 6, 10, 8, 8, 8, 2, 6, 0],
  [3.2, 2.3, 4.8, 2.3, 5.4, 3.4, 5.4, 6.6, 4.8, 7.7, 3.2, 7.7, 2.6, 6.6, 2.6, 3.4],
]
const glyphs: Record<string, number[][]> = {
  A: [
    [0, 0, 2.35, 10, 5.65, 10, 8, 0, 5.35, 0, 5, 1.85, 3, 1.85, 2.65, 0],
    [3.25, 3.95, 4.75, 3.95, 4, 7.4],
  ],
  B: [
    [0, 0, 0, 10, 6.5, 10, 8, 8.5, 8, 6.5, 6.5, 5, 8, 3.8, 8, 1.5, 6.5, 0],
    [2.6, 2, 4.7, 2, 5.3, 2.55, 5.3, 3.55, 4.85, 4, 2.6, 4],
    [2.6, 6, 4.7, 6, 5.3, 6.55, 5.3, 7.55, 4.85, 8, 2.6, 8],
  ],
  D: [
    [0, 0, 0, 10, 5.5, 10, 8, 7.5, 8, 2.5, 5.5, 0],
    [2.6, 2.3, 4.4, 2.3, 5.4, 3.55, 5.4, 6.45, 4.4, 7.7, 2.6, 7.7],
  ],
  E: [
    [
      0, 0, 0, 10, 7.6, 10, 7.6, 7.7, 2.6, 7.7, 2.6, 6.14, 6.6, 6.14, 6.6, 3.9, 2.6, 3.9, 2.6, 2.3, 7.6,
      2.3, 7.6, 0,
    ],
  ],
  F: [[0, 0, 0, 10, 7.6, 10, 7.6, 7.7, 2.6, 7.7, 2.6, 5.91, 6.6, 5.91, 6.6, 3.61, 2.6, 3.61, 2.6, 0]],
  G: [
    [
      2, 0, 0, 2, 0, 8, 2, 10, 6.2, 10, 8, 8.2, 8, 6.4, 5.25, 6.4, 5.25, 7.1, 4.7, 7.7, 3.2, 7.7, 2.6,
      6.8, 2.6, 3.15, 3.35, 2.3, 5.35, 2.3, 5.35, 3.7, 4, 3.7, 4, 5.46, 8, 5.46, 8, 0, 6.8, 0, 6.25,
      0.55, 5.7, 0,
    ],
  ],
  L: [[0, 0, 0, 10, 2.7, 10, 2.7, 2.3, 7.6, 2.3, 7.6, 0]],
  N: [[0, 0, 0, 10, 2.6, 10, 5.6, 4.5, 5.6, 10, 8, 10, 8, 0, 5.4, 0, 2.4, 5.5, 2.4, 0]],
  O: ring,
  P: [
    [0, 0, 0, 10, 6, 10, 8, 8.2, 8, 5, 6, 3.2, 2.6, 3.2, 2.6, 0],
    [2.6, 5.5, 4.55, 5.5, 5.4, 6.1, 5.4, 7.1, 4.55, 7.7, 2.6, 7.7],
  ],
  R: [
    [0, 0, 0, 10, 6.1, 10, 8, 8.15, 8, 5.9, 6.55, 4.1, 8.21, 0, 5.32, 0, 4.03, 3.6, 2.6, 3.6, 2.6, 0],
    [2.6, 5.65, 4.68, 5.65, 5.4, 6.25, 5.4, 7.1, 4.6, 7.7, 2.6, 7.7],
  ],
  S: [
    [
      1.55, 0, 0, 1.5, 0, 3.35, 2.6, 3.35, 2.6, 2.7, 3.26, 2.06, 4.91, 2.06, 5.32, 2.68, 5.32, 3.47, 4.9,
      3.89, 1.49, 4.6, 0, 6, 0, 8.31, 1.65, 10, 6.4, 10, 8, 8.35, 8, 6.85, 5.36, 6.85, 5.36, 7.34, 4.9,
      7.94, 3.12, 7.94, 2.6, 7.44, 2.6, 6.78, 3.1, 6.27, 6.61, 5.42, 8, 4.08, 8, 1.6, 6.46, 0,
    ],
  ],
  T: [[0, 7.7, 0, 10, 8, 10, 8, 7.7, 5.35, 7.7, 5.35, 0, 2.65, 0, 2.65, 7.7]],
  U: [
    [
      2, 0, 0, 2, 0, 10, 2.6, 10, 2.6, 3.29, 3.38, 2.32, 4.62, 2.32, 5.4, 3.29, 5.4, 10, 8, 10, 8, 2, 6,
      0,
    ],
  ],
  Y: [[0, 10, 2.7, 10, 4, 6.35, 5.34, 10, 8, 10, 5.31, 3.99, 5.31, 0, 2.69, 0, 2.69, 3.99]],
  '^': [
    [
      0.03, 10, 1.68, 9.56, 3.6, 7.7, 5.36, 7.3, 7.51, 6.17, 7.91, 4.6, 6.74, 4.42, 7.18, 2.4, 10, -0.8,
      6.19, 0.21, 2.36, 3.35, 1.74, 3.44, 1.6, 4.04, 4, 5.04, 2.27, 5.66, 0.4, 7.06, 2.3, 6.7, 1.11,
      8.22, 2.22, 7.99,
    ],
  ],
  ' ': [],
  '-': [[0, 4, 0, 6, 8, 6, 8, 4]],
  '/': [[0, 0, 5.5, 10, 8, 10, 2.5, 0]],
  '0': ring,
  '1': [[1.4, 6.9, 3.8, 10, 6, 10, 6, 0, 3.4, 0, 3.4, 6.4, 1.4, 5.7]],
  '2': [
    [
      0, 0, 0, 2.45, 5.2, 6.77, 5.2, 7.48, 4.87, 7.86, 3.13, 7.86, 2.6, 7.24, 2.6, 6.56, 0, 6.56, 0,
      8.21, 1.74, 10, 6.35, 10, 8, 8.24, 8, 6.1, 3.38, 2.18, 8, 2.18, 8, 0,
    ],
  ],
  '3': [
    [
      1.7, 0, 0, 1.81, 0, 3.21, 2.57, 3.21, 2.98, 2.22, 4.9, 2.22, 5.46, 2.8, 5.46, 3.53, 4.65, 4.12,
      2.8, 4.12, 2.8, 5.95, 4.65, 5.95, 5.46, 6.58, 5.46, 7.23, 4.9, 7.8, 2.98, 7.8, 2.57, 6.91, 0, 6.91,
      0, 8.29, 1.7, 10, 6.5, 10, 8, 8.4, 8, 6.02, 6.57, 4.9, 8, 3.51, 8, 1.53, 6.5, 0,
    ],
  ],
  '4': [
    [0, 2, 0, 4, 3.82, 10, 6.8, 10, 6.8, 4.14, 8, 4.14, 8, 2, 6.8, 2, 6.8, 0, 4.39, 0, 4.39, 2],
    [2.32, 4.14, 4.39, 4.14, 4.39, 7.39],
  ],
  '5': [
    [
      1.74, 0, 0, 1.73, 0, 3.1, 2.54, 3.1, 2.9, 2.22, 4.91, 2.22, 5.37, 2.75, 5.37, 4.22, 4.93, 4.65,
      3.2, 4.65, 2.69, 4.1, 0, 4.1, 0.3, 10, 7.49, 10, 7.49, 7.8, 2.78, 7.8, 2.73, 6.34, 6.27, 6.34, 8,
      4.75, 8, 1.62, 6.29, 0,
    ],
  ],
  '6': [
    [
      1.73, 0, 0, 1.77, 0, 8.13, 1.76, 10, 6.4, 10, 8, 8.31, 8, 7, 5.6, 7, 4.84, 7.89, 3.2, 7.89, 2.61,
      7.24, 2.61, 6.07, 6.3, 6.07, 8, 4.6, 8, 1.7, 6.3, 0,
    ],
    [2.62, 3.96, 2.62, 2.67, 3.15, 2.15, 4.73, 2.15, 5.42, 2.76, 5.42, 3.51, 4.9, 3.96],
  ],
  '7': [[0, 7.7, 0, 10, 8, 10, 8, 7.8, 4.3, 0, 1.49, 0, 5.1, 7.7]],
  '9': [
    [
      6.21, 0, 8, 1.82, 8, 8.3, 6.29, 10, 1.68, 10, 0, 8.4, 0, 5.4, 1.7, 3.92, 5.4, 3.92, 5.4, 2.77,
      4.88, 2.12, 3.16, 2.12, 2.5, 3, 0, 3, 0, 1.68, 1.6, 0,
    ],
    [5.39, 6, 5.39, 7.3, 4.85, 7.91, 3.22, 7.91, 2.58, 7.21, 2.58, 6.58, 3.1, 6],
  ],
}
function lettering(
  batch: Batch,
  text: string,
  phase: number,
  height: number,
  advance: number,
  z: number,
  radius: number,
) {
  for (let index = 0; index < text.length; index++) {
    const letter = glyphs[text[index]]
    if (!letter.length) continue
    const paths = letter.map((points) => {
      const path: THREE.Vector2[] = []
      for (let i = 0; i < points.length; i += 2) {
        const x = (points[i] - 4 + (points[i + 1] - 5) * 0.074) * height * 0.104
        const y = (points[i + 1] - 5) * height * 0.1
        const a = phase - ((index - 0.5 * (text.length - 1)) * advance + x) / radius
        path.push(new THREE.Vector2((radius + y) * cos(a), (radius + y) * sin(a)))
      }
      return path
    })
    batch.badge(paths[0], paths.slice(1), z)
  }
}

function addAlloy(b: Batches, lip: number, rear: boolean, sport: boolean) {
  const angle = PI / 2 + (rear ? -0.139 : 0.186)
  const edge = sport ? (rear ? 0.127 : 0.105) : 0.099
  const throat = sport ? 0.191 : 0.147
  b.hub.lathe([
    [lip, -edge + 0.011],
    [lip, -edge + 0.004],
    [lip - 0.002, -edge],
    [lip - 0.012, -edge],
    [lip - 0.014, -edge + 0.002],
    [lip - 0.018, -edge + 0.015],
    [lip - 0.022, -0.032],
    [lip - 0.022, 0.014],
    [throat, 0.024],
    [throat, sport ? 0.051 : 0.041],
  ])
  if (sport) addTorqThrust(b, angle, edge)
  else addRallye(b, angle, edge)
  addValve(b, angle + PI / 2, lip - 0.015, edge - 0.008)
}

function addTorqThrust(b: Batches, angle: number, edge: number) {
  b.silver.lathe(
    [
      [0.191, 0.051],
      [0.191, 0.056],
      [0.193, 0.06],
      [0.198, 0.062],
      [0.201, 0.064],
      [0.202, 0.068],
      [0.203, edge - 0.031],
      [0.205, edge - 0.019],
      [0.207, edge - 0.014],
      [0.211, edge - 0.011],
      [0.212, edge - 0.005],
      [0.213, edge - 0.004],
      [0.215, edge - 0.003],
      [0.216, edge - 0.0045],
      [0.218, edge - 0.0049],
      [0.219, edge - 0.002],
      [0.221, edge],
      [0.224, edge],
      [0.2255, edge - 0.001],
      [0.226, edge - 0.004],
      [0.2255, edge - 0.017],
      [0.222, edge - 0.02],
    ],
    96,
  )
  b.rims.lathe(
    [
      [0.071, 0.059],
      [0.073, 0.0588],
      [0.075, 0.057],
      [0.076, 0.053],
      [0.076, 0.029],
      [0.074, 0.024],
      [0.064, 0.024],
    ],
    80,
    0,
    0,
    angle,
  )
  for (let i = 0; i < 5; i++) b.rims.castSpoke(angle + (TAU * i) / 5)
  addHub(b, 0.059, angle + PI / 5, true)
}

function addRallye(b: Batches, angle: number, edge: number) {
  // A rolled outer rim closes on the bottom of the stamped disc. The
  // narrow top edge is polished in contrast to the satin interior.
  b.silver.lathe(
    [
      [0.147, 0.041],
      [0.149, 0.039],
      [0.152, 0.041],
      [0.153, 0.047],
      [0.154, 0.049],
      [0.156, 0.048],
      [0.159, 0.043],
      [0.16, 0.042],
      [0.161, 0.043],
      [0.162, 0.046],
      [0.163, 0.05],
      [0.168, 0.064],
      [0.176, 0.081],
      [0.181, 0.087],
      [0.185, 0.09],
      [0.189, 0.091],
      [0.191, 0.092],
      [0.192, 0.094],
      [0.193, 0.096],
      [0.196, edge - 0.0002],
      [0.199, edge],
      [0.201, edge - 0.001],
      [0.2025, edge - 0.003],
      [0.2025, edge - 0.012],
      [0.201, edge - 0.016],
    ],
    96,
  )
  b.dark.lathe(
    [
      [0.148, 0.044],
      [0.149, 0.0435],
      [0.151, 0.043],
      [0.152, 0.0435],
    ],
    96,
  )
  b.rims.lathe(
    [
      [0.083, 0.066],
      [0.084, 0.073],
      [0.085, 0.078],
      [0.086, 0.079],
      [0.088, 0.08],
      [0.092, 0.08],
    ],
    96,
  )
  for (let i = 0; i < 10; i++) b.rims.opening(angle + (i * PI) / 5)
  b.dark.lathe(
    [
      [0.08, 0.078],
      [0.083, 0.078],
      [0.085, 0.074],
    ],
    80,
  )
  b.silver.lathe(
    [
      [0.077, 0.081],
      [0.078, 0.082],
      [0.08, 0.0826],
      [0.082, 0.0818],
      [0.083, 0.08],
      [0.083, 0.076],
    ],
    80,
  )
  addHub(b, 0.081, angle, false)
}

function addHub(b: Batches, z: number, angle: number, sport: boolean) {
  const circle = (r: number, n: number, x = 0, y = 0) =>
    Array.from(
      { length: n },
      (_, i) => new THREE.Vector2(x + r * cos((TAU * i) / n), y + r * sin((TAU * i) / n)),
    )
  const center = sport ? b.rims : b.cap
  const holes = [circle(0.036, 48)]
  for (let i = 0; i < 5; i++) {
    const a = angle + (i * TAU) / 5,
      x = 0.05715 * cos(a),
      y = 0.05715 * sin(a)
    holes.push(circle(0.0169, 24, x, y))
    center.lathe(
      [
        [0.0149, z - 0.007],
        [0.015, z - 0.002],
        [0.0155, z - 0.0006],
        [0.0169, z],
      ],
      24,
      x,
      y,
    )
    b.dark.lathe(
      [
        [0.0002, z - 0.01],
        [0.0147, z - 0.01],
        [0.0149, z - 0.003],
      ],
      20,
      x,
      y,
    )
    // Each nut sits in its own recess with the cap proud of the ring.
    b.silver.lathe(
      [
        [0.009, z + 0.006],
        [0.0116, z + 0.0045],
        [0.0119, z + 0.003],
        [0.0119, z - 0.009],
      ],
      6,
      x,
      y,
      a,
    )
    b.silver.lathe(
      [
        [0.0002, z + 0.011],
        [0.003, z + 0.0107],
        [0.006, z + 0.0096],
        [0.008, z + 0.0083],
        [0.0095, z + 0.0063],
        [0.01, z + 0.003],
      ],
      16,
      x,
      y,
    )
  }
  center.plate(circle(sport ? 0.071 : 0.078, 80), z, holes)
  if (!sport) {
    for (let i = 0; i < 5; i++) {
      const a = angle + (i * TAU) / 5
      const x = 0.05715 * cos(a),
        y = 0.05715 * sin(a)
      b.cap.lathe(
        [
          [0.0167, z],
          [0.0174, z + 0.0004],
          [0.0181, z + 0.00018],
          [0.01865, z],
        ],
        24,
        x,
        y,
      )
    }
  }
  if (sport) {
    b.silver.lathe(
      [
        [0.0001, z + 0.046],
        [0.018, z + 0.046],
        [0.024, z + 0.044],
        [0.026, z + 0.042],
        [0.027, z + 0.04],
        [0.028, z + 0.014],
        [0.029, z + 0.009],
        [0.032, z + 0.007],
        [0.035, z + 0.007],
        [0.036, z + 0.005],
        [0.037, z],
        [0.037, z - 0.002],
      ],
      64,
    )
    for (let i = 0; i < 5; i++) {
      const a = angle + ((i + 0.5) * TAU) / 5,
        x = 0.036 * cos(a),
        y = 0.036 * sin(a)
      b.silver.lathe(
        [
          [0.0001, z + 0.0075],
          [0.0036, z + 0.0075],
          [0.004, z + 0.0069],
          [0.0045, z + 0.006],
          [0.0046, z],
        ],
        12,
        x,
        y,
      )
      b.dark.disc(x, y, z + 0.0077, 0.0024, 6)
    }
    b.hub.disc(0, 0, z + 0.0461, 0.0179, 40)
    b.silver.lathe(
      [
        [0.012, z + 0.04615],
        [0.013, z + 0.04645],
        [0.014, z + 0.0462],
      ],
      40,
    )
    for (let i = 0; i < 3; i++)
      b.silver.letterStroke(-0.006 + i * 0.004, -0.005, -0.002 + i * 0.004, 0.005, 0.00115, z + 0.0464)
  } else {
    b.cap.lathe(
      [
        [0.023, z + 0.02],
        [0.026, z + 0.018],
        [0.031, z + 0.013],
        [0.032, z + 0.011],
        [0.034, z + 0.006],
        [0.036, z],
      ],
      64,
    )
    b.silver.lathe(
      [
        [0.0001, z + 0.026],
        [0.007, z + 0.0258],
        [0.017, z + 0.025],
        [0.021, z + 0.0243],
        [0.022, z + 0.024],
        [0.0225, z + 0.0232],
        [0.023, z + 0.022],
        [0.024, z + 0.022],
        [0.0245, z + 0.023],
        [0.0255, z + 0.023],
        [0.026, z + 0.022],
        [0.026, z + 0.018],
        [0.026, z + 0.015],
      ],
      68,
    )
    b.dark.lathe(
      [
        [0.0226, z + 0.023],
        [0.0235, z + 0.023],
      ],
      68,
    )
  }
}
