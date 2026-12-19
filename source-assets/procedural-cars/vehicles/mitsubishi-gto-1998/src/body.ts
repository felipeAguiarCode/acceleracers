import * as T from 'three'
import { V, add, mix, patch, sweep, spline, smooth, clamp, PI, bell, type Finish } from './geometry'
import { createDoorTrim } from './cabin'
import { addHandle, addMirror, addRepeater, addAntenna, addFuelDoor } from './trim'

const AXLE = 1.235,
  RADIUS = 0.362,
  STEP = 0.305,
  FRONT = -1.83,
  REAR = 1.918,
  FLANK = 0.866
// x along the vehicle, half-width, shoulder height and shoulder half-width.
const STATIONS = [
  [-1.83, 0.872, 0.707, 0.712],
  [-1.72, 0.88, 0.742, 0.719],
  [-1.53, 0.9, 0.782, 0.734],
  [-1.235, 0.907, 0.816, 0.749],
  [-1.013, 0.901, 0.832, 0.76],
  [-0.798, 0.887, 0.844, 0.773],
  [-0.623, 0.88, 0.849, 0.781],
  [-0.351, 0.88, 0.851, 0.783],
  [-0.09, 0.881, 0.858, 0.783],
  [0.229, 0.886, 0.872, 0.78],
  [0.524, 0.894, 0.888, 0.777],
  [0.651, 0.896, 0.895, 0.775],
  [0.866, 0.9, 0.908, 0.763],
  [1.046, 0.905, 0.919, 0.742],
  [1.235, 0.908, 0.926, 0.723],
  [1.448, 0.905, 0.93, 0.712],
  [1.603, 0.902, 0.928, 0.71],
  [1.764, 0.894, 0.928, 0.71],
  [1.918, 0.881, 0.928, 0.71],
]
export const topY = (x: number) => spline(STATIONS, x, 2)
export const topZ = (x: number) => spline(STATIONS, x, 3)
export const crown = (x: number, s: number) => V(x, topY(x), s * topZ(x))
const baseY = (x: number) => 0.168 - 0.059 * smooth(-1.591, FRONT, x) - 0.005 * smooth(1.64, REAR, x)
const FACE = [
  [0.109, 0.828],
  [0.124, 0.852],
  [0.218, 0.87],
  [0.234, 0.865],
  [0.351, 0.872],
  [0.488, 0.871],
  [0.514, 0.866],
  [0.517, 0.861],
  [0.551, 0.864],
  [0.613, 0.849],
  [0.674, 0.806],
  [0.698, 0.765],
  [0.707, 0.712],
]
const TAIL = [
  [0.163, 0.793],
  [0.19, 0.821],
  [0.276, 0.852],
  [0.359, 0.869],
  [0.525, 0.881],
  [0.606, 0.877],
  [0.654, 0.869],
  [0.694, 0.858],
  [0.752, 0.844],
  [0.821, 0.822],
  [0.885, 0.784],
  [0.922, 0.734],
  [0.928, 0.71],
]
function section(table: number[][], y: number) {
  let k = 1
  while (k < table.length - 1 && table[k][0] < y) k++
  const [a, b] = table[k - 1],
    [c, d] = table[k]
  return mix(b, d, clamp((y - a) / (c - a)))
}
const axleHeight = (_x: number) => 0.326
const crease = (x: number) => 0.517 + (0.083 * (x - FRONT)) / (REAR - FRONT)
function channel(x: number, y: number) {
  const depth = smooth(-0.44, 0.587, x)
  const height = 0.346 + 0.153 * smooth(-0.435, 0.767, x)
  return (
    (0.042 * depth + 0.006 * smooth(-0.561, -0.3, x)) *
    smooth(0.768, 0.624, x) *
    smooth(0.292, 0.34, y) *
    (1 - smooth(height - 0.021, height + 0.028, y))
  )
}
export function skin(x: number, y: number) {
  const h = topY(x),
    w = spline(STATIONS, x)
  const mid = smooth(-1.019, -0.796, x) * smooth(1.06, 0.841, x)
  const edge = Math.hypot(Math.abs(x) - AXLE, Math.max(0, y - axleHeight(x))) - RADIUS
  const arch = 0.012 * (1 - smooth(0.007, 0.062, edge))
  const tuck = (0.027 + 0.021 * mid) * smooth(0.539, 0.209, y)
  const t = clamp((y - h + 0.236) / 0.236)
  const belt = crease(x)
  const z =
    w +
    arch -
    tuck -
    channel(x, y) -
    (w - topZ(x)) * (0.104 * t * t + 0.171 * t ** 3 + 0.347 * t ** 5 + 0.378 * t ** 11) -
    0.007 * bell(y, belt, 0.011) +
    0.0025 * bell(y, belt + 0.019, 0.009) -
    0.012 * mid * bell(y, 0.427, 0.122) +
    0.033 * mid * bell(y, 0.229, 0.071)
  const front = section(FACE, y - (h - 0.707) * smooth(0.51, h, y))
  const back = section(TAIL, y - (h - 0.928) * smooth(0.7, h, y))
  return mix(mix(z, front, smooth(-1.632, FRONT, x)), back, smooth(1.685, REAR, x))
}
const point = (x: number, y: number, s: number, d = 0) => V(x, y, s * (skin(x, y) + d))
const former = (x: number, t: number) => mix(STEP, topY(x), 1 - (1 - t) ** 1.67)
const DOOR = [
  [0, -0.565, 0.481],
  [0.024, -0.599, 0.528],
  [0.107, -0.619, 0.552],
  [0.307, -0.657, 0.605],
  [0.515, -0.679, 0.647],
  [0.699, -0.674, 0.678],
  [0.871, -0.656, 0.675],
  [1, -0.623, 0.651],
]
const doorEdge = (end: number, t: number) => spline(DOOR, 1 - (1 - t) ** 1.67, end + 1)
export const doorSurface = (u: number, v: number, s: number) => {
  const x = mix(doorEdge(0, v), doorEdge(1, v), u)
  return point(x, former(x, v), s)
}
// The two scoops are recessed into a single moulding ahead of the wheel.
function rearSurround(g: T.Group, f: Finish, s: number) {
  const panel = (u: number, v: number) => {
    const x = mix(doorEdge(1, v), FLANK, u)
    return point(x, former(x, v), s)
  }
  const opening = (u: number, v: number, offset = 0) => {
    const p = panel(u, v)
    const start = panel(0, v)
    const linear = mix(start.z, panel(0.88, v).z, u / 0.88)
    const blend = smooth(0.248, 0.199, v) * smooth(0.002, 0.075, v) * smooth(1, 0.62, u)
    p.z = mix(p.z, linear, blend) + offset * s
    return p
  }
  const cutouts = [
    [0.011, 0.103, 0.535, 0.237],
    [0.121, 0.223, 0.503, 0.241],
  ]
  for (const [a, b] of [
    [0, cutouts[0][0]],
    [cutouts[0][1], cutouts[1][0]],
    [cutouts[1][1], 1],
  ])
    patch(
      g,
      'Rear quarter',
      f.paint,
      40,
      Math.max(4, Math.ceil(84 * (b - a))),
      (u, v) => opening(u, mix(a, b, v)),
      s < 0,
    )
  for (const [i, [a, b, c, r]] of cutouts.entries()) {
    const foot = (v: number) => {
      const h = 2 * v - 1
      const radius = Math.max(0, 1 - Math.abs(h) ** 2.54) ** 0.441
      const tilt = (i === 0 ? -0.013 : -0.109) * h
      return [c + tilt - r * radius, c + tilt + r * radius]
    }
    const mouth = (u: number, v: number, d = 0) => {
      const [start, end] = foot(v)
      return opening(mix(start, end, u), mix(a, b, v), d)
    }
    for (const j of [0, 1]) {
      patch(
        g,
        'Duct panel',
        f.paint,
        16,
        44,
        (u, v) => {
          const t = j ? mix(foot(v)[j], 1, u) : mix(0, foot(v)[j], u)
          return opening(t, mix(a, b, v))
        },
        s < 0,
      )
      const rim = (v: number) => mouth(j, v)
      const contour = (v: number, d: number) => {
        const p = rim(v)
        const weight = Math.sin(PI * v) ** 0.55
        p.z -= s * 0.032 * d
        p.x -= 0.012 * d - 0.004 * weight * (j ? 1 : -1) * Math.sin(d * PI)
        return p
      }
      patch(g, 'Duct lip', f.paint, 42, 5, (u, v) => contour(u, 0.33 * v ** 1.75), s < 0)
      patch(g, 'Duct interior', f.dark, 42, 5, (u, v) => contour(u, mix(0.33, 1, v)), s < 0)
      sweep(g, 'Duct radius', f.paint, 0.0037, rim, 60)
    }
    const screen = (u: number, v: number) => {
      const p = mouth(u, v, -0.031)
      p.x -= 0.011
      return p
    }
    patch(g, 'Intake shadow', f.seal, 18, 48, screen, s < 0)
    for (let j = 1; j < 7; j++) {
      sweep(g, 'Inlet vanes', f.dark, 0.0022, (u) => screen(u, j / 7).add(V(0, 0, s * 0.003)), 16)
    }
  }
}

