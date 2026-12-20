import * as T from 'three'
import { V, add, mix, patch, sweep, spline, smooth, clamp, PI, type Finish } from './geometry'
import { createDoorTrim } from './cabin'
import { addMirror, addHandle, addFuelDoor } from './trim'

export const AXLE = 1.255,
  RADIUS = 0.35,
  STEP = 0.239,
  FRONT = -1.86,
  REAR = 1.896
// Longitudinal stations: x, half beam at the waist, shoulder height, shoulder half-width.
const STATIONS = [
  [FRONT, 0.851, 0.715275, 0.72],
  [-1.701, 0.859, 0.756, 0.728],
  [-1.522, 0.866, 0.784, 0.739],
  [-1.255, 0.869, 0.81, 0.748],
  [-0.972, 0.853, 0.832, 0.759],
  [-0.707, 0.835, 0.856, 0.769],
  [-0.489, 0.829, 0.862, 0.771],
  [-0.24, 0.826, 0.867, 0.768],
  [0.173, 0.832, 0.88, 0.765],
  [0.401, 0.841, 0.895, 0.763],
  [0.604, 0.852, 0.911, 0.763],
  [0.796, 0.864, 0.932, 0.761],
  [1.043, 0.87, 0.961, 0.758],
  [1.255, 0.871, 0.974, 0.756],
  [1.55, 0.864, 0.969, 0.748],
  [1.736, 0.854, 0.95, 0.747],
  [REAR, 0.843, 0.92732, 0.75],
]
export const topY = (x: number) => spline(STATIONS, x, 2)
export const topZ = (x: number) => spline(STATIONS, x, 3)
export const crown = (x: number, s: number) => V(x, topY(x), s * topZ(x))
const baseY = (x: number) =>
  0.137 - 0.022 * smooth(-1.613, FRONT, x) + 0.01044 * smooth(1.612, REAR, x)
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
    t = clamp((y - 0.564) / (h - 0.564))
  const side = smooth(-1.01, -0.875, x) * smooth(1.09, 0.81, x)
  const archDistance = Math.hypot(Math.abs(x) - AXLE, Math.max(0, y - 0.316)) - RADIUS
  const lip = (1 - smooth(0.015, 0.079, archDistance)) * 0.009
  const hip =
    smooth(0.544, 1.04, x) *
    smooth(2.1, 1.61, x) *
    0.011 *
    (1 - smooth(0.001, 0.133, Math.abs(y - h + 0.202)))
  const line = y - 0.532 - 0.023 * (x + 0.7)
  const fold = 0.0021 * side * smooth(-0.022, -0.003, line) * smooth(0.067, 0.002, line)
  const tuck = (0.025 + 0.028 * side) * smooth(0.5, 0.258, y)
  const skirt = (0.024 + 0.027 * side) * smooth(0.302, 0.19, y) - 0.026 * smooth(0.176, 0.128, y)
  const roll = 0.053 * t + 0.271 * t * t + 0.423 * t ** 4 + 0.253 * t ** 10
  const z =
    w +
    lip +
    fold +
    hip +
    (skirt - tuck) * smooth(-1.855, -1.708, x) * smooth(2.07, 1.72, x) -
    (w - topZ(x)) * roll
  const front = section(FACE, (y - (h - 0.715275) * smooth(0.561, h, y)) / 0.935)
  const back = section(TAIL, (y - (h - 0.92732) * smooth(0.777, h, y)) / 0.97)
  return mix(mix(z, front, smooth(-1.686, FRONT, x)), back, smooth(1.666, REAR, x))
}
const point = (x: number, y: number, s: number, d = 0) => V(x, y, s * (skin(x, y) + d))
const former = (x: number, t: number) => mix(STEP, topY(x), 1 - (1 - t) ** 1.67)
const DOOR = [
  [0, -0.67, 0.51],
  [0.041, -0.716, 0.569],
  [0.163, -0.746, 0.596],
  [0.416, -0.756, 0.631],
  [0.734, -0.739, 0.646],
  [0.89, -0.724, 0.63],
  [1, -0.707, 0.604],
]
const doorEdge = (end: number, t: number) => spline(DOOR, 1 - (1 - t) ** 1.67, end + 1)
export const doorSurface = (u: number, v: number, s: number) => {
  const x = mix(doorEdge(0, v), doorEdge(1, v), u)
  return point(x, former(x, v), s)
}
export function buildDoor(g: T.Group, f: Finish, s: number) {
  const { paint, seal } = f
  const panel = (u: number, v: number) => doorSurface(u, v, s)
  patch(g, 'Door skin', paint, 70, 82, panel, s < 0)
  for (const j of [0, 1]) {
    for (const fn of [(t: number) => panel(j, t), (t: number) => panel(t, j)]) {
      patch(g, 'Folded door edge', paint, 55, 4, (u, v) => {
        const p = fn(u)
        return p.lerp(V(p.x, p.y, s * 0.762), v)
      })
      sweep(g, 'Door gap', seal, 0.0033, fn, 68)
    }
    patch(g, 'Interior return', seal, 46, 5, (u, v) => {
      const p = panel(j, u)
      return V(mix(p.x, j ? 0.505 : -0.545, v), p.y, s * 0.764)
    })
  }
  patch(g, 'Door top cap', seal, 28, 5, (u, v) => {
    const p = panel(u, 1)
    return V(p.x, p.y - 0.038 * v, s * (0.769 - 0.009 * v))
  })

  addHandle(g, f, s, point(0.482, 0.815, s, 0.003))
  addMirror(g, f, s, V(-0.563, 0.873, 0.769 * s))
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
      point(axle - RADIUS * Math.cos(PI * u), 0.316 + RADIUS * Math.sin(PI * u), s)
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
      if (t < 0.08) return point(axle - RADIUS, mix(baseY(axle - RADIUS), 0.316, t / 0.08), s)
      if (t > 0.92)
        return point(axle + RADIUS, mix(0.316, baseY(axle + RADIUS), (t - 0.92) / 0.08), s)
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
  add(body, 'Undertray', new T.BoxGeometry(3.836, 0.05, 1.17), seal, 0.074, 0.169)
  add(body, 'Cabin floor', new T.BoxGeometry(1.728, 0.059, 1.466), dark, 0.028, 0.17)
  add(body, 'Toe board', new T.BoxGeometry(0.105, 0.53, 1.324), seal, -0.719, 0.45)
  add(body, 'Rear bulkhead', new T.BoxGeometry(0.164, 0.312, 1.128), seal, 1.061, 0.335)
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

    const rocker = (u: number, v: number) => {
      const x = mix(-0.904, 0.904, u)
      const arch = smooth(0.505, 0.92, Math.abs(x))
      const y = mix(0.135, 0.209 + 0.067 * arch + 0.035 * smooth(0.21, 0.769, x), v)
      return point(x, y, s, 0.001 + (0.016 + 0.013 * arch) * Math.sin(PI * v) ** 1.22)
    }
    patch(body, 'Sill moulding', paint, 96, 18, rocker, s < 0)
    sweep(body, 'Rocker crease', dark, 0.002, (t) => rocker(t, 0.967), 88)
    sweep(body, 'Front bumper line', dark, 0.0023, (t) =>
      point(mix(FRONT, -1.56, t), 0.489 - 0.009 * t, s),
    )
    sweep(body, 'Rear bumper line', dark, 0.0023, (t) =>
      point(mix(1.49, REAR, t), 0.559 + 0.033 * t, s),
    )
    for (const x of [FRONT, REAR])
      sweep(
        body,
        'End cap seam',
        dark,
        0.00187,
        (t) => point(x, mix(baseY(x), x < 0 ? 0.489 : topY(x), t), s),
        68,
      )
    if (s === 1) addFuelDoor(body, f, s, point(1.617, 0.742, s, 0.003))
  }
}
// The extra sill is deeper than the stock rocker and curves up behind the door.
export function buildSkirts(car: T.Group, f: Finish) {
  const skirts = new T.Group()
  skirts.name = 'Blitz side skirts'
  car.add(skirts)
  for (const s of [1, -1]) {
    const contour = (u: number, v: number) => {
      const x = mix(-0.905, 0.905, u)
      const rear = smooth(0.238, 0.906, x)
      const y = mix(0.088 + 0.005 * rear, 0.224 + 0.043 * smooth(-0.52, -0.91, x) + rear * 0.156, v)
      const z = skin(x, y)
      const lip =
        0.863 +
        0.022 * rear +
        0.019 * smooth(-0.57, -0.91, x) +
        0.011 * Math.sin(v * PI) -
        0.012 * Math.sin(v * PI * 1.93) ** 2
      return V(x, y, s * mix(lip, z + 0.001, smooth(0.465, 1, v)))
    }
    patch(skirts, 'Blitz rocker', f.paint, 116, 25, contour, s < 0)
    patch(skirts, 'Blitz base', f.dark, 68, 6, (u, v) => {
      const p = contour(u, 0)
      return p.lerp(V(p.x, 0.129, 0.65 * s), v)
    })
    for (const i of [0, 1])
      patch(skirts, 'Sill end', f.dark, 16, 4, (u, v) => {
        const p = contour(i, u)
        p.z = mix(p.z, s * 0.66, v)
        return p
      })
    sweep(skirts, 'Blitz seam', f.dark, 0.0021, (t) => contour(t, 0.995), 92)
    sweep(skirts, 'Sill edge', f.paint, 0.0042, (t) => contour(t, 0.015), 92)
    const inlet = (u: number, v: number) => {
      const p = contour(mix(0.823, 0.961, u), mix(0.29, 0.48 + u * 0.17, v))
      p.z += s * 0.0028
      return p
    }
    patch(skirts, 'Side duct', f.dark, 33, 8, inlet, s < 0)
    sweep(skirts, 'Inlet reveal', f.paint, 0.005, (t) => inlet(t, 1))
  }
  return (on: boolean) => {
    skirts.visible = on
  }
}
