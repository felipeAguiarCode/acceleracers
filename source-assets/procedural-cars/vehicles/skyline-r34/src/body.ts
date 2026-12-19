import * as T from 'three'
import { V, add, mix, patch, sweep, spline, smooth, clamp, PI, type Finish } from './geometry'
import { createDoorTrim } from './cabin'
import { addMirror, addRepeater, addHandle, addFenderBadge, addFuelDoor } from './trim'

const AXLE = 1.3325,
  RADIUS = 0.359,
  STEP = 0.292,
  FRONT = -1.86,
  REAR = 2.115
// Longitudinal stations: x, half beam at the waist, shoulder height, shoulder half-width.
const STATIONS = [
  [-1.86, 0.851, 0.814, 0.72],
  [-1.71, 0.864, 0.842, 0.721],
  [-1.44, 0.87, 0.88, 0.731],
  [-1.2, 0.865, 0.901, 0.742],
  [-0.95, 0.851, 0.92, 0.755],
  [-0.777, 0.844, 0.932, 0.765],
  [-0.602, 0.838, 0.94, 0.774],
  [-0.28, 0.834, 0.945, 0.778],
  [0.21, 0.835, 0.954, 0.777],
  [0.692, 0.846, 0.968, 0.77],
  [0.911, 0.86, 0.974, 0.764],
  [1.13, 0.871, 0.983, 0.759],
  [1.34, 0.874, 0.995, 0.751],
  [1.612, 0.87, 1.012, 0.75],
  [1.81, 0.862, 1.02, 0.75],
  [2.115, 0.847, 1.022, 0.75],
]
export const topY = (x: number) => spline(STATIONS, x, 2)
export const topZ = (x: number) => spline(STATIONS, x, 3)
export const crown = (x: number, s: number) => V(x, topY(x), s * topZ(x))
const baseY = (x: number) => 0.139 - 0.016 * smooth(-1.67, FRONT, x) + 0.013 * smooth(1.645, REAR, x)
const FACE = [
  [0.123, 0.863],
  [0.148, 0.867],
  [0.25, 0.86],
  [0.39, 0.866],
  [0.535, 0.85],
  [0.576, 0.85],
  [0.585, 0.837],
  [0.732, 0.826],
  [0.78, 0.804],
  [0.808, 0.76],
  [0.814, 0.72],
]
const TAIL = [
  [0.152, 0.815],
  [0.22, 0.84],
  [0.282, 0.86],
  [0.445, 0.874],
  [0.585, 0.866],
  [0.615, 0.846],
  [0.638, 0.842],
  [0.65, 0.839],
  [0.72, 0.848],
  [0.885, 0.839],
  [0.968, 0.819],
  [1.006, 0.792],
  [1.022, 0.75],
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
    t = clamp((y - 0.546) / (h - 0.546))
  const side = smooth(-1.01, -0.875, x) * smooth(1.09, 0.81, x)
  const archDistance = Math.hypot(Math.abs(x) - AXLE, Math.max(0, y - 0.327)) - RADIUS
  const lip = (1 - smooth(0.014, 0.072, archDistance)) * 0.014
  const hip =
    smooth(0.58, 1.2, x) *
    smooth(2.1, 1.61, x) *
    0.01 *
    (1 - smooth(0.003, 0.058, Math.abs(y - h + 0.163)))
  const line = y - 0.526 - 0.011 * (x + 0.7)
  const fold = 0.0055 * side * smooth(-0.022, -0.003, line) * smooth(0.067, 0.002, line)
  const tuck = (0.019 + 0.013 * side) * smooth(0.5, 0.258, y)
  const skirt = (0.03 + 0.026 * side) * smooth(0.302, 0.19, y) - 0.022 * smooth(0.198, 0.133, y)
  const roll = 0.044 * t + 0.084 * t * t + 0.327 * t ** 5 + 0.545 * t ** 17
  const z =
    w +
    lip +
    fold +
    hip +
    (skirt - tuck) * smooth(-1.855, -1.708, x) * smooth(2.07, 1.72, x) -
    (w - topZ(x)) * roll
  const front = section(FACE, y - (h - 0.814) * smooth(0.615, h, y))
  const back = section(TAIL, y - (h - 1.022) * smooth(0.86, h, y))
  return mix(mix(z, front, smooth(-1.686, FRONT, x)), back, smooth(1.747, REAR, x))
}
const point = (x: number, y: number, s: number, d = 0) => V(x, y, s * (skin(x, y) + d))
const former = (x: number, t: number) => mix(STEP, topY(x), 1 - (1 - t) ** 1.67)
const DOOR = [
  [0, -0.648, 0.584],
  [0.032, -0.68, 0.632],
  [0.163, -0.712, 0.692],
  [0.42, -0.728, 0.745],
  [0.705, -0.715, 0.762],
  [0.866, -0.687, 0.749],
  [1, -0.602, 0.692],
]
const doorEdge = (end: number, t: number) => spline(DOOR, 1 - (1 - t) ** 1.67, end + 1)
export const doorSurface = (u: number, v: number, s: number) => {
  const x = mix(doorEdge(0, v), doorEdge(1, v), u)
  return point(x, former(x, v), s)
}
function crease(g: T.Group, f: Finish, s: number, a: number, b: number) {
  const edge = (u: number, v: number) => {
    const x = mix(a, b, u)
    const y = 0.526 + 0.011 * (x + 0.7) + 0.006 * (v - 0.5)
    const d = 0.003 * smooth(-0.958, -0.808, x) * smooth(0.963, 0.796, x)
    return point(x, y, s, d * Math.sin(Math.PI * v))
  }
  patch(g, 'Waistline', f.paint, 42, 5, edge, s < 0)
}

