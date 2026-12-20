import * as THREE from 'three'
import { tex, bell, smooth } from './geometry'
import type { Style } from './car'
type Vertex = [number, number, number]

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

  skin(cols: number, rows: number, fn: (u: number, v: number) => Vertex) {
    const n = rows + 1
    for (let i = 0; i <= cols; i++) {
      for (let j = 0; j <= rows; j++) this.point(...fn(i / cols, j / rows))
      if (i) this.stitch(this.vertices.length / 3 - 2 * n, n, false)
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

function ceramicFinish() {
  const m = material('Cross-drilled carbon ceramic', 0xffffff, 0.51, 0.546)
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
          126 + 7 * Math.sin(radial * 1.213) + 3 * Math.sin(radial * 2.916) + 32 * (random() - 0.5)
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
  const race = style === 'corsa'
  const street = style === 'arancio'
  const tire = material('P Zero • compound', 0x28282b, 0.011, 0.738)
  tire.map = rubberGrain()
  const graphite = material('Carbon • vanes', 0x24272d, 0.42, 0.386)
  const rims = material(
    street ? 'V12 • Forza Y' : race ? 'V12 • Corsa 12' : 'V12 • Esagono',
    street ? 0x5b5d62 : race ? 0x24262c : 0x14161a,
    street ? 0.781 : race ? 0.446 : 0.301,
    street ? 0.257 : race ? 0.345 : 0.268,
  )
  const hub = material('Anodised titanium', 0x22242b, 0.66, 0.287)
  graphite.side = rims.side = hub.side = THREE.DoubleSide
  const silver = material('V12 • diamond cut', street ? 0xdead81 : 0xe6ebf1, 0.704, 0.212)
  const accent = material(
    'Anodised centre lock',
    race ? 0xb9fc16 : street ? 0xf46910 : 0xd69675,
    race ? 0.25 : 0.49,
    0.255,
  )
  silver.side = accent.side = THREE.DoubleSide
  return {
    rims,
    graphite,
    silver,
    accent,
    hub,
    tire,
    gold: material('Bull • gold', 0xffcc63, 0.464, 0.32),
    dark: material('Recesses', 0x0a0c0f, 0.076, 0.642),
    calipers: material(
      'V12 • monobloc',
      race ? 0xaff000 : street ? 0xff5b0a : 0xfec600,
      0.198,
      0.243,
    ),
    molded: material('Raised tyre markings', 0x444446, 0.01, 0.662),
    stencil: material(
      'Sidewall print',
      race ? 0xb7f214 : street ? 0xde8a4f : 0xe7e9ea,
      0.015,
      0.591,
    ),
    rotor: ceramicFinish(),
  }
}
type Finishes = ReturnType<typeof createFinishes>
type Batches = Record<keyof Finishes, Batch>
function batches(finishes: Finishes): Batches {
  return Object.fromEntries(Object.keys(finishes).map((key) => [key, new Batch()])) as Batches
}

const alphabet: Record<string, number[][]> = {
  J: [[0, 0.8, 0.65, 0, 2.43, 0, 3.1, 0.75, 3.1, 5, 1.2, 5]],
  U: [[0, 5, 0, 0.8, 0.7, 0, 2.45, 0, 3.2, 0.8, 3.2, 5]],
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
  const arc = lip + 0.411 * (radius - lip)
  const outside: Profile = [
    [lip - 0.015, half - 0.036],
    [lip - 0.007, half - 0.022],
    [lip, half - 0.013],
    [lip + 0.003, half - 0.009],
    [lip + 0.005, half - 0.006],
    [lip + 0.007, half - 0.0025],
    [lip + 0.009, half - 0.0006],
    [lip + 0.011, half],
    [arc + 0.008, half],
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
    for (const fraction of [0.54, 0, -0.54]) {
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
  const inner = inside.filter((_, i) => i < 6 || i % 3 === 0 || i === inside.length - 1)
  b.tire.lathe([...outside, ...tread, ...inner], 84)

  if (!gt)
    for (let i = 0; i < 43; i++) {
      const a = (i * TAU) / 43 + 0.005 * sin(2.01 * i)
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

  // Thin printed tyre bands with two inset logo panels.
  const start = PI / 2
  for (const phase of [start, start + PI]) {
    const tag = phase === start ? 'P ZERO' : 'PIRELLI'
    const line = (f: number, t: number, width: number, skew: number = 0) =>
      b.stencil.skin(1, Math.max(3, Math.ceil((t - f) * 20)), (u, v) => {
        const a = phase + f + (t - f) * v + skew * u
        const rad = arc + (2 * u - 1) * width
        return [cos(a) * rad, sin(a) * rad, half + 0.0004]
      })
    line(-0.377, 0.377, 0.0104)
    line(-1.106, -0.373, 0.00565, -0.007)
    line(0.371, 0.53, 0.00565, 0.009)
    for (let i = 0; i < 4; i++) {
      const t = 0.54 + 0.105 * i
      line(t, t + 0.084, 0.0068, 0.036)
    }
    text(b.dark, tag, phase, arc, phase === start ? 1.028 : 0.942, 0.00202, half + 0.00098)
  }
  text(b.molded, size, start + PI / 2, arc, 0.738, 0.00086, half + 0.00026)
  text(b.molded, gt ? 'CORSA' : 'RADIAL', start - PI / 2, arc, 0.708, 0.00082, half + 0.00021)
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

// Centre insert, lock splines and a shield cut from coloured metal.
function lock(b: Batches, h: number, style: Style) {
  const top = h + 0.012
  b.hub.lathe(
    [
      [0.0001, h - 0.107],
      [0.047, h - 0.107],
      [0.049, h - 0.126],
      [0.053, h - 0.08],
      [0.069, h - 0.046],
      [0.075, h - 0.012],
      [0.064, h - 0.001],
      [0.052, h + 0.002],
      [0.035, h + 0.001],
    ],
    48,
  )
  b.accent.lathe(
    [
      [0.021, h],
      [0.024, top - 0.003],
      [0.027, top],
      [0.043, top],
      [0.049, top - 0.004],
      [0.052, top - 0.012],
      [0.052, h - 0.022],
    ],
    60,
  )
  for (let i = 0; i < 18; i++) {
    const a = (TAU * i) / 18
    const tooth = style === 'plain' ? b.accent : b.hub
    tooth.lathe(
      [
        [0.027, top - 0.001],
        [0.031, top + 0.003],
        [0.039, top + 0.003],
        [0.046, top - 0.002],
      ],
      3,
      0,
      0,
      a,
      0.188,
    )
    b.hub.disc(0.036 * cos(a + 0.264), 0.036 * sin(a + 0.264), top + 0.00028, 0.00122, 7)
  }
  if (style === 'corsa') {
    b.hub.lathe(
      [
        [0.012, top],
        [0.016, top + 0.012],
        [0.02, top + 0.014],
        [0.029, top + 0.014],
        [0.031, top + 0.008],
        [0.031, h],
      ],
      6,
    )
    b.accent.lathe(
      [
        [0.014, top],
        [0.017, top + 0.008],
        [0.018, top + 0.014],
        [0.019, top + 0.014],
      ],
      32,
    )
    b.dark.disc(0, 0, top + 0.008, 0.016, 16)
    lettering(b.stencil, '63', (x, y) => [0.0021 * x, 0.0021 * y], top + 0.0083, 0.00079)
    return
  }
  const z = top + 0.001
  b.dark.disc(0, 0, z, 0.027, 40)
  b.silver.lathe(
    [
      [0.026, z - 0.0002],
      [0.0264, z + 0.00041],
      [0.027, z + 0.00042],
      [0.0278, z - 0.001],
    ],
    40,
  )
  // Counter-clockwise contour in the XY plane.
  const badge = [
    [-1, 0.83],
    [-0.49, 0.95],
    [0, 0.976],
    [0.49, 0.95],
    [1, 0.83],
    [0.91, 0.04],
    [0.66, -0.54],
    [0.27, -0.916],
    [0, -1.077],
    [-0.27, -0.916],
    [-0.66, -0.54],
    [-0.91, 0.04],
  ]
  const shape = (pts: number[][], scale = 1) =>
    pts.map(([x, y]) => new THREE.Vector2(0.019 * x * scale, 0.019 * y * scale))
  b.gold.plate(shape(badge), z + 0.00032)
  b.hub.plate(shape(badge, 0.943), z + 0.00056)
  const bull = [
    [-0.75, 0.38],
    [-0.6, 0.26],
    [-0.43, 0.275],
    [-0.42, 0.37],
    [-0.36, 0.24],
    [-0.17, 0.31],
    [0.06, 0.35],
    [0.3, 0.27],
    [0.54, 0.35],
    [0.67, 0.23],
    [0.57, -0.18],
    [0.58, -0.38],
    [0.64, -0.47],
    [0.54, -0.46],
    [0.46, -0.22],
    [0.4, -0.08],
    [0.23, -0.21],
    [0.14, -0.47],
    [0.01, -0.47],
    [0.1, -0.17],
    [0.14, -0.066],
    [-0.16, -0.087],
    [-0.24, -0.31],
    [-0.37, -0.43],
    [-0.48, -0.43],
    [-0.31, -0.24],
    [-0.29, -0.07],
    [-0.56, -0.16],
    [-0.59, -0.1],
    [-0.53, 0.03],
    [-0.59, 0.17],
    [-0.707, 0.25],
  ]
  b.gold.plate(shape(bull), z + 0.00078)
  lettering(
    b.gold,
    'LAMBORGHINI',
    (x, y) => [0.00049 * x, 0.00071 * y + 0.012 - 0.0000023 * x * x],
    z + 0.00104,
    0.000186,
  )
}

function hexagonalCastings(b: Batches, h: number, R: number, edge: number) {
  // Rounded asymmetric pockets in each of the six radial castings.
  const points = [
    [0.335, -0.16],
    [0.607, -0.319],
    [0.919, -0.205],
    [0.933, 0],
    [0.919, 0.205],
    [0.607, 0.319],
    [0.335, 0.16],
  ]
  const outline: THREE.Vector2[] = []
  const knots = points.map(([x, y]) => new THREE.Vector2(x, y))
  knots.forEach((k, i) => {
    const u = k.clone().lerp(knots[(i + knots.length - 1) % knots.length], 0.075)
    const v = k.clone().lerp(knots[(i + 1) % knots.length], 0.075)
    for (let j = 0; j < 4; j++) {
      const t = j / 3
      outline.push(
        u
          .clone()
          .multiplyScalar((1 - t) ** 2)
          .addScaledVector(k, 2 * t * (1 - t))
          .addScaledVector(v, t * t),
      )
    }
  })
  for (let i = 0; i < 6; i++) {
    const a = (i * PI) / 3,
      c = cos(a),
      s = sin(a)
    // The inner wall fans inward by about ten millimetres. The machined
    // face sits on the fillet and catches a thin continuous studio highlight.
    const casting = (batch: Batch, profile: [number, number][]) =>
      batch.skin(profile.length - 1, outline.length, (u, v) => {
        const [q, offset] = profile[Math.round(u * (profile.length - 1))]
        const p = outline[Math.round(v * outline.length) % outline.length]
        const x = (p.x - 0.619) * q + 0.619,
          y = p.y * q
        const z = h + (edge - h) * smooth(0.164, 0.964, x) + offset
        return [R * (x * c - y * s), R * (x * s + y * c), z]
      })
    casting(b.rims, [
      [0.76, -0.038],
      [0.773, -0.03],
      [0.899, -0.004],
      [0.928, -0.0007],
      [0.957, 0],
      [0.996, 0],
      [1.013, -0.001],
      [1.027, -0.004],
      [1.049, -0.03],
      [1.038, -0.039],
      [0.76, -0.038],
    ])
    casting(b.silver, [
      [0.936, -0.0009],
      [0.942, 0.0006],
      [0.951, 0.0012],
      [0.994, 0.0012],
      [1.003, 0.00053],
      [1.007, -0.0006],
    ])
    const web = a + PI / 6
    b.graphite.blade(web, [
      [0.046, 0, 0.016, h - 0.005, 0.035],
      [0.078, 0, 0.016, h - 0.005, 0.035],
      [R * 0.374, 0, 0.012, h - 0.008, 0.031],
      [R * 0.703, 0, 0.012, edge - 0.017, 0.026],
    ])
    b.hub.blade(web, [
      [0.046, 0, 0.005, h - 0.002, 0.004],
      [0.082, 0, 0.005, h - 0.002, 0.004],
      [R * 0.383, 0, 0.003, h - 0.003, 0.004],
    ])
    // Anodised corner sockets fill the gaps up to the barrel.
    b.accent.lathe(
      [
        [R - 0.024, edge - 0.045],
        [R - 0.021, edge - 0.016],
        [R - 0.006, edge - 0.013],
      ],
      12,
      0,
      0,
      web - 0.375,
      0.75,
    )
    // Each vane has a thin swept nose and a thicker root.
    b.hub.skin(2, 18, (s, t) => {
      const w = 2 * t - 1
      const theta = web + 0.327 * w
      const inner = 0.649 + 0.261 * Math.abs(w)
      const r = R * (inner + (0.959 - inner) * s)
      return [r * cos(theta), r * sin(theta), edge - 0.031 + 0.006 * s]
    })
    const fins = 17
    for (let j = 0; j < fins; j++) {
      const w = (j - (fins - 1) / 2) / ((fins - 1) / 2)
      const angle = web + 0.309 * w
      const root = R * (0.675 + 0.268 * Math.abs(w))
      b.graphite.blade(
        angle,
        [
          [root, 0, 0.004, edge - 0.013, 0.023],
          [0.953 * R, 0, 0.0031, edge - 0.008, 0.026],
        ],
        0.00072,
      )
    }
  }
}

function splitSpokes(b: Batches, h: number, R: number, edge: number) {
  for (let i = 0; i < 5; i++) {
    const a = (i * TAU) / 5 + PI / 2
    b.rims.blade(
      a,
      [
        [0.046, 0, 0.032, h - 0.002, 0.034],
        [0.078, 0, 0.034, h, 0.041],
        [R * 0.39, 0.006, 0.024, h + 0.006, 0.037],
        [R * 0.48, 0.015, 0.021, h + 0.009, 0.03],
      ],
      0.004,
    )
    for (const direction of [-1, 1]) {
      const sections: Section[] = [
        [R * 0.368, direction * 0.009 + 0.005, 0.014, h + 0.004, 0.032],
        [R * 0.52, direction * 0.018 + 0.018, 0.016, h + 0.012, 0.032],
        [R * 0.69, direction * 0.045 + 0.024, 0.013, h + 0.019, 0.028],
        [R * 0.815, direction * 0.079 + 0.025, 0.011, edge - 0.001, 0.027],
        [R * 0.952, direction * 0.102 + 0.019, 0.015, edge - 0.004, 0.031],
      ]
      b.rims.blade(a, sections, 0.0035)
      b.silver.blade(
        a,
        sections.map(([r, q, width, z]) => [
          r,
          q + direction * (width - 0.0038),
          0.0028,
          z + 0.00072,
          0.004,
        ]),
        0.00085,
      )
    }
    b.accent.blade(a, [
      [0.062, 0, 0.0015, h + 0.0007, 0.003],
      [0.079, 0, 0.0016, h + 0.001, 0.003],
      [R * 0.381, 0.005, 0.0014, h + 0.0069, 0.003],
    ])
  }
}

function enduranceRim(b: Batches, h: number, R: number, edge: number) {
  const count = 12
  for (let i = 0; i < count; i++) {
    const a = (i * TAU) / count + PI / count
    b.rims.blade(a, [
      [0.048, 0, 0.014, h - 0.003, 0.034],
      [0.09, 0, 0.012, h + 0.001, 0.036],
      [R * 0.58, 0.006, 0.009, h + 0.019, 0.028],
      [R * 0.804, 0.008, 0.011, edge - 0.005, 0.026],
      [R * 0.964, 0.012, 0.014, edge - 0.007, 0.033],
    ])
    b.graphite.blade(a, [
      [0.063, 0, 0.002, h + 0.001, 0.006],
      [0.09, 0, 0.0031, h + 0.002, 0.006],
      [R * 0.58, 0.006, 0.0023, h + 0.021, 0.006],
    ])
    // Segmented, slotted aero masks protect the outer portions of the rim.
    const slot = a - PI / count
    const panel = (
      batch: Batch,
      lo: number,
      hi: number,
      from: number,
      to: number,
      relief: number,
    ) => {
      batch.skin(4, 7, (s, t) => {
        const angle = slot + (t - 0.5) * (from + (to - from) * s)
        const r = R * (lo + s * (hi - lo)),
          z = edge - 0.005 + 0.005 * s + relief
        return [r * cos(angle), r * sin(angle), z]
      })
    }
    panel(b.rims, 0.776, 0.947, 0.382, 0.472, 0)
    panel(b.accent, 0.81, 0.87, 0.28, 0.32, 0.0016)
    panel(b.hub, 0.812, 0.858, 0.23, 0.274, 0.002)
    if (i % 3 === 0) panel(b.accent, 0.855, 0.953, 0.051, 0.072, 0.002)
    // Inlet fins pick up the highlights between the brake duct and the lip.
    for (let j = -1; j <= 1; j++) {
      const angle = slot + j * 0.068
      b.graphite.blade(angle, [
        [0.704 * R, -0.012, 0.003, edge - 0.02, 0.013],
        [0.79 * R, 0, 0.004, edge - 0.009, 0.017],
      ])
    }
    b.graphite.lathe(
      [
        [R * 0.81, edge - 0.009],
        [R * 0.793, edge - 0.005],
        [R * 0.774, edge - 0.005],
        [R * 0.774, edge - 0.022],
      ],
      8,
      0,
      0,
      slot - 0.194,
      0.388,
    )
  }
  b.accent.lathe(
    [
      [R - 0.015, edge - 0.0015],
      [R - 0.012, edge - 0.0015],
    ],
    104,
  )
}

function alloy(b: Batches, half: number, lip: number, rear: boolean, style: Style) {
  const edge = half - 0.005
  const h = edge - (rear ? 0.033 : 0.029)
  lock(b, h, style)
  if (style === 'plain') hexagonalCastings(b, h, lip, edge)
  else if (style === 'arancio') splitSpokes(b, h, lip, edge)
  else enduranceRim(b, h, lip, edge)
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
  const ring = style === 'plain' ? b.accent : b.rims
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
  const tracer = style === 'corsa' ? b.accent : b.silver
  tracer.lathe(
    [
      [lip - 0.006, edge - 0.0008],
      [lip - 0.004, edge + 0.0007],
      [lip - 0.0028, edge + 0.0005],
      [lip - 0.001, edge - 0.002],
    ],
    104,
  )
  valve(b, lip - 0.009, PI * 0.14, edge - 0.0065)
}

function drillRotor(b: Batches, radius: number, z: number) {
  const holes = [circle(0.078, 72)]
  for (let i = 0; i < 11; i++) {
    for (let j = 0; j < 4; j++) {
      const a = (i * TAU) / 11 + 0.071 * j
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
  const z = half - 0.137
  const r = rear ? 0.211 : 0.212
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
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) * TAU) / 8,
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
    const y = (rear ? 0.135 : 0.153) * k
    path.push([y, -Math.sqrt((r - 0.014) ** 2 - y * y), w * 1.64, face - d, 0.075])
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
    fixed.dark,
    'LAMBORGHINI',
    (x, y) => [mark - y * 0.00245, x * 0.00196 + y * 0.00063],
    face + 0.0069,
    0.0008,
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
        const dy = (radius + y) * smooth(radius - 0.009, radius - 0.001, -y)
        const flex = 0.00088 * bell(r, radius - 0.028, 0.023) * contact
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
  const race = style === 'corsa',
    finishes = createFinishes(style)
  const front: THREE.Group[] = []
  for (const rear of [false, true]) {
    const radius = rear ? 0.399 : 0.361,
      half = rear ? 0.181 : 0.1465
    const lip = rear ? 0.344 : 0.309
    const x = rear ? 1.47 : -1.47,
      z = rear ? 0.883 : 0.9
    const moving = batches(finishes),
      fixed = batches(finishes)
    const size = rear ? '36/80 R26' : '29/72 R24'
    addTire(moving, radius, half, lip, size, race)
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
