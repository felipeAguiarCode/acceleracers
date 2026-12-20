import * as THREE from 'three'
import { tex, bell, smooth } from './geometry'
import type { Style } from './car'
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
  private weldSeams = false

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

  // Each sector spans one aperture and connects to its neighbours on the
  // centre lines of the adjacent spokes. The outer face swells before
  // rounding over into the wheel barrel.
  casting(lip: number, edge: number, h: number, inner: Batch) {
    this.weldSeams = true
    const n = 16
    const count = n * 4
    const rows = [
      [0, -0.014],
      [0.004, -0.01],
      [0.009, -0.0053],
      [0.021, -0.0026],
      [0.048, -0.0012],
      [0.083, -0.00024],
      [0.126, 0],
      [0.212, 0],
      [0.352, 0],
      [0.54, 0],
      [0.764, 0],
      [1, 0],
    ]
    for (let petal = 0; petal < 5; petal++) {
      const start = this.vertices.length / 3
      const seam = inner.vertices.length / 3
      for (const [i, [mix, dz]] of rows.entries()) {
        for (let j = 0; j < count; j++) {
          // A rounded keyhole in polar coordinates leaves a broad rounded
          // shoulder at the rim and a narrower stalk near the centre.
          const t = (2 * (j % n)) / n - 1,
            side = Math.floor(j / n)
          const u = [1, -t, -1, t][side],
            v = [t, 1, -t, -1][side]
          const exponent = 4.7 + 0.9 * u
          const scale = (Math.abs(u) ** exponent + Math.abs(v) ** exponent) ** (-1 / exponent)
          const x = u * scale,
            y = v * scale
          const inR = 0.074 + (lip - 0.091) * (0.5 + x * 0.5)
          const outR = 0.048 + (lip - 0.052) * (0.5 + u * 0.5)
          const r = inR + (outR - inR) * mix
          const width = 0.403 + 0.046 * x - 0.096 * x * x
          const da = (1 - mix) * (y * width - 0.042 + 0.087 * x) + (mix * v * PI) / 5
          const a = -PI / 2 + (petal * TAU) / 5 + da
          const bowl = smooth(0.054, lip - 0.034, r)
          const lipRoll = smooth(lip - 0.045, lip - 0.003, r)
          const relief = (0.009 * cos(da * 5) + 0.01 * sin(da * 5)) * sin(PI * bowl)
          const z = h - 0.001 + (edge - h + 0.004) * bowl - relief - 0.004 * lipRoll + dz
          this.point(r * cos(a), r * sin(a), z)
          if (i === 0) {
            // The dark inner return rolls beneath the turned silver edge.
            // Its offset follows the swirl of the face, with a deeper pocket
            // along the leading edge of each spoke.
            const inset = 0.004 + 0.008 * (1 - y) * 0.5
            const dr = r - x * inset
            const angle = a - (y * inset) / r
            inner.point(dr * cos(angle), dr * sin(angle), z - 0.021)
            inner.point(r * cos(a), r * sin(a), z)
          }
        }
        if (i) this.stitch(start + (i - 1) * count, count)
        else
          for (let k = 0; k < count; k++) {
            const now = seam + 2 * k,
              next = seam + 2 * ((k + 1) % count)
            inner.triangles.push(now, now + 1, next, next, now + 1, next + 1)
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
    let geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.vertices, 3))
    geometry.setIndex(this.triangles)
    if (this.weldSeams) geometry = mergeVertices(geometry, 0.000003)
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
  const race = style === 'petrol',
    ruby = style === 'red'
  const tire = material('Rubber', 0x303034, 0.009, 0.788)
  tire.map = rubberGrain()
  return {
    rims: material(
      race ? 'AMG • Cross 10' : ruby ? 'AMG • Champagne Y' : 'AMG • Aero 5',
      race ? 0x3e464e : ruby ? 0xd2ad79 : 0xe5e9ee,
      race ? 0.62 : 0.829,
      race ? 0.245 : ruby ? 0.281 : 0.197,
    ),
    silver: material('Machined edge', ruby ? 0xffe6ba : 0xe4e8ed, 0.903, 0.139),
    calipers: material(
      'AMG • monobloc',
      ruby ? 0xdb1033 : race ? 0x00b7a2 : 0xffb808,
      0.292,
      0.267,
    ),
    tire,
    molded: material('Raised tyre markings', 0x353437, 0.01, 0.661),
    stencil: material('Sidewall print', race ? 0xdfdfd7 : 0x343236, 0.021, 0.651),
    hub: material('Titanium', 0x24272e, 0.71, 0.321),
    dark: material('Recesses', 0x090b0f, 0.076, 0.642),
    rotor: steelFinish(),
    accent: material(
      'Anodised centre lock',
      ruby ? 0xf3ba70 : race ? 0x01d5c4 : 0xcd0221,
      0.39,
      0.242,
    ),
    enamel: material('Enamel script', ruby ? 0xfff2e4 : 0x100e11, 0.11, 0.319),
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
  const arc = lip + 0.418 * (radius - lip)
  const outside: Profile = [
    [lip - 0.015, half - 0.036],
    [lip - 0.007, half - 0.022],
    [lip, half - 0.013],
    [lip + 0.003, half - 0.009],
    [lip + 0.005, half - 0.006],
    [lip + 0.007, half - 0.0025],
    [lip + 0.009, half - 0.0006],
    [lip + 0.012, half],
    [arc + 0.006, half],
    [arc + 0.0085, half - 0.0003],
    [radius - 0.022, half - 0.0031],
    [radius - 0.018, half - 0.006],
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
        [radius - 0.006, z + 0.003],
        [radius - 0.006, z - 0.003],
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
  b.tire.lathe([...outside, ...tread, ...inner], 96)

  if (!gt)
    for (let i = 0; i < 55; i++) {
      const a = (i * TAU) / 55 + 0.005 * sin(2.01 * i)
      const cut: [number, number, number][] = [
        [radius + 0.00025, half * 0.589, 0.044],
        [radius + 0.00025, half - 0.034, 0.019],
        [radius - 0.00175, half - 0.024, 0.009],
        [radius - 0.00675, half - 0.016, 0],
        [radius - 0.01375, half - 0.01, -0.002],
        [radius - 0.01775, half - 0.006, -0.003],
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
    [radius - 0.022, half - 0.0025],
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
        [radius - 0.022, half - 0.0021],
        [radius - 0.018, half - 0.0041],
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
      (x, y) => point(center - (x + y * 0.219) * 0.0152 * scale, r + y * 0.00304 * scale),
      z,
      fontWidth,
    )

  const start = 1.825
  const brand = gt ? b.stencil : b.molded
  text(
    brand,
    gt ? 'PIRELLI' : 'P ZERO',
    start,
    arc,
    gt ? 1.29 : 0.877,
    gt ? 0.0027 : 0.00123,
    half + 0.00035,
  )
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
  text(b.molded, gt ? 'RACING' : 'VISION GT', start + PI, arc, 0.821, 0.00119, half + 0.00035)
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

// The road wheels have a deep red ring and a raised three-pointed star.
// The track package replaces the centre cap with a single locking nut.
function lock(b: Batches, h: number, style: Style) {
  const front = h + 0.012
  b.hub.lathe(
    [
      [0.046, h - 0.008],
      [0.052, h - 0.011],
      [0.05, h - 0.051],
      [0.047, h - 0.084],
    ],
    36,
  )
  b.hub.lathe(
    [
      [0.001, h - 0.041],
      [0.05, h - 0.04],
      [0.062, h - 0.037],
      [0.068, h - 0.019],
      [0.065, h - 0.003],
      [0.058, h + 0.001],
      [0.048, h + 0.001],
      [0.038, h - 0.002],
    ],
    48,
  )
  b.accent.lathe(
    [
      [0.032, h - 0.009],
      [0.034, h + 0.005],
      [0.039, h + 0.008],
      [0.044, h + 0.008],
      [0.05, h + 0.004],
      [0.052, h],
      [0.055, h - 0.011],
    ],
    48,
  )
  b.dark.lathe(
    [
      [0.0002, h + 0.006],
      [0.028, h + 0.006],
      [0.034, h + 0.005],
      [0.035, h],
    ],
    36,
  )
  for (let i = 0; i < 10; i++) {
    const a = (TAU * (i + 0.5)) / 10
    const x = 0.0415 * cos(a),
      y = 0.0415 * sin(a)
    b.dark.disc(x, y, h + 0.0083, 0.0024, 7)
    b.silver.disc(x, y, h + 0.00845, 0.0015, 6)
  }
  if (style === 'petrol') {
    b.hub.lathe(
      [
        [0.012, h + 0.009],
        [0.015, h + 0.017],
        [0.018, h + 0.018],
        [0.03, h + 0.018],
        [0.035, h + 0.013],
        [0.035, h + 0.001],
      ],
      6,
    )
    b.silver.lathe(
      [
        [0.018, h + 0.018],
        [0.02, h + 0.0181],
        [0.022, h + 0.0178],
      ],
      24,
    )
    b.accent.disc(0, 0, h + 0.0115, 0.012, 20)
    b.dark.disc(0, 0, h + 0.012, 0.009, 8)
    return
  }
  b.silver.lathe(
    [
      [0.027, front - 0.009],
      [0.028, front - 0.001],
      [0.029, front],
      [0.031, front],
      [0.032, front - 0.003],
      [0.033, h + 0.004],
    ],
    40,
  )
  for (let i = 0; i < 3; i++) {
    const a = PI / 2 + (i * TAU) / 3
    b.silver.blade(
      a,
      [
        [-0.001, 0, 0.005, front + 0.002, 0.005],
        [0.006, 0, 0.0041, front + 0.001, 0.006],
        [0.029, 0, 0.00051, front, 0.004],
      ],
      0.00042,
    )
  }
}

// Two tangential spokes leave each root to meet the neighbouring pair under
// the outer bead. The crossover is staggered slightly in depth.
function crossSpokes(b: Batches, h: number, lip: number, edge: number) {
  for (let i = 0; i < 10; i++) {
    const a = (TAU * i) / 10
    for (const sign of [-1, 1]) {
      const s = sign * 0.005
      const path: Section[] = [
        [0.044, 0.006 * sign, 0.012, h - 0.003, 0.022],
        [0.072, 0.009 * sign, 0.012, h - 0.002, 0.022],
        [0.107, 0.018 * sign, 0.0105, h + 0.004, 0.022],
        [0.161, 0.039 * sign, 0.009, h + 0.014 + s, 0.021],
        [0.225, 0.069 * sign, 0.008, edge - 0.009 + s, 0.019],
        [lip - 0.06, 0.104 * sign, 0.008, edge - 0.006 + s, 0.016],
        [lip - 0.037, 0.124 * sign, 0.009, edge - 0.006 + s, 0.017],
        [lip - 0.025, 0.13 * sign, 0.011, edge - 0.007, 0.015],
      ]
      b.rims.blade(a, path, 0.0026)
    }
    b.silver.blade(
      a,
      [
        [0.057, 0, 0.008, h - 0.0008, 0.017],
        [0.073, 0, 0.007, h + 0.001, 0.012],
        [0.101, 0, 0.0018, h + 0.004, 0.013],
      ],
      0.0013,
    )
  }
}

// Seven forked spokes, split toward the outer rim. A narrow relief runs
// down the crown of each branch and catches the overhead softbox.
function champagne(b: Batches, h: number, lip: number, edge: number) {
  for (let i = 0; i < 7; i++) {
    const a = (TAU * i) / 7 + PI / 2
    b.rims.blade(
      a,
      [
        [0.046, 0, 0.017, h - 0.002, 0.028],
        [0.066, 0, 0.021, h, 0.032],
        [0.129, 0, 0.015, h + 0.009, 0.029],
        [0.165, 0, 0.018, h + 0.018, 0.028],
        [0.179, 0, 0.017, h + 0.019, 0.026],
      ],
      0.0032,
    )
    for (const sign of [-1, 1]) {
      const section: Section[] = [
        [0.157, 0.004 * sign, 0.011, h + 0.014, 0.028],
        [0.176, 0.01 * sign, 0.011, h + 0.019, 0.026],
        [0.193, 0.017 * sign, 0.0101, h + 0.022, 0.026],
        [0.22, 0.034 * sign, 0.0098, edge - 0.004, 0.027],
        [0.276, 0.064 * sign, 0.0095, edge - 0.001, 0.025],
        [lip - 0.035, 0.079 * sign, 0.011, edge - 0.001, 0.023],
        [lip - 0.019, 0.084 * sign, 0.013, edge - 0.004, 0.023],
      ]
      b.rims.blade(a, section, 0.003)
      b.silver.blade(
        a,
        section.map(([r, t, w, z], k) => [
          r,
          t + sign * 0.25 * w,
          k < 2 ? 0.0007 : 0.0025,
          z + 0.0006,
          0.003,
        ]),
        0.00041,
      )
    }
  }
}
function alloy(b: Batches, half: number, lip: number, rear: boolean, style: Style) {
  const edge = half - 0.005
  const h = edge - (rear ? 0.033 : 0.029)
  lock(b, h, style)
  if (style === 'plain') b.rims.casting(lip, edge, h, b.hub)
  else if (style === 'petrol') crossSpokes(b, h, lip, edge)
  else champagne(b, h, lip, edge)
  // Deep cylindrical barrel and rolled perimeter.
  b.hub.lathe(
    [
      [lip, -edge],
      [lip - 0.014, -edge],
      [lip - 0.017, -edge + 0.012],
      [lip - 0.031, -edge + 0.061],
      [lip - 0.033, edge - 0.048],
      [lip - 0.021, edge - 0.02],
      [lip, edge - 0.019],
      [lip, -edge],
    ],
    84,
  )
  const ring = style === 'plain' ? b.hub : b.rims
  ring.lathe(
    [
      [lip - 0.031, edge - 0.054],
      [lip - 0.027, edge - 0.036],
      [lip - 0.019, edge - 0.017],
      [lip - 0.019, edge - 0.012],
      [lip - 0.017, edge - (style === 'plain' ? 0.01 : 0.002)],
      [lip - 0.011, edge - (style === 'plain' ? 0.008 : 0.001)],
      [lip - 0.008, edge - (style === 'plain' ? 0.002 : 0)],
      [lip - 0.004, edge + 0.0003],
      [lip - 0.002, edge - 0.001],
      [lip, edge - 0.005],
      [lip, edge - 0.016],
      [lip - 0.002, edge - 0.022],
    ],
    96,
  )
  const tracer = style === 'petrol' ? b.accent : b.silver
  tracer.lathe(
    [
      [lip - 0.006, edge - 0.0008],
      [lip - 0.004, edge + 0.0007],
      [lip - 0.0028, edge + 0.0005],
      [lip - 0.001, edge - 0.002],
    ],
    104,
  )
  valve(b, lip - 0.01, PI * 0.3, edge - 0.0085)
}

function drillRotor(b: Batches, radius: number, z: number) {
  const holes = [circle(0.078, 72)]
  for (let i = 0; i < 15; i++) {
    for (let j = 0; j < 4; j++) {
      const a = (i * TAU) / 15 + 0.071 * j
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
  const z = half - 0.109
  const r = rear ? 0.198 : 0.206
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
    const y = (rear ? 0.125 : 0.148) * k
    path.push([y, -Math.sqrt((r - 0.014) ** 2 - y * y), w * 1.33, face - d, 0.075])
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
    'AMG',
    (x, y) => [mark - y * 0.0032, x * 0.0043 + y * 0.00091],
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

function parts(b: Batches, finishes: Finishes, half: number, lip: number, radius: number) {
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
        const contact = smooth(radius - 0.055, radius, -y)
        const dy = (radius + y) * smooth(radius - 0.011, radius - 0.002, -y)
        const flex = 0.001 * bell(r, radius - 0.028, 0.023) * contact
        pos.setXYZ(i, x, y - dy, z + Math.sign(z) * flex)
        const tread = smooth(radius - 0.03, radius - 0.001, r)
        const scale = (1 + (0.5 - z / (2 * half)) * tread * 0.157) / 0.88
        uv.setXY(i, 0.5 + x * scale, 0.5 + y * scale)
        shade = (0.58 + 0.42 * smooth(lip, lip + 0.014, r)) * (1 - 0.25 * contact)
        shade *= 1 - 0.31 * bell(r, radius - 0.022, 0.002)
        shade *= 1 - 0.36 * tread * (1 - smooth(radius - 0.005, radius - 0.001, r))
      } else if (key === 'rims') {
        shade = 0.235 + 0.765 * smooth(half - 0.066, half - 0.022, z)
        shade *= 0.37 + 0.63 * Math.abs(g.attributes.normal.getZ(i))
        shade *= 1 - 0.17 * bell(r, lip - 0.008, 0.0029)
      } else if (key === 'rotor') uv.setXY(i, 0.5 + x * 2.34, 0.5 + y * 2.34)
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
  const race = style === 'petrol',
    finishes = createFinishes(style)
  const front: THREE.Group[] = []
  for (const rear of [false, true]) {
    const radius = rear ? 0.416 : 0.397,
      half = rear ? 0.154 : 0.141
    const lip = rear ? 0.354 : 0.338
    const x = rear ? 1.315 : -1.588,
      z = rear ? 0.846 : 0.85
    const moving = batches(finishes),
      fixed = batches(finishes)
    const size = rear ? '31/83 R27' : '28/79 R26'
    addTire(moving, radius + 0.0015, half, lip, size, race)
    alloy(moving, half, lip, rear, style)
    addBrakes(moving, fixed, half, rear)
    const rotatingParts = parts(moving, finishes, half, lip, radius)
    const stationaryParts = parts(fixed, finishes, half, lip, radius)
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
