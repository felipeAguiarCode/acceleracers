import * as T from 'three'
import { V, add, mix, patch, sweep, spline, smooth, clamp, PI, bell, type Finish } from './geometry'
import { createDoorTrim } from './cabin'
import { addMirror, addSideDetails, addDoorScoop, sideScript } from './trim'

// All dimensions in metres. The origin is halfway between axle centres.

export const AXLE = 1.4605,
  FRONT = -2.405,
  REAR = 2.67,
  STEP = 0.314

// x, belt half-width, upper edge and distance from the longitudinal centre line.
const STATIONS = [
  [FRONT, 0.946, 0.817, 0.816],
  [-2.143, 0.953, 0.856, 0.821],
  [-1.88, 0.957, 0.881, 0.829],
  [-AXLE, 0.965, 0.917, 0.84],
  [-1.112, 0.964, 0.921, 0.846],
  [-0.781, 0.942, 0.924, 0.856],
  [-0.606, 0.936, 0.943, 0.858],
  [-0.25, 0.921, 0.926, 0.859],
  [0.123, 0.921, 0.912, 0.859],
  [0.531, 0.937, 0.927, 0.856],
  [0.872, 0.959, 0.956, 0.842],
  [1.125, 0.969, 0.981, 0.83],
  [1.471, 0.971, 0.993, 0.82],
  [1.732, 0.968, 0.974, 0.82],
  [1.98, 0.96, 0.94, 0.82],
  [2.204, 0.956, 0.931234, 0.82],
  [2.463, 0.952, 0.9211, 0.82],
  [REAR, 0.95, 0.913, 0.82],
]
export const topY = (x: number) =>
  x >= 1.98 ? mix(0.94, 0.913, (x - 1.98) / 0.69) : spline(STATIONS, x, 2)
export const topZ = (x: number) => spline(STATIONS, x, 3)
export const crown = (x: number, s: number) => V(x, topY(x), s * topZ(x))
const BASE = [
  [FRONT, 0.342],
  [-1.884, 0.315],
  [-1.08, 0.248],
  [-0.745, 0.237],
  [0.51, 0.238],
  [1.072, 0.247],
  [1.913, 0.306],
  [2.373, 0.356],
  [REAR, 0.401],
]
const baseY = (x: number) => spline(BASE, x)
const NOSE = [
  [0.342, 0.803],
  [0.364, 0.84],
  [0.448, 0.906],
  [0.543, 0.934],
  [0.641, 0.946],
  [0.736, 0.937],
  [0.788, 0.91],
  [0.809, 0.868],
  [0.817, 0.816],
]
const TAIL = [
  [0.401, 0.805],
  [0.424, 0.831],
  [0.578, 0.933],
  [0.627, 0.95],
  [0.741, 0.951],
  [0.828, 0.937],
  [0.883, 0.917],
  [0.905, 0.895],
  [0.913, 0.82],
]
// The two pressed openings have distinctly different heights. The top of the rear tyre is concealed.
const FRONT_ARCH = [
  [-0.425, 0],
  [-0.422, 0.153],
  [-0.401, 0.39],
  [-0.362, 0.628],
  [-0.308, 0.78],
  [-0.229, 0.923],
  [-0.146, 0.979],
  [-0.045, 0.999],
  [0.096, 0.984],
  [0.193, 0.934],
  [0.286, 0.737],
  [0.366, 0.394],
  [0.425, 0],
]
const REAR_ARCH = [
  [-0.425, 0],
  [-0.405, 0.272],
  [-0.368, 0.62],
  [-0.317, 0.833],
  [-0.239, 0.963],
  [-0.114, 0.999],
  [0.048, 1],
  [0.198, 0.979],
  [0.278, 0.882],
  [0.346, 0.634],
  [0.425, 0],
]
const ARCH = 0.425
const edgeY = (x: number, axle: number) =>
  mix(baseY(x), axle < 0 ? 0.725 : 0.65, clamp(spline(axle < 0 ? FRONT_ARCH : REAR_ARCH, x - axle)))
