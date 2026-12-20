import * as T from 'three'
import { V, add, mix, patch, sweep, spline, smooth, clamp, PI, type Finish } from './geometry'
import { createDoorTrim } from './cabin'
import { addMirror, addRepeater, addHandle, addFuelDoor } from './trim'

const AXLE = 1.27,
  RADIUS = 0.356,
  STEP = 0.248,
  FRONT = -1.86,
  REAR = 2.035
// Longitudinal stations: x, half beam at the waist, shoulder height, shoulder half-width.
const STATIONS = [
  [-1.86, 0.851, 0.765, 0.72],
  [-1.695, 0.868, 0.806, 0.729],
  [-1.322, 0.877, 0.872, 0.748],
  [-1.106, 0.867, 0.898, 0.763],
  [-0.946, 0.847, 0.914, 0.77],
  [-0.74, 0.834, 0.928, 0.777],
  [-0.397, 0.829, 0.936, 0.778],
  [0.217, 0.823, 0.95, 0.777],
  [0.617, 0.826, 0.961, 0.775],
  [0.858, 0.842, 0.97, 0.77],
  [1.087, 0.864, 0.982, 0.761],
  [1.284, 0.869, 0.989, 0.754],
  [1.53, 0.862, 0.99, 0.75],
  [1.72, 0.854, 0.982, 0.75],
  [2.035, 0.843, 0.956, 0.75],
]
export const topY = (x: number) => spline(STATIONS, x, 2)
export const topZ = (x: number) => spline(STATIONS, x, 3)
export const crown = (x: number, s: number) => V(x, topY(x), s * topZ(x))
const baseY = (x: number) => 0.127 - 0.004 * smooth(-1.67, FRONT, x) + 0.025 * smooth(1.72, REAR, x)
const FACE = [
  [0.123, 0.856],
  [0.143, 0.864],
  [0.21, 0.855],
  [0.256, 0.853],
  [0.34, 0.854],
  [0.425, 0.852],
  [0.484, 0.849],
  [0.517, 0.84],
  [0.526, 0.838],
  [0.554, 0.842],
  [0.669, 0.832],
  [0.719, 0.814],
  [0.751, 0.779],
  [0.765, 0.72],
]
const TAIL = [
  [0.152, 0.815],
  [0.22, 0.84],
  [0.282, 0.86],
  [0.445, 0.874],
  [0.545, 0.866],
  [0.575, 0.846],
  [0.598, 0.842],
  [0.61, 0.839],
  [0.67, 0.848],
  [0.825, 0.839],
  [0.902, 0.819],
  [0.94, 0.792],
  [0.956, 0.75],
]
function section(table: number[][], y: number) {
  let k = 1
  while (k < table.length - 1 && table[k][0] < y) k++
  const [a, b] = table[k - 1],
    [c, d] = table[k]
  return mix(b, d, clamp((y - a) / (c - a)))
}
export function skin(x: number, y: number) {
  const h = topY(x),
    w = spline(STATIONS, x),
    t = clamp((y - 0.672) / (h - 0.672))
  const side = smooth(-1.01, -0.875, x) * smooth(1.09, 0.81, x)
  const archDistance = Math.hypot(Math.abs(x) - AXLE, Math.max(0, y - 0.323)) - RADIUS
  const lip = (1 - smooth(0.026, 0.071, archDistance)) * 0.018
  const hip =
    smooth(0.653, 1.01, x) *
    smooth(2.1, 1.61, x) *
    0.011 *
    (1 - smooth(0.001, 0.133, Math.abs(y - h + 0.202)))
  const line = y - 0.512 - 0.022 * (x + 0.7)
  const fold = 0.0036 * side * smooth(-0.022, -0.003, line) * smooth(0.067, 0.002, line)
  const tuck = (0.021 + 0.021 * side) * smooth(0.5, 0.258, y)
  const skirt = (0.024 + 0.027 * side) * smooth(0.302, 0.19, y) - 0.026 * smooth(0.176, 0.128, y)
  const roll = 0.083 * t + 0.182 * t * t + 0.361 * t ** 4 + 0.374 * t ** 10
  const z =
    w +
    lip +
    fold +
    hip +
    (skirt - tuck) * smooth(-1.855, -1.708, x) * smooth(2.07, 1.72, x) -
    (w - topZ(x)) * roll
  const front = section(FACE, y - (h - 0.765) * smooth(0.615, h, y))
  const back = section(TAIL, y - (h - 0.956) * smooth(0.809, h, y))
  return mix(mix(z, front, smooth(-1.686, FRONT, x)), back, smooth(1.713, REAR, x))
}
const point = (x: number, y: number, s: number, d = 0) => V(x, y, s * (skin(x, y) + d))

