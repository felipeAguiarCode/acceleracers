import * as T from 'three'
import { V, add, mix, patch, sweep, spline, smooth, clamp, PI, bell, type Finish } from './geometry'
import { createDoorTrim } from './cabin'
import { addMirror, addSideDetails } from './trim'

// All dimensions in metres. The origin is halfway between axle centres.
export const AXLE = 1.2125,
  FRONT = -1.669,
  REAR = 1.819,
  STEP = 0.223,
  RADIUS = 0.346
const HUB = 0.315
// Longitudinal stations at the bumper, axles, door, quarters and liftgate.
// Each entry gives x, maximum half-width, shoulder height and its half-width.
const STATIONS = [
  [FRONT, 0.834, 0.6023, 0.701],
  [-1.55, 0.856, 0.664, 0.694],
  [-1.37, 0.867, 0.724, 0.682],
  [-AXLE, 0.87, 0.749, 0.672],
  [-1.03, 0.866, 0.761, 0.672],
  [-0.867, 0.857, 0.769, 0.683],
  [-0.667, 0.848, 0.774, 0.713],
  [-0.484, 0.843, 0.774, 0.752],
  [-0.24, 0.837, 0.775, 0.756],
  [0.025, 0.836, 0.785, 0.754],
  [0.304, 0.84, 0.801, 0.751],
  [0.54, 0.853, 0.825, 0.742],
  [0.727, 0.862, 0.844, 0.72],
  [0.941, 0.867, 0.862, 0.683],
  [AXLE, 0.871, 0.875, 0.661],
  [1.464, 0.866, 0.88, 0.662],
  [1.651, 0.856, 0.88, 0.675],
  [REAR, 0.844, 0.875, 0.677],
]
export const topY = (x: number) => spline(STATIONS, x, 2)
export const topZ = (x: number) => spline(STATIONS, x, 3)
export const crown = (x: number, s: number) => V(x, topY(x), s * topZ(x))
export const baseY = (x: number) =>
  0.15 - 0.035 * smooth(-1.491, FRONT, x) + 0.029 * smooth(0.59, 0.87, x) + 0.066 * smooth(1.55, REAR, x)
const TAIL = [
  [0.245, 0.701],
  [0.27, 0.759],
  [0.307, 0.801],
  [0.381, 0.83],
  [0.456, 0.84],
  [0.532, 0.844],
  [0.619, 0.841],
  [0.711, 0.834],
  [0.767, 0.823],
  [0.81, 0.802],
  [0.845, 0.769],
  [0.865, 0.732],
  [0.875, 0.677],
]
const NOSE = [
  [0.115, 0.79],
  [0.133, 0.82],
  [0.153, 0.824],
  [0.16, 0.82],
  [0.176, 0.808],
  [0.212, 0.804],
  [0.268, 0.811],
  [0.34, 0.826],
  [0.4, 0.833],
  [0.477, 0.834],
  [0.512, 0.83],
  [0.561, 0.809],
  [0.59, 0.775],
  [0.608, 0.739],
  [0.613, 0.709],
]

