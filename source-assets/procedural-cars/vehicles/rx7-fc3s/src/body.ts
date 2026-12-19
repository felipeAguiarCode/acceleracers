import * as T from 'three'
import { V, add, mix, patch, sweep, spline, smooth, clamp, PI, type Finish } from './geometry'
import { createDoorTrim } from './cabin'
import { addMirror, addRepeater, addHandle, addFenderBadge, addFuelDoor } from './trim'

const AXLE = 1.215,
  RADIUS = 0.351
const FRONT = -1.88,
  REAR = 1.81,
  STEP = 0.23
// Station, half beam above the moulding, top, half width at the glass.
const STATIONS = [
  [-1.88, 0.776, 0.582, 0.762],
  [-1.785, 0.789, 0.622, 0.748],
  [-1.59, 0.803, 0.69, 0.722],
  [-1.265, 0.812, 0.75, 0.717],
  [-1.067, 0.812, 0.778, 0.718],
  [-0.79, 0.799, 0.803, 0.723],
  [-0.555, 0.791, 0.828, 0.728],
  [-0.31, 0.789, 0.832, 0.732],
  [0.19, 0.79, 0.842, 0.736],
  [0.55, 0.798, 0.851, 0.735],
  [0.79, 0.807, 0.858, 0.73],
  [1.04, 0.819, 0.865, 0.724],
  [1.25, 0.823, 0.87, 0.71],
  [1.55, 0.82, 0.874, 0.702],
  [1.7, 0.815, 0.872, 0.697],
  [1.81, 0.807, 0.864, 0.69],
]
export const topY = (x: number) => spline(STATIONS, x, 2)
export const topZ = (x: number) => spline(STATIONS, x, 3)
export const crown = (x: number, s: number) => V(x, topY(x), s * topZ(x))
const baseY = (x: number) => 0.158 + 0.07 * smooth(1.475, 1.81, x)
const band = (x: number) => 0.4265 + ((x + 1.88) * 0.0645) / 3.69
export function skin(x: number, y: number, s: number, extra = 0) {
  const w = spline(STATIONS, x),
    mid = band(x)
  const edge = Math.hypot(Math.abs(x) - AXLE, Math.max(0, y - 0.312)) - RADIUS
  const arch = (1 - smooth(0.007, 0.069, edge)) * 0.015
  const t = clamp((y - mid - 0.057) / (topY(x) - mid - 0.057))
  const low = clamp((mid - 0.03 - y) / (mid - 0.03 - baseY(x)))
  const cheek = 0.006 * (1 - smooth(0.03, 0.055, Math.abs(y - mid))) * smooth(0.011, 0.075, edge)
  const roll = 0.15 * t + 0.85 * (0.13 * t * t + 0.87 * t ** 8)
  const z =
    w + cheek + arch - (w - topZ(x)) * roll - 0.048 * low ** 1.29 + 0.008 * smooth(0.227, 0.176, y)
  const front = spline(
    [
      [0.158, 0.734],
      [0.275, 0.762],
      [0.39, 0.792],
      [0.467, 0.792],
      [0.489, 0.776],
      [0.582, 0.762],
    ],
    y,
  )
  const back = spline(
    [
      [0.228, 0.748],
      [0.35, 0.786],
      [0.43, 0.818],
      [0.52, 0.818],
      [0.546, 0.807],
      [0.737, 0.809],
    ],
    y,
  )
  const width = mix(
    mix(z, front, smooth(-1.603, FRONT, x) * (1 - smooth(0.492, topY(x), y))),
    back,
    smooth(1.615, REAR, x) * (1 - smooth(0.737, 0.86, y)),
  )
  return V(x, y, s * (width + extra))
}
const former = (x: number, t: number) => mix(STEP, topY(x), 1 - (1 - t) ** 1.43)
const doorEdge = (end: number, t: number) => {
  const h = 1 - (1 - t) ** 1.43
  if (!end) return -0.568 - 0.026 * Math.sin(PI * h) + 0.013 * h
  return 0.62 + 0.17 * (1 - (1 - h) ** 1.58) + 0.012 * Math.sin(PI * h * 1.1) + 0.00371 * h
}
export const doorSurface = (u: number, v: number, s: number) => {
  const x = mix(doorEdge(0, v), doorEdge(1, v), u)
  return skin(x, former(x, v), s)
}
function moulding(
  g: T.Group,
  f: Finish,
  s: number,
  x0: (h: number) => number,
  x1: (h: number) => number,
) {
  const rib = (u: number, v: number) => {
    const x = mix(x0(v), x1(v), u)
    const shift = 0.002 + 0.008 * (1 - Math.abs(2 * v - 1) ** 5) + 0.002 * smooth(0.35, 0.09, v)
    return skin(x, band(x) + 0.059 * (v - 0.5), s, shift)
  }
  patch(g, 'Body colour rub strip', f.paint, 48, 14, rib, s < 0)
  for (const j of [0, 1]) {
    sweep(g, 'Rubbing strip edge', f.paint, 0.0027, (t) => rib(t, j))
    patch(g, 'Strip end', f.paint, 16, 2, (u, v) => rib(j, u).add(V(0, 0, -s * 0.014 * v)))
  }
}
const doorX = (end: number, v: number) => {
  const x = end ? 0.73 : -0.58
  const t = (band(x) + 0.059 * (v - 0.5) - STEP) / (topY(x) - STEP)
  return doorEdge(end, 1 - (1 - t) ** (1 / 1.43))
}