export function buildDoor(g: T.Group, f: Finish, s: number) {
  const { paint, seal } = f
  const panel = (u: number, v: number) => doorSurface(u, v, s)
  patch(g, 'Door skin', paint, 70, 82, panel, s < 0)
  for (const j of [0, 1]) {
    for (const fn of [(t: number) => panel(j, t), (t: number) => panel(t, j)]) {
      patch(g, 'Folded door edge', paint, 55, 4, (u, v) => {
        const p = fn(u)
        return p.lerp(V(p.x, p.y, s * 0.774), v)
      })
      sweep(g, 'Door gap', seal, 0.0033, fn, 68)
    }
    patch(g, 'Interior return', seal, 46, 5, (u, v) => {
      const p = panel(j, u)
      return V(mix(p.x, j ? 0.505 : -0.545, v), p.y, s * 0.775)
    })
  }
  patch(g, 'Door top cap', seal, 28, 5, (u, v) => {
    const p = panel(u, 1)
    return V(p.x, p.y - 0.038 * v, s * (0.775 - 0.009 * v))
  })

  crease(g, f, s, -0.724, 0.736)
  addHandle(g, f, s, point(0.537, 0.852, s, 0.003))
  addMirror(g, f, s, V(-0.454, 0.961, 0.771 * s))
  createDoorTrim(g, f, s)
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
  panel(0.84, AXLE - RADIUS)
  panel(AXLE + RADIUS, REAR)
  for (const axle of [-AXLE, AXLE]) {
    const arch = (u: number) =>
      point(axle - RADIUS * Math.cos(PI * u), 0.327 + RADIUS * Math.sin(PI * u), s)
    patch(
      body,
      'Overfender',
      paint,
      96,
      65,
      (u, v) => {
        const p = arch(u)
        return point(p.x, mix(p.y, topY(p.x), 1 - (1 - v) ** 1.78), s)
      },
      s < 0,
    )
    const edge = (t: number) => {
      if (t < 0.08) return point(axle - RADIUS, mix(baseY(axle - RADIUS), 0.327, t / 0.08), s)
      if (t > 0.92) return point(axle + RADIUS, mix(0.327, baseY(axle + RADIUS), (t - 0.92) / 0.08), s)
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
  add(body, 'Undertray', new T.BoxGeometry(3.989, 0.05, 1.214), seal, 0.074, 0.169)
  add(body, 'Cabin floor', new T.BoxGeometry(1.828, 0.059, 1.496), dark, 0.15, 0.17)
  add(body, 'Toe board', new T.BoxGeometry(0.105, 0.53, 1.324), seal, -0.597, 0.478)
  add(body, 'Rear bulkhead', new T.BoxGeometry(0.282, 0.466, 1.194), seal, 1.131, 0.518)
  for (const s of [-1, 1]) {
    arches(body, f, s)
    patch(body, 'Lower sill', paint, 68, 25, (u, v) => {
      const x = mix(-0.812, 0.84, u)
      return point(x, mix(baseY(x), STEP, v), s)
    })
    for (const end of [0, 1]) {
      const flank = end ? 0.84 : -0.812
      patch(
        body,
        'Door surround',
        paint,
        38,
        82,
        (u, v) => {
          const x = mix(flank, doorEdge(end, v), u)
          return point(x, former(x, v), s)
        },
        end === Number(s > 0),
      )
      const jamb = (t: number) => doorSurface(end, t, s)
      patch(body, 'Door jamb', paint, 72, 4, (u, v) => {
        const p = jamb(u)
        return p.lerp(
          V(p.x + (end ? 0.015 : -0.015), p.y - 0.016 * smooth(0.82, 0.925, p.y), 0.633 * s),
          v,
        )
      })
      patch(body, 'Jamb recess', dark, 70, 2, (u, v) => {
        const p = jamb(u)
        return V(
          mix(p.x + (end ? 0.015 : -0.015), flank, v),
          p.y - 0.043 * v * smooth(0.77, 0.918, p.y),
          0.632 * s,
        )
      })
      sweep(body, 'Jamb seal', seal, 0.009, (t) => {
        const p = jamb(t)
        p.z = 0.745 * s
        return p
      })
    }
    patch(body, 'Door step', paint, 52, 8, (u, v) => {
      const p = doorSurface(u, 0, s)
      return p.lerp(V(p.x, 0.198, 0.63 * s), v)
    })
    sweep(body, 'Sill scuff plate', dark, 0.012, (t) => V(mix(-0.535, 0.596, t), 0.249, s * 0.698))

    crease(body, f, s, -0.958, -0.729)
    crease(body, f, s, 0.743, 0.96)
    sweep(body, 'Side skirt seam', f.dark, 0.0018, (t) => point(mix(-0.958, 0.96, t), 0.279, s), 78)
    sweep(body, 'Front bumper line', dark, 0.0023, (t) =>
      point(mix(FRONT, -1.575, t), 0.581 - 0.012 * t, s),
    )
    sweep(body, 'Rear bumper line', dark, 0.0023, (t) =>
      point(mix(1.535, REAR, t), 0.614 + 0.029 * t, s),
    )
    for (const x of [FRONT, REAR])
      sweep(
        body,
        'End cap seam',
        dark,
        0.00187,
        (t) => point(x, mix(baseY(x), x < 0 ? 0.582 : topY(x), t), s),
        68,
      )
    addRepeater(body, f, s, point(-0.843, 0.737, s, 0.003))
    addFenderBadge(body, f, s, point(-0.826, 0.46, s, 0.004))
    if (s === -1) addFuelDoor(body, f, s, point(1.631, 0.814, s, 0.003))
  }
}
