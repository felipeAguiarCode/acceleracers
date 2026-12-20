import * as T from 'three'
import { V, add, mix, patch, sweep, spline, smooth, clamp, PI, type Finish } from './geometry'
import { createDoorTrim } from './cabin'
import { addMirror, addRepeater, addHandle, addFenderBadge, addFuelDoor } from './trim'

const AXLE = 1.3075,
  RADIUS = 0.349,
  STEP = 0.255,
  FRONT = -1.86,
  REAR = 2.115
// Longitudinal stations: x, half beam at the waist, shoulder height, shoulder half-width.
const STATIONS = [
  [-1.86, 0.851, 0.765, 0.72],
  [-1.686, 0.861, 0.787, 0.725],
  [-1.418, 0.864, 0.822, 0.732],
  [-1.21, 0.859, 0.849, 0.742],
  [-0.961, 0.846, 0.874, 0.751],
  [-0.763, 0.837, 0.896, 0.762],
  [-0.602, 0.83, 0.911, 0.774],
  [-0.28, 0.827, 0.915, 0.779],
  [0.18, 0.825, 0.921, 0.78],
  [0.692, 0.838, 0.929, 0.77],
  [0.96, 0.864, 0.936, 0.766],
  [1.13, 0.873, 0.944, 0.759],
  [1.38, 0.875, 0.951, 0.751],
  [1.608, 0.865, 0.953, 0.75],
  [1.82, 0.856, 0.955, 0.75],
  [2.115, 0.843, 0.956, 0.75],
]
export const topY = (x: number) => spline(STATIONS, x, 2)
export const topZ = (x: number) => spline(STATIONS, x, 3)
export const crown = (x: number, s: number) => V(x, topY(x), s * topZ(x))
const baseY = (x: number) =>
  0.139 - 0.016 * smooth(-1.67, FRONT, x) + 0.013 * smooth(1.645, REAR, x)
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
  const archDistance = Math.hypot(Math.abs(x) - AXLE, Math.max(0, y - 0.315)) - RADIUS
  const lip = (1 - smooth(0.014, 0.072, archDistance)) * 0.014
  const hip =
    smooth(0.58, 1.07, x) *
    smooth(2.1, 1.61, x) *
    0.012 *
    (1 - smooth(0.001, 0.102, Math.abs(y - h + 0.17)))
  const line = y - 0.438 - 0.004 * (x + 0.7)
  const fold = 0.0075 * side * smooth(-0.022, -0.003, line) * smooth(0.067, 0.002, line)
  const tuck = (0.019 + 0.013 * side) * smooth(0.5, 0.258, y)
  const skirt = (0.023 + 0.019 * side) * smooth(0.302, 0.19, y) - 0.031 * smooth(0.19, 0.133, y)
  const roll = 0.044 * t + 0.084 * t * t + 0.413 * t ** 4 + 0.459 * t ** 11
  const z =
    w +
    lip +
    fold +
    hip +
    (skirt - tuck) * smooth(-1.855, -1.708, x) * smooth(2.07, 1.72, x) -
    (w - topZ(x)) * roll
  const front = section(FACE, y - (h - 0.765) * smooth(0.615, h, y))
  const back = section(TAIL, y - (h - 0.956) * smooth(0.809, h, y))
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
    const y = 0.438 + 0.004 * (x + 0.7) + 0.006 * (v - 0.5)
    const d = 0.003 * smooth(-0.958, -0.808, x) * smooth(0.963, 0.796, x)
    return point(x, y, s, d * Math.sin(Math.PI * v))
  }
  patch(g, 'Waistline', f.paint, 42, 5, edge, s < 0)
  sweep(g, 'Bodyside shadow', f.dark, 0.00125, (u) => edge(u, 0.008), 62)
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
  addHandle(g, f, s, point(0.541, 0.809, s, 0.003))
  addMirror(g, f, s, V(-0.454, 0.926, 0.771 * s))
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
      point(axle - RADIUS * Math.cos(PI * u), 0.315 + RADIUS * Math.sin(PI * u), s)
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
      if (t < 0.08) return point(axle - RADIUS, mix(baseY(axle - RADIUS), 0.315, t / 0.08), s)
      if (t > 0.92)
        return point(axle + RADIUS, mix(0.315, baseY(axle + RADIUS), (t - 0.92) / 0.08), s)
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
    const rocker = (u: number, v: number) => {
      const x = mix(-0.956, 0.956, u),
        y = mix(0.146, 0.24, v)
      return point(x, y, s, 0.001 + 0.015 * Math.sin(PI * v) ** 1.6)
    }
    patch(body, 'Sill moulding', paint, 88, 14, rocker, s < 0)
    sweep(body, 'Skirt crease', dark, 0.0018, (u) => rocker(u, 0.898), 61)
    sweep(body, 'Side skirt seam', f.dark, 0.0018, (t) => point(mix(-0.958, 0.96, t), 0.243, s), 78)
    sweep(body, 'Front bumper line', dark, 0.0023, (t) =>
      point(mix(FRONT, -1.604, t), 0.52 - 0.006 * t, s),
    )
    sweep(body, 'Rear bumper line', dark, 0.0023, (t) =>
      point(mix(1.573, REAR, t), 0.576 + 0.036 * t, s),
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
    addRepeater(body, f, s, point(-0.843, 0.609, s, 0.003))
    addFenderBadge(body, f, s, point(-0.826, 0.547, s, 0.004))
    if (s === -1) addFuelDoor(body, f, s, point(1.587, 0.756, s, 0.003))
  }
}