export function buildDoor(g: T.Group, f: Finish, s: number) {
  const { paint, seal } = f
  const panel = (u: number, v: number) => doorSurface(u, v, s)
  patch(g, 'Door skin', paint, 48, 50, panel, s < 0)
  for (const j of [0, 1]) {
    for (const fn of [(t: number) => panel(j, t), (t: number) => panel(t, j)]) {
      patch(g, 'Folded door edge', paint, 55, 4, (u, v) => {
        const p = fn(u)
        return p.lerp(V(p.x, p.y, s * 0.693), v)
      })
      sweep(g, 'Door gap', seal, 0.0033, fn, 68)
    }
    patch(g, 'Interior return', seal, 46, 5, (u, v) => {
      const p = panel(j, u)
      return V(mix(p.x, j ? 0.57 : -0.52, v), p.y, s * 0.691)
    })
  }
  patch(g, 'Door top cap', seal, 28, 5, (u, v) => {
    const p = panel(u, 1)
    return V(p.x, p.y - 0.038 * v, s * (0.691 - 0.011 * v))
  })

  moulding(
    g,
    f,
    s,
    (v) => doorX(0, v) + 0.004,
    (v) => doorX(1, v) - 0.004,
  )
  addHandle(g, f, s, skin(0.58, 0.763, s, 0.003))
  addMirror(g, f, s, V(-0.418, 0.861, 0.726 * s))
  createDoorTrim(g, f, s)
}

function arches(body: T.Group, f: Finish, s: number) {
  const { paint, seal } = f
  function panel(a: number, b: number) {
    patch(
      body,
      'Quarter panel',
      paint,
      34,
      41,
      (u, v) => {
        const x = mix(a, b, u)
        const lo = baseY(x)
        return skin(x, mix(lo, topY(x), 1 - (1 - v) ** 1.71), s)
      },
      s < 0,
    )
  }
  panel(FRONT, -AXLE - RADIUS)
  panel(-AXLE + RADIUS, -0.668)
  panel(0.808, AXLE - RADIUS)
  panel(AXLE + RADIUS, REAR)
  for (const axle of [-AXLE, AXLE]) {
    const arch = (u: number) =>
      skin(axle - RADIUS * Math.cos(PI * u), 0.312 + RADIUS * Math.sin(PI * u), s)
    patch(
      body,
      'Overfender',
      paint,
      88,
      44,
      (u, v) => {
        const p = arch(u)
        return skin(p.x, mix(p.y, topY(p.x), 1 - (1 - v) ** 1.78), s)
      },
      s < 0,
    )
    const edge = (t: number) => {
      if (t < 0.08) return skin(axle - RADIUS, mix(baseY(axle - RADIUS), 0.312, t / 0.08), s)
      if (t > 0.92) return skin(axle + RADIUS, mix(0.312, baseY(axle + RADIUS), (t - 0.92) / 0.08), s)
      return arch((t - 0.08) / 0.84)
    }
    patch(body, 'Rolled wheel opening', paint, 124, 3, (u, v) => {
      const p = edge(u)
      p.z -= s * 0.021 * v
      return p
    })
    patch(body, 'Fender liner', seal, 124, 3, (u, v) => {
      const p = edge(u)
      p.z = mix(p.z - s * 0.02, s * 0.537, v)
      return p
    })
    patch(body, 'Wheel tub', seal, 124, 3, (u, v) => {
      const p = edge(u)
      return V(p.x, mix(0.155, p.y, v), s * 0.538)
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
        p = skin(x, baseY(x), s)
      p.z = mix(p.z, 0.528 * s, v)
      p.y += 0.012 * v
      return p
    })
  }
}

