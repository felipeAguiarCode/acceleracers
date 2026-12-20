import * as THREE from 'three'
import { tex } from './geometry'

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

  // A pair of crisp ridges gives each arm a wide machined face and a
  // contrasting plane that catches the sky from the opposite direction.
  spoke(angle: number, sign: number, rows: Section[], sport: boolean) {
    const c = cos(angle),
      s = sin(angle)
    const first = this.vertices.length / 3
    for (const [i, [r, inner, outer, z, depth]] of rows.entries()) {
      const ridge = inner + (outer - inner) * (sport ? 0.42 : 0.6)
      const bevel = Math.min((outer - inner) * 0.11, 0.0024)
      const drop = Math.min((outer - inner) * 0.17, 0.0075)
      const cut = [
        [inner + bevel, z - depth],
        [inner, z - depth + bevel],
        [inner, z - 0.0048],
        [inner + 0.25 * bevel, z - 0.0033],
        [inner + bevel, z - 0.0018],
        [ridge - 0.0006, z],
        [ridge, z],
        [ridge + 0.0006, z - 0.0003],
        [outer - bevel, z - drop],
        [outer - 0.25 * bevel, z - drop - 0.0011],
        [outer, z - drop - 0.0026],
        [outer, z - depth + bevel],
        [outer - bevel, z - depth],
      ]
      if (sign < 0) cut.reverse()
      for (const [offset, top] of cut)
        this.point(r * c - sign * offset * s, r * s + sign * offset * c, top)
      const count = cut.length
      if (i > 0) this.stitch(first + (i - 1) * count, count)
      if (!i || i === rows.length - 1) {
        const base = first + i * count
        for (let k = 1; k < count - 1; k++)
          this.triangles.push(base, base + k + (i ? 1 : 0), base + k + (i ? 0 : 1))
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

function ceramicFinish() {
  const m = material('CCB • Ventilated discs', 0xffffff, 0.51, 0.546)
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

function createFinishes(sport = false, rotor = ceramicFinish()) {
  const rims = new THREE.MeshPhysicalMaterial({
    color: sport ? 0x24272e : 0xe8eaeb,
    metalness: sport ? 0.54 : 0.62,
    roughness: sport ? 0.284 : 0.251,
    clearcoat: sport ? 0.4 : 0.325,
    clearcoatRoughness: 0.13,
  })
  rims.name = sport ? 'Trofeo • Nero' : 'Callisto • Argento'
  return {
    rims,
    lock: material('Race • centre lock', 0xb2b9c2, 0.77, 0.245),
    accent: material('Race • pinstripe', 0xffc400, 0.26, 0.3),
    emblem: material('Bull shield', 0xffc45a, 0.697, 0.228),
    calipers: sport
      ? material('Race calipers', 0xffc400, 0.23, 0.274)
      : material('Giallo calipers', 0xffc400, 0.16, 0.3),
    tire: material('Rubber', 0x17171a, 0.011, 0.67),
    molded: material('P Zero • sidewall', 0x2b2c31, 0.04, 0.65),
    dark: material('Recesses', 0x07080b, 0.092, 0.715),
    hub: material('Titanium hub', 0x404249, 0.648, 0.348),
    rotor,
    enamel: material('Brake script', 0x090909, 0.19, 0.331),
    silver: material('Machined metal', 0xe4e1df, 0.785, 0.246),
  }
}
type Finishes = ReturnType<typeof createFinishes>
type Batches = Record<keyof Finishes, Batch>
function batches(): Batches {
  return {
    rims: new Batch(),
    accent: new Batch(),
    lock: new Batch(),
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
function addTire(b: Batches, radius: number, half: number, lip: number, size: string) {
  const arc = lip + 0.019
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
  text(b.molded, 'P ZERO', start + PI, arc, 1.08, 0.00131, half + 0.00026)
  text(b.molded, 'PIRELLI', start, arc, 0.94, 0.00128, half + 0.00024)
  b.molded.lathe(
    [
      [arc + 0.006, half + 0.00019],
      [arc + 0.008, half + 0.00019],
    ],
    18,
    0,
    0,
    start - 0.217,
    0.44,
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

const V2 = (x: number, y: number) => new THREE.Vector2(x, y)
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
  const x = 0.056 * cos(a),
    y = 0.056 * sin(a)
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

// The centre cap is inset into the five-bolt carrier. The shield and gold
// bull are individual contours that remain crisp on the exported model.
function wheelCentre(b: Batches, z: number, start: number) {
  const holes = [circle(0.035, 40)]
  for (let i = 0; i < 5; i++) holes.push(stud(b, start + PI / 5 + (TAU * i) / 5, z))
  b.rims.plate(circle(0.076, 70), z, holes)
  b.rims.lathe(
    [
      [0.076, z],
      [0.078, z - 0.002],
      [0.079, z - 0.008],
      [0.078, z - 0.027],
      [0.02, z - 0.027],
    ],
    70,
  )
  b.hub.lathe(
    [
      [0.032, z + 0.001],
      [0.034, z + 0.002],
      [0.035, z + 0.001],
      [0.036, z - 0.003],
    ],
    48,
  )
  b.dark.disc(0, 0, z + 0.0013, 0.033, 48)
  b.emblem.lathe(
    [
      [0.0302, z + 0.0015],
      [0.031, z + 0.0015],
    ],
    48,
  )
  const badge = (coords: number[][], scale = 1) =>
    coords.map(([x, y]) => V2(x * 0.00153 * scale, y * 0.00153 * scale))
  const shield = [
    [-14, 11],
    [-9, 13],
    [0, 14.5],
    [9, 13],
    [14, 11],
    [13, 3],
    [11, -4],
    [7, -11],
    [0, -16],
    [-7, -11],
    [-11, -4],
    [-13, 3],
  ]
  b.emblem.plate(badge(shield), z + 0.0021, [badge(shield, 0.917)])
  const bull = [
    [-9, 4],
    [-7, 3],
    [-4, 5],
    [1, 4],
    [5, 5],
    [8, 4],
    [10, 1],
    [9, -3],
    [7, -4],
    [9, -6],
    [10, -8],
    [8, -8],
    [5, -5],
    [5, -3],
    [3, -2],
    [2, -3],
    [-1, -3],
    [-4, -8],
    [-6, -8],
    [-4, -4],
    [-3, -3],
    [-6, -1],
    [-9, -2],
    [-9, -0.3],
    [-7, 1],
    [-10, 2],
    [-11, 5],
  ]
  b.emblem.plate(badge(bull), z + 0.00216)
  b.emblem.plate(
    badge([
      [8, 4],
      [9, 5],
      [11, 4],
      [11, 7],
      [12, 6],
      [12, 3],
      [11, 2],
      [9, 3],
    ]),
    z + 0.0022,
  )
  b.emblem.lathe(
    [
      [0.013, z + 0.0021],
      [0.0146, z + 0.0021],
    ],
    19,
    0,
    0.001,
    1.015,
    1.112,
  )
}
function barrel(b: Batches, half: number, lip: number, face: number, sport: boolean) {
  const rim = half - 0.014,
    inner = lip - 0.015
  b.hub.lathe(
    [
      [lip - 0.005, -rim],
      [lip - 0.012, -rim],
      [inner, -rim + 0.004],
      [inner, -rim + 0.023],
      [inner - 0.003, -rim + 0.037],
      [inner - 0.003, face - 0.042],
      [inner, face - 0.029],
      [lip - 0.008, face - 0.007],
      [lip, face - 0.007],
      [lip - 0.001, -rim],
      [lip - 0.005, -rim],
    ],
    96,
  )
  b.rims.lathe(
    [
      [lip - 0.017, face - 0.036],
      [lip - 0.024, face - 0.022],
      [lip - 0.024, face - 0.01],
      [lip - 0.021, face - 0.005],
      [lip - 0.012, face - 0.002],
      [lip - 0.006, face + 0.001],
      [lip - 0.003, face + 0.0016],
      [lip, face],
      [lip + 0.001, face - 0.004],
      [lip, face - 0.014],
    ],
    112,
  )
  const trim = sport ? b.accent : b.silver
  trim.lathe(
    [
      [lip - 0.006, face + 0.0014],
      [lip - 0.005, face + 0.0022],
      [lip - 0.0027, face + 0.0019],
      [lip - 0.0014, face + 0.0011],
    ],
    112,
  )
}
// The polished outer rim and the cast star are separate parts on the
// two-piece Callisto. Seat each fastener in the annulus behind the star.
function flange(b: Batches, face: number, start: number) {
  const h = face - 0.012
  b.rims.lathe(
    [
      [0.224, h - 0.018],
      [0.2145, h - 0.016],
      [0.2145, h - 0.003],
      [0.216, h - 0.0006],
      [0.217, h],
      [0.227, h],
      [0.228, h - 0.002],
      [0.228, h - 0.017],
    ],
    100,
  )
  b.hub.lathe(
    [
      [0.2256, h + 0.0002],
      [0.2268, h + 0.0002],
    ],
    100,
  )

  for (let i = 0; i < 5; i++) {
    const axis = start + (TAU * i) / 5
    for (const offset of [0, 24, 30, 36, 42, 48]) {
      const a = axis + (offset * PI) / 180
      const x = 0.2212 * cos(a)
      const y = 0.2212 * sin(a)
      b.hub.disc(x, y, h + 0.0003, 0.0047, 12)
      b.silver.lathe(
        [
          [0.0016, h + 0.0035],
          [0.0031, h + 0.0034],
          [0.0038, h + 0.0024],
          [0.0038, h],
        ],
        8,
        x,
        y,
        a,
      )
      b.dark.disc(x, y, h + 0.0036, 0.0017, 6)
    }
  }
}

// Five broad roots fork into two tapered arms with a bevel along the
// outside of the casting. The trough is deeper on the wider rear axle.
function callisto(b: Batches, face: number, z: number, angle: number) {
  wheelCentre(b, z, angle)
  flange(b, face, angle)
  valve(b, 0.222, angle + PI + PI / 60, face - 0.012)
  const rows: Section[] = [
    [0.059, -0.0002, 0.014, z - 0.002, 0.017],
    [0.068, -0.0002, 0.022, z + 0.004, 0.024],
    [0.077, -0.0002, 0.034, z + 0.014, 0.028],
    [0.088, 0.0003, 0.038, z + 0.022, 0.03],
    [0.101, 0.002, 0.039, z + 0.028, 0.029],
    [0.111, 0.009, 0.041, face - 0.009, 0.028],
    [0.134, 0.017, 0.045, face - 0.003, 0.026],
    [0.17, 0.027, 0.052, face + 0.0006, 0.027],
    [0.197, 0.033, 0.058, face + 0.0005, 0.027],
    [0.213, 0.034, 0.065, face - 0.001, 0.026],
    [0.221, 0.032, 0.068, face - 0.004, 0.022],
    [0.229, 0.029, 0.068, face - 0.007, 0.02],
  ]
  for (let i = 0; i < 5; i++) {
    const a = angle + (TAU * i) / 5
    for (const side of [-1, 1]) b.rims.spoke(a, side, rows, false)
    b.rims.blade(
      a,
      [
        [0.065, 0, 0.009, z + 0.001, 0.02],
        [0.08, 0, 0.021, z + 0.013, 0.023],
        [0.096, 0, 0.018, z + 0.02, 0.026],
        [0.102, 0, 0.008, z + 0.023, 0.024],
        [0.104, 0, 0.004, z + 0.022, 0.022],
      ],
      0.0024,
    )
  }
}

// Single hex nut over a hollow spindle. The outer retaining collar
// and witness mark pick up the accent used on the outer rim.
function centreLock(b: Batches, z: number, a: number) {
  b.rims.lathe(
    [
      [0.035, z - 0.019],
      [0.036, z + 0.004],
      [0.053, z + 0.004],
      [0.061, z + 0.002],
      [0.065, z - 0.002],
      [0.067, z - 0.026],
      [0.036, z - 0.026],
    ],
    60,
  )
  b.hub.lathe(
    [
      [0.018, z + 0.027],
      [0.02, z + 0.027],
      [0.021, z + 0.024],
      [0.021, z + 0.012],
      [0.045, z + 0.011],
      [0.047, z + 0.009],
      [0.048, z + 0.003],
    ],
    60,
  )
  b.dark.disc(0, 0, z + 0.0115, 0.02, 40)
  b.accent.lathe(
    [
      [0.042, z + 0.0106],
      [0.043, z + 0.012],
      [0.046, z + 0.012],
      [0.047, z + 0.01],
    ],
    60,
  )
  b.lock.lathe(
    [
      [0.024, z + 0.012],
      [0.024, z + 0.024],
      [0.026, z + 0.026],
      [0.035, z + 0.026],
      [0.04, z + 0.023],
      [0.04, z + 0.01],
    ],
    6,
    0,
    0,
    a,
  )
  b.lock.lathe(
    [
      [0.017, z + 0.027],
      [0.018, z + 0.028],
      [0.0195, z + 0.028],
      [0.021, z + 0.024],
    ],
    36,
  )
  b.hub.lathe(
    [
      [0.016, z + 0.01],
      [0.016, z + 0.026],
      [0.018, z + 0.027],
    ],
    36,
  )
  b.accent.blade(a, [
    [0.026, 0, 0.0017, z + 0.0265, 0.001],
    [0.035, 0, 0.0017, z + 0.0265, 0.001],
  ])
  for (let i = 0; i < 10; i++) {
    const phi = a + (TAU * (i + 0.5)) / 10
    const x = 0.053 * cos(phi),
      y = 0.053 * sin(phi)
    b.hub.disc(x, y, z + 0.0043, 0.0043, 10)
    b.dark.disc(x, y, z + 0.0045, 0.0033, 10)
  }
}

function trofeo(b: Batches, face: number, z: number, angle: number) {
  centreLock(b, z, angle)
  valve(b, 0.228, angle + PI / 10, face - 0.019)
  // Each arm has a recessed centre flanked by two raised ribs.
  const rows: Section[] = [
    [0.05, -0.0001, 0.012, z + 0.002, 0.022],
    [0.059, -0.0001, 0.017, z + 0.008, 0.026],
    [0.072, -0.0001, 0.018, z + 0.016, 0.028],
    [0.093, -0.0001, 0.014, z + 0.025, 0.027],
    [0.14, -0.0001, 0.011, face - 0.007, 0.027],
    [0.19, -0.0001, 0.0105, face - 0.001, 0.026],
    [0.213, -0.0001, 0.0118, face + 0.0004, 0.024],
    [0.223, -0.0001, 0.015, face + 0.0006, 0.025],
    [0.232, -0.0001, 0.021, face - 0.0004, 0.028],
    [0.241, -0.0001, 0.025, face - 0.002, 0.027],
  ]
  for (let i = 0; i < 10; i++) {
    const a = angle + (TAU * i) / 10
    for (const side of [-1, 1]) b.rims.spoke(a, side, rows, true)
  }
}

function alloy(b: Batches, half: number, lip: number, rear: boolean, sport: boolean) {
  const face = half - 0.0071
  const z = face - (rear ? 0.054 : 0.039)
  const angle = PI / 2 + (rear ? -0.212 : 0.161)
  barrel(b, half, lip, face, sport)
  if (sport) trofeo(b, face, z, angle)
  else callisto(b, face, z, angle)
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
  const z = half - (rear ? 0.112 : 0.098)
  const r = rear ? 0.178 : 0.19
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
    const rad = 0.099 + i * 0.0224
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
    'LAMBORGHINI',
    (x, y) => [mark - y * 0.0024, x * 0.00188 + y * 0.00067],
    face + 0.0069,
    0.00072,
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

export function createWheels(parent: THREE.Group) {
  const stockFinish = createFinishes()
  const circuitFinish = createFinishes(true, stockFinish.rotor)
  const front: THREE.Group[] = [],
    spin: THREE.Group[] = []
  const stockSet: THREE.Group[] = [],
    circuitSet: THREE.Group[] = []

  const calipers: THREE.Mesh[] = []
  for (const rear of [false, true]) {
    const radius = rear ? 0.33 : 0.324
    const x = rear ? 1.28 : -1.28
    const z = rear ? 0.798 : 0.816
    const lip = 0.2513
    const half = rear ? 0.1475 : 0.1175
    const stock = batches(),
      circuit = batches()
    const moving = batches(),
      fixed = batches()
    addTire(moving, radius - 0.00025, half, lip, rear ? '295/30ZR19' : '235/35ZR19')
    addBrakes(moving, fixed, half, rear)
    alloy(stock, half, lip, rear, false)
    alloy(circuit, half, lip, rear, true)
    const originals = parts(stock, stockFinish)
    const racing = parts(circuit, circuitFinish)
    const rotatingParts = parts(moving, stockFinish)
    const stationaryParts = parts(fixed, stockFinish)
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
        race = new THREE.Group()
      oem.name = 'OEM_' + name
      race.name = 'Race_' + name
      stockSet.push(oem)
      circuitSet.push(race)
      fit(rotating, rotatingParts)
      fit(oem, originals)
      fit(race, racing)
      rotating.add(oem, race)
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
    const angle = THREE.MathUtils.clamp(value, -1, 1) * 0.175
    const curvature = Math.tan(angle) / 2.56
    for (const hub of front)
      hub.rotation.y = Math.atan2(2.56 * curvature, 1 - hub.position.z * curvature)
  }
  function setSport(on: boolean) {
    calipers.forEach((mesh) => (mesh.material = on ? circuitFinish.calipers : stockFinish.calipers))
    stockSet.forEach((group) => (group.visible = !on))
    circuitSet.forEach((group) => (group.visible = on))
  }
  function setAccent(rgb: number) {
    circuitFinish.accent.color.setHex(rgb)
    circuitFinish.calipers.color.setHex(rgb)
  }
  setSport(false)
  return {
    front,
    spin,
    rims: stockFinish.rims,
    calipers: stockFinish.calipers,
    steer,
    setSport,
    setAccent,
  }
}
