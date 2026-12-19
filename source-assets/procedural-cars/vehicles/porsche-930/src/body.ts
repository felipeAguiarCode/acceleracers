import * as T from 'three'
import { V, add, mix, patch, sweep, spline, smooth, clamp, PI, mat, type Finish } from './geometry'
import { createDoorTrim } from './cabin'
import { addMirror, addRepeater, addHandle } from './trim'

const AXLE = 1.136,
  RADIUS = 0.359
const FRONT = -1.597,
  REAR = 1.855
// Sections in metres. The crown of each front wing flows into the base of the side glass.
// x, panel half-width, height and half-width at the top of the wing.
const STATIONS = [
  [-1.597, 0.827, 0.816, 0.627],
  [-1.42, 0.835, 0.836, 0.623],
  [-1.2, 0.835, 0.849, 0.62],
  [-1.01, 0.826, 0.855, 0.62],
  [-0.814, 0.79, 0.859, 0.63],
  [-0.638, 0.761, 0.862, 0.653],
  [-0.412, 0.753, 0.865, 0.688],
  [-0.12, 0.754, 0.862, 0.688],
  [0.25, 0.754, 0.861, 0.688],
  [0.465, 0.761, 0.861, 0.687],
  [0.553, 0.767, 0.862, 0.686],
  [0.678, 0.794, 0.864, 0.682],
  [0.89, 0.85, 0.865, 0.677],
  [1.116, 0.873, 0.863, 0.666],
  [1.305, 0.872, 0.855, 0.643],
  [1.392, 0.871, 0.843, 0.627],
  [1.56, 0.86, 0.793, 0.628],
  [1.635, 0.849, 0.755, 0.64],
  [1.76, 0.825, 0.684, 0.68],
  [1.855, 0.808, 0.607, 0.786],
]
export const topY = (x: number) => spline(STATIONS, x, 2)
export const topZ = (x: number) => spline(STATIONS, x, 3)
export const crown = (x: number, s: number) => V(x, topY(x), s * topZ(x))
const baseY = (x: number) => 0.229 - 0.013 * smooth(1.497, 1.635, x)
export function skin(x: number, y: number, s: number, extra = 0) {
  const w = spline(STATIONS, x),
    hi = topY(x)
  const shoulder = clamp((y - 0.48) / (hi - 0.48))
  const bottom = clamp((0.48 - y) / (0.48 - baseY(x)))
  const bulk = smooth(0.54, 1.05, Math.abs(x))
  const q = mix(2.65, 2.16, bulk)
  const curve = 1 - Math.sqrt(Math.max(0, 1 - shoulder ** q))
  const edge = Math.hypot(Math.abs(x) - AXLE, Math.max(0, y - 0.319)) - RADIUS
  const lip = 0.02 * (1 - smooth(0.005, 0.075, edge)) * (1 - smooth(0.008, 0.044, -edge))
  const drop = mix(0.02 * bottom ** 2.68, 0.055 * bottom, smooth(1.514, 1.635, x))
  const z =
    mix(
      mix(w, topZ(x), curve),
      mix(0.849, 0.808, (x - 1.635) / 0.22),
      smooth(1.635, 1.71, x) * (1 - smooth(0.48, 0.536, y)),
    ) -
    drop +
    lip
  const shift =
    0.015 * smooth(1.5, 1.635, x) * bottom - 0.029 * smooth(1.635, REAR, x) * clamp((0.607 - y) / 0.127)
  return V(x + shift, y, s * (z + extra))
}
const former = (x: number, t: number) => mix(0.285, topY(x), 1 - (1 - t) ** 1.72)
const doorEdge = (end: number, t: number) => {
  const h = 1 - (1 - t) ** 1.72
  if (end) return 0.297 + 0.262 * (1 - (1 - h) ** 1.77) - 0.006 * h
  return -0.651 - 0.008 * Math.sin(h * PI) + 0.239 * Math.pow(h, 13)
}
export const doorSurface = (u: number, v: number, s: number) => {
  const x = mix(doorEdge(0, v), doorEdge(1, v), u)
  return skin(x, former(x, v), s)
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
      return V(mix(p.x, j ? 0.269 : -0.41, v), p.y, s * 0.691)
    })
  }
  patch(g, 'Door top cap', seal, 28, 5, (u, v) => {
    const p = panel(u, 1)
    return V(p.x, p.y - 0.038 * v, s * (0.691 - 0.011 * v))
  })
  addHandle(g, f, s, skin(0.421, 0.744, s, 0.006))
  addMirror(g, f, s, skin(-0.414, 0.812, s, 0.003))
  createDoorTrim(g, f, s)
}