export function createBody(body: T.Group, f: Finish) {
  const { seal, dark, paint } = f
  add(body, 'Undertray', new T.BoxGeometry(3.88, 0.083, 1.108), seal, 0.03, 0.195)
  add(body, 'Cabin floor', new T.BoxGeometry(1.605, 0.07, 1.364), dark, 0.071, 0.216)
  add(body, 'Toe board', new T.BoxGeometry(0.105, 0.53, 1.324), seal, -0.626, 0.486)
  add(body, 'Rear bulkhead', new T.BoxGeometry(0.282, 0.466, 1.194), seal, 1.131, 0.518)
  for (const s of [-1, 1]) {
    arches(body, f, s)
    patch(body, 'Lower sill', paint, 68, 10, (u, v) => {
      const x = mix(-0.668, 0.808, u)
      return skin(x, mix(baseY(x), STEP, v), s)
    })
    for (const end of [0, 1]) {
      const flank = end ? 0.808 : -0.668
      patch(
        body,
        'Door surround',
        paint,
        38,
        50,
        (u, v) => {
          const x = mix(flank, doorEdge(end, v), u)
          return skin(x, former(x, v), s)
        },
        end === Number(s > 0),
      )
      const jamb = (t: number) => doorSurface(end, t, s)
      patch(body, 'Door jamb', paint, 72, 4, (u, v) => {
        const p = jamb(u)
        return p.lerp(V(p.x + (end ? 0.015 : -0.015), p.y, 0.633 * s), v)
      })
      patch(body, 'Jamb recess', dark, 70, 2, (u, v) => {
        const p = jamb(u)
        return V(mix(p.x + (end ? 0.015 : -0.015), flank, v), p.y, 0.632 * s)
      })
      sweep(body, 'Jamb seal', seal, 0.009, (t) => {
        const p = jamb(t)
        p.z = 0.68 * s
        return p
      })
    }
    patch(body, 'Door step', paint, 52, 8, (u, v) => {
      const p = doorSurface(u, 0, s)
      return p.lerp(V(p.x, 0.24, 0.624 * s), v)
    })
    sweep(body, 'Sill scuff plate', dark, 0.012, (t) => V(mix(-0.535, 0.596, t), 0.224, s * 0.694))

    moulding(
      body,
      f,
      s,
      () => FRONT,
      (v) => -1.597 + 0.021 * v,
    )
    moulding(
      body,
      f,
      s,
      (v) => -0.832 - 0.019 * v,
      (v) => doorX(0, v) - 0.004,
    )
    moulding(
      body,
      f,
      s,
      (v) => doorX(1, v) + 0.004,
      (v) => 0.834 + 0.025 * v,
    )
    moulding(
      body,
      f,
      s,
      (v) => 1.595 - 0.022 * v,
      () => REAR,
    )
    for (const x of [FRONT, REAR])
      sweep(
        body,
        'Bumper seam',
        dark,
        0.002,
        (t) => skin(x, mix(baseY(x), x < 0 ? topY(x) : 0.737, t), s),
        58,
      )
    addRepeater(body, f, s, skin(-1.745, band(-1.745), s, 0.012))
    addRepeater(body, f, s, skin(1.697, band(1.697), s, 0.012))
    addFenderBadge(body, f, s, skin(-0.727, 0.536, s, 0.004))
    if (s === -1) addFuelDoor(body, f, s, skin(1.683, 0.65, s, 0.003))
  }
}