export function skin(x: number, y: number, pressed = true) {
  const w = spline(STATIONS, x),
    h = topY(x),
    axis = x < 0 ? -AXLE : AXLE
  const ledge = clamp(1 - (h - y) / 0.123)
  const round = (w - topZ(x)) * (1 - Math.sqrt(Math.max(0, 1 - Math.pow(ledge, 2.68))))
  const press = 0.0038 * bell(y, h - 0.091, 0.014) - 0.006 * bell(y, h - 0.314, 0.11)
  const flank = 0.062 * smooth(0.667, 0.22, y) + 0.054 * smooth(0.354, 0.222, y)
  const lower = 0.006 * bell(y, 0.313, 0.024)
  // Two converging scallops pressed into the hardtop doors.
  const t = smooth(-0.654, 0.46, x)
  const scallop = (cy: number, half: number) => bell(y, cy, half)
  const recess =
    (pressed ? 0.016 : 0) *
    smooth(-0.795, -0.606, x) *
    smooth(0.51, -0.658, x) *
    (scallop(0.68 + 0.032 * t, 0.045 - 0.021 * t) + scallop(0.555 - 0.052 * t, 0.042 - 0.021 * t))
  const flair = 0.0038 * bell(Math.abs(x), 1.47, 0.409)
  const core = w - round + press - flank + lower - recess + flair
  const nose =
    spline(NOSE, y - (h - 0.817) * smooth(0.51, h, y)) + (topZ(x) - 0.816) * smooth(0.7, h, y)
  const tail =
    spline(TAIL, y - (h - 0.913) * smooth(0.57, h, y)) + (topZ(x) - 0.82) * smooth(0.795, h, y)
  const nearArch = 1 - smooth(ARCH, ARCH + 0.009, Math.abs(x - axis))
  const roll = 0.0043 * nearArch * (1 - smooth(0.007, 0.032, y - edgeY(x, axis)))
  return mix(mix(core, nose, smooth(-1.779, FRONT, x)), tail, smooth(2.25, REAR, x)) + roll
}
export const point = (x: number, y: number, s: number, d = 0) => V(x, y, s * (skin(x, y) + d))
const DOOR = [
  [0, -0.74, 0.517],
  [0.02, -0.749, 0.531],
  [0.14, -0.784, 0.542],
  [0.426, -0.823, 0.553],
  [0.679, -0.82, 0.551],
  [0.913, -0.786, 0.536],
  [0.977, -0.749, 0.531],
  [1, -0.723, 0.531],
]
const edgeX = (end: number, t: number) => spline(DOOR, t, end + 1)
export const doorSurface = (u: number, t: number, s: number) => {
  const x = mix(edgeX(0, t), edgeX(1, t), u)
  return point(x, mix(STEP, topY(x), t), s)
}
type Face = (u: number, v: number) => T.Vector3
// Cluster the rows around the rolled upper edge for continuous specular reflections.
const roundTop = (t: number) => 1 - (1 - t) ** 1.92
function panel(g: T.Group, f: Finish, s: number, fn: Face, n: number, rows = 48) {
  const shell = patch(
    g,
    'B-body sheet metal',
    f.paint,
    n,
    Math.max(82, rows),
    (u, v) => fn(u, roundTop(v)),
    s < 0,
  )
  // All patches share a tangent field, including the cut-outs for the wheels.
  const { position, normal } = shell.geometry.attributes
  const delta = 0.00035
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      y = position.getY(i)
    const x1 = Math.max(x - delta, FRONT),
      x2 = Math.min(x + delta, REAR)
    const h = topY(x),
      d = Math.min(h - y, 0.91)
    const y1 = y - delta,
      y2 = Math.min(y + delta, h)
    const dx = (skin(x2, topY(x2) - d) - skin(x1, topY(x1) - d)) / (x2 - x1)
    const dy = (skin(x, y2) - skin(x, y1)) / (y2 - y1)
    const slope = (topY(x2) - topY(x1)) / (x2 - x1)
    const n = V(-dx + slope * dy, -dy, s).normalize()
    normal.setXYZ(i, n.x, n.y, n.z)
  }
}
export function buildDoor(g: T.Group, f: Finish, s: number) {
  const face = (u: number, v: number) => doorSurface(u, v, s)
  panel(g, f, s, face, 104, 140)
  for (const j of [0, 1]) {
    const seam = (v: number) => face(j, v)
    sweep(g, 'Door shutline', f.seal, 0.0021, seam, 119)
    patch(g, 'Door return', f.paint, 67, 4, (u, v) => {
      const p = seam(u)
      p.z = mix(p.z, s * 0.839, v)
      p.x += (j ? -0.017 : 0.017) * v
      return p
    })
  }
  patch(g, 'Door cap', f.dark, 51, 8, (u, v) => {
    const p = face(u, 1)
    return p.lerp(V(p.x, p.y - 0.028, s * 0.833), v)
  })
  patch(g, 'Door flange', f.paint, 52, 4, (u, v) => {
    const p = face(u, 0)
    p.z = mix(p.z, 0.835 * s, v)
    return p
  })
  sweep(g, 'Door joint', f.seal, 0.0021, (t) => face(t, 0))

  if (s > 0) addMirror(g, f, s)
  addDoorScoop(g, f, s, sideScript())
  createDoorTrim(g, f, s, doorSurface)
}
function fenders(g: T.Group, f: Finish, s: number) {
  const front = -AXLE - ARCH,
    rear = AXLE + ARCH

  for (const [a, b] of [
    [FRONT, front],
    [rear, REAR],
  ]) {
    panel(
      g,
      f,
      s,
      (u, v) => {
        const x = mix(a, b, u)
        return point(x, mix(baseY(x), topY(x), v), s)
      },
      42,
    )
  }
  for (const axle of [-AXLE, AXLE]) {
    const arch = (u: number) => {
      const x = axle - ARCH * Math.cos(PI * u)
      return point(x, edgeY(x, axle), s)
    }
    panel(
      g,
      f,
      s,
      (u, v) => {
        const p = arch(u)
        return point(p.x, mix(p.y, topY(p.x), v), s)
      },
      159,
      40,
    )
    const seam = arch
    sweep(g, 'Rolled lip', f.paint, 0.0028, seam, 152)
    patch(g, 'Inner flange', f.paint, 152, 3, (u, v) => seam(u).add(V(0, 0, -s * 0.008 * v)))
    patch(g, 'Wheelhouse', f.seal, 149, 3, (u, v) => {
      const p = seam(u)
      p.z = mix(p.z - 0.0069 * s, (axle < 0 ? 0.597 : 0.582) * s, v)
      return p
    })
    patch(g, 'Wheel tub', f.seal, 112, 8, (u, v) => {
      const p = arch(u)
      return V(p.x, mix(0.2, p.y, v), (axle < 0 ? 0.597 : 0.582) * s)
    })
  }
  for (const [x, y] of [
    [FRONT, front],
    [-AXLE + ARCH, AXLE - ARCH],
    [rear, REAR],
  ]) {
    patch(g, 'Rocker underside', f.dark, 45, 5, (u, v) => {
      const a = mix(x, y, u)
      const p = point(a, baseY(a), s)
      p.z = mix(p.z, 0.555 * s, v)
      p.y -= 0.009 * Math.sin(PI * v)
      return p
    })
  }
}