export function buildDoor(g: T.Group, f: Finish, s: number) {
  const { paint, seal } = f
  const panel = (u: number, v: number) => doorSurface(u, v, s)
  patch(g, 'Door skin', paint, 70, 82, panel, s < 0)
  for (const j of [0, 1]) {
    for (const fn of [(t: number) => panel(j, t), (t: number) => panel(t, j)]) {
      patch(g, 'Folded door edge', paint, 55, 4, (u, v) => {
        const p = fn(u)
        return p.lerp(V(p.x, p.y, s * 0.756), v)
      })
      sweep(g, 'Door gap', seal, 0.0033, fn, 68)
    }
    patch(g, 'Interior return', seal, 46, 5, (u, v) => {
      const p = panel(j, u)
      return V(mix(p.x, j ? 0.47 : -0.482, v), p.y, s * 0.754)
    })
  }
  patch(g, 'Door top cap', seal, 28, 5, (u, v) => {
    const p = panel(u, 1)
    return V(p.x, p.y - 0.038 * v, s * (0.754 - 0.009 * v))
  })

  sweep(g, 'Door moulding', f.dark, 0.00165, (t) => {
    const x = mix(-0.678, 0.644, t)
    return point(x, crease(x), s, 0.0006)
  })
  addHandle(g, f, s, point(0.558, 0.741, s, 0.003))
  addMirror(g, f, s, V(-0.495, 0.841, 0.81 * s))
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
  panel(-AXLE + RADIUS, -0.779)
  panel(FLANK, AXLE - RADIUS)
  panel(AXLE + RADIUS, REAR)
  for (const axle of [-AXLE, AXLE]) {
    const arch = (u: number) =>
      point(axle - RADIUS * Math.cos(PI * u), axleHeight(axle) + RADIUS * Math.sin(PI * u), s)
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
      if (t < 0.08) return point(axle - RADIUS, mix(baseY(axle - RADIUS), axleHeight(axle), t / 0.08), s)
      if (t > 0.92)
        return point(axle + RADIUS, mix(axleHeight(axle), baseY(axle + RADIUS), (t - 0.92) / 0.08), s)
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
  add(body, 'Undertray', new T.BoxGeometry(3.817, 0.045, 1.204), seal, 0.021, 0.157)
  add(body, 'Cabin floor', new T.BoxGeometry(1.647, 0.043, 1.429), dark, 0.15, 0.157)
  add(body, 'Toe board', new T.BoxGeometry(0.105, 0.53, 1.324), seal, -0.593, 0.454)
  add(body, 'Rear bulkhead', new T.BoxGeometry(0.209, 0.413, 1.194), seal, 1.181, 0.418)
  for (const s of [-1, 1]) {
    arches(body, f, s)
    patch(body, 'Lower sill', paint, 68, 25, (u, v) => {
      const x = mix(-0.779, FLANK, u)
      return point(x, mix(baseY(x), STEP, v), s)
    })
    for (const end of [0, 1]) {
      const flank = end ? FLANK : -0.779
      if (end) rearSurround(body, f, s)
      else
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
          V(p.x + (end ? 0.015 : -0.015), p.y - 0.016 * smooth(0.757, 0.854, p.y), 0.633 * s),
          v,
        )
      })
      patch(body, 'Jamb recess', dark, 70, 2, (u, v) => {
        const p = jamb(u)
        return V(
          mix(p.x + (end ? 0.015 : -0.015), flank, v),
          p.y - 0.043 * v * smooth(0.715, 0.855, p.y),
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
      return p.lerp(V(p.x, 0.175, 0.63 * s), v)
    })
    sweep(body, 'Sill scuff plate', dark, 0.012, (t) => V(mix(-0.535, 0.527, t), 0.246, s * 0.698))

    for (const [a, b] of [
      [FRONT, -AXLE - RADIUS + 0.05],
      [AXLE + RADIUS - 0.089, REAR],
    ]) {
      const edge =
        a < 0
          ? Math.sqrt(RADIUS ** 2 - (crease(-1.54) - 0.326) ** 2)
          : Math.sqrt(RADIUS ** 2 - (crease(1.5) - 0.326) ** 2)
      const start = a < 0 ? a : AXLE + edge + 0.004,
        end = a < 0 ? -AXLE - edge - 0.003 : b
      sweep(body, 'Bumper seam', dark, 0.0022, (t) => {
        const x = mix(start, end, t)
        return point(x, crease(x), s, 0.001)
      })
    }
    for (const end of [0, 1]) {
      const leftLimit = end
        ? 0.64
        : -AXLE + Math.sqrt(RADIUS ** 2 - (crease(-0.95) - 0.326) ** 2) + 0.003
      const rightLimit = end
        ? AXLE - Math.sqrt(RADIUS ** 2 - (crease(0.95) - 0.326) ** 2) - 0.003
        : -0.68
      sweep(body, 'Side moulding gap', dark, 0.0021, (t) => {
        const x = mix(leftLimit, rightLimit, t)
        return point(x, crease(x), s, 0.001)
      })
    }
    const skirt = (u: number, v: number) => {
      const x = mix(-AXLE + RADIUS, AXLE - RADIUS, u)
      const y = mix(0.15 + 0.013 * Math.sin(u * PI), 0.254, v)
      const z = skin(x, Math.max(0.168, y)) + 0.0007 - 0.047 * (1 - v) ** 3
      return V(x, y, z * s)
    }
    patch(body, 'Flared side sill', paint, 73, 12, skirt, s < 0)
    patch(body, 'Sill underside', seal, 72, 2, (u, v) => {
      const p = skirt(u, 0)
      p.z = mix(p.z, 0.521 * s, v)
      return p
    })
    // Small mud guards directly behind the wheels.
    for (const x of [AXLE, -AXLE]) {
      patch(body, 'Stone guard', dark, 19, 15, (u, v) => {
        const a = x + RADIUS + 0.012 + 0.022 * v
        const y = mix(0.12 + 0.017 * (1 - u) ** 3, 0.322, v)
        return V(a, y, mix(0.648, skin(a, Math.max(0.18, y)) - 0.008, u) * s)
      })
    }
    addRepeater(body, f, s, point(-0.792, 0.635, s, 0.004))
    if (s === -1) addFuelDoor(body, f, s, point(1.741, 0.736, s, 0.004))
    if (s === 1) addAntenna(body, f, s, point(1.681, 0.903, s, 0.004))
  }
}
