import * as THREE from 'three'
import { tex, bell, smooth, mix } from './geometry'
import type { Style } from './car'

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

  // Two types of opening alternate around the centre. The narrow one
  // separates paired spokes, the larger one exposes the brake assembly.
  // At each sector boundary the final loft has matching radii and height.
  opening(
    angle: number,
    narrow: boolean,
    inner: number,
    outer: number,
    race: boolean,
    face: (radius: number) => number,
  ) {
    const first = this.vertices.length / 3,
      n = 32
    const small = race ? 0.105 : 0.091
    const sector = narrow ? small : PI / 10 - small
    const start = inner + (narrow ? (race ? 0.009 : 0.021) : 0.006)
    const end = outer - (narrow ? 0.005 : 0.003)
    const rows = [
      [0.0, -0.027, 0.73],
      [0.0, -0.027, 0],
      [0.0, -0.003, 0],
      [0.00035, -0.00135, 0],
      [0.0012, -0.00045, 0],
      [0.00225, 0, 0],
      [0.00225, 0, 0.42],
      [0.00225, 0, 1],
    ]
    for (const [index, [d, dz, blend]] of rows.entries()) {
      for (let i = 0; i < n; i++) {
        const a = (i * TAU) / n,
          x = cos(a),
          y = sin(a)
        const edge = Math.max(Math.abs(x), Math.abs(y))
        const t = 0.5 + (0.5 * x) / edge
        const u = Math.sign(x) * Math.abs(x) ** (narrow ? 0.512 : 0.388)
        const v = Math.sign(y) * Math.abs(y) ** (narrow ? 0.661 : 0.424)
        const r0 = mix(start - d, end + d, (1 + u) * 0.5)
        const r = mix(r0, mix(inner, outer, t), blend)
        const k = (r0 - start) / (end - start)
        const width = narrow
          ? race
            ? 0.0089 + 0.0047 * k
            : 0.0062 + 0.0034 * k
          : r0 * sector - (race ? 0.006 : 0.0058) + (race ? 0.0008 : 0.0046) * k
        const phi = angle + mix(((width + d) * v) / r0, (sector * y) / edge, blend)
        this.point(r * cos(phi), r * sin(phi), face(r) + dz)
      }
      if (index) this.stitch(first + (index - 1) * n, n)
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
  plate(outline: THREE.Vector2[], z: number, holes: THREE.Vector2[][] = [], reverse = false) {
    const triangles = THREE.ShapeUtils.triangulateShape(outline, holes)
    const offset = this.vertices.length / 3
    for (const v of [...outline, ...holes.flat()]) this.point(v.x, v.y, z)
    for (const [a, b, c] of triangles)
      this.triangles.push(offset + a, offset + (reverse ? c : b), offset + (reverse ? b : c))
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

function steelFinish() {
  const m = material('Vented steel discs', 0xffffff, 0.51, 0.546)
  // Deterministic flecks and concentric brake-pad tracks, baked into the exported map.
  m.map = tex(512, 512, (c) => {
    let state = 3529
    const random = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296
    const img = c.createImageData(512, 512)
    const data = img.data
    for (let y = 0; y < 512; y++)
      for (let x = 0; x < 512; x++) {
        const i = (x + y * 512) * 4
        const radial = Math.hypot(x - 256, y - 256)
        const mix =
          92 + 7 * Math.sin(radial * 1.213) + 3 * Math.sin(radial * 2.916) + 32 * (random() - 0.5)
        data[i] = mix
        data[i + 1] = mix + 4
        data[i + 2] = mix + 9
        data[i + 3] = 255
      }
    c.putImageData(img, 0, 0)
    for (let i = 0; i < 14100; i++) {
      const a = random() * TAU
      const r = random() * 198 + 65
      c.strokeStyle = random() > 0.64 ? '#9a9ca470' : '#13151e77'
      c.beginPath()
      c.arc(256, 256, r, a, a + 0.005 + 0.017 * random())
      c.lineWidth = 0.6 + random() * 0.7
      c.stroke()
    }
  })
  return m
}

// One small, deterministic texture for the rubber compound. Fine grain and
// patches of abraded rubber use the same local coordinates on all four tyres.
let compound: THREE.CanvasTexture | undefined
function rubberGrain() {
  return (compound ??= tex(384, 384, (ctx) => {
    const field = ctx.createImageData(384, 384)
    let seed = 198467
    const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
    const sample = new Float32Array(64 * 64).map(() => random() - 0.5)
    const at = (x: number, y: number) => sample[(x & 63) + 64 * (y & 63)]
    const noise = (x: number, y: number) => {
      const i = Math.floor(x),
        j = Math.floor(y),
        u = x - i,
        v = y - j
      return (
        ((1 - u) * at(i, j) + u * at(i + 1, j)) * (1 - v) +
        ((1 - u) * at(i, j + 1) + u * at(i + 1, j + 1)) * v
      )
    }
    for (let j = 0; j < 384; j++)
      for (let i = 0; i < 384; i++) {
        const k = (i + 384 * j) * 4
        const d = Math.hypot(i - 192, j - 192)
        const dust = 22 * noise(i / 6, j / 6) + 15 * noise(i / 24, j / 24)
        const wear = smooth(140, 164, d)
        const level = 204 + dust + (random() - 0.5) * (41 + 18 * wear) + 10 * wear
        field.data[k] = level + 3 * wear
        field.data[k + 1] = level
        field.data[k + 2] = level - 4 * wear
        field.data[k + 3] = 255
      }
    ctx.putImageData(field, 0, 0)
  }))
}

function createFinishes(style: Style) {
  const race = style !== 'plain',
    alms = style === 'motorsport'
  const tire = material('Rubber', 0x2d2d2f, 0.009, 0.788)
  tire.map = rubberGrain()
  return {
    rims: material(
      race ? 'BBS • magnesium' : 'BMW M • forged alloy',
      alms ? 0xe2e1dd : race ? 0xe3e3e7 : 0xd5d6d8,
      race ? 0.59 : 0.78,
      race ? 0.29 : 0.213,
    ),
    silver: material('Machined edge', 0xe1e1e3, 0.85, 0.185),
    calipers: material('Brembo • monobloc', race ? 0x434d59 : 0x2b2c30, 0.43, 0.36),
    tire,
    molded: material('Raised tyre markings', 0x353437, 0.01, 0.661),
    stencil: material('Michelin • sidewall', alms ? 0xe5e1c3 : 0xa29171, 0.021, 0.651),
    hub: material('Titanium', 0x3b414b, 0.6, 0.385),
    dark: material('Recesses', 0x090b0f, 0.076, 0.642),
    rotor: steelFinish(),
    accent: material(
      race ? 'BBS • plaque' : 'BMW • blue enamel',
      race ? 0xc72218 : 0x157cc7,
      0.18,
      0.26,
    ),
    enamel: material('Ceramic white', 0xf3f5fa, 0.11, 0.319),
  }
}
type Finishes = ReturnType<typeof createFinishes>
type Batches = Record<keyof Finishes, Batch>
function batches(finishes: Finishes): Batches {
  return Object.fromEntries(Object.keys(finishes).map((key) => [key, new Batch()])) as Batches
}

const alphabet: Record<string, number[][]> = {
  C: [[3.2, 4.4, 2.6, 5, 0.7, 5, 0, 4.3, 0, 0.7, 0.7, 0, 2.6, 0, 3.2, 0.6]],
  L: [[0, 5, 0, 0, 3.15, 0]],
  '9': [
    [
      0, 0, 1.8, 0, 3.2, 1.4, 3.2, 4.3, 2.5, 5, 0.7, 5, 0, 4.3, 0, 3.1, 0.7, 2.4, 2.5, 2.4, 3.2,
      3.1,
    ],
  ],
  ' ': [],
  W: [[0, 5, 0.58, 0, 1.57, 2.77, 2.66, 0, 3.2, 5]],
  B: [
    [0, 0, 0, 5, 2.5, 5, 3.2, 4.3, 3.2, 3.2, 2.5, 2.5, 0, 2.5],
    [2.5, 2.5, 3.2, 1.8, 3.2, 0.7, 2.5, 0, 0, 0],
  ],
  E: [
    [3.2, 0, 0, 0, 0, 5, 3.2, 5],
    [0, 2.5, 2.7, 2.5],
  ],
  F: [
    [0, 0, 0, 5, 3.2, 5],
    [0, 2.5, 2.7, 2.5],
  ],
  G: [[3.1, 4.4, 2.5, 5, 0.7, 5, 0, 4.3, 0, 0.7, 0.7, 0, 2.5, 0, 3.2, 0.7, 3.2, 2.5, 1.8, 2.5]],
  I: [[1.6, 0, 1.6, 5]],
  P: [[0, 0, 0, 5, 2.5, 5, 3.2, 4.3, 3.2, 3.2, 2.5, 2.5, 0, 2.5]],
  S: [
    [
      3.2, 4.5, 2.6, 5, 0.6, 5, 0, 4.4, 0, 3.15, 0.6, 2.55, 2.6, 2.55, 3.2, 1.95, 3.2, 0.6, 2.6, 0,
      0.6, 0, 0, 0.6,
    ],
  ],
  T: [
    [0, 5, 3.2, 5],
    [1.6, 5, 1.6, 0],
  ],
  '0': [[0, 0.7, 0, 4.3, 0.7, 5, 2.5, 5, 3.2, 4.3, 3.2, 0.7, 2.5, 0, 0.7, 0, 0, 0.7]],
  '1': [[0.7, 4, 1.8, 5, 1.8, 0]],
  '4': [[2.45, 0, 2.45, 5, 0, 1.66, 3.35, 1.66]],
  '3': [
    [
      0, 0.5, 0.7, 0, 2.5, 0, 3.2, 0.7, 3.2, 1.8, 2.52, 2.5, 0.98, 2.5, 2.52, 2.5, 3.2, 3.2, 3.2,
      4.3, 2.5, 5, 0.7, 5, 0, 4.5,
    ],
  ],
  '6': [
    [
      3.2, 4.5, 2.4, 5, 0.6, 5, 0, 4.3, 0, 0.7, 0.7, 0, 2.5, 0, 3.2, 0.7, 3.2, 2.2, 2.5, 2.9, 0.7,
      2.9, 0, 2.2,
    ],
  ],
  '7': [[0, 5, 3.2, 5, 0.68, 0]],
  '8': [
    [
      0.7, 2.5, 0, 3.2, 0, 4.3, 0.7, 5, 2.5, 5, 3.2, 4.3, 3.2, 3.2, 2.5, 2.5, 0.7, 2.5, 0, 1.8, 0,
      0.7, 0.7, 0, 2.5, 0, 3.2, 0.7, 3.2, 1.8, 2.5, 2.5,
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

// The radial shoulder flows into a narrow bead at the polished lip.
function addTire(b: Batches, radius: number, half: number, lip: number, size: string, gt = false) {
  const arc = lip + 0.44 * (radius - lip)
  const outside: Profile = [
    [lip - 0.015, half - 0.036],
    [lip - 0.007, half - 0.022],
    [lip, half - 0.013],
    [lip + 0.003, half - 0.009],
    [lip + 0.005, half - 0.006],
    [lip + 0.007, half - 0.0025],
    [lip + 0.009, half - 0.0006],
    [lip + 0.012, half],
    [arc + 0.007, half],
    [arc + 0.01, half - 0.0003],
    [radius - 0.031, half - 0.0031],
    [radius - 0.023, half - 0.006],
    [radius - 0.014, half - 0.01],
    [radius - 0.007, half - 0.016],
    [radius - 0.002, half - 0.024],
    [radius, half - 0.034],
  ]

  const tread: Profile = []
  if (!gt)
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

  if (!gt)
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
      if (i % 2 === 0) {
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
        a + 0.034,
        cut.map(([r, z, t]) => [r, -z, t]),
        0.0054,
      )
    }

  for (const [r, z] of [
    [lip + 0.006, half - 0.0032],
    [radius - 0.032, half - 0.0025],
  ]) {
    b.molded.lathe(
      [
        [r - 0.0012, z - 0.0011],
        [r, z + 0.00053],
        [r + 0.0011, z - 0.0005],
      ],
      96,
    )
  }
  for (let i = 0; i < 32; i++) {
    b.molded.lathe(
      [
        [radius - 0.032, half - 0.0021],
        [radius - 0.028, half - 0.0041],
      ],
      2,
      0,
      0,
      (i * TAU) / 32,
      0.004,
    )
  }
  const point = (a: number, r: number): [number, number] => [r * cos(a), r * sin(a)]
  const text = (
    batch: Batch,
    t: string,
    center: number,
    r: number,
    scale: number,
    fontWidth: number,
    z: number,
  ) =>
    lettering(
      batch,
      t,
      (x, y) => point(center - (x + y * 0.219) * 0.0152 * scale, r + y * 0.00314 * scale),
      z,
      fontWidth,
    )

  const start = 2.01
  const brand = gt ? b.stencil : b.molded
  text(brand, 'MICHELIN', start, arc, gt ? 1.29 : 1.05, gt ? 0.0027 : 0.00123, half + 0.00035)
  if (gt) {
    for (const shift of [-0.0155, 0.0155]) {
      brand.lathe(
        [
          [arc + shift - 0.0013, half + 0.0003],
          [arc + shift + 0.0013, half + 0.0003],
        ],
        12,
        0,
        0,
        start + 0.361,
        0.204,
      )
    }
    for (const a of [start - 0.781, start + 2.16])
      brand.lathe(
        [
          [arc + 0.002, half + 0.00031],
          [arc + 0.009, half + 0.0003],
        ],
        4,
        0,
        0,
        a,
        0.089,
      )
  }
  text(b.molded, gt ? 'RACING' : 'PILOT SPORT', start + PI, arc, 0.955, 0.00119, half + 0.00035)
  text(b.molded, size, start + PI / 2, arc, 0.762, 0.00093, half + 0.00022)
  text(b.molded, 'RADIAL', start - PI / 2, arc, 0.701, 0.00083, half + 0.00021)
}
function lettering(
  b: Batch,
  text: string,
  point: (x: number, y: number) => [number, number],
  z: number,
  width: number,
) {
  const offset = (5 * text.length - 1.8) / 2
  for (let j = 0; j < text.length; j++) {
    const shift = j * 5 - offset
    for (const line of alphabet[text[j]]) {
      for (let k = 2; k < line.length; k += 2) {
        const [x, y] = point(line[k - 2] + shift, line[k - 1] - 2.5)
        const [u, v] = point(line[k] + shift, line[k + 1] - 2.5)
        b.letterStroke(x, y, u, v, width, z)
      }
    }
  }
}

function circle(r: number, n: number, x = 0, y = 0) {
  return Array.from(
    { length: n },
    (_, i) => new THREE.Vector2(x + r * cos((i * TAU) / n), y + r * sin((i * TAU) / n)),
  )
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

function stud(b: Batches, a: number, h: number) {
  const x = 0.06 * cos(a),
    y = 0.06 * sin(a)
  b.rims.lathe(
    [
      [0.014, h - 0.008],
      [0.0146, h - 0.003],
      [0.0161, h - 0.0007],
      [0.0168, h],
    ],
    18,
    x,
    y,
  )
  b.hub.lathe(
    [
      [0.0129, h - 0.021],
      [0.014, h - 0.008],
    ],
    18,
    x,
    y,
  )
  b.dark.disc(x, y, h - 0.0202, 0.0133, 18)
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
  return circle(0.0168, 18, x, y)
}

// Five bolts on a 120 mm circle, surrounding the blue-and-white roundel.
function roadCap(b: Batches, h: number) {
  const holes = [circle(0.0335, 60)]
  for (let i = 0; i < 5; i++) holes.push(stud(b, PI / 2 + (i * TAU) / 5, h))
  b.rims.plate(circle(0.079, 80), h, holes)
  b.rims.lathe(
    [
      [0.077, h - 0.034],
      [0.079, h - 0.03],
      [0.079, h - 0.002],
      [0.079, h],
    ],
    80,
  )
  b.silver.lathe(
    [
      [0.03, h + 0.004],
      [0.032, h + 0.0035],
      [0.0335, h],
      [0.0335, h - 0.014],
    ],
    60,
  )
  b.dark.disc(0, 0, h + 0.0041, 0.0303, 60)
  b.enamel.disc(0, 0, h + 0.00425, 0.0198, 60)
  for (const a of [PI / 2, 1.5 * PI])
    b.accent.lathe(
      [
        [0.00005, h + 0.00441],
        [0.0193, h + 0.00441],
      ],
      15,
      0,
      0,
      a,
      PI / 2,
    )
  lettering(
    b.enamel,
    'BMW',
    (x, y) => {
      const t = PI / 2 - x * 0.114,
        r = 0.0246 + y * 0.00126
      return [cos(t) * r, sin(t) * r]
    },
    h + 0.00453,
    0.00071,
  )
}

function centreLock(b: Batches, h: number) {
  b.rims.lathe(
    [
      [0.031, h - 0.052],
      [0.042, h - 0.052],
      [0.047, h - 0.051],
      [0.052, h - 0.048],
      [0.056, h - 0.042],
      [0.066, h - 0.015],
      [0.071, h - 0.008],
      [0.078, h - 0.003],
      [0.084, h - 0.001],
      [0.093, h],
      [0.0931, h],
      [0.0931, h - 0.029],
      [0.072, h - 0.053],
      [0.063, h - 0.064],
      [0.034, h - 0.064],
    ],
    100,
  )
  b.hub.lathe(
    [
      [0.017, h - 0.033],
      [0.024, h - 0.032],
      [0.034, h - 0.035],
      [0.037, h - 0.037],
      [0.037, h - 0.052],
      [0.03, h - 0.056],
    ],
    48,
  )
  b.dark.lathe(
    [
      [0.014, h - 0.029],
      [0.015, h - 0.011],
      [0.018, h - 0.008],
      [0.023, h - 0.008],
      [0.027, h - 0.012],
      [0.027, h - 0.034],
    ],
    6,
  )
  b.silver.lathe(
    [
      [0.01, h - 0.01],
      [0.011, h - 0.004],
      [0.013, h - 0.004],
      [0.014, h - 0.007],
      [0.014, h - 0.021],
    ],
    32,
  )
  b.dark.disc(0, 0, h - 0.0098, 0.0112, 24)
  b.silver.lathe(
    [
      [0.007, h - 0.0045],
      [0.0078, h - 0.002],
      [0.009, h - 0.002],
      [0.01, h - 0.005],
    ],
    20,
    0.019,
    0,
  )
}

function alloy(b: Batches, half: number, lip: number, rear: boolean, style: Style) {
  const race = style !== 'plain'
  const edge = half - 0.006,
    inner = race ? 0.093 : 0.079,
    outer = lip - 0.0125
  const face = (r: number) => {
    const k = (r - inner) / (outer - inner)
    const drop = race ? (rear ? 0.014 : 0.009) : rear ? 0.041 : 0.033
    return edge - 0.0045 - drop * (1 - k) ** 2 + (race ? 0.003 : 0.011) * sin(k * PI)
  }
  if (race) centreLock(b, face(inner))
  else roadCap(b, face(inner))
  for (let i = 0; i < 10; i++) {
    const a = (TAU * i) / 10
    b.rims.opening(a, true, inner, outer, race, face)
    b.rims.opening(a + PI / 10, false, inner, outer, race, face)
  }
  b.hub.lathe(
    [
      [lip, -edge],
      [outer, -edge],
      [outer - 0.006, -edge + 0.008],
      [outer - 0.0109, -edge + 0.045],
      [outer - 0.0109, edge - 0.037],
      [outer - 0.0026, edge - 0.023],
      [lip, edge - 0.02],
      [lip, -edge],
    ],
    92,
  )
  b.rims.lathe(
    [
      [outer - 0.012, edge - 0.05],
      [outer - 0.0119, edge - 0.036],
      [outer - 0.005, edge - 0.029],
      [outer - 0.0045, edge - 0.012],
      [outer, face(outer)],
      [lip - 0.008, edge - 0.0036],
      [lip - 0.006, edge - 0.001],
      [lip - 0.003, edge],
      [lip - 0.001, edge],
      [lip, edge - 0.003],
      [lip, edge - 0.013],
      [lip - 0.001, edge - 0.02],
    ],
    100,
  )
  b.silver.lathe(
    [
      [lip - 0.005, edge - 0.00035],
      [lip - 0.0035, edge + 0.00031],
      [lip - 0.0019, edge + 0.0003],
      [lip - 0.0003, edge - 0.0019],
    ],
    100,
  )
  valve(b, lip - 0.0103, -PI * 0.303, edge - 0.0035)
  if (race) {
    for (const a of [PI * 0.7, PI * 1.3]) {
      b.accent.lathe(
        [
          [outer + 0.0004, edge - 0.0038],
          [outer + 0.0058, edge - 0.0023],
        ],
        12,
        0,
        0,
        a - 0.075,
        0.15,
      )
      lettering(
        b.enamel,
        'BBS',
        (x, y) => {
          const r = outer + 0.0035 + y * 0.00076,
            theta = a - (x + 0.2 * y) * 0.0081
          return [cos(theta) * r, sin(theta) * r]
        },
        edge - 0.00175,
        0.00054,
      )
    }
  }
}

function drillRotor(b: Batches, radius: number, z: number) {
  const holes = [circle(0.078, 72)]
  for (let i = 0; i < 17; i++) {
    for (let j = 0; j < 4; j++) {
      const a = (i * TAU) / 17 + 0.071 * j
      const r = 0.11 + (j * (radius - 0.125)) / 3
      const x = cos(a) * r,
        y = sin(a) * r
      holes.push(circle(0.0031, 7, x, y))
      b.hub.lathe(
        [
          [0.0026, z - 0.009],
          [0.0026, z - 0.001],
          [0.0031, z],
        ],
        7,
        x,
        y,
      )
      b.dark.disc(x, y, z - 0.0088, 0.0028, 7)
    }
  }
  b.rotor.plate(circle(radius - 0.001, 72), z, holes)
}
function addBrakes(b: Batches, fixed: Batches, half: number, rear: boolean) {
  const z = half - 0.111
  const r = rear ? 0.165 : 0.18
  const inner: Profile = [
    [0.074, z - 0.025],
    [0.076, z - 0.002],
    [0.078, z],
  ]
  b.rotor.lathe(inner, 72)
  drillRotor(b, r, z)
  b.rotor.lathe(
    [
      [r - 0.001, z],
      [r, z - 0.0015],
      [r, z - 0.009],
      [r - 0.012, z - 0.01],
      [r - 0.012, z - 0.019],
      [r, z - 0.02],
      [r, z - 0.025],
      [r - 0.002, z - 0.028],
      [0.075, z - 0.028],
    ],
    72,
  )
  b.hub.lathe(
    [
      [0.0001, z + 0.033],
      [0.069, z + 0.036],
      [0.077, z + 0.014],
      [0.078, z + 0.007],
      [0.084, z + 0.003],
      [0.091, z + 0.001],
      [0.092, z - 0.012],
    ],
    64,
  )
  for (let i = 0; i < 4; i++) {
    const rad = 0.099 + (i * (r - 0.102)) / 3
    b.hub.lathe(
      [
        [rad, z + 0.00016],
        [rad + 0.0006, z + 0.00016],
      ],
      72,
    )
  }

  // Bolted disc hat and opposed caliper bleeders.
  for (let i = 0; i < 12; i++) {
    const a = ((i + 0.5) * TAU) / 12,
      x = cos(a) * 0.0846,
      y = sin(a) * 0.0846
    b.dark.disc(x, y, z + 0.0061, 0.0081, 13)
    b.silver.lathe(
      [
        [0.0029, z + 0.0072],
        [0.0054, z + 0.0081],
        [0.0063, z + 0.0067],
        [0.0063, z + 0.003],
      ],
      13,
      x,
      y,
    )
    b.hub.disc(x, y, z + 0.0073, 0.0031, 6)
  }
  // The cooling vanes are visible along the edge of the rotor.
  for (let i = 0; i < 32; i++) {
    b.hub.lathe(
      [
        [r - 0.013, z - 0.009],
        [r - 0.002, z - 0.009],
        [r - 0.002, z - 0.021],
        [r - 0.013, z - 0.021],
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
    const y = (rear ? 0.086 : 0.108) * k
    path.push([y, -Math.sqrt((r - 0.014) ** 2 - y * y), w * 1.14, face - d, 0.075])
  }
  c.blade(PI / 2, path, 0.006)
  const mark = r - 0.018
  c.blade(
    PI / 2,
    [
      [-0.064, -mark, 0.006, face, 0.008],
      [-0.058, -mark, 0.013, face + 0.006, 0.012],
      [0.058, -mark, 0.013, face + 0.006, 0.012],
      [0.064, -mark, 0.006, face, 0.008],
    ],
    0.002,
  )
  for (const sign of [-1, 1]) {
    const a = sign * 0.381
    const rad = r - 0.013
    const x = rad * cos(a),
      y = rad * sin(a)
    fixed.hub.lathe(
      [
        [0.001, z + 0.033],
        [0.0045, z + 0.033],
        [0.0055, z + 0.03],
        [0.0057, z + 0.022],
      ],
      9,
      x,
      y,
    )
    fixed.silver.disc(x, y, z + 0.0332, 0.0021, 6)
    c.blade(
      PI / 2,
      [
        [sign * 0.052, -0.998 * mark, 0.009, face + 0.001, 0.012],
        [sign * 0.056, -0.995 * mark, 0.01, face + 0.002, 0.013],
        [sign * 0.061, -0.99 * mark, 0.009, face + 0.001, 0.013],
      ],
      0.0015,
    )
  }

  lettering(
    fixed.enamel,
    'BREMBO',
    (x, y) => [mark - y * 0.0024, x * 0.00281 + y * 0.00014],
    face + 0.0069,
    0.00117,
  )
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

function parts(b: Batches, finishes: Finishes, half: number, lip: number) {
  return (Object.keys(b) as (keyof Finishes)[]).flatMap((key) => {
    const g = b[key].geometry()
    const pos = g.attributes.position
    if (!pos.count) return []
    const uv = new THREE.BufferAttribute(new Float32Array(pos.count * 2), 2)
    const rgb = new THREE.BufferAttribute(new Uint8Array(pos.count * 3), 3, true)
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        y = pos.getY(i),
        z = pos.getZ(i)
      const r = Math.hypot(x, y)
      let shade = 1
      if (r > lip && ['tire', 'molded', 'dark', 'stencil'].includes(key)) {
        const contact = smooth(0.273, 0.328, -y)
        const dy = (0.328 + y) * smooth(0.316, 0.326, -y)
        const flex = 0.002 * bell(r, 0.298, 0.023) * contact
        pos.setXYZ(i, x, y - dy, z + Math.sign(z) * flex)
        const tread = smooth(0.303, 0.327, r)
        const scale = (1 + (0.5 - z / (2 * half)) * tread * 0.157) / 0.792
        uv.setXY(i, 0.5 + x * scale, 0.5 + y * scale)
        shade = (0.58 + 0.42 * smooth(lip, lip + 0.014, r)) * (1 - 0.25 * contact)
        shade *= 1 - 0.31 * bell(r, 0.298, 0.002)
        shade *= 1 - 0.36 * tread * (1 - smooth(0.323, 0.327, r))
      } else if (key === 'rims') {
        shade = 0.29 + 0.71 * smooth(half - 0.058, half - 0.016, z)
        if (lip > 0.25) shade *= 0.22 + 0.78 * Math.abs(g.attributes.normal.getZ(i))
        shade *= 1 - 0.17 * bell(r, lip - 0.008, 0.0029)
      } else if (key === 'rotor') uv.setXY(i, 0.5 + x * 2.41, 0.5 + y * 2.41)
      rgb.setXYZ(i, shade, shade, shade)
    }
    if (key === 'tire' || key === 'rotor') g.setAttribute('uv', uv)
    if (key === 'tire') g.computeVertexNormals()
    g.setAttribute('color', rgb)
    finishes[key].vertexColors = true
    const mesh = new THREE.Mesh(g, finishes[key])
    mesh.name = key
    return [mesh]
  })
}

export function createWheels(parent: THREE.Group, style: Style = 'plain') {
  const race = style !== 'plain',
    finishes = createFinishes(style)
  const front: THREE.Group[] = []
  for (const rear of [false, true]) {
    const radius = 0.328,
      half = rear ? 0.1425 : 0.132
    const lip = race ? 0.242 : 0.254
    const x = rear ? 1.346 : -1.385,
      z = 0.807
    const moving = batches(finishes),
      fixed = batches(finishes)
    const size = race ? (rear ? '285/35R18' : '265/35R18') : rear ? '285/30R19' : '265/30R19'
    addTire(moving, radius + 0.0015, half, lip, size, race)
    alloy(moving, half, lip, rear, style)
    addBrakes(moving, fixed, half, rear)
    const rotatingParts = parts(moving, finishes, half, lip)
    const stationaryParts = parts(fixed, finishes, half, lip)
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
    }
  }
  return { front }
}
