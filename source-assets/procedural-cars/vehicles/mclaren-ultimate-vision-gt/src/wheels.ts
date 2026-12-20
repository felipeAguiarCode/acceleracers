import * as THREE from 'three'
import { tex, bell, smooth } from './geometry'
import type { Style } from './car'

type Profile = [radius: number, z: number][]
type Section = [radius: number, offset: number, halfWidth: number, top: number, thickness: number]

const { cos, sin, PI } = Math
const TAU = 2 * PI

// Each batch is one indexed mesh, including repeated little details such as lug
// sockets, rolled beads, raised sidewall marks and cooling vanes. Dimensions are in metres.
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
  rim(loop: THREE.Vector2[], z0: number, z1: number, reverse = false, closed = true) {
    const ring = reverse ? [...loop].reverse() : loop
    const first = this.vertices.length / 3
    for (const z of [z1, z0]) for (const p of ring) this.point(p.x, p.y, z)
    this.stitch(first, ring.length, closed)
  }

  vane(angle: number, stations: Section[], pitch: number) {
    const first = this.vertices.length / 3
    const c = cos(angle),
      s = sin(angle)
    stations.forEach(([r, offset, w, z, t], i) => {
      const p = (u: number, v: number) => {
        const y = offset + u + (pitch * v * r) / 0.272
        this.point(r * c - y * s, r * s + y * c, z - t * v)
      }
      p(-w, 1)
      p(-w, 0.084)
      p(-w * 0.6, 0.011)
      p(0, 0)
      p(w * 0.6, 0.011)
      p(w, 0.084)
      p(w, 1)
      if (i) this.stitch(first + (i - 1) * 7, 7)
    })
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
  const gulf = style === 'gulf'
  const noir = style === 'noir'
  const tire = material('Pirelli • slick', 0x222326, 0.012, 0.714)
  tire.map = rubberGrain()
  const graphite = material('Graphite • brake ducts', 0x44464c, 0.43, 0.32)
  const rims = material(
    gulf ? 'McLaren • Gulf' : noir ? 'McLaren • Noir' : 'McLaren • Performance',
    gulf ? 0x153356 : noir ? 0x191d25 : 0x2c2d31,
    gulf ? 0.65 : 0.58,
    gulf ? 0.28 : 0.386,
  )
  const cover = material('McLaren • static fairing', noir ? 0x30343b : 0x242427, 0.29, 0.39)
  if (!gulf) {
    cover.map = tex(128, 128, (c) => {
      c.fillStyle = '#737782'
      c.fillRect(0, 0, 128, 128)
      for (let j = 0; j < 16; j++)
        for (let i = 0; i < 16; i++) {
          const dir = (i + j) % 4 < 2,
            x = i * 8,
            y = j * 8
          const g = c.createLinearGradient(x, y, x + (dir ? 0 : 8), y + (dir ? 8 : 0))
          g.addColorStop(0, '#a9aab0')
          g.addColorStop(0.46, dir ? '#ffffff' : '#bbbcc2')
          g.addColorStop(1, dir ? '#c8c9cc' : '#8c8f92')
          c.fillStyle = g
          c.fillRect(x, y, 7.78, 7.78)
        }
    })
    cover.map.wrapS = cover.map.wrapT = THREE.RepeatWrapping
  }
  const hub = material('Anodised titanium', 0x2d3035, 0.63, 0.285)
  const silver = material('McLaren • diamond cut', gulf ? 0xe5eaf1 : 0xaeb0b7, 0.74, 0.235)
  const accent = material(
    'McLaren • anodised insert',
    gulf ? 0xff5a04 : noir ? 0x1456f9 : 0xeb0b20,
    0.335,
    0.267,
  )
  for (const m of [graphite, rims, hub, silver, accent, cover]) m.side = THREE.DoubleSide
  return {
    rims,
    graphite,
    silver,
    accent,
    hub,
    tire,
    cover,
    dark: material('Recesses', 0x0a0c0f, 0.076, 0.642),
    calipers: material(
      'McLaren • monobloc',
      gulf ? 0xfb5004 : noir ? 0x1a52ef : 0xa0121a,
      0.332,
      0.258,
    ),
    molded: material('Raised tyre markings', 0x404042, 0.01, 0.662),
    stamp: material('McLaren • fairing inscription', 0xdadce1, 0.36, 0.28),
    stencil: material('P Zero • stencil', 0xf4ca46, 0.016, 0.591),
    rotor: ceramicFinish(),
  }
}
type Finishes = ReturnType<typeof createFinishes>
type Batches = Record<keyof Finishes, Batch>
function batches(finishes: Finishes): Batches {
  return Object.fromEntries(Object.keys(finishes).map((key) => [key, new Batch()])) as Batches
}