// All panels share the same vertical parameter so the two doors meet on a single seam.
const former = (x: number, h: number) => mix(STEP, topY(x), h)
const DOOR = [
  [0, -0.704, 0.229, 0.826],
  [0.054, -0.754, 0.228, 0.856],
  [0.17, -0.774, 0.228, 0.869],
  [0.364, -0.78, 0.227, 0.918],
  [0.49, -0.777, 0.227, 0.981],
  [0.579, -0.773, 0.225, 1.059],
  [0.687, -0.765, 0.222, 1.112],
  [0.81, -0.756, 0.22, 1.126],
  [1, -0.74, 0.217, 1.1],
]
const boundary = (i: number, h: number) => spline(DOOR, h, i + 1)
export const doorSurface = (u: number, h: number, s: number, rear = false) => {
  const i = rear ? 1 : 0
  const x = mix(boundary(i, h), boundary(i + 1, h), u)
  return point(x, former(x, h), s)
}
export function buildDoor(g: T.Group, f: Finish, s: number, rear = false) {
  const { paint, seal } = f
  const panel = (u: number, v: number) => doorSurface(u, v, s, rear)
  patch(g, 'Door skin', paint, 72, 80, panel, s < 0)
  for (const j of [0, 1]) {
    for (const fn of [(t: number) => panel(j, t), (t: number) => panel(t, j)]) {
      patch(g, 'Folded door edge', paint, 80, 5, (u, v) => {
        const p = fn(u)
        return p.lerp(V(p.x, p.y, s * 0.759), v)
      })
      sweep(g, 'Door gap', seal, 0.0032, fn, 90)
    }
    patch(g, 'Interior return', seal, 52, 8, (u, v) => {
      const p = panel(j, u)
      return V(mix(p.x, rear ? (j ? 0.763 : 0.326) : j ? 0.131 : -0.575, v), p.y, s * 0.759)
    })
  }
  patch(g, 'Door top cap', seal, 32, 4, (u, v) => panel(u, 1).add(V(0, -0.037 * v, -0.031 * s * v)))
  const hx = rear ? 0.911 : 0.056
  addHandle(g, f, s, point(hx, topY(hx) - 0.117, s, 0.0013))
  if (!rear) addMirror(g, f, s, V(-0.584, 0.957, 0.776 * s))
  createDoorTrim(g, f, s, rear)
}
function arches(body: T.Group, f: Finish, s: number) {
  const { paint, seal } = f
  function panel(a: number, b: number) {
    patch(
      body,
      'Quarter panel',
      paint,
      44,
      82,
      (u, v) => {
        const x = mix(a, b, u)
        const lo = baseY(x)
        return point(x, mix(lo, topY(x), 1 - (1 - v) ** 1.71), s)
      },
      s < 0,
    )
  }
  panel(FRONT, -AXLE - RADIUS)
  panel(-AXLE + RADIUS, -0.812)
  // The rear door perimeter wraps around the front quadrant of the rear wheel.
  const cut = (a: number, b: number) =>
    patch(
      body,
      'Quarter panel',
      paint,
      38,
      42,
      (u, v) => {
        const t = mix(a, b, v)
        const x = AXLE - RADIUS * Math.cos(PI * t)
        const y = t < 0 ? mix(STEP, 0.323, 1 + t) : 0.323 + RADIUS * Math.sin(PI * t)
        const z = t < 0 ? AXLE - RADIUS : x
        const h = (y - STEP) / (topY(z) - STEP)
        const xx = mix(boundary(2, h), z, u)
        return point(xx, former(xx, h), s)
      },
      s < 0,
    )
  cut(-1, 0)
  cut(0, 0.5)
  patch(
    body,
    'Quarter panel',
    paint,
    32,
    64,
    (u, v) => {
      const h = mix((0.323 + RADIUS - STEP) / (topY(AXLE) - STEP), 1, v)
      const x = mix(boundary(2, h), AXLE, u)
      return point(x, former(x, h), s)
    },
    s < 0,
  )
  panel(AXLE + RADIUS, REAR)
  for (const axle of [-AXLE, AXLE]) {
    const arch = (u: number) =>
      point(axle - RADIUS * Math.cos(PI * u), 0.323 + RADIUS * Math.sin(PI * u), s)
    patch(
      body,
      'Overfender',
      paint,
      96,
      65,
      (u, v) => {
        const p = arch(axle > 0 ? 0.5 + 0.5 * u : u)
        return point(p.x, mix(p.y, topY(p.x), 1 - (1 - v) ** 1.78), s)
      },
      s < 0,
    )
    const edge = (t: number) => {
      if (t < 0.08) return point(axle - RADIUS, mix(baseY(axle - RADIUS), 0.323, t / 0.08), s)
      if (t > 0.92)
        return point(axle + RADIUS, mix(0.323, baseY(axle + RADIUS), (t - 0.92) / 0.08), s)
      return arch((t - 0.08) / 0.84)
    }
    patch(body, 'Rolled wheel opening', paint, 124, 3, (u, v) => {
      const p = edge(u)
      p.z -= s * 0.021 * v
      return p
    })
    patch(body, 'Fender liner', seal, 124, 3, (u, v) => {
      const p = edge(u)
      p.z = mix(p.z - s * 0.02, s * 0.592, v)
      return p
    })
    patch(body, 'Wheel tub', seal, 124, 3, (u, v) => {
      const p = edge(u)
      return V(p.x, mix(0.155, p.y, v), s * 0.593)
    })
    sweep(body, 'Arch bead', paint, 0.0033, edge, 124)
  }
  for (const [a, b] of [
    [FRONT, -AXLE - RADIUS],
    [-AXLE + RADIUS, AXLE - RADIUS],
    [AXLE + RADIUS, REAR],
  ]) {
    patch(body, 'Lower wing closure', paint, 46, 3, (u, v) => {
      const x = mix(a, b, u),
        p = point(x, baseY(x), s)
      p.z = mix(p.z, 0.552 * s, v)
      p.y += 0.012 * v
      return p
    })
  }
}

