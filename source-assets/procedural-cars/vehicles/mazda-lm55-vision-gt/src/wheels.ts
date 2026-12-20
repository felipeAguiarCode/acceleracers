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
  const historic = style === 'renown',
    red = style === 'soul'
  const tire = material('Dunlop • slick', 0x272729, 0.011, 0.747)
  tire.map = rubberGrain()
  const graphite = material('Graphite • brake ducts', 0x55565b, 0.44, 0.29)
  const rims = material(
    historic ? 'LM55 • Renown' : red ? 'LM55 • Soul' : 'LM55 • Rotor',
    historic ? 0xc58733 : red ? 0xb17b55 : 0x212328,
    historic ? 0.58 : red ? 0.66 : 0.44,
    red ? 0.33 : 0.246,
  )
  const cover = material(
    historic ? 'White powder coat' : 'Carbon • aero disc',
    historic ? 0xf5f4ee : 0x46484b,
    historic ? 0.13 : 0.41,
    0.327,
  )
  if (style === 'plain') {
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
  const silver = material('LM55 • diamond cut', red ? 0xffd1a2 : 0xe6ebf1, 0.73, 0.214)
  const accent = material('LM55 • safety tag', historic ? 0x065837 : 0xbb1813, 0.325, 0.282)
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
    calipers: material('LM55 • monobloc', red ? 0xe21213 : 0xe8aa37, 0.332, 0.258),
    molded: material('Raised tyre markings', 0x404042, 0.01, 0.662),
    stencil: material('Dunlop • print', 0xfafafb, 0.016, 0.591),
    rotor: ceramicFinish(),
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

// Sidewall stencils are actual geometry. The italic letter outlines and their
// counters are wrapped around the tyre separately for each axle.
function dunlop(batch: Batch, arc: number, z: number, angle: number) {
  const v = (a: number, r: number) => new THREE.Vector2(r * cos(a), r * sin(a))
  const glyph = (i: number, outer: number[], inner?: number[]) => {
    const path = (coords: number[]) => {
      const pts: THREE.Vector2[] = []
      for (let j = 0; j < coords.length; j += 2) {
        const y = coords[j + 1] / 100 - 0.5
        pts.push(v(angle - (i + coords[j] / 100 + 0.14 * y - 2.97) * 0.185, arc + 0.034 * y))
      }
      return pts
    }
    batch.plate(path(outer), z, inner ? [path(inner)] : [])
  }
  glyph(
    0,
    [
      0, 0, 0, 15, 9, 15, 9, 85, 0, 85, 0, 100, 56, 100, 75, 96, 87, 87, 93, 73, 93, 27, 87, 13, 75,
      4, 56, 0,
    ],
    [36, 17, 50, 17, 59, 20, 64, 30, 64, 70, 59, 80, 50, 83, 36, 83],
  )
  glyph(
    1,
    [
      0, 100, 43, 100, 43, 85, 36, 85, 36, 27, 40, 19, 53, 17, 62, 22, 64, 29, 64, 85, 56, 85, 56,
      100, 93, 100, 93, 85, 86, 85, 86, 26, 82, 14, 73, 6, 61, 1, 46, -1, 28, 1, 16, 6, 9, 15, 7,
      26, 7, 85, 0, 85,
    ],
  )
  glyph(
    2,
    [
      0, 0, 0, 15, 8, 15, 8, 85, 0, 85, 0, 100, 40, 100, 66, 46, 66, 85, 59, 85, 59, 100, 94, 100,
      94, 85, 87, 85, 87, 0, 57, 0, 29, 58, 29, 15, 36, 15, 36, 0,
    ],
  )
  glyph(
    3,
    [
      0, 0, 0, 15, 8, 15, 8, 85, 0, 85, 0, 100, 46, 100, 46, 85, 37, 85, 37, 17, 64, 17, 69, 39, 85,
      39, 85, 0,
    ],
  )
  glyph(
    4,
    [
      0, 31, 3, 18, 12, 8, 24, 2, 45, -1, 65, 2, 79, 8, 88, 18, 91, 31, 91, 69, 88, 82, 79, 92, 65,
      98, 45, 101, 24, 98, 12, 92, 3, 82, 0, 69,
    ],
    [29, 29, 32, 20, 45, 16, 58, 20, 61, 29, 61, 71, 58, 80, 45, 84, 32, 80, 29, 71],
  )
  glyph(
    5,
    [
      0, 0, 0, 15, 8, 15, 8, 85, 0, 85, 0, 100, 62, 100, 78, 97, 88, 87, 91, 78, 91, 59, 86, 48, 77,
      41, 62, 38, 36, 38, 36, 15, 45, 15, 45, 0,
    ],
    [36, 55, 52, 55, 59, 59, 61, 67, 60, 78, 53, 83, 36, 83],
  )
  // Arrowhead emblem.
  glyph(
    -0.72,
    [0, 47, 41, 92, 38, 78, 58, 78, 58, 16, 38, 16, 36, 3],
    [14, 47, 29, 33, 45, 40, 46, 55, 34, 61],
  )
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

  for (const a of [PI / 2, PI * 1.5]) dunlop(b.stencil, arc, half + 0.00059, a)
  text(b.molded, size, PI, arc, 0.802, 0.00094, half + 0.00038)
  text(b.molded, 'SLICK', 0, arc, 0.765, 0.001, half + 0.00034)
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
  b.rims.lathe(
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

// As on the prototype, the brake cooling vanes extend around the perimeter.
// The front has a covered centre, while the rear exposes the ten forging ribs.
function turbine(b: Batches, h: number, R: number, edge: number, historic: boolean) {
  const fan = historic ? b.cover : b.rims
  const shroud = R - 0.079,
    top = edge - 0.006
  const n = historic ? 34 : 22
  for (let i = 0; i < n; i++) {
    const a = (TAU * i) / n
    fan.blade(
      a,
      [
        [shroud - 0.004, -0.003, 0.004, edge - 0.009, 0.041],
        [R - 0.053, 0.003, 0.0034, edge - 0.004, 0.047],
        [R - 0.026, 0.01, 0.0037, edge - 0.003, 0.047],
        [R - 0.012, 0.014, 0.005, edge - 0.005, 0.036],
      ],
      0.00145,
    )
  }
  if (historic) {
    fan.lathe(
      [
        [0.042, h + 0.006],
        [0.047, top - 0.016],
        [0.054, top - 0.009],
        [0.069, top - 0.002],
        [0.082, top],
        [shroud - 0.014, top],
        [shroud - 0.006, top - 0.001],
        [shroud, top - 0.004],
        [shroud, top - 0.039],
        [shroud - 0.008, top - 0.042],
      ],
      96,
    )
    b.accent.lathe(
      [
        [shroud - 0.024, top + 0.00042],
        [shroud - 0.019, top + 0.00042],
      ],
      96,
    )
    for (const d of [-1, 1]) {
      lettering(
        b.accent,
        'MAZDA',
        (x, y) => [d * (x + 0.23 * y) * 0.0083, d * (0.128 + y * 0.0067)],
        top + 0.00082,
        0.00247,
      )
      for (let i = -2; i <= 2; i++) {
        const a = PI * (d > 0 ? 0 : 1) + i * 0.269
        b.hub.disc(0.162 * cos(a), 0.162 * sin(a), top + 0.00064, 0.0046, 10)
        b.silver.disc(0.162 * cos(a), 0.162 * sin(a), top + 0.00091, 0.0031, 6)
      }
    }
  } else {
    b.cover.lathe(
      [
        [0.04, h + 0.006],
        [0.055, h + 0.009],
        [0.073, h + 0.006],
        [0.14, top - 0.007],
        [shroud - 0.017, top - 0.002],
        [shroud - 0.006, top - 0.001],
        [shroud - 0.004, top - 0.006],
      ],
      96,
    )
    for (let i = 0; i < 10; i++) {
      b.graphite.blade(
        (TAU * i) / 10 + PI / 2,
        [
          [0.043, 0, 0.007, h + 0.011, 0.007],
          [0.082, 0.002, 0.006, h + 0.012, 0.009],
          [0.145, 0.007, 0.0045, top - 0.002, 0.009],
          [shroud - 0.004, 0.015, 0.0023, top - 0.0008, 0.007],
        ],
        0.00125,
      )
    }
    b.hub.lathe(
      [
        [shroud - 0.011, top - 0.005],
        [shroud - 0.006, top + 0.0005],
        [shroud, top + 0.001],
        [shroud + 0.001, top - 0.002],
        [shroud + 0.001, top - 0.03],
        [shroud - 0.004, top - 0.046],
      ],
      96,
    )
    b.silver.lathe(
      [
        [shroud - 0.004, top + 0.0012],
        [shroud - 0.0025, top + 0.0015],
      ],
      96,
    )
  }
}
function rotorSpokes(b: Batches, h: number, R: number, edge: number) {
  for (let i = 0; i < 10; i++) {
    const a = (TAU * i) / 10 + PI / 2
    const blade: Section[] = [
      [0.046, 0, 0.018, h + 0.002, 0.033],
      [0.073, 0, 0.021, h + 0.001, 0.037],
      [0.104, -0.001, 0.019, h + 0.002, 0.038],
      [0.172, -0.002, 0.016, h + 0.011, 0.037],
      [R - 0.059, -0.004, 0.014, edge - 0.006, 0.034],
      [R - 0.034, -0.006, 0.0165, edge - 0.004, 0.036],
      [R - 0.012, -0.007, 0.022, edge - 0.006, 0.031],
    ]
    b.rims.blade(a, blade, 0.003)
    // Machined facet on every spoke, with a narrow cooling rib between castings.
    b.silver.blade(
      a,
      [
        [R - 0.047, -0.005, 0.0018, edge - 0.005, 0.014],
        [R - 0.029, -0.006, 0.004, edge - 0.002, 0.022],
        [R - 0.013, -0.007, 0.016, edge - 0.003, 0.025],
        [R - 0.008, -0.007, 0.018, edge - 0.003, 0.016],
      ],
      0.0014,
    )
    b.rims.blade(
      a + PI / 10,
      [
        [R - 0.039, -0.002, 0.0031, edge - 0.02, 0.031],
        [R - 0.025, -0.001, 0.0031, edge - 0.013, 0.032],
        [R - 0.013, 0, 0.0032, edge - 0.008, 0.034],
      ],
      0.00085,
    )
    b.hub.blade(
      a,
      blade.map(([r, o, w, z]) => [r, o - w + 0.0036, 0.00117, z + 0.00041, 0.0028]),
      0.00042,
    )
  }
}
function crossLace(b: Batches, h: number, R: number, edge: number) {
  for (let i = 0; i < 12; i++) {
    const a = (TAU * i) / 12 + PI / 2
    for (const hand of [-1, 1]) {
      b.rims.blade(
        a,
        [
          [0.05, 0, 0.013, h + 0.005, 0.024],
          [0.094, hand * 0.011, 0.011, h + 0.003, 0.022],
          [0.139, hand * 0.038, 0.009, h + 0.006, 0.023],
          [0.176, hand * 0.062, 0.0085, h + 0.009, 0.024],
          [0.228, hand * 0.094, 0.01, edge - 0.019, 0.022],
          [0.253, hand * 0.103, 0.013, edge - 0.024, 0.019],
        ],
        0.0021,
      )
    }
  }
  b.rims.lathe(
    [
      [R - 0.06, edge - 0.023],
      [R - 0.055, edge - 0.018],
      [R - 0.048, edge - 0.017],
      [R - 0.043, edge - 0.02],
      [R - 0.038, edge - 0.036],
    ],
    96,
  )
  b.silver.lathe(
    [
      [R - 0.048, edge - 0.018],
      [R - 0.044, edge - 0.016],
      [R - 0.031, edge - 0.017],
      [R - 0.024, edge - 0.009],
      [R - 0.017, edge - 0.008],
    ],
    96,
  )
  for (let i = 0; i < 36; i++) {
    const a = (i * TAU) / 36,
      x = (R - 0.039) * cos(a),
      y = (R - 0.039) * sin(a)
    b.dark.disc(x, y, edge - 0.015, 0.0054, 10)
    b.silver.lathe(
      [
        [0.0017, edge - 0.013],
        [0.0037, edge - 0.013],
        [0.004, edge - 0.017],
      ],
      6,
      x,
      y,
    )
  }
}
function alloy(b: Batches, half: number, lip: number, rear: boolean, style: Style) {
  const edge = half - 0.005
  const h = edge - (rear ? 0.033 : 0.029)
  lock(b, h)
  if (style === 'plain') {
    // A conical dust cap sits proud of the knurled centre nut.
    b.hub.lathe(
      [
        [0.013, h + 0.032],
        [0.0155, h + 0.0315],
        [0.017, h + 0.029],
        [0.0185, h + 0.019],
        [0.018, h + 0.008],
      ],
      28,
    )
    b.graphite.disc(0, 0, h + 0.032, 0.013, 28)
    for (let i = 0; i < 12; i++) {
      const a = (i * TAU) / 12
      b.graphite.blade(
        a,
        [
          [0.035, 0, 0.00055, h + 0.0162, 0.003],
          [0.042, 0, 0.0009, h + 0.01645, 0.003],
          [0.044, 0, 0.0009, h + 0.01455, 0.003],
        ],
        0.00024,
      )
    }
  }
  if (style === 'soul') splitSpokes(b, h, lip, edge)
  else if (!rear) turbine(b, h, lip, edge, style === 'renown')
  else if (style === 'renown') crossLace(b, h, lip, edge)
  else rotorSpokes(b, h, lip, edge)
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
  const ring =
    style === 'renown' ? (rear ? b.silver : b.cover) : style === 'plain' ? b.silver : b.rims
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
  const tracer = style === 'plain' ? b.hub : b.silver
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
    'MAZDA',
    (x, y) => [mark - y * 0.0034, x * 0.00376 + y * 0.00063],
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
      } else if (key === 'cover') uv.setXY(i, 8 * (x + y), 8 * (x - y))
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
    const radius = rear ? 0.369 : 0.357,
      half = rear ? 0.176 : 0.1525
    const lip = rear ? 0.3 : 0.291
    const x = rear ? 1.45 : -1.45,
      z = rear ? 0.853 : 0.875
    const moving = batches(finishes),
      fixed = batches(finishes)
    const size = rear ? '35/74 R23' : '30/71 R22'
    addTire(moving, radius, half, lip, size)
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
        if (side < 0) mesh.rotateX(PI)
        pivot.add(mesh)
      }
      if (!rear) front.push(pivot)
    }
  }
  return { front }
}