function rocker(body: T.Group, f: Finish, s: number) {
  // Flush rubber rub strip over the flared sill.
  const point = (t: number, v: number) => {
    const x = mix(-0.777, 0.777, t)
    const width = 0.762 + 0.047 * smooth(-0.5, -0.78, x) + 0.093 * smooth(0.442, 0.788, x)
    const y = mix(0.156, 0.281, v)
    return V(x, y, s * (width - 0.049 * (1 - v) ** 3 + 0.009 * Math.sin(v * PI)))
  }
  patch(body, 'Painted rocker', f.paint, 76, 12, point, s < 0)
  patch(body, 'Rocker bottom', f.dark, 50, 3, (u, v) => {
    const p = point(u, 0)
    p.z = mix(p.z, 0.546 * s, v)
    return p
  })
  patch(body, 'Sill cap', f.dark, 80, 4, (u, v) =>
    point(u, 1).lerp(skin(mix(-0.777, 0.777, u), 0.285, s), v),
  )
  patch(body, 'Rock guard', f.dark, 74, 9, (u, v) => {
    const p = point(u, 0.61 + 0.36 * v)
    p.z += s * (0.006 + 0.003 * Math.sin(PI * v))
    return p
  })
  sweep(body, 'Rock guard seam', f.seal, 0.004, (t) => point(t, 0.96), 54)
  for (const i of [0, 1])
    patch(body, 'Sill end cap', f.seal, 18, 2, (u, v) => {
      const p = point(i, u)
      p.z = mix(p.z, s * 0.595, v)
      return p
    })
  const plug = point(0.671, 0.39)
  add(body, 'Jack plug', new T.BoxGeometry(0.048, 0.044, 0.011), f.seal, plug.x, plug.y, plug.z)
  const shield = mat(0x14161b, 0.1, 0.58)
  shield.name = 'Stone guard'
  const shieldSurface = (t: number, u: number) => {
    const y = 0.28 + u * 0.311
    const x1 = AXLE - Math.sqrt(RADIUS ** 2 - Math.max(0, y - 0.319) ** 2) - 0.033
    const x0 = 0.446 + 0.291 * smooth(-0.064, 1.065, u) + 0.058 * u
    const x = mix(x0, x1, t)
    return skin(x, y, s, 0.0032)
  }
  patch(body, 'Rear stone guard', shield, 27, 42, shieldSurface, s < 0)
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
        const lo = x > 1.635 ? 0.48 : baseY(x)
        return skin(x, mix(lo, topY(x), 1 - (1 - v) ** 1.71), s)
      },
      s < 0,
    )
  }
  panel(FRONT, -AXLE - RADIUS)
  panel(-AXLE + RADIUS, -0.719)
  panel(0.685, AXLE - RADIUS)
  panel(AXLE + RADIUS, 1.635)
  patch(
    body,
    'Lamp shoulder',
    paint,
    28,
    32,
    (u, v) => {
      const x = mix(1.635, REAR, u)
      return skin(x, mix(0.48, topY(x), 1 - (1 - v) ** 1.69), s)
    },
    s < 0,
  )
  for (const axle of [-AXLE, AXLE]) {
    const arch = (u: number) =>
      skin(axle - RADIUS * Math.cos(PI * u), 0.319 + RADIUS * Math.sin(PI * u), s)
    patch(
      body,
      'Turbo flare',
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
      if (t < 0.08) return skin(axle - RADIUS, mix(baseY(axle - RADIUS), 0.319, t / 0.08), s)
      if (t > 0.92) return skin(axle + RADIUS, mix(0.319, baseY(axle + RADIUS), (t - 0.92) / 0.08), s)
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
    [AXLE + RADIUS, 1.635],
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
  add(body, 'Undertray', new T.BoxGeometry(3.88, 0.083, 1.108), seal, 0.094, 0.195)
  add(body, 'Cabin floor', new T.BoxGeometry(1.605, 0.07, 1.364), dark, 0.071, 0.216)
  add(body, 'Toe board', new T.BoxGeometry(0.105, 0.594, 1.324), seal, -0.637, 0.523)
  add(body, 'Rear bulkhead', new T.BoxGeometry(0.282, 0.562, 1.194), seal, 1.131, 0.518)
  for (const s of [-1, 1]) {
    arches(body, f, s)
    patch(body, 'Lower sill', paint, 68, 4, (u, v) => {
      const x = mix(-0.719, 0.685, u)
      return skin(x, mix(baseY(x), 0.285, v), s)
    })
    rocker(body, f, s)
    for (const end of [0, 1]) {
      const flank = end ? 0.685 : -0.719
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
    sweep(body, 'Sill scuff plate', dark, 0.012, (t) => V(mix(-0.586, 0.282, t), 0.269, s * 0.694))
    addRepeater(body, f, s, skin(-0.746, 0.71, s, 0.009))
    if (s > 0) {
      const power = (n: number) => Math.sign(n) * Math.abs(n) ** 0.53
      sweep(
        body,
        'Fuel filler door',
        dark,
        0.0025,
        (t) => {
          const x = -0.868 + 0.1 * power(Math.cos(t * 2 * PI)),
            y = topY(x) - 0.023 + 0.021 * power(Math.sin(t * 2 * PI))
          return skin(x, y, s, 0.001)
        },
        92,
      )
    }
  }
}
