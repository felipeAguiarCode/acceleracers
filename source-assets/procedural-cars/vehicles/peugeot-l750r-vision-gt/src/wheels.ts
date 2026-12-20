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
  // A thin folded sheet with closed edges, projected onto a local plane.
  sheet(loop: THREE.Vector2[], depth: (p: THREE.Vector2) => number, thickness: number) {
    const first = this.vertices.length / 3
    const n = loop.length
    for (const dz of [0, -thickness]) {
      for (const p of loop) this.point(p.x, p.y, depth(p) + dz)
    }
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(loop, [])) {
      this.triangles.push(
        first + a,
        first + b,
        first + c,
        first + n + c,
        first + n + b,
        first + n + a,
      )
    }
    const end = this.vertices.length / 3
    for (const dz of [0, -thickness]) for (const p of loop) this.point(p.x, p.y, depth(p) + dz)
    this.stitch(end, n)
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
  const heritage = style === 'heritage'
  const krypto = style === 'krypto'
  const tire = material('Michelin • slick', 0x242529, 0.01, 0.72)
  tire.map = rubberGrain()
  const graphite = material('Forged graphite', 0x44464b, 0.72, 0.292)
  const rims = material(
    heritage ? 'Peugeot • Heritage' : krypto ? 'Peugeot • Krypto' : 'Peugeot • L750',
    heritage ? 0xf5f4ee : krypto ? 0x16181a : 0x26272c,
    heritage ? 0.192 : 0.655,
    heritage ? 0.293 : 0.249,
  )
  const cover = material('Peugeot • carbon aero', krypto ? 0x30333a : 0x505157, 0.52, 0.32)
  cover.map = tex(128, 128, (c) => {
    c.fillStyle = '#737782'
    c.fillRect(0, 0, 128, 128)
    for (let j = 0; j < 16; j++)
      for (let i = 0; i < 16; i++) {
        const dir = (i + j) % 4 < 2
        const x = i * 8,
          y = j * 8
        const ramp = c.createLinearGradient(x, y, x + (dir ? 0 : 8), y + (dir ? 8 : 0))
        ramp.addColorStop(0, '#969aaa')
        ramp.addColorStop(0.45, dir ? '#f9fbff' : '#b8bac2')
        ramp.addColorStop(0.98, dir ? '#c9cad0' : '#84858a')
        c.fillStyle = ramp
        c.fillRect(x, y, 7.78, 7.78)
      }
  })
  cover.map.wrapS = cover.map.wrapT = THREE.RepeatWrapping
  const hub = material('Anodised titanium', 0x25272e, 0.73, 0.286)
  const silver = material('Peugeot • machined edge', heritage ? 0xe5eaf1 : 0xabaeb6, 0.712, 0.245)
  const accent = material(
    'Peugeot • centre lock',
    heritage ? 0x16388e : krypto ? 0xd6ff00 : 0xd20c29,
    0.304,
    0.264,
  )
  const stamp = material('Peugeot • enamel lion', 0xf2f3f5, 0.42, 0.243)
  const stencil = material(
    'Michelin • embossed',
    heritage ? 0xdce6f3 : krypto ? 0xb7c329 : 0x424244,
    0.026,
    0.635,
  )
  for (const m of [graphite, rims, hub, silver, accent, cover, stamp, stencil])
    m.side = THREE.DoubleSide
  return {
    rims,
    graphite,
    silver,
    accent,
    hub,
    tire,
    cover,
    stamp,
    stencil,
    blue: material('Peugeot Sport • blue', 0x133b92, 0.21, 0.33),
    red: material('Peugeot Sport • red', 0xdd1836, 0.16, 0.36),
    dark: material('Recesses', 0x08090d, 0.081, 0.631),
    calipers: material(
      'Peugeot • monobloc',
      heritage ? 0x204491 : krypto ? 0xd2f513 : 0x981628,
      0.361,
      0.254,
    ),
    molded: material('Raised tyre markings', 0x3d3e42, 0.01, 0.638),
    rotor: ceramicFinish(),
  }
}
type Finishes = ReturnType<typeof createFinishes>
type Batches = Record<keyof Finishes, Batch>
function batches(finishes: Finishes): Batches {
  return Object.fromEntries(Object.keys(finishes).map((key) => [key, new Batch()])) as Batches
}

