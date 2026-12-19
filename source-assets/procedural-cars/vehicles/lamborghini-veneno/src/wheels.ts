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

  // Each vent is an actual opening, with a rounded lip and a wall below the carbon face.
  port(outline: THREE.Vector2[], z: number) {
    const contour = THREE.ShapeUtils.isClockWise(outline) ? [...outline].reverse() : outline
    const center = contour
      .reduce((p, v) => p.add(v), new THREE.Vector2())
      .multiplyScalar(1 / contour.length)
    const n = contour.length
    for (const [scale, d] of [
      [0.88, -0.021],
      [0.88, -0.005],
      [0.905, -0.0028],
      [0.96, -0.0007],
      [1, 0],
    ]) {
      for (const p of contour)
        this.point(center.x + (p.x - center.x) * scale, center.y + (p.y - center.y) * scale, z + d)
      if (d > -0.021) this.stitch(this.vertices.length / 3 - 2 * n, n)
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

function carbonFinish() {
  const carbon = material('Carbon aero ring', 0xe6e6e8, 0.473, 0.328)
  const grain = tex(128, 128, (c) => {
    for (let j = 0; j < 8; j++)
      for (let i = 0; i < 8; i++) {
        const x = i * 16,
          y = j * 16,
          warp = (i + j) % 4 < 2
        const grad = warp
          ? c.createLinearGradient(x, y, x + 16, y)
          : c.createLinearGradient(x, y, x, y + 16)
        grad.addColorStop(0, warp ? '#272931' : '#14161b')
        grad.addColorStop(0.53, warp ? '#55565a' : '#34363b')
        grad.addColorStop(1, warp ? '#282a31' : '#16181c')
        c.fillStyle = grad
        c.fillRect(x, y, 16, 16)
        c.fillStyle = '#0b0c0e4a'
        for (let n = 1; n < 16; n += 4)
          if (warp) c.fillRect(x + n, y, 1, 16)
          else c.fillRect(x, y + n, 16, 1)
      }
  })
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping
  carbon.map = grain
  return carbon
}
function createFinishes(sport: boolean) {
  const rims = new THREE.MeshPhysicalMaterial({
    color: sport ? 0xb88853 : 0x303139,
    metalness: sport ? 0.773 : 0.672,
    roughness: sport ? 0.315 : 0.231,
    clearcoat: 0.678,
    clearcoatRoughness: 0.14,
  })
  rims.name = sport ? 'Sport • Forged bronze' : 'Veneno • Piano nero'
  return {
    rims,
    aero: carbonFinish(),
    emblem: material('Bull shield', 0xf9e2a7, 0.722, 0.224),
    calipers: material('Rosso calipers', 0xdf0f19, 0.24, 0.269),
    tire: material('Rubber', 0x161618, 0.011, 0.69),
    molded: material('Embossed tyre markings', 0x25262b, 0.04, 0.658),
    dark: material('Recesses', 0x07080b, 0.092, 0.715),
    hub: material('Titanium hub', 0x43454c, 0.648, 0.348),
    rotor: ceramicFinish(),
    enamel: material('Brake script', 0x250505, 0.22, 0.331),
    silver: material('Machined metal', 0xdfe1e2, 0.785, 0.246),
    ring: material('Centre lock', 0xd82733, 0.479, 0.285),
    print: material('P Zero • Red sidewall graphics', 0xef1625, 0.048, 0.459),
    bevel: material('Gloss black', 0x16181e, 0.608, 0.216),
  }
}
type Finishes = ReturnType<typeof createFinishes>
type Batches = Record<keyof Finishes, Batch>
function batches(): Batches {
  return {
    rims: new Batch(),
    aero: new Batch(),
    emblem: new Batch(),
    calipers: new Batch(),
    tire: new Batch(),
    molded: new Batch(),
    dark: new Batch(),
    hub: new Batch(),
    rotor: new Batch(),
    enamel: new Batch(),
    silver: new Batch(),
    ring: new Batch(),
    print: new Batch(),
    bevel: new Batch(),
  }
}

const alphabet: Record<string, number[][]> = {
  L: [[0, 5, 0, 0, 3.15, 0]],
  '9': [
    [0, 0, 1.8, 0, 3.2, 1.4, 3.2, 4.3, 2.5, 5, 0.7, 5, 0, 4.3, 0, 3.1, 0.7, 2.4, 2.5, 2.4, 3.2, 3.1],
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
      3.2, 4.5, 2.6, 5, 0.6, 5, 0, 4.4, 0, 3.15, 0.6, 2.55, 2.6, 2.55, 3.2, 1.95, 3.2, 0.6, 2.6, 0, 0.6,
      0, 0, 0.6,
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
      0, 0.5, 0.7, 0, 2.5, 0, 3.2, 0.7, 3.2, 1.8, 2.52, 2.5, 0.98, 2.5, 2.52, 2.5, 3.2, 3.2, 3.2, 4.3,
      2.5, 5, 0.7, 5, 0, 4.5,
    ],
  ],
  '7': [[0, 5, 3.2, 5, 0.68, 0]],
  '8': [
    [
      0.7, 2.5, 0, 3.2, 0, 4.3, 0.7, 5, 2.5, 5, 3.2, 4.3, 3.2, 3.2, 2.5, 2.5, 0.7, 2.5, 0, 1.8, 0, 0.7,
      0.7, 0, 2.5, 0, 3.2, 0.7, 3.2, 1.8, 2.5, 2.5,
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
function addTire(b: Batches, radius: number, half: number, lip: number, size: string, sport: boolean) {
  const arc = lip + 0.017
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
    [arc + 0.011, half - 0.0003],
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
  b.tire.lathe([...outside, ...tread, ...inner], 96)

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
  // Red sidewall stripe breaks at both logos, exactly as on the launch car.
  const start = 0.103
  if (!sport) {
    for (const [a, d] of [
      [0.356, PI - 0.554],
      [PI + 0.198, PI - 0.554],
    ]) {
      b.print.lathe(
        [
          [arc - 0.0068, half + 0.00015],
          [arc + 0.0068, half + 0.00015],
        ],
        61,
        0,
        0,
        a + start,
        d,
      )
    }
    text(b.print, 'P ZERO', start, arc, 1.26, 0.00171, half + 0.00027)
    text(b.print, 'PIRELLI', start + PI, arc, 0.705, 0.00151, half + 0.00027)
    b.print.lathe(
      [
        [arc + 0.0054, half + 0.00018],
        [arc + 0.0082, half + 0.00018],
      ],
      17,
      0,
      0,
      start + PI - 0.167,
      0.33,
    )
  } else {
    text(b.molded, 'P ZERO', start, arc, 1.25, 0.00131, half + 0.00021)
    text(b.molded, 'PIRELLI', start + PI, arc, 1.04, 0.00128, half + 0.00024)
  }
  text(b.molded, size, start + PI / 2, arc + 0.0138, 0.546, 0.00076, half + 0.00017)
  text(b.molded, 'RADIAL', start - PI / 2, arc + 0.0138, 0.546, 0.00076, half + 0.00017)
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
function spinner(b: Batches, root: number, sport: boolean) {
  // A thin centre-lock nut sits inside a twenty-point castellated collar.
  const r = 0.0469,
    z = root + 0.0123
  b.hub.lathe(
    [
      [0.042, z - 0.019],
      [0.045, z],
      [0.0465, z + 0.001],
      [0.049, z + 0.001],
      [0.051, z - 0.002],
      [0.054, root - 0.008],
    ],
    80,
  )
  b.dark.disc(0, 0, z - 0.0006, r)
  const tooth = (inner: number, outer: number) => {
    const pts: THREE.Vector2[] = []
    for (let i = 0; i < 20; i++) {
      const a = (i * TAU) / 20
      for (const [delta, rad] of [
        [-0.033, outer],
        [0.033, outer],
        [0.124, inner],
        [0.188, inner],
      ]) {
        pts.push(V2(rad * cos(a + delta), rad * sin(a + delta)))
      }
    }
    return pts
  }
  const collar = sport ? b.hub : b.ring
  collar.plate(circle(r, 80), z + 0.0017, [tooth(0.031, 0.042)])
  b.enamel.plate(tooth(0.031, 0.042), z + 0.001, [tooth(0.027, 0.032)])
  collar.plate(tooth(0.0265, 0.0317), z + 0.002, [circle(0.024, 40)])
  for (let i = 0; i < 20; i++) {
    const a = (i * TAU) / 20 + 0.148
    collar.blade(
      a,
      [
        [0.026, 0, 0.0017, z + 0.0016, 0.002],
        [0.032, 0, 0.001, z + 0.003, 0.002],
        [0.043, 0, 0.0007, z + 0.00155, 0.002],
      ],
      0.00044,
    )
  }
  b.hub.lathe(
    [
      [0.0001, z + 0.002],
      [0.0225, z + 0.002],
      [0.0235, z + 0.004],
      [0.025, z + 0.004],
      [0.0265, z + 0.002],
    ],
    48,
  )
  b.silver.lathe(
    [
      [0.021, z + 0.0034],
      [0.0215, z + 0.004],
      [0.0221, z + 0.0034],
    ],
    46,
  )
  b.dark.disc(0, 0, z + 0.0036, 0.0213, 48)
  const badge = (coords: number[][], scale = 1) =>
    coords.map(([x, y]) => V2(x * 0.001 * scale, y * 0.001 * scale))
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
  b.emblem.plate(badge(shield), z + 0.00389, [badge(shield, 0.917)])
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
  b.emblem.plate(badge(bull), z + 0.00416)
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
    z + 0.0042,
  )
  b.emblem.lathe(
    [
      [0.0086, z + 0.00397],
      [0.0096, z + 0.00397],
    ],
    19,
    0,
    0.001,
    1.015,
    1.112,
  )
}
function barrel(b: Batches, half: number, lip: number, face: number) {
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
  b.bevel.lathe(
    [
      [lip - 0.02, face - 0.009],
      [lip - 0.012, face - 0.002],
      [lip - 0.006, face + 0.001],
      [lip - 0.003, face + 0.0016],
      [lip, face],
      [lip + 0.001, face - 0.004],
      [lip, face - 0.014],
    ],
    112,
  )
  b.hub.lathe(
    [
      [lip - 0.005, face + 0.0014],
      [lip - 0.004, face + 0.0022],
      [lip - 0.0035, face + 0.0016],
    ],
    112,
  )
}
function airGuide(b: Batches, lip: number, face: number, phase: number) {
  // Two swept windows per spoke direct air through the carbon annulus.
  // Each outline is described by an angular sweep and a normalised radius.
  const vents: THREE.Vector2[][] = []
  const inner = lip * 0.762,
    outer = lip * 0.975,
    z = face + 0.0046
  const path = [
    [-0.143, 0.189],
    [-0.137, 0.145],
    [-0.116, 0.122],
    [-0.055, 0.129],
    [0.032, 0.305],
    [0.119, 0.575],
    [0.152, 0.716],
    [0.151, 0.807],
    [0.134, 0.859],
    [0.085, 0.879],
    [-0.033, 0.869],
    [-0.067, 0.843],
    [-0.081, 0.797],
    [-0.115, 0.547],
    [-0.14, 0.274],
  ]
  for (let i = 0; i < 7; i++) {
    const a = phase + (i * TAU) / 7
    for (const shift of [0.211, 0.59]) {
      const contour = path.map(([delta, h]) => {
        const theta = a + shift + delta,
          r = inner + (outer - inner) * h
        return V2(r * cos(theta), r * sin(theta))
      })
      vents.push(contour)
      b.bevel.port(contour, z)
      // A separate vane visible below each slot.
      const p = a + shift
      b.rims.lathe(
        [
          [inner + 0.006, z - 0.011],
          [inner + 0.011, z - 0.009],
          [inner + 0.015, z - 0.0093],
          [inner + 0.023, z - 0.022],
        ],
        7,
        0,
        0,
        p - 0.12,
        0.184,
      )
    }
    const x = (lip - 0.025) * cos(a),
      y = (lip - 0.025) * sin(a)
    b.dark.disc(x, y, z + 0.00026, 0.0068, 14)
    b.ring.lathe(
      [
        [0.0014, z + 0.001],
        [0.002, z + 0.0016],
        [0.0046, z + 0.0016],
        [0.0056, z + 0.00029],
      ],
      12,
      x,
      y,
    )
    b.hub.disc(x, y, z + 0.0017, 0.0024, 6)
  }
  b.aero.plate(circle(outer, 112), z, [circle(inner, 112), ...vents])
  b.aero.lathe(
    [
      [inner + 0.003, z - 0.022],
      [inner - 0.001, z - 0.014],
      [inner - 0.0013, z - 0.005],
      [inner - 0.0008, z - 0.0014],
      [inner, z],
    ],
    112,
  )
  b.aero.lathe(
    [
      [outer, z],
      [outer + 0.001, z - 0.0007],
      [outer + 0.0015, z - 0.002],
      [outer + 0.0015, face - 0.004],
    ],
    112,
  )
  // Air valve in one of the openings.
  const x = cos(phase + 0.205) * lip * 0.885,
    y = sin(phase + 0.205) * lip * 0.885
  b.silver.lathe(
    [
      [0.0001, z + 0.003],
      [0.0035, z + 0.003],
      [0.0047, z + 0.002],
      [0.005, z - 0.011],
      [0.0064, z - 0.015],
    ],
    12,
    x,
    y,
  )
}
function venenoWheel(b: Batches, half: number, lip: number, rear: boolean) {
  const face = half - 0.01
  const phase = rear ? -0.034 : 0.102
  const root = face - (rear ? 0.046 : 0.033)
  barrel(b, half, lip, face)
  b.rims.lathe(
    [
      [0.017, root - 0.006],
      [0.041, root - 0.006],
      [0.047, root],
      [0.052, root + 0.0013],
      [0.058, root + 0.0012],
      [0.064, root],
      [0.07, root - 0.003],
      [0.072, root - 0.008],
      [0.072, root - 0.019],
      [0.064, root - 0.038],
      [0.074, root - 0.047],
      [0.073, root - 0.069],
    ],
    84,
  )
  b.bevel.lathe(
    [
      [0.05, root + 0.00025],
      [0.053, root + 0.002],
      [0.055, root + 0.002],
      [0.056, root + 0.0005],
    ],
    84,
  )
  for (let i = 0; i < 7; i++) {
    const angle = phase + (i * TAU) / 7
    const rootZ = root - 0.0005
    const surface = (r: number) =>
      rootZ + (face - rootZ) * Math.min(1, Math.max(0, (r - 0.076) / (lip * 0.743 - 0.076))) ** 0.702
    const end = lip * 0.773
    const section: Section[] = [
      [0.042, 0, 0.023, root - 0.003, 0.032],
      [0.055, 0, 0.026, root - 0.0003, 0.039],
      [0.068, 0, 0.027, root + 0.0013, 0.041],
      [0.077, 0, 0.0225, root + 0.004, 0.043],
      [0.086, 0, 0.0196, surface(0.086), 0.042],
      [0.096, 0, 0.017, surface(0.096), 0.04],
      [0.135, 0, 0.0148, surface(0.135), 0.039],
      [0.17, 0, 0.0124, surface(0.17), 0.036],
      [end - 0.013, 0, 0.0102, face - 0.0004, 0.035],
      [end - 0.003, 0, 0.0099, face + 0.0007, 0.035],
      [end + 0.005, 0, 0.012, face - 0.0003, 0.035],
      [lip - 0.05, 0, 0.014, face - 0.014, 0.029],
      [lip - 0.022, 0, 0.018, face - 0.019, 0.028],
      [lip - 0.01, 0, 0.027, face - 0.02, 0.029],
    ]
    b.rims.blade(angle, section, 0.003)
    // A second, narrower facet catches the studio lights along each spoke.
    b.bevel.blade(
      angle,
      section.slice(3, 11).map(([r, off, w, top]) => [r, off + 0.001, w * 0.524, top + 0.00145, 0.0044]),
      0.00155,
    )
    const center = angle + PI / 7
    const x = 0.065 * cos(center),
      y = 0.065 * sin(center)
    b.hub.lathe(
      [
        [0.001, root - 0.004],
        [0.008, root - 0.004],
        [0.0103, root - 0.0064],
        [0.011, root - 0.026],
      ],
      12,
      x,
      y,
    )
    b.bevel.disc(x, y, root - 0.0035, 0.0069, 12)
    b.silver.disc(x, y, root - 0.0027, 0.0045, 6)
  }
  spinner(b, root, false)
  airGuide(b, lip, face, phase)
}
function sportWheel(b: Batches, half: number, lip: number, rear: boolean) {
  const face = half - 0.011
  const root = face - (rear ? 0.052 : 0.033)
  barrel(b, half, lip, face)
  b.rims.lathe(
    [
      [0.03, root],
      [0.055, root],
      [0.063, root - 0.002],
      [0.066, root - 0.009],
      [0.062, root - 0.045],
      [0.073, root - 0.063],
    ],
    64,
  )
  b.rims.lathe(
    [
      [lip - 0.042, face - 0.019],
      [lip - 0.024, face - 0.002],
      [lip - 0.012, face + 0.002],
      [lip - 0.006, face + 0.001],
      [lip - 0.004, face - 0.001],
    ],
    96,
  )
  b.emblem.lathe(
    [
      [lip - 0.011, face + 0.0025],
      [lip - 0.009, face + 0.0023],
    ],
    96,
  )
  for (let i = 0; i < 5; i++) {
    const a = (i * TAU) / 5 + (rear ? -0.25 : 0.132)
    const k = lip - 0.021

    // Two continuous, mirrored forgings form a Y-shaped arm. They share
    // a chamfered central groove from the raised boss to the split.
    for (const s of [-1, 1]) {
      const angular: Section[] = [
        [0.046, 0.014 * s, 0.014, root - 0.004, 0.036],
        [0.056, 0.015 * s, 0.015, root + 0.0002, 0.037],
        [0.068, 0.014 * s, 0.014, root + 0.0023, 0.038],
        [0.091, 0.012 * s, 0.012, root + 0.0085, 0.038],
        [0.114, 0.0117 * s, 0.0117, root + 0.0148, 0.037],
        [0.126, 0.0123 * s, 0.0121, root + 0.0185, 0.036],
        [0.139, 0.0147 * s, 0.0118, root + 0.022, 0.035],
        [0.168, 0.028 * s, 0.0111, root + 0.704 * (face - root), 0.034],
        [k - 0.038, 0.047 * s, 0.0104, face - 0.0045, 0.033],
        [k - 0.022, 0.054 * s, 0.0113, face - 0.0015, 0.032],
        [k - 0.015, 0.058 * s, 0.013, face - 0.0004, 0.029],
        [k - 0.008, 0.061 * s, 0.016, face + 0.001, 0.029],
        [k + 0.002, 0.066 * s, 0.022, face - 0.003, 0.033],
      ]
      b.rims.blade(a, angular, 0.0027)
    }
    const x = 0.06 * cos(a + PI / 5),
      y = 0.06 * sin(a + PI / 5)
    b.bevel.lathe(
      [
        [0.001, root - 0.001],
        [0.006, root - 0.001],
        [0.007, root - 0.0025],
        [0.008, root - 0.017],
      ],
      18,
      x,
      y,
    )
    b.silver.disc(x, y, root - 0.0009, 0.0032, 6)
    b.dark.disc(x, y, root - 0.0005, 0.0017, 6)
  }
  spinner(b, root, true)
}
function drillRotor(b: Batches, radius: number, z: number) {
  const holes = [circle(0.078, 72)]
  for (let i = 0; i < 17; i++) {
    for (let j = 0; j < 4; j++) {
      const a = (i * TAU) / 17 + 0.071 * j
      const r = 0.11 + (j * (radius - 0.125)) / 3
      const x = cos(a) * r,
        y = sin(a) * r
      holes.push(circle(0.0031, 10, x, y))
      b.hub.lathe(
        [
          [0.0026, z - 0.009],
          [0.0026, z - 0.001],
          [0.0031, z],
        ],
        10,
        x,
        y,
      )
      b.dark.disc(x, y, z - 0.0088, 0.0028, 10)
    }
  }
  b.rotor.plate(circle(radius - 0.001, 72), z, holes)
}
function addBrakes(b: Batches, fixed: Batches, half: number, rear: boolean) {
  const z = half - (rear ? 0.128 : 0.101)
  const r = rear ? 0.19 : 0.2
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
      [0.069, z + 0.033],
      [0.077, z + 0.014],
      [0.078, z + 0.007],
      [0.084, z + 0.003],
      [0.091, z + 0.001],
      [0.092, z - 0.012],
    ],
    64,
  )
  for (let i = 0; i < 4; i++) {
    const rad = 0.099 + i * 0.0231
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
    if (key === 'aero' || key === 'rotor') {
      const uv = new THREE.BufferAttribute(new Float32Array(pos.count * 2), 2)
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i),
          y = pos.getY(i)
        if (key === 'rotor') uv.setXY(i, 0.5 + x * 2.41, 0.5 + y * 2.41)
        else uv.setXY(i, 32 * (x + y), 32 * (y - x))
      }
      geometry.setAttribute('uv', uv)
    }
    const mesh = new THREE.Mesh(geometry, finishes[key])
    mesh.name = key
    return [mesh]
  })
}

export function createWheels(parent: THREE.Group, sport = false) {
  const finishes = createFinishes(sport)
  const front: THREE.Group[] = [],
    spin: THREE.Group[] = []
  for (const rear of [false, true]) {
    const radius = rear ? 0.356 : 0.331
    const half = rear ? 0.1775 : 0.1275
    const lip = rear ? 0.277 : 0.264
    const x = rear ? 1.35 : -1.35
    const z = rear ? 0.85 : 0.86
    const moving = batches(),
      fixed = batches()
    const size = rear ? '355/25ZR21' : '255/30ZR20'
    addTire(moving, radius - 0.00025, half - 0.00025, lip, size, sport)
    if (sport) sportWheel(moving, half, lip, rear)
    else venenoWheel(moving, half, lip, rear)
    addBrakes(moving, fixed, half, rear)
    const rotatingParts = parts(moving, finishes)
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