export function createBody(body: T.Group, f: Finish) {
  const { seal, dark, paint } = f
  add(body, 'Undertray', new T.BoxGeometry(3.901, 0.05, 1.166), seal, 0.074, 0.169)
  add(body, 'Cabin floor', new T.BoxGeometry(1.735, 0.059, 1.481), dark, 0.037, 0.17)
  add(body, 'Toe board', new T.BoxGeometry(0.105, 0.53, 1.324), seal, -0.729, 0.478)
  add(body, 'Rear bulkhead', new T.BoxGeometry(0.282, 0.466, 1.194), seal, 1.131, 0.518)
  for (const s of [-1, 1]) {
    arches(body, f, s)

    patch(
      body,
      'Lower sill',
      paint,
      86,
      16,
      (u, v) => {
        const x = mix(-0.812, AXLE - RADIUS, u)
        return point(x, mix(baseY(x), STEP, v), s)
      },
      s < 0,
    )
    patch(
      body,
      'Door surround',
      paint,
      24,
      80,
      (u, h) => {
        const x = mix(-0.812, boundary(0, h), u)
        return point(x, former(x, h), s)
      },
      s < 0,
    )
    for (const i of [0, 1, 2]) {
      const jamb = (h: number) => doorSurface(i === 0 ? 0 : 1, h, s, i === 2)
      patch(body, 'Door jamb', paint, 72, 6, (u, v) => {
        const p = jamb(u)
        return p.lerp(
          V(p.x + 0.014 * (i - 1), p.y - 0.018 * smooth(0.76, 0.957, p.y), 0.656 * s),
          v,
        )
      })
      sweep(body, 'Jamb seal', seal, 0.009, (t) => {
        const p = jamb(t)
        p.z = 0.741 * s
        return p
      })
    }
    patch(body, 'Door step', paint, 60, 8, (u, v) => {
      const p = point(mix(-0.704, 0.826, u), STEP, s)
      return p.lerp(V(p.x, 0.198, 0.638 * s), v)
    })
    for (const [a, b] of [
      [-0.624, 0.138],
      [0.313, 0.771],
    ])
      sweep(body, 'Sill scuff plate', dark, 0.012, (t) => V(mix(a, b, t), 0.245, s * 0.702))
    const rocker = (u: number, v: number) => {
      const x = mix(-0.911, 0.911, u),
        edge = smooth(0.703, 0.91, Math.abs(x))
      const y = mix(0.119 + 0.011 * edge, 0.232 + 0.038 * edge, v)
      return point(x, y, s, 0.004 + (0.019 + 0.017 * edge) * Math.sin(PI * v) ** 1.4)
    }
    patch(body, 'Sill moulding', paint, 90, 22, rocker, s < 0)
    sweep(body, 'Side skirt seam', f.dark, 0.0018, (t) => rocker(t, 0.95), 84)
    sweep(body, 'Rocker lip', f.dark, 0.007, (t) => rocker(t, 0.011), 90)
    sweep(body, 'Front bumper line', dark, 0.0023, (t) =>
      point(mix(FRONT, -1.565, t), 0.52 - 0.006 * t, s),
    )
    sweep(body, 'Rear bumper line', dark, 0.0023, (t) =>
      point(mix(1.501, REAR, t), 0.576 + 0.036 * t, s),
    )
    for (const x of [FRONT, REAR])
      sweep(
        body,
        'End cap seam',
        dark,
        0.00187,
        (t) => point(x, mix(baseY(x), x < 0 ? 0.522 : topY(x), t), s),
        68,
      )
    addRepeater(body, f, s, point(-0.906, 0.696, s, 0.003))
    if (s === -1) addFuelDoor(body, f, s, point(1.732, 0.754, s, 0.003))
  }
}