const alphabet: Record<string, number[][]> = {
  P: [[0, 0, 0, 5, 2.4, 5, 3.2, 4.2, 3.2, 3.2, 2.4, 2.4, 0, 2.4]],
  H: [
    [0, 0, 0, 5],
    [0, 2.5, 3.2, 2.5],
    [3.2, 5, 3.2, 0],
  ],
  U: [[0, 5, 0, 0.8, 0.8, 0, 2.4, 0, 3.2, 0.8, 3.2, 5]],
  G: [[3.2, 4.3, 2.5, 5, 0.7, 5, 0, 4.3, 0, 0.7, 0.7, 0, 2.5, 0, 3.2, 0.7, 3.2, 2.4, 1.6, 2.4]],
  O: [[0, 0.7, 0, 4.3, 0.7, 5, 2.5, 5, 3.2, 4.3, 3.2, 0.7, 2.5, 0, 0.7, 0, 0, 0.7]],
  T: [
    [0, 5, 3.2, 5],
    [1.6, 5, 1.6, 0],
  ],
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

  for (const angle of [PI / 2, -PI / 2]) {
    text(b.stencil, 'MICHELIN', angle, arc - 0.001, 1, 0.00133, half + 0.00058)
    const inks = [b.blue, b.stamp, b.red]
    for (const [k, ink] of inks.entries()) {
      const R = lip - 0.012
      ink.lathe(
        [
          [R - 0.0031, half - 0.0047],
          [R + 0.0032, half - 0.0047],
        ],
        3,
        0,
        0,
        angle + 0.346 + k * 0.038,
        0.038,
      )
    }
  }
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

// Centre-lock assembly with a beveled hub casting and a removable enamel cap.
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
  // A shallow red enamel lip and a machined cap stamped with the upright lion.
  b.accent.lathe(
    [
      [0.026, h + 0.018],
      [0.031, h + 0.021],
      [0.035, h + 0.019],
      [0.037, h + 0.014],
    ],
    40,
  )
  b.stamp.disc(0, 0, h + 0.0208, 0.0296, 48)
  const silhouette = [
    [-12, 20],
    [-5, 22],
    [3, 21],
    [5, 23],
    [9, 21],
    [8, 17],
    [13, 11],
    [9, 8],
    [14, 1],
    [10, 2],
    [8, -4],
    [13, -6],
    [15, -14],
    [20, -17],
    [21, -22],
    [9, -22],
    [11, -19],
    [8, -16],
    [3, -12],
    [0, -15],
    [-4, -16],
    [-5, -22],
    [-20, -22],
    [-18, -18],
    [-11, -17],
    [-9, -14],
    [-13, -13],
    [-11, -8],
    [-6, -4],
    [-8, 0],
    [-14, -3],
    [-18, -3],
    [-21, 0],
    [-19, 4],
    [-15, 2],
    [-10, 5],
    [-14, 9],
    [-19, 9],
    [-22, 14],
    [-20, 17],
    [-16, 14],
    [-12, 14],
    [-5, 10],
    [-3, 13],
    [-10, 14],
    [-10, 16],
    [-13, 17],
  ].map(([x, y]) => new THREE.Vector2(x * 0.000885, y * 0.000885))
  b.hub.plate(silhouette, h + 0.02155)
  b.hub.rim(silhouette, h + 0.02075, h + 0.02155)
  b.stamp.disc(-0.005, 0.01625, h + 0.0218, 0.0014)
  const tail = [
    [10, -8],
    [15, -7],
    [20, -2],
    [20, 5],
    [17, 10],
    [17, 15],
    [19, 17],
  ]
  for (let i = 1; i < tail.length; i++) {
    const [x, y] = tail[i - 1],
      [u, v] = tail[i]
    b.dark.letterStroke(x * 0.0009, y * 0.0009, u * 0.0009, v * 0.0009, 0.00125, h + 0.02157)
  }
  for (let i = 0; i < 10; i++) {
    const a = (TAU * (i + 0.5)) / 10 + PI / 2
    const x = cos(a) * 0.053,
      y = sin(a) * 0.053
    b.hub.lathe(
      [
        [0.003, h + 0.001],
        [0.0036, h + 0.009],
        [0.005, h + 0.009],
        [0.0056, h + 0.004],
      ],
      10,
      x,
      y,
    )
    b.silver.disc(x, y, h + 0.0089, 0.0032, 6)
    b.dark.disc(x, y, h + 0.0091, 0.0017, 6)
  }
}

