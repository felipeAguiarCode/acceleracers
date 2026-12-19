import * as T from 'three'
import {
  add,
  bell,
  clamp,
  Finish,
  mat,
  mix,
  oval,
  patch,
  smooth,
  spline,
  sweep,
  trace,
  V,
  PI,
} from './geometry'

// Longitudinal stations in metres. X increases towards the rear axle.
// Each row contains X, half width, shoulder height, centreline and wheel-arch crown.
const STATIONS = [
  [-2.145, 0.851, 0.359, 0.385, 0.383],
  [-2.115, 0.877, 0.371, 0.411, 0.404],
  [-2.02, 0.916, 0.422, 0.463, 0.464],
  [-1.85, 0.94, 0.511, 0.532, 0.551],
  [-1.61, 0.95, 0.621, 0.607, 0.651],
  [-1.4, 0.952, 0.678, 0.647, 0.705],
  [-1.21, 0.951, 0.692, 0.675, 0.728],
  [-1.0, 0.942, 0.688, 0.698, 0.735],
  [-0.83, 0.926, 0.687, 0.722, 0.74],
  [-0.685, 0.889, 0.687, 0.745, 0.737],
  [-0.5, 0.85, 0.678, 0.753, 0.74],
  [-0.1, 0.836, 0.702, 0.765, 0.76],
  [0.33, 0.854, 0.731, 0.782, 0.787],
  [0.59, 0.887, 0.752, 0.797, 0.801],
  [0.87, 0.947, 0.767, 0.814, 0.814],
  [1.19, 0.984, 0.782, 0.821, 0.823],
  [1.41, 0.985, 0.78, 0.818, 0.822],
  [1.66, 0.974, 0.767, 0.814, 0.814],
  [1.91, 0.961, 0.759, 0.813, 0.813],
  [2.09, 0.954, 0.76, 0.815, 0.815],
]
export const TIP = -2.145
export const BELT_THICKNESS = 0.0145
export const belt = (x: number) =>
  0.408 + 0.018 * smooth(-0.45, 2.03, x) - 0.076 * (1 - smooth(TIP - 0.06, -1.18, x))
export const bottom = (x: number) => 0.139 - 0.014 * bell(x, -1.66, 0.48) + 0.086 * smooth(1.56, 2.09, x)
const edge = (x: number) => spline(STATIONS, x, 2)
const width = (x: number) => spline(STATIONS, x)
const noseX = (x: number, z: number) =>
  x + (0.032 * z * z + 0.071 * (z / 0.851) ** 8) * (1 - smooth(TIP, -1.668, x))