// The outlet behind each front wheel blends continuously into a shallow door scoop.
export function vent(x: number, y: number) {
  const v = (y - 0.356) / 0.104
  const u = (x + 0.703 + 0.049 * v) / 0.089
  const dist = (Math.abs(u) ** 3.2 + Math.abs(v) ** 3.2) ** (1 / 3.2)
  const skirt = Math.min(1, Math.max(0, (0.45 - x) / 1.08))
  const c = clamp((y - (0.36 + 0.035 * (x + 0.65))) / 0.112, -1, 1)
  const dish = smooth(-0.81, -0.59, x) * skirt * (1 - c * c) ** 1.6
  const depth = (0.047 - 0.016 * clamp(u, -1, 1)) * (1 - smooth(0.61, 1.032, dist))
  return 0.004 * bell(dist, 1.06, 0.143) - depth - 0.025 * dish
}
export function skin(x: number, y: number) {
  const w = spline(STATIONS, x),
    h = topY(x)
  const radius = Math.hypot(Math.abs(x) - AXLE, Math.max(0, y - HUB))
  const edge = radius - RADIUS
  const lip = 0.008 * (1 - smooth(0.007, 0.074, edge))
  const sweepY = 0.491 + 0.049 * smooth(-1.54, 1.32, x)
  const t = clamp((y - sweepY) / (h - sweepY))
  const shoulder = (w - topZ(x)) * (1 - Math.sqrt(Math.max(0, 1 - t ** 2.26)))
  const waist = smooth(-1.07, -0.74, x) * smooth(1.1, 0.76, x)
  const thrust = 0.004 * bell(y, h - 0.143, 0.047) * waist
  const lower = 0.042 * smooth(0.485, 0.127, y) + 0.037 * smooth(0.233, 0.147, y)
  const rocker = 0.012 * bell(y, 0.193, 0.036) * waist
  const z = w + lip * (1 - t ** 4) - shoulder - lower + thrust + rocker + vent(x, y)
  const ty = clamp((y - 0.477) / (h - 0.477))
  const front =
    y < 0.477
      ? spline(NOSE, y) + 0.8 * (w - 0.834)
      : topZ(x) + (w - topZ(x)) * Math.sqrt(Math.max(0, 1 - ty * ty))
  const rear = spline(TAIL, y - (h - 0.875) * smooth(0.582, h, y))
  return mix(mix(z, front, smooth(-1.481, FRONT, x)), rear, smooth(1.482, REAR, x))
}
export const point = (x: number, y: number, s: number, d = 0) => V(x, y, s * (skin(x, y) + d))
const DOOR = [
  [0, -0.501, 0.179],
  [0.028, -0.526, 0.336],
  [0.099, -0.541, 0.492],
  [0.254, -0.55, 0.626],
  [0.51, -0.555, 0.724],
  [0.801, -0.543, 0.76],
  [0.93, -0.514, 0.754],
  [1, -0.484, 0.727],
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
  patch(g, 'FD body shell', f.paint, n, rows, (u, v) => fn(u, roundTop(v)), s < 0)
}
export function buildDoor(g: T.Group, f: Finish, s: number) {
  const face = (u: number, v: number) => doorSurface(u, v, s)
  panel(g, f, s, face, 88, 62)
  for (const j of [0, 1]) {
    const seam = (v: number) => face(j, v)
    sweep(g, 'Door shutline', f.seal, 0.0021, seam, 119)
    patch(g, 'Door return', f.paint, 67, 4, (u, v) => {
      const p = seam(u)
      p.z = mix(p.z, s * 0.742, v)
      p.x += (j ? -0.017 : 0.017) * v
      return p
    })
  }
  patch(g, 'Door cap', f.dark, 51, 8, (u, v) => {
    const p = face(u, 1)
    return p.lerp(V(p.x, p.y - 0.028, s * 0.736), v)
  })
  patch(g, 'Door flange', f.lower, 52, 4, (u, v) => {
    const p = face(u, 0)
    p.z = mix(p.z, 0.743 * s, v)
    return p
  })
  sweep(g, 'Door joint', f.seal, 0.0021, (t) => face(t, 0))

  addMirror(g, f, s)
  createDoorTrim(g, f, s)
}
function fenders(g: T.Group, f: Finish, s: number) {
  const front = -AXLE - RADIUS,
    rear = AXLE + RADIUS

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
        return point(x, mix(a === FRONT ? 0.16 : baseY(x), topY(x), v), s)
      },
      42,
    )
  }
  patch(
    g,
    'Front air dam return',
    f.lower,
    26,
    13,
    (u, v) => {
      const x = mix(FRONT, front, u)
      return point(x, mix(baseY(x), 0.16, v), s)
    },
    s < 0,
  )
  for (const axle of [-AXLE, AXLE]) {
    const arch = (u: number) =>
      point(axle - RADIUS * Math.cos(PI * u), HUB + RADIUS * Math.sin(PI * u), s)
    const outline = (u: number, v: number) => {
      const p = arch(u)
      return point(p.x, mix(p.y, topY(p.x), v), s)
    }
    panel(g, f, s, outline, 114, 34)
    const seam = (t: number) => {
      if (t < 0.09) return point(axle - RADIUS, mix(baseY(axle - RADIUS), HUB, t / 0.09), s)
      if (t > 0.91) return point(axle + RADIUS, mix(HUB, baseY(axle + RADIUS), (t - 0.91) / 0.09), s)
      return arch((t - 0.09) / 0.82)
    }
    sweep(g, 'Rolled lip', f.paint, 0.0028, seam, 152)
    patch(g, 'Inner flange', f.paint, 152, 3, (u, v) => seam(u).add(V(0, 0, -s * 0.008 * v)))
    patch(g, 'Wheelhouse', f.seal, 149, 3, (u, v) => {
      const p = seam(u)
      p.z = mix(p.z - 0.0069 * s, 0.556 * s, v)
      return p
    })
    patch(g, 'Wheel tub', f.seal, 112, 8, (u, v) => {
      const p = arch(u)
      return V(p.x, mix(0.16, p.y, v), 0.556 * s)
    })
  }
  for (const [x, y] of [
    [FRONT, front],
    [-AXLE + RADIUS, AXLE - RADIUS],
    [rear, REAR],
  ]) {
    patch(g, 'Rocker underside', f.lower, 45, 5, (u, v) => {
      const a = mix(x, y, u)
      const p = point(a, baseY(a), s)
      p.z = mix(p.z, 0.543 * s, v)
      p.y -= 0.009 * Math.sin(PI * v)
      return p
    })
  }
}