function raceShell(b: Batches, h: number, R: number, edge: number, rear: boolean) {
  // Five split Y sections stand free of the shallow turbine shield. The inner
  // ridge is brushed silver at the front, vermilion at the rear.
  const line = rear ? b.accent : b.silver
  for (let i = 0; i < 5; i++) {
    const a = PI / 2 + (i * TAU) / 5
    const shadow = a + PI / 5
    b.rims.blade(
      a,
      [
        [0.047, 0, 0.032, h, 0.034],
        [0.078, 0, 0.037, h + 0.002, 0.034],
        [0.109, 0, 0.031, h + 0.008, 0.033],
        [0.124, 0, 0.027, h + 0.013, 0.027],
      ],
      0.006,
    )
    for (const sign of [-1, 1]) {
      const rows: Section[] = [
        [0.076, 0.013 * sign, 0.017, h + 0.001, 0.035],
        [0.119, 0.019 * sign, 0.015, h + 0.013, 0.031],
        [R * 0.55, 0.022 * sign, 0.013, h + 0.021, 0.021],
        [R * 0.81, 0.0255 * sign, 0.012, edge - 0.002, 0.026],
        [R * 0.953, 0.026 * sign, 0.014, edge - 0.006, 0.034],
      ]
      b.rims.blade(a, rows, 0.0038)
      const trim = sign === -1 ? line : b.graphite
      trim.blade(
        a,
        rows.map(([r, o, w, z]) => [r, o + sign * (w - 0.004), 0.0024, z + 0.00045, 0.003]),
        0.00066,
      )
      b.hub.blade(
        a,
        rows.map(([r, o, w, z]) => [r, o - sign * w * 0.74, 0.003, z - 0.0006, 0.005]),
        0.00069,
      )
    }
    b.dark.blade(a, [
      [0.079, 0, 0.008, h - 0.002, 0.016],
      [0.134, 0, 0.014, h + 0.006, 0.016],
      [R * 0.957, 0, 0.017, edge - 0.017, 0.018],
    ])
    line.blade(
      a,
      [
        [0.085, 0, 0.0025, h + 0.0032, 0.007],
        [0.116, 0, 0.0021, h + 0.012, 0.009],
        [R * 0.673, 0, 0.0033, edge - 0.006, 0.018],
        [R * 0.958, 0, 0.003, edge - 0.005, 0.013],
      ],
      0.001,
    )
    const P = (r: number, phi: number) => new THREE.Vector2(r * cos(phi), r * sin(phi))
    const foldedHeight = (p: THREE.Vector2) => {
      const r = p.x * cos(shadow) + p.y * sin(shadow)
      const lateral = Math.abs(p.y * cos(shadow) - p.x * sin(shadow))
      return edge - 0.018 - 0.082 * (R - r) - 0.092 * lateral
    }
    for (const k of [-1, 1]) {
      const wing = [
        P(0.081, shadow + 0.009 * k),
        P(0.093, shadow + 0.301 * k),
        P(R - 0.018, shadow + 0.518 * k),
      ]
      for (let j = 1; j <= 9; j++) wing.push(P(R - 0.018, shadow + (0.518 - 0.057 * j) * k))
      b.cover.sheet(wing, foldedHeight, 0.003)
    }
    // The diagonal slot reveals an aluminium louvre. Its outer corner
    // follows the machined cylindrical lip.
    const wing = [
      P(R * 0.473, shadow + 0.48),
      P(R * 0.816, shadow + 0.279),
      P(R * 0.943, shadow + 0.218),
      P(R * 0.944, shadow + 0.344),
      P(R * 0.673, shadow + 0.414),
    ]
    b.silver.sheet(wing, (p) => foldedHeight(p) + 0.0017, 0.0024)
    b.hub.blade(
      shadow,
      [
        [0.076, 0, 0.001, h - 0.003, 0.011],
        [R * 0.94, 0, 0.002, edge - 0.019, 0.008],
      ],
      0.0004,
    )
  }
  line.lathe(
    [
      [R - 0.024, edge - 0.015],
      [R - 0.021, edge - 0.009],
      [R - 0.018, edge - 0.009],
      [R - 0.017, edge - 0.014],
    ],
    96,
  )
}