const topInset = (x: number) => 0.008 + 0.021 * bell(x, -0.05, 0.87)
export const outer = (x: number) => width(x) - topInset(x)
const door = (x: number) => smooth(-0.789, -0.711, x) * (1 - smooth(0.295, 0.85, x))
const ventTop = (x: number) => 0.69 + 0.032 * x
const ventGap = (x: number) => 0.004 + 0.17 * clamp((x + 0.536) / 1.085) ** 1.45
const ventBottom = (x: number) => ventTop(x) - ventGap(x)
const lowMid = (x: number) => 0.285 + 0.006 * x
const lowRadius = (x: number) => 0.007 + 0.068 * smooth(0.255, 0.702, x)
function recess(x: number, y: number) {
  const upper =
    smooth(ventBottom(x) - 0.012, ventBottom(x) + 0.009, y) *
    (1 - smooth(ventTop(x) - 0.008, ventTop(x) + 0.006, y))
  const lower =
    smooth(lowMid(x) - lowRadius(x) - 0.009, lowMid(x) - lowRadius(x) + 0.01, y) *
    (1 - smooth(lowMid(x) + lowRadius(x) - 0.007, lowMid(x) + lowRadius(x) + 0.01, y))
  return (
    0.035 * upper * smooth(-0.465, 0.486, x) * (1 - smooth(0.49, 0.538, x)) +
    0.036 * lower * smooth(0.263, 0.647, x) * (1 - smooth(0.658, 0.699, x))
  )
}
export function flank(x: number, y: number, s: number, lift = 0) {
  const fullness = clamp(1 - (edge(x) - y) / Math.max(0.11, edge(x) - 0.431))
  const top = topInset(x) * fullness ** 2.35
  const sill =
    0.026 *
      (1 - smooth(bottom(x), Math.min(0.401, edge(x)), y)) *
      (0.66 + 0.34 * smooth(-1.25, -0.65, x)) +
    0.018 * door(x) * bell(y, 0.247, 0.088)
  const inset =
    door(x) *
    (0.011 + 0.003 * bell(y, 0.462, 0.08)) *
    smooth(0.219, 0.262, y) *
    (1 - smooth(0.645, 0.711, y))
  const skirt = 0.012 * door(x) * bell(y, 0.174, 0.041)
  const z =
    width(x) -
    top -
    sill -
    (inset - skirt + recess(x, y)) * (1 - smooth(edge(x) - 0.009, edge(x), y)) +
    lift
  return V(noseX(x, z), y, s * z)
}
export function hood(x: number, z: number, lift = 0) {
  const a = Math.abs(z),
    w = outer(x)
  const r = clamp(a / w)
  const y0 = spline(STATIONS, x, 3),
    y1 = spline(STATIONS, x, 4)
  const ridge = smooth(0.434, 0.603, a) * bell(x, -1.55, 0.695) * 0.011
  const crown = mix(y0, y1, smooth(0.29, 0.747, r)) + ridge * (1 - smooth(0.592, 0.751, a))
  const round = smooth(0.758, 0.999999, r)
  const drop = 1 - Math.sqrt(Math.max(0, 1 - round * round))
  const y = mix(crown, edge(x), drop) + 0.004 * Math.cos((r * PI) / 2)
  return V(noseX(x, z), y + lift, z)
}
const ARCHES = [
  [-1.225, 0.314, 0.352, 0.352],
  [1.225, 0.333, 0.377, 0.374],
]
export function createBody(body: T.Group, f: Finish) {
  const { paint, seal, dark, chrome } = f
  const amber = mat(0xfa6902, 0.28, 0.24)
  amber.emissive.setHex(0x8b2600)
  const black = mat(0x010101, 0.02, 0.94)
  const marker = mat(0xb70509, 0.33, 0.21)
  const pinstripe = mat(0x0b0909, 0.16, 0.48)
  const sill = mat(0x141518, 0.26, 0.35)
  add(body, 'Floor pan', new T.BoxGeometry(3.756, 0.032, 1.36), dark, -0.178, 0.155, 0)
  for (const s of [-1, 1]) {
    const at = (x: number, y: number, h = 0) => flank(x, y, s, h)
    const deck = (x: number, z: number, h = 0) => hood(x, s * z, h)
    const line = (
      name: string,
      r: number,
      g: (t: number) => T.Vector3,
      m: T.Material = pinstripe,
      n = 44,
    ) => sweep(body, name, m, r, g, n)
    // Share the panel boundaries with the two cut-outs on each front wing.
    const topBand = (x0: number, x1: number, min: number, max: number, nx: number, nz: number) => {
      const mesh = patch(
        body,
        'Clamshell',
        paint,
        nx,
        nz,
        (u, v) => {
          const x = mix(x0, x1, u)
          return deck(x, mix(min, max === -1 ? outer(x) : max, v))
        },
        s > 0,
      )
      // Analytic normals avoid a highlight seam between adjacent sections.
      const normal = mesh.geometry.getAttribute('normal')
      for (let j = 0; j <= nz; j++)
        for (let i = 0; i <= nx; i++) {
          const x = mix(x0, x1, i / nx),
            z = s * mix(min, max === -1 ? outer(x) : max, j / nz)
          const lx = Math.max(TIP, x - 0.001),
            rx = Math.min(2.09, x + 0.001)
          const left = hood(lx, clamp(z, -outer(lx), outer(lx)))
          const right = hood(rx, clamp(z, -outer(rx), outer(rx)))
          const vec = hood(x, z + 0.0008)
            .sub(hood(x, z - 0.0008))
            .cross(right.sub(left))
            .normalize()
          if (max === -1 && j === nz) vec.lerp(V(0, 0, s), 0.58).normalize()
          normal.setXYZ(j * (nx + 1) + i, ...vec.toArray())
        }
    }
    topBand(TIP, -0.969, 0, 0.52, 94, 23)
    for (const [x0, x1] of [
      [TIP, -2.092],
      [-1.856, -1.817],
      [-1.567, -0.969],
    ])
      topBand(x0, x1, 0.52, 0.798, Math.max(3, Math.round((x1 - x0) * 80)), 14)
    topBand(TIP, -0.969, 0.798, -1, 94, 19)
    topBand(-0.969, 0.49, 0.52, -1, 98, 28)
    topBand(0.49, 1.825, 0.575, -1, 89, 32)
    topBand(1.825, 2.09, 0, -1, 21, 48)
    // The shell stops at the radiator opening, glass and engine bay.
    patch(body, 'Front scuttle', paint, 5, 28, (u, v) => deck(mix(-0.969, -0.867, u), 0.52 * v), s > 0)
    patch(
      body,
      'Roof sill infill',
      paint,
      92,
      3,
      (u, v) => deck(mix(-0.969, 0.49, u), mix(0.488, 0.52, v)),
      s > 0,
    )
    const panel = (x0: number, x1: number, nx: number, base: (x: number) => number = bottom) => {
      patch(
        body,
        'Flank',
        paint,
        nx,
        67,
        (u, v) => {
          const x = mix(x0, x1, u)
          return at(x, mix(base(x), edge(x), v))
        },
        s < 0,
      )
      patch(
        body,
        'Return',
        sill,
        nx,
        2,
        (u, v) => {
          const x = mix(x0, x1, u)
          return at(x, base(x), -0.27 * v)
        },
        s > 0,
      )
    }
    panel(TIP, -1.577, 57)
    panel(-0.873, 0.848, 218)
    panel(1.602, 2.09, 73)
    for (const [cx, cy, rx, ry] of ARCHES) {
      const arch = (t: number) => [cx - rx * Math.cos(PI * t), cy + ry * Math.sin(PI * t)]
      const curve = (t: number, h = 0) => {
        const [x, y] = arch(t)
        return at(x, y, h)
      }
      patch(
        body,
        'Wheel arch',
        paint,
        90,
        15,
        (u, v) => {
          const [x, y] = arch(u)
          return at(x, mix(y, edge(x), v))
        },
        s < 0,
      )
      patch(body, 'Wheel tub', black, 90, 2, (u, v) => curve(u, -v * 0.39), s > 0)
      patch(
        body,
        'Inner fender',
        black,
        72,
        1,
        (u, v) => {
          const [x, y] = arch(u)
          return V(x, mix(0.14, y, v), s * 0.529)
        },
        s < 0,
      )
      line('Rolled edge', 0.0044, (t) => curve(t, -0.002), paint, 74)
      line('Inner lip', 0.008, (t) => curve(t, -0.013), black, 72)
      for (const dir of [-1, 1]) {
        const x = cx + dir * rx
        patch(
          body,
          'Arch foot',
          black,
          9,
          1,
          (u, v) => at(x, mix(bottom(x), cy, u), -0.38 * v),
          s === dir,
        )
        line('Fender end', 0.003, (t) => at(x, mix(bottom(x), cy, t), -0.001), paint, 14)
      }
    }
    const hit = (i: number, dir: number) => {
      const [cx, cy, rx, ry] = ARCHES[i]
      const x = cx + dir * rx
      return cx + dir * rx * Math.sqrt(1 - ((belt(x) - cy) / ry) ** 2)
    }
    for (const [a, b] of [
      [TIP, hit(0, -1)],
      [hit(0, 1), hit(1, -1)],
      [hit(1, 1), 2.09],
    ]) {
      patch(
        body,
        'Rubber waist trim',
        seal,
        84,
        5,
        (u, v) => {
          const x = mix(a, b, u)
          return at(x, belt(x) + (2 * v - 1) * BELT_THICKNESS, 0.002 + 0.005 * Math.sin(v * PI))
        },
        s < 0,
      )
      line(
        'Upper gasket',
        0.0021,
        (t) => {
          const x = mix(a, b, t)
          return at(x, belt(x) + BELT_THICKNESS, 0.002)
        },
        dark,
      )
    }
    // Deep NACA intake on the door and the smaller intake in the rocker.
    for (const upper of [true, false]) {
      const end = upper ? 0.535 : 0.697,
        begin = upper ? -0.52 : 0.205
      const top = upper ? ventTop : (x: number) => lowMid(x) + lowRadius(x)
      const low = upper ? ventBottom : (x: number) => lowMid(x) - lowRadius(x)
      const start = upper ? 0.398 : 0.592
      patch(
        body,
        'Airbox throat',
        black,
        26,
        15,
        (u, v) => {
          const x = mix(start + 0.014 * (1 - v), end - 0.009 * (2 * v - 1) ** 8, u)
          const y = mix(low(x) + 0.004, top(x) - 0.004, v)
          return at(x, y, 0.005)
        },
        s < 0,
      )
      for (const outline of [top, low])
        line(
          'Intake roll',
          0.0023,
          (t) => {
            const x = mix(begin, end, t)
            return at(x, outline(x), 0.001)
          },
          paint,
          62,
        )
      patch(
        body,
        'Inlet return',
        pinstripe,
        6,
        15,
        (u, v) => {
          const x = end - 0.009 * (2 * v - 1) ** 8
          return at(x + 0.004 * u, mix(low(x) + 0.004, top(x) - 0.004, v), 0.006)
        },
        s < 0,
      )
    }
    const seam = (name: string, points: number[][], r = 0.0031) => {
      const path = new T.CatmullRomCurve3(points.map(([x, y]) => V(x, y, 0)))
      line(
        name,
        r,
        (t) => {
          const { x, y } = path.getPoint(t)
          return at(x, y, 0.0018)
        },
        pinstripe,
        88,
      )
    }
    seam('Door shut line', [
      [-0.703, 0.688],
      [-0.732, 0.619],
      [-0.748, 0.392],
      [-0.717, 0.273],
      [-0.691, 0.24],
      [-0.425, 0.236],
      [0.18, 0.234],
      [0.253, 0.301],
      [0.315, 0.428],
      [0.341, 0.554],
      [0.344, 0.673],
      [0.345, 0.728],
    ])
    seam(
      'Rear clamshell seam',
      [
        [0.924, 0.595],
        [0.858, 0.659],
        [0.796, 0.738],
        [0.786, 0.755],
      ],
      0.0026,
    )
    seam(
      'Sill line',
      [
        [-0.875, 0.232],
        [-0.731, 0.23],
        [0.356, 0.221],
        [0.848, 0.22],
      ],
      0.0026,
    )
    line(
      'Rocker lip',
      0.009,
      (t) => {
        const x = mix(-0.868, 0.843, t)
        return at(x, bottom(x) + 0.004, -0.004)
      },
      paint,
    )
    // Rear-quarter cooling slots. A dark inner wall sits behind each rolled louver.
    for (let i = 0; i < 4; i++) {
      const mid = 1.818 + i * 0.063
      const p = (u: number, v: number) =>
        at(mid + 0.013 * (v - 0.5) + u * 0.016 * (1 - 0.31 * (2 * v - 1) ** 16), 0.48 + 0.213 * v, 0.002)
      patch(body, 'Quarter vent', black, 5, 22, (u, v) => p(2 * u - 1, v), s < 0)
      line('Slot blade', 0.004, (t) => p(-1, t), paint, 24)
      line('Slot edge', 0.002, (t) => p(1, t), dark, 24)
    }
    patch(
      body,
      'Direction repeater',
      amber,
      15,
      4,
      (u, v) => {
        const x = mix(-1.905, -1.731, u)
        return at(x, belt(x) + (v - 0.5) * 0.025, 0.008)
      },
      s < 0,
    )
    oval(body, 'Reflector', marker, at(1.717, 0.485), 0.049, 0.014, 0.006, 16)
    // Latch at the base of the front clamshell and coachbuilder plaque.
    patch(
      body,
      'Front latch',
      seal,
      8,
      3,
      (u, v) => at(-0.865 + 0.031 * u, 0.412 + 0.116 * v, 0.004),
      s < 0,
    )
    for (const y of [0.428, 0.492])
      oval(body, 'Fastener', chrome, at(-0.849, y, 0.009), 0.005, 0.005, 0.003, 12)
    patch(
      body,
      'Sill badge',
      chrome,
      12,
      3,
      (u, v) => at(0.691 + 0.14 * u, 0.45 + 0.022 * v, 0.003),
      s < 0,
    )
    for (let j = 0; j < 2; j++)
      line('Wordmark', 0.0015, (t) => at(0.7 + 0.12 * t, 0.456 + 0.007 * j, 0.005), dark, 14)
    // Round fuel filler caps on the upper rear shoulders.
    const pull = (u: number, v: number) => deck(0.224 + u * 0.111, 0.783 + 0.032 * v, 0.0025)
    patch(body, 'Inset door pull', seal, 15, 6, pull, s > 0)
    patch(
      body,
      'Door catch',
      dark,
      10,
      3,
      (u, v) => pull(0.19 + 0.68 * u, 0.14 + 0.72 * v).add(V(0, 0.002, 0)),
      s > 0,
    )
    oval(body, 'Latch pin', chrome, pull(0.25, 0.44).add(V(0, 0.002, 0)), 0.009, 0.004, 0.009, 12)
    const cap = (t: number, r: number, h: number) =>
      deck(0.578 + r * Math.cos(t * PI * 2), 0.762 + r * Math.sin(t * PI * 2), h)
    line('Fuel filler', 0.003, (t) => cap(t, 0.069, 0.0018), pinstripe)
    line('Fuel trim', 0.002, (t) => cap(t, 0.064, 0.002), paint)
    oval(body, 'Cap lock', chrome, cap(0.8, 0.05, 0.003), 0.007, 0.004, 0.007, 12)
    trace(body, 'Airbox panel', pinstripe, 0.0026, [
      deck(0.788, 0.637, 0.002),
      deck(0.788, 0.775, 0.002),
      deck(0.788, outer(0.788), 0.001),
    ])
    line('Clam parting', 0.0024, (t) => deck(-0.689, mix(0.767, outer(-0.689), t), 0.001))
  }
}