const alphabet: Record<string, number[][]> = {
  E: [
    [3.1, 5, 0, 5, 0, 0, 3.1, 0],
    [0, 2.5, 2.4, 2.5],
  ],
  N: [[0, 0, 0, 5, 3.1, 0, 3.1, 5]],
  C: [[3.2, 4.4, 2.6, 5, 0.7, 5, 0, 4.3, 0, 0.7, 0.7, 0, 2.6, 0, 3.2, 0.6]],
  L: [[0, 5, 0, 0, 3.15, 0]],
  '9': [
    [
      0, 0, 1.8, 0, 3.2, 1.4, 3.2, 4.3, 2.5, 5, 0.7, 5, 0, 4.3, 0, 3.1, 0.7, 2.4, 2.5, 2.4, 3.2,
      3.1,
    ],
  ],
  ' ': [],
  I: [[1.6, 0, 1.6, 5]],
  S: [
    [
      3.2, 4.5, 2.6, 5, 0.6, 5, 0, 4.4, 0, 3.15, 0.6, 2.55, 2.6, 2.55, 3.2, 1.95, 3.2, 0.6, 2.6, 0,
      0.6, 0, 0, 0.6,
    ],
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
  K: [
    [0, 0, 0, 5],
    [0, 2.3, 3, 5],
    [1.1, 3.1, 3.1, 0],
  ],
  M: [[0, 0, 0, 5, 1.7, 2, 3.4, 5, 3.4, 0]],
}

// The stencil and interrupted paint rings follow the same local radius.
// The italic capitals are thin raised geometry for legibility at grazing angles.
function sidewall(b: Batch, r: number, z: number) {
  const dot = (a: number, d: number) => new THREE.Vector2(cos(a) * d, sin(a) * d)
  const arc = (start: number, end: number) =>
    b.lathe(
      [
        [r - 0.00315, z],
        [r + 0.00315, z],
      ],
      50,
      0,
      0,
      start,
      end - start,
    )
  const p1 = 2.15,
    p2 = p1 + PI
  arc(p1 + 0.327, p2 - 0.3)
  arc(p2 + 0.3, p1 + TAU - 0.317)
  const glyph = (center: number, l: number, shape: number[], hole?: number[]) => {
    const curve = (coords: number[]) => {
      const path: THREE.Vector2[] = []
      for (let j = 0; j < coords.length; j += 2) {
        const y = coords[j + 1] - 0.5
        path.push(
          dot(center - (l + coords[j] + 0.2 * y) * 0.081, r + (center === p1 ? 0.0185 : 0.023) * y),
        )
      }
      return path
    }
    b.plate(curve(shape), z, hole ? [curve(hole)] : [])
  }
  glyph(
    p1,
    -3.58,
    [0, 0, 0, 1, 0.93, 1, 1, 0.91, 1, 0.44, 0.93, 0.36, 0.26, 0.36, 0.26, 0],
    [0.26, 0.58, 0.75, 0.58, 0.75, 0.8, 0.26, 0.8],
  )
  glyph(
    p1,
    -1.74,
    [0, 0.78, 0, 1, 1, 1, 1, 0.78, 0.36, 0.22, 1, 0.22, 1, 0, 0, 0, 0, 0.2, 0.65, 0.78],
  )
  glyph(
    p1,
    -0.54,
    [
      0, 0, 0, 1, 0.96, 1, 0.96, 0.8, 0.27, 0.8, 0.27, 0.6, 0.87, 0.6, 0.87, 0.4, 0.27, 0.4, 0.27,
      0.21, 0.96, 0.21, 0.96, 0,
    ],
  )
  glyph(
    p1,
    0.6,
    [
      0, 0, 0, 1, 0.91, 1, 1, 0.91, 1, 0.45, 0.92, 0.36, 0.74, 0.36, 1, 0, 0.68, 0, 0.39, 0.36,
      0.26, 0.36, 0.26, 0,
    ],
    [0.26, 0.58, 0.75, 0.58, 0.75, 0.8, 0.26, 0.8],
  )
  glyph(
    p1,
    1.8,
    [0, 0.14, 0, 0.86, 0.13, 1, 0.92, 1, 1.06, 0.86, 1.06, 0.14, 0.92, 0, 0.13, 0],
    [0.26, 0.21, 0.8, 0.21, 0.8, 0.79, 0.26, 0.79],
  )
  glyph(
    p1,
    3.05,
    [0, 0.5, 0, 0.92, 0.41, 0.92, 0.41, 0.5],
    [0.09, 0.58, 0.32, 0.58, 0.32, 0.84, 0.09, 0.84],
  )
  // The long P follows the tyre camber as a pair of circular sweeps.
  b.lathe(
    [
      [r + 0.0067, z],
      [r + 0.0115, z],
    ],
    32,
    0,
    0,
    p2 - 0.252,
    0.493,
  )
  b.lathe(
    [
      [r + 0.00155, z],
      [r + 0.005, z],
    ],
    32,
    0,
    0,
    p2 - 0.251,
    0.444,
  )
  glyph(p2, -2.91, [0, 0, 0, 1, 0.37, 1, 0.37, 0])
  glyph(p2, 2.86, [0, 0.57, 0, 1, 0.19, 1, 0.27, 0.94, 0.27, 0.63, 0.2, 0.57])
  glyph(p2, -2.373, [0, 0, 0, 0.51, 0.34, 0.51, 0.34, 0])
  glyph(
    p2,
    -1.853,
    [
      0, 0, 0, 0.51, 0.91, 0.51, 1, 0.4, 1, 0.29, 0.93, 0.21, 0.78, 0.21, 1, 0, 0.57, 0, 0.37, 0.21,
      0.32, 0.21, 0.32, 0,
    ],
    [0.32, 0.3, 0.67, 0.3, 0.67, 0.39, 0.32, 0.39],
  )
  glyph(
    p2,
    -0.696,
    [
      0, 0, 0, 0.51, 0.93, 0.51, 0.93, 0.4, 0.32, 0.4, 0.32, 0.31, 0.82, 0.31, 0.82, 0.2, 0.32, 0.2,
      0.32, 0.11, 0.93, 0.11, 0.93, 0,
    ],
  )
  for (const k of [0.41, 1.48])
    glyph(p2, k, [0, 0, 0, 0.51, 0.35, 0.51, 0.35, 0.13, 0.88, 0.13, 0.88, 0])
  glyph(p2, 2.55, [0, 0, 0, 0.51, 0.36, 0.51, 0.36, 0])
  // Safety compound paint dabs and an index notch.
  for (const a of [p1 + 0.4, p2 + 0.41]) {
    b.lathe(
      [
        [r + 0.01, z - 0.0014],
        [r + 0.016, z - 0.0019],
      ],
      4,
      0,
      0,
      a,
      0.043,
    )
  }
}

function addTire(b: Batches, radius: number, half: number, lip: number, size: string) {
  const arc = lip + 0.485 * (radius - lip)
  const outside: Profile = [
    [lip - 0.015, half - 0.036],
    [lip - 0.007, half - 0.022],
    [lip, half - 0.013],
    [lip + 0.003, half - 0.009],
    [lip + 0.005, half - 0.006],
    [lip + 0.007, half - 0.0025],
    [lip + 0.009, half - 0.0006],
    [lip + 0.011, half],
    [arc + 0.017, half],
    [arc + 0.0175, half - 0.0003],
    [radius - 0.015, half - 0.0031],
    [radius - 0.012, half - 0.006],
    [radius - 0.01, half - 0.01],
    [radius - 0.007, half - 0.016],
    [radius - 0.002, half - 0.024],
    [radius, half - 0.034],
  ]

  const inside: Profile = [...outside].reverse().map(([r, z]) => [r, -z])
  // The inner sidewall is largely hidden inside the wells.
  const inner = inside.filter((_, i) => i < 6 || i % 3 === 0 || i === inside.length - 1)
  b.tire.lathe([...outside, ...inner], 104)

  for (const [r, z] of [
    [lip + 0.006, half - 0.0032],
    [radius - 0.015, half - 0.0025],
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
        [radius - 0.015, half - 0.0021],
        [radius - 0.012, half - 0.0041],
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

  sidewall(b.stencil, arc, half + 0.00059)
  text(b.molded, size, PI, arc + 0.011, 0.552, 0.00071, half + 0.00038)
  text(b.molded, 'SLICK', 0, arc + 0.011, 0.6, 0.0008, half + 0.00034)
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

// Centre-lock assembly with a hollow spindle, hexagonal socket and safety tag.
function lock(b: Batches, h: number) {
  b.hub.lathe(
    [
      [0.003, h - 0.079],
      [0.053, h - 0.079],
      [0.057, h - 0.064],
      [0.066, h - 0.034],
      [0.066, h - 0.011],
      [0.061, h - 0.003],
      [0.048, h + 0.004],
      [0.048, h + 0.014],
    ],
    48,
  )
  b.accent.lathe(
    [
      [0.041, h + 0.008],
      [0.046, h + 0.01],
      [0.053, h + 0.007],
      [0.071, h],
      [0.072, h - 0.005],
      [0.071, h - 0.021],
      [0.063, h - 0.037],
    ],
    56,
  )
  b.silver.lathe(
    [
      [0.036, h + 0.01],
      [0.038, h + 0.015],
      [0.042, h + 0.016],
      [0.044, h + 0.014],
      [0.045, h + 0.004],
    ],
    48,
  )
  b.hub.lathe(
    [
      [0.021, h + 0.012],
      [0.024, h + 0.017],
      [0.033, h + 0.018],
      [0.037, h + 0.015],
      [0.037, h + 0.005],
    ],
    48,
  )
  b.silver.lathe(
    [
      [0.018, h + 0.006],
      [0.019, h + 0.021],
      [0.022, h + 0.023],
      [0.03, h + 0.023],
      [0.033, h + 0.019],
      [0.033, h + 0.012],
    ],
    6,
  )
  b.dark.disc(0, 0, h + 0.007, 0.019, 6)
  for (let i = 0; i < 10; i++) {
    const a = (TAU * (i + 0.5)) / 10 + PI / 2
    const x = 0.053 * cos(a),
      y = 0.053 * sin(a)
    b.dark.lathe(
      [
        [0.003, h + 0.001],
        [0.0036, h + 0.009],
        [0.005, h + 0.009],
        [0.0055, h + 0.004],
      ],
      10,
      x,
      y,
    )
    b.silver.disc(x, y, h + 0.0086, 0.0031, 6)
    b.hub.disc(x, y, h + 0.0088, 0.0015, 6)
  }
  b.accent.blade(
    PI / 2,
    [
      [0.019, 0, 0.002, h + 0.0234, 0.002],
      [0.031, 0, 0.002, h + 0.0234, 0.003],
      [0.041, 0, 0.003, h + 0.0169, 0.004],
    ],
    0.00045,
  )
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
        [R * 0.807, direction * 0.073 + 0.019, 0.011, edge - 0.004, 0.027],
        [R * (direction < 0 ? 0.907 : 0.88), direction * 0.096 + 0.013, 0.013, edge - 0.008, 0.031],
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

// Body-fixed carbon fairing. The circular leading edge wraps under the
// rim, then tapers to a hollow trailing vent. The rotor turns below it.
function fairing(b: Batches, half: number, R: number, noir: boolean) {
  const z = half + 0.0048
  const lip = R - 0.017
  const V = (x: number, y: number) => new THREE.Vector2(x, y)
  const trace = (points: number[][], n: number) => {
    const p = points.map(([x, y]) => new THREE.Vector3(x, y, 0))
    return new THREE.CatmullRomCurve3(p).getPoints(n).map((p) => V(p.x, p.y))
  }
  const x0 = -lip * 0.48,
    y0 = lip * Math.sqrt(1 - 0.48 ** 2)
  const top = trace(
    [
      [x0, y0],
      [x0 + 0.015, y0 - 0.025],
      [-0.065, 0.147],
      [-0.027, 0.122],
      [0.053, 0.098],
      [lip * 0.806, 0.0725],
      [lip * 0.873, 0.062],
      [lip * 0.887, 0.044],
      [lip * 0.887, 0],
    ],
    31,
  )
  const flank = top
    .slice(0, -1)
    .reverse()
    .map((p) => V(p.x, -p.y))
  const arc = Array.from({ length: 39 }, (_, i) => {
    const t = Math.acos(-0.48)
    const a = -t - ((TAU - 2 * t) * (i + 1)) / 40
    return V(lip * cos(a), lip * sin(a))
  })
  const contour = [...top, ...flank, ...arc]
  const duct = trace(
    [
      [0.105, 0.038],
      [0.126, 0.056],
      [0.196, 0.045],
      [0.208, 0.035],
      [0.208, 0],
    ],
    16,
  )
  const slot = [
    ...duct,
    ...duct
      .slice(0, -1)
      .reverse()
      .map((p) => V(p.x, -p.y)),
  ]
  const disk = circle(0.094, 64)
  b.cover.plate(contour, z, [disk, slot])
  b.graphite.plate(contour, z - 0.008, [disk, slot], true)
  b.graphite.rim(contour, z - 0.008, z)
  b.hub.rim(slot, z - 0.015, z + 0.001, true)
  const edge = top.slice(0, -1).map((p, i) => {
    const d = top[i + 1]
      .clone()
      .sub(top[Math.max(i - 1, 0)])
      .normalize()
    const w = 0.0015 + smooth(0, 12, i) * 0.0056
    return [p.x, p.y, d.y * w, -d.x * w]
  })
  const finish = noir ? b.silver : b.graphite
  for (const sign of [1, -1]) {
    const m = sign > 0 ? b.accent : finish
    const stripe = edge.map(([x, y, dx, dy]) => V(x + dx, sign * (y + dy)))
    const rim = top.slice(0, -1).map((p) => V(p.x, p.y * sign))
    const line = [...rim, ...stripe.reverse()]
    m.plate(line, z + 0.00046)
    m.rim(rim, z - 0.007, z + 0.00046, false, false)
  }
  b.accent.rim(top.slice(-2).concat(flank.slice(0, 7)), z - 0.007, z + 0.00045, false, false)
  b.hub.lathe(
    [
      [0.074, z - 0.037],
      [0.076, z - 0.018],
      [0.084, z - 0.0054],
      [0.09, z - 0.0008],
      [0.093, z + 0.0006],
      [0.095, z - 0.0001],
      [0.096, z - 0.005],
    ],
    64,
  )
  for (const sign of [1, -1]) {
    const line = trace(
      [
        [-0.235, sign * 0.024],
        [-0.22, sign * 0.041],
        [-0.144, sign * 0.077],
        [-0.085, sign * 0.092],
        [-0.015, sign * 0.098],
      ],
      18,
    )
    const strip = [
      ...line,
      ...line
        .slice()
        .reverse()
        .map((p, i) =>
          V(p.x, p.y + sign * 0.002 * Math.sin((i * PI) / line.length) + sign * 0.00016),
        ),
    ]
    b.graphite.plate(strip, z + 0.00039)
  }
  lettering(
    b.stamp,
    'MCLAREN',
    (x, y) => [-0.157 + x * 0.0025 + y * 0.00073, y * 0.00192],
    z + 0.00054,
    0.00081,
  )
  b.stamp.plate(
    [
      V(-0.127, 0.005),
      V(-0.119, 0.0098),
      V(-0.112, 0.0106),
      V(-0.11, 0.01),
      V(-0.111, 0.008),
      V(-0.119, 0.0007),
      V(-0.117, 0.0055),
      V(-0.119, 0.0065),
    ],
    z + 0.00056,
  )
}

// The flared central bell leaves the single locking nut visible through the inlet.
function turbine(b: Batches, h: number, R: number, edge: number, noir: boolean) {
  const top = edge - 0.007
  // The bayonet fastener sits at the bottom of the anodised cooling bell.
  b.hub.lathe(
    [
      [0.009, h - 0.08],
      [0.061, h - 0.08],
      [0.066, h - 0.061],
      [0.066, h - 0.013],
      [0.055, h + 0.003],
      [0.032, h + 0.004],
    ],
    48,
  )
  b.dark.lathe(
    [
      [0.015, h + 0.005],
      [0.023, h + 0.008],
      [0.031, h + 0.01],
      [0.041, h + 0.009],
      [0.047, h + 0.005],
      [0.047, h - 0.012],
    ],
    48,
  )
  b.accent.lathe(
    [
      [0.014, h + 0.012],
      [0.017, h + 0.015],
      [0.025, h + 0.016],
      [0.028, h + 0.015],
      [0.033, h + 0.006],
    ],
    48,
  )
  b.silver.lathe(
    [
      [0.007, h + 0.015],
      [0.008, h + 0.017],
      [0.013, h + 0.018],
      [0.0145, h + 0.017],
      [0.0155, h + 0.009],
    ],
    12,
  )
  b.graphite.disc(0, 0, h + 0.0152, 0.009, 12)
  for (let j = 0; j < 14; j++) {
    const a = (TAU * j) / 14
    b.graphite.blade(
      a,
      [
        [0.029, 0, 0.0026, h + 0.0134, 0.005],
        [0.034, 0, 0.0039, h + 0.0126, 0.006],
        [0.041, 0, 0.0035, h + 0.0102, 0.005],
      ],
      0.0008,
    )
  }
  b.accent.lathe(
    [
      [0.039, h + 0.007],
      [0.047, h + 0.008],
      [0.056, h + 0.009],
      [0.063, h + 0.012],
      [0.074, top - 0.009],
      [0.079, top - 0.004],
      [0.081, top - 0.005],
      [0.082, h - 0.003],
    ],
    72,
  )
  b.hub.lathe(
    [
      [0.079, top - 0.008],
      [0.082, top - 0.003],
      [0.088, top - 0.003],
      [0.095, top - 0.006],
      [0.098, top - 0.022],
      [0.098, h - 0.04],
    ],
    72,
  )
  // Rear duct darkens the gaps without hiding the outer vanes.
  b.dark.lathe(
    [
      [0.091, h - 0.047],
      [0.132, h - 0.048],
      [R - 0.048, h - 0.047],
      [R - 0.028, h - 0.04],
    ],
    88,
  )
  const n = noir ? 20 : 36
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) * TAU) / n
    const k = noir ? -0.95 : 0.64
    const path: Section[] = [
      [0.083, -0.004 * k, 0.005, top - 0.011, 0.043],
      [0.112, 0.004 * k, 0.004, top - 0.007, 0.047],
      [0.16, 0.014 * k, 0.0036, top - 0.004, 0.048],
      [R * 0.785, 0.028 * k, 0.0038, top - 0.002, 0.046],
      [R - 0.037, 0.039 * k, 0.0041, top - 0.0006, 0.043],
      [R - 0.014, 0.042 * k, 0.0047, top - 0.001, 0.038],
    ]
    b.rims.vane(a, path, noir ? -0.027 : 0.017)
    // Narrow leading edge follows the pitch of each blade.
    if (i % 2 === 0 || noir)
      b.graphite.blade(
        a,
        path.map(([x, o, , z]) => [x, o + 0.0005, 0.00105, z + 0.0002, 0.0036]),
        0.00048,
      )
  }
  if (noir) {
    b.cover.lathe(
      [
        [0.094, top - 0.006],
        [0.112, top - 0.002],
        [0.169, top + 0.001],
        [R - 0.071, top + 0.0014],
        [R - 0.061, top + 0.0008],
        [R - 0.055, top - 0.001],
        [R - 0.055, top - 0.019],
      ],
      88,
    )
    b.accent.lathe(
      [
        [R - 0.068, top + 0.002],
        [R - 0.065, top + 0.002],
      ],
      88,
    )
    b.hub.lathe(
      [
        [R - 0.06, top + 0.0008],
        [R - 0.055, top + 0.0004],
        [R - 0.052, top - 0.002],
        [R - 0.052, top - 0.013],
      ],
      88,
    )
  }
}

function alloy(b: Batches, fixed: Batches, half: number, lip: number, rear: boolean, style: Style) {
  const edge = half - 0.005
  const h = edge - (rear ? 0.035 : 0.031)
  if (style === 'gulf') {
    lock(b, h)
    splitSpokes(b, h, lip, edge)
    b.accent.lathe(
      [
        [lip - 0.026, edge - 0.009],
        [lip - 0.022, edge - 0.006],
        [lip - 0.02, edge - 0.009],
        [lip - 0.02, edge - 0.022],
      ],
      88,
    )
  } else {
    turbine(b, h, lip, edge, style === 'noir')
    fairing(fixed, half, lip, style === 'noir')
  }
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
  const ring = style === 'gulf' ? b.silver : b.hub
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
  const tracer = style === 'noir' ? b.accent : b.silver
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
    'MCLAREN',
    (x, y) => [mark - y * 0.0034, x * 0.00313 + y * 0.00063],
    face + 0.0069,
    0.00136,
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
        const flex = 0.00088 * bell(r, radius - 0.028, 0.023) * contact - 0.0004
        pos.setXYZ(i, x, y - dy, z + Math.sign(z) * flex)
        const tread = smooth(radius - 0.03, radius - 0.001, r)
        const scale = (1 + (0.5 - z / (2 * half)) * tread * 0.157) / 0.88
        uv.setXY(i, 0.5 + x * scale, 0.5 + y * scale)
        shade = (0.58 + 0.42 * smooth(lip, lip + 0.014, r)) * (1 - 0.25 * contact)
        shade *= 1 - 0.31 * bell(r, radius - 0.015, 0.002)
        shade *= 1 - 0.36 * tread * (1 - smooth(radius - 0.005, radius - 0.001, r))
      } else if (key === 'cover') uv.setXY(i, 11 * (x + y), 11 * (x - y))
      else if (key === 'rims') {
        shade = 0.235 + 0.765 * smooth(half - 0.066, half - 0.022, z)
        shade *= 0.37 + 0.63 * Math.abs(g.attributes.normal.getZ(i))
        shade *= 1 - 0.17 * bell(r, lip - 0.008, 0.0029)
      } else if (key === 'rotor') uv.setXY(i, 0.5 + x * 2.34, 0.5 + y * 2.34)
      rgb.setXYZ(i, shade, shade, shade)
    }
    if (key === 'tire' || key === 'rotor' || key === 'cover') g.setAttribute('uv', uv)
    if (key === 'tire') g.computeVertexNormals()
    g.setAttribute('color', rgb)
    finishes[key].vertexColors = true
    const mesh = new THREE.Mesh(g, finishes[key])
    mesh.name = key
    return [mesh]
  })
}

export function createWheels(parent: THREE.Group, style: Style = 'plain') {
  const finishes = createFinishes(style)
  const front: THREE.Group[] = []
  for (const rear of [false, true]) {
    const radius = rear ? 0.373 : 0.357,
      half = rear ? 0.1765 : 0.1595
    const lip = rear ? 0.296 : 0.281
    const x = rear ? 1.48 : -1.48,
      z = rear ? 0.92 : 0.931
    const moving = batches(finishes),
      fixed = batches(finishes)
    const size = rear ? '35/74 R23' : '32/71 R22'
    addTire(moving, radius, half, lip, size)
    alloy(moving, fixed, half, lip, rear, style)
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
        if (side < 0) {
          if (mesh.name === 'stamp') {
            mesh.rotateY(PI)
            mesh.position.x = -0.314
          } else if (mesh.name === 'dark') mesh.rotateX(PI)
          else mesh.scale.z = -1
        }
        pivot.add(mesh)
      }
      if (!rear) front.push(pivot)
    }
  }
  return { front }
}