function heritageWheel(b: Batches, h: number, R: number, edge: number) {
  // White turbofan cap with 30 swept radial passages and a blue inner ring.
  b.rims.lathe(
    [
      [0.055, h - 0.006],
      [0.068, h + 0.001],
      [0.082, h + 0.006],
      [0.092, h + 0.013],
      [0.146, edge - 0.01],
      [0.186, edge - 0.006],
      [0.213, edge - 0.006],
      [0.219, edge - 0.009],
      [0.219, edge - 0.031],
      [0.063, h - 0.024],
    ],
    92,
  )
  b.blue.lathe(
    [
      [0.074, h + 0.0031],
      [0.076, h + 0.005],
      [0.079, h + 0.0058],
      [0.083, h + 0.004],
    ],
    70,
  )
  b.accent.lathe(
    [
      [0.19, edge - 0.0065],
      [0.192, edge - 0.005],
      [0.196, edge - 0.005],
      [0.198, edge - 0.0067],
    ],
    80,
  )
  for (let i = 0; i < 30; i++) {
    const a = (i * TAU) / 30
    b.rims.vane(
      a,
      [
        [0.217, -0.006, 0.008, edge - 0.007, 0.028],
        [R * 0.803, 0.003, 0.011, edge - 0.004, 0.035],
        [R * 0.874, 0.016, 0.013, edge - 0.003, 0.036],
        [R * 0.964, 0.026, 0.011, edge - 0.005, 0.036],
      ],
      -0.016,
    )
    b.silver.blade(
      a,
      [
        [0.218, -0.001, 0.0018, edge - 0.006, 0.004],
        [R * 0.798, 0.008, 0.0025, edge - 0.004, 0.004],
        [R * 0.877, 0.024, 0.0021, edge - 0.002, 0.004],
        [R * 0.954, 0.031, 0.0023, edge - 0.004, 0.004],
      ],
      0.0005,
    )
    if (i % 3 === 1) {
      const x = 0.21 * cos(a),
        y = 0.21 * sin(a)
      b.graphite.disc(x, y, edge - 0.004, 0.0043, 9)
      b.silver.disc(x, y, edge - 0.0039, 0.0037, 6)
    }
  }
  for (let i = 0; i < 5; i++) {
    const a = (i * TAU) / 5 + PI / 2
    b.rims.blade(a, [
      [0.055, 0, 0.018, h - 0.005, 0.032],
      [R * 0.62, 0, 0.019, edge - 0.033, 0.02],
      [R * 0.945, 0.043, 0.018, edge - 0.032, 0.026],
    ])
  }
  lettering(b.blue, 'PEUGEOT', (x, y) => [x * 0.0049, y * 0.0044 + 0.15], edge - 0.0037, 0.00152)
  lettering(b.red, 'SPORT', (x, y) => [-x * 0.0048, -y * 0.0042 - 0.15], edge - 0.0037, 0.00153)
}

function clawWheel(b: Batches, h: number, R: number, edge: number) {
  // Open forged webs with three asymmetric claws in each of five sections.
  for (let i = 0; i < 5; i++) {
    const a = (TAU * i) / 5 + PI / 2
    b.rims.blade(
      a,
      [
        [0.05, 0, 0.033, h - 0.002, 0.035],
        [0.089, 0.004, 0.037, h + 0.004, 0.032],
        [0.151, 0.028, 0.03, h + 0.013, 0.03],
      ],
      0.005,
    )
    for (let j = -1; j <= 1; j++) {
      const rows: Section[] = [
        [0.082, 0.019 * j + 0.002, 0.013, h + 0.002, 0.033],
        [0.126, 0.028 * j + 0.018, 0.014, h + 0.012, 0.032],
        [R * 0.617, 0.047 * j + 0.046, 0.012, edge - 0.011, 0.033],
        [R * 0.81, 0.075 * j + 0.04, 0.012, edge - 0.003, 0.028],
        [R * (0.964 - 0.039 * j - 0.035 * j * j), 0.102 * j + 0.028, 0.014, edge - 0.003, 0.031],
      ]
      b.rims.blade(a, rows, 0.0035)
      const ridge = j === 0 ? b.silver : b.accent
      ridge.blade(
        a,
        rows
          .slice(1)
          .map(([r, o, w, z], k) => [
            r,
            o + w * 0.57,
            k === 0 ? 0.0008 : k === 3 ? 0.0056 : 0.0038,
            z + 0.0005,
            0.004,
          ]),
        0.00045,
      )
    }
  }
  b.accent.lathe(
    [
      [R - 0.022, edge - 0.019],
      [R - 0.02, edge - 0.011],
      [R - 0.018, edge - 0.009],
      [R - 0.017, edge - 0.012],
    ],
    88,
  )
}

function alloy(b: Batches, half: number, lip: number, rear: boolean, style: Style) {
  const edge = half - 0.005
  const h = edge - (rear ? 0.036 : 0.032)
  lock(b, h)
  if (style === 'heritage') heritageWheel(b, h, lip, edge)
  else if (style === 'krypto') clawWheel(b, h, lip, edge)
  else raceShell(b, h, lip, edge, rear)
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
  const ring = style === 'heritage' ? b.silver : b.hub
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
  const tracer = style === 'krypto' ? b.accent : b.silver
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
    'PEUGEOT',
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
    const radius = rear ? 0.398 : 0.385,
      half = rear ? 0.177 : 0.1595
    const lip = rear ? 0.329 : 0.318
    const x = rear ? 1.47 : -1.47,
      z = rear ? 0.883 : 0.887
    const moving = batches(finishes),
      fixed = batches(finishes)
    const size = rear ? '35/80 R25' : '32/77 R24'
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
        if (side < 0) {
          if (mesh.name === 'dark') mesh.rotateX(PI)
          else mesh.scale.z = -1
        }
        pivot.add(mesh)
      }
      if (!rear) front.push(pivot)
    }
  }
  return { front }
}