export function createBody(body: T.Group, f: Finish) {
  const a = -AXLE + ARCH,
    b = AXLE - ARCH
  add(body, 'Forward crossmember', new T.BoxGeometry(0.6, 0.052, 1.29), f.dark, -2.159, 0.319)
  add(body, 'Underbody', new T.BoxGeometry(3.833, 0.03, 1.19), f.seal, 0, 0.221)
  add(body, 'Floor pan', new T.BoxGeometry(2.036, 0.027, 1.617), f.dark, 0, 0.207)
  add(body, 'Toe board', new T.BoxGeometry(0.045, 0.573, 1.55), f.seal, -0.751, 0.512)
  add(body, 'Rear bulkhead', new T.BoxGeometry(0.232, 0.65, 1.25), f.seal, 1.354, 0.558)
  for (const s of [1, -1]) {
    fenders(body, f, s)
    patch(
      body,
      'Sill',
      f.paint,
      66,
      19,
      (u, v) => {
        const x = mix(a, b, u)
        return point(x, mix(baseY(x), STEP, v), s)
      },
      s < 0,
    )
    for (const i of [0, 1]) {
      const flank = i ? b : a
      panel(
        body,
        f,
        s,
        (u, v) => {
          const x = i ? mix(edgeX(i, v), flank, u) : mix(flank, edgeX(i, v), u)
          return point(x, mix(STEP, topY(x), v), s)
        },
        i ? 52 : 76,
        i ? 56 : 135,
      )
      const jamb = (v: number) => doorSurface(i, v, s)
      patch(body, 'Door jamb', f.paint, 68, 6, (u, v) => {
        const p = jamb(u)
        p.z = mix(p.z, 0.773 * s, v)
        p.x += (i ? 0.017 : -0.017) * v
        p.y -= 0.037 * v * u ** 6
        return p
      })
      patch(body, 'Jamb return', f.dark, 53, 4, (u, v) => {
        const p = jamb(u)
        return V(mix(p.x + (i ? 0.017 : -0.017), flank, v), p.y - 0.037 * u ** 6, 0.774 * s)
      })
      sweep(body, 'Jamb seal', f.seal, 0.009, (u) => jamb(u).setZ(0.795 * s))
    }
    patch(body, 'Threshold', f.paint, 66, 6, (u, v) => {
      const p = doorSurface(u, 0, s)
      return p.lerp(V(p.x, 0.274, 0.786 * s), v)
    })
    sweep(body, 'Scuff plate', f.chrome, 0.011, (u) => V(mix(-0.45, 0.334, u), 0.296, 0.833 * s))

    sweep(
      body,
      'Nose seal',
      f.seal,
      0.0035,
      (t) => point(FRONT, mix(0.342, 0.817, roundTop(t)), s, 0.0006),
      75,
    )
    sweep(body, 'Valance seam', f.dark, 0.00195, (t) =>
      point(mix(FRONT, -AXLE - ARCH, t), 0.477 - 0.04 * smooth(0, 0.45, t), s, 0.0005),
    )
    addSideDetails(body, f, s)
  }
}