export function createBody(body: T.Group, f: Finish) {
  const a = -AXLE + RADIUS,
    b = AXLE - RADIUS
  add(body, 'Underbody', new T.BoxGeometry(3.56, 0.046, 1.1), f.seal, -0.016, 0.167)
  add(body, 'Floor pan', new T.BoxGeometry(1.73, 0.062, 1.432), f.dark, 0, 0.164)
  add(body, 'Toe board', new T.BoxGeometry(0.035, 0.497, 1.405), f.seal, -0.562, 0.42)
  add(body, 'Rear bulkhead', new T.BoxGeometry(0.204, 0.46, 1.11), f.seal, 1.386, 0.447)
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
        p.z = mix(p.z, 0.657 * s, v)
        p.x += (i ? 0.017 : -0.017) * v
        p.y -= 0.037 * v * u ** 6
        return p
      })
      patch(body, 'Jamb return', f.dark, 53, 4, (u, v) => {
        const p = jamb(u)
        return V(mix(p.x + (i ? 0.017 : -0.017), flank, v), p.y - 0.037 * u ** 6, 0.659 * s)
      })
      sweep(body, 'Jamb seal', f.seal, 0.009, (u) => jamb(u).setZ(0.703 * s))
    }
    patch(body, 'Threshold', f.lower, 66, 6, (u, v) => {
      const p = doorSurface(u, 0, s)
      return p.lerp(V(p.x, 0.183, 0.67 * s), v)
    })
    sweep(body, 'Scuff plate', f.dark, 0.011, (u) => V(mix(-0.45, 0.135, u), 0.209, 0.711 * s))

    const end = -AXLE - Math.sqrt(RADIUS ** 2 - (0.462 - HUB) ** 2)
    sweep(body, 'Bumper split', f.dark, 0.0019, (u) =>
      point(mix(FRONT, end, u), mix(0.477, 0.462, u), s),
    )
    sweep(body, 'Front bumper seam', f.dark, 0.00185, (u) => point(FRONT, mix(0.115, 0.477, u), s))
    addSideDetails(body, f, s)
  }
}
