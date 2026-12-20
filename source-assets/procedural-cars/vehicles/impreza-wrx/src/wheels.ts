import * as THREE from 'three'
import { tex } from './geometry'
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

function createFinishes(style: Style = 'plain', rotor = steelFinish()) {
  const han = style === 'han'
  const rally = style === 'rally'
  const rims = new THREE.MeshPhysicalMaterial({
    color: rally ? 0xffc533 : han ? 0x282a31 : 0xd7a247,
    metalness: rally ? 0.45 : han ? 0.51 : 0.585,
    roughness: rally ? 0.296 : 0.234,
    clearcoat: han ? 0.438 : 0.285,
    clearcoatRoughness: 0.148,
  })
  rims.name = rally ? 'Speedline • rally gold' : han ? 'Fortune • graphite' : 'BBS • STI gold'
  return {
    rims,
    accent: material('Rim line', han ? 0xee5110 : 0xa4adb7, 0.53, 0.288),
    emblem: material('Hub enamel', han ? 0xf97014 : 0xf72c53, 0.225, 0.295),
    polished: material('Fortune • bright lip', 0xf7f6f3, 0.836, 0.157),
    calipers: material(
      'Brembo • calipers',
      han ? 0xff4810 : rally ? 0xeb262a : 0xe6a035,
      0.383,
      0.271,
    ),
    tire: material('Rubber', 0x17171a, 0.011, 0.67),
    molded: material(rally ? 'Pirelli • sidewall' : 'Potenza • sidewall', 0x2b2c31, 0.04, 0.65),
    dark: material('Recesses', 0x07080b, 0.092, 0.715),
    hub: material('Titanium hub', 0x404249, 0.648, 0.348),
    rotor,
    enamel: material('Wheel • markings', 0xebeef1, 0.19, 0.331),
    silver: material('Machined metal', 0xe4e1df, 0.785, 0.246),
  }
}
type Finishes = ReturnType<typeof createFinishes>
type Batches = Record<keyof Finishes, Batch>
function batches(): Batches {
  return {
    rims: new Batch(),
    polished: new Batch(),
    accent: new Batch(),
    emblem: new Batch(),
    calipers: new Batch(),
    tire: new Batch(),
    molded: new Batch(),
    dark: new Batch(),
    hub: new Batch(),
    rotor: new Batch(),
    enamel: new Batch(),
    silver: new Batch(),
  }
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
  const start = 1.485
  const branding = gt ? b.enamel : b.molded
  text(
    branding,
    gt ? 'PIRELLI' : 'POTENZA',
    start + PI,
    arc,
    gt ? 1.4 : 1.08,
    gt ? 0.00207 : 0.00131,
    half + 0.00026,
  )
  text(
    branding,
    gt ? 'PIRELLI' : 'BRIDGESTONE',
    start,
    arc,
    gt ? 1.4 : 0.94,
    gt ? 0.00179 : 0.00128,
    half + 0.00024,
  )
  if (!gt)
    b.molded.lathe(
      [
        [arc + 0.006, half + 0.00019],
        [arc + 0.008, half + 0.00019],
      ],
      18,
      0,
      0,
      start - 0.374,
      0.747,
    )
  text(b.molded, size, start + PI / 2, arc, 0.646, 0.00081, half + 0.00017)
  text(b.molded, 'RADIAL', start - PI / 2, arc, 0.59, 0.00079, half + 0.00017)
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
  const x = 0.05715 * cos(a),
    y = 0.05715 * sin(a)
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

// Machined five-lug mounting pad with genuine countersinks on the 114.3 mm circle.
function center(b: Batches, h: number, start: number, style: Style) {
  const holes = [circle(0.032, 48)]
  for (let i = 0; i < 5; i++) holes.push(stud(b, start + PI / 5 + (TAU * i) / 5, h))
  if (style === 'rally') {
    for (let i = 0; i < 5; i++) {
      const a = start + (TAU * i) / 5
      const x = 0.058 * cos(a),
        y = 0.058 * sin(a)
      holes.push(circle(0.0105, 14, x, y))
      b.rims.lathe(
        [
          [0.008, h - 0.019],
          [0.009, h - 0.003],
          [0.0105, h],
        ],
        14,
        x,
        y,
      )
      b.dark.disc(x, y, h - 0.0189, 0.0085, 14)
    }
  }
  b.rims.plate(circle(0.079, 80), h, holes)
  b.rims.lathe(
    [
      [0.079, h],
      [0.0805, h - 0.001],
      [0.0815, h - 0.005],
      [0.08, h - 0.024],
      [0.065, h - 0.033],
      [0.024, h - 0.033],
    ],
    80,
  )
  b.hub.lathe(
    [
      [0.027, h + 0.005],
      [0.031, h + 0.002],
      [0.032, h],
      [0.032, h - 0.006],
    ],
    48,
  )
  b.dark.disc(0, 0, h + 0.005, 0.028, 48)
  b.silver.lathe(
    [
      [0.027, h + 0.0052],
      [0.029, h + 0.0058],
      [0.0298, h + 0.0042],
    ],
    48,
  )
  const han = style === 'han'
  const rally = style === 'rally'
  if (rally) {
    b.silver.lathe(
      [
        [0.011, h + 0.013],
        [0.014, h + 0.012],
        [0.014, h + 0.004],
      ],
      6,
    )
    b.hub.disc(0, 0, h + 0.01325, 0.0112)
    b.dark.disc(0, 0, h + 0.01335, 0.0062)
    return
  }
  b.accent.lathe(
    [
      [0.0228, h + 0.0054],
      [0.0244, h + 0.0054],
    ],
    48,
  )
  if (han) {
    lettering(
      b.enamel,
      'VS',
      (x, y) => [x * 0.00376 + y * 0.00105, y * 0.00341],
      h + 0.0062,
      0.0014,
    )
  } else {
    lettering(
      b.emblem,
      'STI',
      (x, y) => [x * 0.00315 + y * 0.00091, y * 0.0028],
      h + 0.0062,
      0.00141,
    )
  }
  b.emblem.blade(
    0,
    [
      [-0.014, -0.012, 0.0005, h + 0.0063, 0.00185],
      [0.013, -0.01, 0.0015, h + 0.0063, 0.00185],
    ],
    0.0003,
  )
}

function barrel(b: Batches, half: number, r: number) {
  const edge = half - 0.006
  const inner = r - 0.023
  b.hub.lathe(
    [
      [r, -edge],
      [r - 0.015, -edge],
      [r - 0.019, -edge + 0.008],
      [inner, -edge + 0.026],
      [inner + 0.001, edge - 0.041],
      [r - 0.009, edge - 0.004],
      [r, -edge],
    ],
    88,
  )
  b.rims.lathe(
    [
      [inner + 0.001, edge - 0.047],
      [inner, edge - 0.03],
      [inner, edge - 0.023],
      [inner + 0.001, edge - 0.02],
      [inner + 0.004, edge - 0.017],
      [r - 0.013, edge - 0.015],
      [r - 0.011, edge - 0.011],
      [r - 0.011, edge - 0.005],
      [r - 0.009, edge - 0.001],
      [r - 0.007, edge],
      [r - 0.003, edge],
      [r, edge - 0.003],
      [r, edge - 0.01],
      [r - 0.002, edge - 0.018],
    ],
    96,
  )
  b.silver.lathe(
    [
      [r - 0.0027, edge + 0.00022],
      [r - 0.0011, edge - 0.00115],
    ],
    96,
  )
  valve(b, r - 0.017, 2.603, edge - 0.015)
}

// Inboard flange, spun barrel, countersunk pierce bolts and stepped mirror lip.
// Recess the rear centres slightly more and maintain clearance for both axles.
function makeFortuneBarrel(b: Batches, half: number, r: number, seat: number) {
  const edge = half - 0.0047
  const drum = r - 0.0435
  b.hub.lathe(
    [
      [r, -edge],
      [r - 0.012, -edge],
      [r - 0.02, -edge + 0.006],
      [drum - 0.0007, -edge + 0.037],
      [drum - 0.0007, seat - 0.025],
      [r - 0.022, seat - 0.023],
      [r, -edge],
    ],
    96,
  )
  b.rims.lathe(
    [
      [drum - 0.001, seat - 0.041],
      [drum, seat - 0.013],
      [drum + 0.002, seat - 0.004],
      [drum + 0.004, seat - 0.001],
      [drum + 0.006, seat],
      [r - 0.022, seat],
      [r - 0.02, seat - 0.004],
      [r - 0.02, seat - 0.022],
    ],
    96,
  )
  b.polished.lathe(
    [
      [r - 0.026, seat - 0.008],
      [r - 0.024, seat + 0.0005],
      [r - 0.022, seat + 0.003],
      [r - 0.0192, seat + 0.007],
      [r - 0.0188, seat + 0.012],
      [r - 0.018, edge - 0.026],
      [r - 0.017, edge - 0.021],
      [r - 0.014, edge - 0.018],
      [r - 0.013, edge - 0.015],
      [r - 0.012, edge - 0.006],
      [r - 0.011, edge - 0.003],
      [r - 0.008, edge - 0.001],
      [r - 0.006, edge],
      [r - 0.003, edge],
      [r - 0.001, edge - 0.0005],
      [r, edge - 0.0025],
      [r, edge - 0.012],
    ],
    108,
  )
  b.accent.lathe(
    [
      [r - 0.013, edge - 0.016],
      [r - 0.0116, edge - 0.012],
    ],
    104,
  )
  for (let i = 0; i < 40; i++) {
    const a = ((i + 0.5) * TAU) / 40,
      x = (r - 0.032) * cos(a),
      y = (r - 0.032) * sin(a)
    b.dark.disc(x, y, seat + 0.00036, 0.0061, 12)
    b.polished.lathe(
      [
        [0.002, seat + 0.005],
        [0.004, seat + 0.0049],
        [0.00464, seat + 0.0038],
        [0.00464, seat + 0.0014],
        [0.0055, seat + 0.0009],
        [0.0057, seat - 0.0005],
      ],
      10,
      x,
      y,
    )
    b.hub.disc(x, y, seat + 0.00517, 0.002, 6)
  }
  valve(b, r - 0.031, 2.67, seat + 0.002)
}

// A pair of sculpted rails encloses the long tapered window in each of the
// five spokes. The centre boss and the flared outer heel bridge the rails.
function makeFortuneRim(b: Batches, half: number, lip: number, rear: boolean) {
  const seat = half - (rear ? 0.054 : 0.05)
  const h = seat - 0.014
  const angle = PI / 2 + (rear ? -0.236 : 0.147)
  makeFortuneBarrel(b, half, lip, seat)
  center(b, h, angle, 'han')
  // [radius, outside edge, opening half width, rise over the mounting flange]
  const stations = [
    [0.069, 0.02, -0.003, -0.015],
    [0.077, 0.028, -0.002, -0.011],
    [0.089, 0.031, -0.001, -0.004],
    [0.099, 0.029, 0.002, 0.002],
    [0.111, 0.026, 0.004, 0.007],
    [0.127, 0.025, 0.0068, 0.012],
    [0.146, 0.025, 0.009, 0.014],
    [0.163, 0.026, 0.011, 0.0145],
    [0.174, 0.0273, 0.012, 0.0137],
    [0.18, 0.03, 0.011, 0.011],
    [0.185, 0.034, 0.008, 0.006],
    [0.193, 0.039, -0.0008, 0.0026],
    [0.1975, 0.04, -0.001, 0.001],
    [0.1995, 0.039, -0.001, -0.002],
  ]
  for (let i = 0; i < 5; i++) {
    const a = angle + (i * TAU) / 5
    for (const s of [-1, 1]) {
      const rail: Section[] = [],
        bevel: Section[] = []
      for (const [r, outer, inner, rise] of stations) {
        rail.push([r, s * (outer + inner) * 0.5, (outer - inner) * 0.5, seat + rise, 0.0265])
        if (r >= 0.089 && r <= 0.201)
          bevel.push([r, s * (outer - 0.004), 0.0018, seat + rise + 0.00039, 0.0028])
      }
      b.rims.blade(a, rail, 0.0037)
      b.polished.blade(a, bevel, 0.00065)
    }
    b.rims.blade(
      a,
      [
        [0.072, 0, 0.018, seat - 0.014, 0.021],
        [0.09, 0, 0.014, seat - 0.006, 0.021],
        [0.102, 0, 0.008, seat - 0.003, 0.023],
        [0.109, 0, 0.004, seat - 0.002, 0.022],
      ],
      0.0015,
    )
    b.rims.blade(
      a,
      [
        [0.18, 0, 0.006, seat + 0.004, 0.024],
        [0.187, 0, 0.014, seat + 0.005, 0.024],
        [0.19, 0, 0.015, seat + 0.003, 0.024],
        [0.195, 0, 0.015, seat + 0.0001, 0.023],
        [0.199, 0, 0.012, seat - 0.001, 0.017],
      ],
      0.002,
    )
  }
}

// A ten-spoke forged road wheel and a reinforced eleven-spoke rally wheel.
// The curved foot of each spoke flares where it blends into the barrel.
function alloy(b: Batches, half: number, lip: number, rear: boolean, style: Style) {
  if (style === 'han') return makeFortuneRim(b, half, lip, rear)
  const rally = style === 'rally'
  const face = half - (rally ? 0.047 : 0.038)
  const edge = half - 0.006
  const angle = PI / 2 + (rear ? -0.182 : 0.113)
  barrel(b, half, lip)
  center(b, face, angle, style)
  const forged: Section[] = [
    [0.069, 0, 0.015, face - 0.006, 0.025],
    [0.077, 0, 0.02, face - 0.002, 0.026],
    [0.081, 0, 0.022, face + 0.002, 0.026],
    [0.09, 0, 0.0195, face + 0.009, 0.028],
    [0.105, 0, 0.017, face + 0.018, 0.031],
    [0.128, 0, 0.0151, edge - 0.006, 0.033],
    [0.149, 0, 0.0145, edge - 0.002, 0.035],
    [0.176, 0, 0.0147, edge - 0.002, 0.034],
    [0.191, 0, 0.0153, edge - 0.003, 0.032],
    [0.199, 0, 0.0175, edge - 0.006, 0.031],
    [0.204, 0, 0.021, edge - 0.009, 0.029],
    [0.209, 0, 0.022, edge - 0.016, 0.024],
  ]
  const competition: Section[] = [
    [0.07, 0, 0.014, face - 0.004, 0.022],
    [0.081, 0, 0.018, face + 0.001, 0.028],
    [0.091, 0, 0.016, face + 0.01, 0.031],
    [0.11, 0, 0.014, edge - 0.018, 0.035],
    [0.129, 0, 0.0128, edge - 0.009, 0.039],
    [0.149, 0, 0.0126, edge - 0.004, 0.04],
    [0.184, 0, 0.0123, edge - 0.004, 0.04],
    [0.204, 0, 0.013, edge - 0.006, 0.038],
    [0.211, 0, 0.016, edge - 0.008, 0.035],
    [0.216, 0, 0.021, edge - 0.01, 0.034],
    [0.22, 0, 0.023, edge - 0.016, 0.03],
  ]
  const count = rally ? 11 : 10
  for (let i = 0; i < count; i++) {
    const a = angle + (TAU * i) / count
    b.rims.blade(a, rally ? competition : forged, rally ? 0.0031 : 0.0034)
    if (i === 1 || i === 6) {
      const axis = (x: number, y: number): [number, number] => {
        const r = 0.165 + x * (rally ? 0.00083 : 0.0016) + y * 0.00035
        const v = y * 0.00133
        return [r * cos(a) - v * sin(a), r * sin(a) + v * cos(a)]
      }
      lettering(
        rally ? b.emblem : b.hub,
        rally ? 'SPEEDLINE' : 'BBS',
        axis,
        edge - (rally ? 0.00358 : 0.0016),
        rally ? 0.00039 : 0.00059,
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
  const z = half - 0.138
  const r = rear ? 0.15 : 0.162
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
      [0.0001, z + 0.07],
      [0.061, z + 0.07],
      [0.061, z + 0.037],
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

function parts(b: Batches, finishes: Finishes) {
  return (Object.keys(b) as (keyof Finishes)[]).flatMap((key) => {
    const geometry = b[key].geometry()
    const pos = geometry.attributes.position
    if (!pos.count) return []
    if (key === 'rotor') {
      const uv = new THREE.BufferAttribute(new Float32Array(pos.count * 2), 2)
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i),
          y = pos.getY(i)
        uv.setXY(i, 0.5 + x * 2.41, 0.5 + y * 2.41)
      }
      geometry.setAttribute('uv', uv)
    }
    const mesh = new THREE.Mesh(geometry, finishes[key])
    mesh.name = key
    return [mesh]
  })
}

const WHEELBASE = 2.54
const HUB_HEIGHT = 0.323
const HALF_TRACK = 0.746
const STYLES = ['plain', 'han', 'rally'] as const

export function createWheels(parent: THREE.Group) {
  const road = createFinishes()
  const finishes = {
    plain: road,
    han: createFinishes('han', road.rotor),
    rally: createFinishes('rally', road.rotor),
  }
  const front: THREE.Group[] = [],
    spin: THREE.Group[] = []
  const sets: Record<Style, THREE.Group[]> = { plain: [], han: [], rally: [] }
  const calipers: THREE.Mesh[] = []
  for (const rear of [false, true]) {
    const x = ((rear ? 1 : -1) * WHEELBASE) / 2
    const moving = batches(),
      fixed = batches()
    addBrakes(moving, fixed, 0.1125, rear)
    const rotatingParts = parts(moving, road)
    const stationaryParts = parts(fixed, road)
    const faces = STYLES.map((style) => {
      // Tire width and rim diameter change without altering the rolling radius.
      const stock = style === 'plain'
      const half = stock ? 0.1125 : 0.1175
      const lip = stock ? 0.2259 : 0.2386
      const set = batches()
      addTire(
        set,
        HUB_HEIGHT - 0.00025,
        half - 0.00013,
        lip,
        stock ? '225/45ZR17' : '235/40ZR18',
        style === 'rally',
      )
      alloy(set, half, lip, rear, style)
      return { style, meshes: parts(set, finishes[style]) }
    })
    for (const side of [1, -1]) {
      const pivot = new THREE.Group(),
        rotating = new THREE.Group()
      const name = (rear ? 'R' : 'F') + (side > 0 ? 'L' : 'R')
      pivot.name = 'Hub_' + name
      rotating.name = 'Wheel_' + name
      pivot.position.set(x, HUB_HEIGHT, side * HALF_TRACK)
      parent.add(pivot)
      pivot.add(rotating)
      const fit = (target: THREE.Group, templates: THREE.Mesh[]) => {
        for (const template of templates) {
          const mesh = template.clone()
          if (side < 0) mesh.rotateY(PI)
          target.add(mesh)
        }
      }
      fit(rotating, rotatingParts)
      for (const { style, meshes } of faces) {
        const group = new THREE.Group()
        group.name = (style === 'plain' ? 'OEM_' : 'Race_') + name
        // Offset the two wider castings inward to keep the shoulder under the arch.
        if (style !== 'plain') group.position.z = -side * 0.005
        sets[style].push(group)
        fit(group, meshes)
        rotating.add(group)
      }
      for (const template of stationaryParts) {
        const mesh = template.clone()
        if (rear) mesh.rotateZ(PI)
        if (side < 0) mesh.rotateX(PI)
        if (mesh.name === 'calipers') calipers.push(mesh)
        pivot.add(mesh)
      }
      if (!rear) front.push(pivot)
      spin.push(rotating)
    }
  }
  function steer(value: number) {
    const angle = THREE.MathUtils.clamp(value, -1, 1) * 0.25
    const curvature = Math.tan(angle) / WHEELBASE
    for (const hub of front)
      hub.rotation.y = Math.atan2(WHEELBASE * curvature, 1 - hub.position.z * curvature)
  }
  let sport = false
  let alternative: Style = 'han'
  function setSport(on: boolean) {
    sport = on
    const active = on ? alternative : 'plain'
    calipers.forEach((mesh) => (mesh.material = finishes[active].calipers))
    for (const style of STYLES) {
      sets[style].forEach((group) => (group.visible = active === style))
    }
  }
  function setStyle(style: Style) {
    alternative = style === 'rally' ? style : 'han'
    setSport(sport)
  }
  setSport(false)
  return { front, spin, setStyle, setSport, steer }
}
