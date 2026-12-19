import * as T from 'three'
import { V, add, mix, patch, sweep, spline, smooth, clamp, PI, bell, type Finish } from './geometry'
import { createDoorTrim } from './cabin'
import { addMirror, addSideDetails } from './trim'

// All dimensions in metres. The origin is halfway between axle centres.

export const AXLE = 1.26,
  FRONT = -1.68,
  REAR = 1.738,
  STEP = 0.253,
  RADIUS = 0.347
const HUB = 0.31
// Blister fenders. Stations hold x, outer belt width, height and shoulder half-width.
const STATIONS = [
  [FRONT, 0.858, 0.742, 0.704],
  [-1.54, 0.873, 0.78, 0.706],
  [-1.305, 0.88, 0.809, 0.714],
  [-1.135, 0.878, 0.821, 0.726],
  [-0.945, 0.861, 0.832, 0.742],
  [-0.764, 0.846, 0.839, 0.762],
  [-0.575, 0.834, 0.845, 0.777],
  [-0.358, 0.83, 0.851, 0.775],
  [0.012, 0.828, 0.863, 0.771],
  [0.36, 0.83, 0.879, 0.768],
  [0.667, 0.838, 0.891, 0.762],
  [0.821, 0.858, 0.901, 0.755],
  [1.059, 0.876, 0.917, 0.747],
  [AXLE, 0.882, 0.935, 0.744],
  [1.49, 0.877, 0.953, 0.743],
  [1.634, 0.87, 0.952, 0.745],
  [REAR, 0.865, 0.949, 0.746],
]
export const topY = (x: number) => spline(STATIONS, x, 2)
export const topZ = (x: number) => spline(STATIONS, x, 3)
export const crown = (x: number, s: number) => V(x, topY(x), s * topZ(x))
export const baseY = (x: number) =>
  0.146 + 0.016 * smooth(-1.48, FRONT, x) + 0.034 * smooth(1.49, REAR, x)
const NOSE = [
  [0.162, 0.779],
  [0.179, 0.831],
  [0.219, 0.851],
  [0.256, 0.847],
  [0.425, 0.842],
  [0.476, 0.858],
  [0.511, 0.859],
  [0.553, 0.85],
  [0.565, 0.831],
  [0.61, 0.824],
  [0.677, 0.817],
  [0.71, 0.785],
  [0.737, 0.741],
  [0.742, 0.704],
]
const TAIL = [
  [0.18, 0.764],
  [0.225, 0.824],
  [0.35, 0.863],
  [0.52, 0.865],
  [0.57, 0.855],
  [0.6, 0.854],
  [0.75, 0.864],
  [0.85, 0.84],
  [0.9, 0.808],
  [0.935, 0.778],
  [0.949, 0.746],
]
export function skin(x: number, y: number) {
  const w = spline(STATIONS, x)
  const h = topY(x)
  const dist = Math.hypot(Math.abs(x) - AXLE, Math.max(y - HUB, 0)) - RADIUS
  const arch = (1 - smooth(0.015, 0.093, dist)) * 0.0027
  const waist = smooth(-0.964, -0.813, x) * smooth(0.905, 0.744, x)
  const t = clamp((y - h + 0.149) / 0.149)
  const crown = (w - topZ(x)) * (1 - Math.sqrt(Math.max(0, 1 - t ** 2.04)))
  const crease = 0.0038 * bell(y, h - 0.115, 0.032) * smooth(-1.57, -1.26, x) * smooth(1.71, 1.41, x)
  const press = 0.0042 * bell(y, 0.548 + 0.004 * x, 0.012) * waist
  const low = (0.043 + 0.027 * waist) * smooth(0.51, 0.226, y)
  const lip =
    0.042 * bell(y, 0.209, 0.059) + 0.011 * bell(y, 0.232, 0.021) - 0.012 * smooth(0.169, 0.145, y)
  const z = w - crown + arch + crease + press - low + lip - 0.009 * bell(y, 0.309, 0.072) * waist
  const fn = spline(NOSE, y - (h - 0.742) * smooth(0.54, h, y)) + (topZ(x) - 0.704) * smooth(0.65, h, y)
  const tail = spline(TAIL, y - (h - 0.949) * smooth(0.64, h, y)) + (topZ(x) - 0.746) * smooth(0.8, h, y)

  const length = smooth(-1.334, FRONT, x)
  const lower = mix(z, fn, smooth(-1.326, FRONT, x))
  const edge = mix(z, fn, length)
  return mix(mix(lower, edge, smooth(0.554, 0.66, y)), tail, smooth(1.336, REAR, x))
}
export const point = (x: number, y: number, s: number, d = 0) => V(x, y, s * (skin(x, y) + d))
const DOOR = [
  [0, -0.547, 0.402],
  [0.016, -0.581, 0.452],
  [0.067, -0.603, 0.489],
  [0.19, -0.617, 0.516],
  [0.443, -0.632, 0.545],
  [0.684, -0.629, 0.548],
  [0.851, -0.614, 0.534],
  [1, -0.575, 0.495],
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
    'GC8 wide body',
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
    p.z = mix(p.z, 0.739 * s, v)
    return p
  })
  sweep(g, 'Door joint', f.seal, 0.0021, (t) => face(t, 0))

  addMirror(g, f, s)
  createDoorTrim(g, f, s, doorSurface)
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
        return point(x, mix(baseY(x), topY(x), v), s)
      },
      42,
    )
  }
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
  add(body, 'Floor pan', new T.BoxGeometry(1.73, 0.062, 1.432), f.dark, 0, 0.167)
  add(body, 'Toe board', new T.BoxGeometry(0.035, 0.497, 1.405), f.seal, -0.657, 0.42)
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
      return p.lerp(V(p.x, 0.211, 0.67 * s), v)
    })
    sweep(body, 'Scuff plate', f.dark, 0.011, (u) => V(mix(-0.45, 0.334, u), 0.235, 0.711 * s))

    for (const k of [1, -1]) {
      const y = k === 1 ? 0.568 : 0.559
      const end = k * (AXLE + Math.sqrt(RADIUS ** 2 - (y - HUB) ** 2))
      sweep(body, 'Bumper split', f.dark, 0.002, (t) =>
        point(mix(k === 1 ? REAR : FRONT, end, t), y, s, 0.0004),
      )
    }
    // Folded hem on the sill projects out to meet the two flares.
    sweep(body, 'Skirt reveal', f.dark, 0.0018, (t) => point(mix(a, b, t), STEP, s, 0.001), 98)
    sweep(body, 'Sill ridge', f.paint, 0.0035, (t) => point(mix(a, b, t), 0.226, s, 0.001), 89)
    addSideDetails(body, f, s)
  }
}
