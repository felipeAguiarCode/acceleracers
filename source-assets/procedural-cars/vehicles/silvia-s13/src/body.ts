import * as T from 'three'
import { V, add, mix, patch, sweep, spline, smooth, clamp, PI, bell, type Finish } from './geometry'
import { createDoorTrim } from './cabin'
import { addHandle, addMirror, addBadge, addFuelDoor } from './trim'

// All dimensions in metres. The origin is halfway between axle centres.
export const AXLE = 1.2375,
  FRONT = -1.796,
  REAR = 1.879,
  STEP = 0.242,
  RADIUS = 0.343
const HUB = 0.309
// Longitudinal profile: x, half-width at the crease, shoulder height, shoulder half-width.
const STATIONS = [
  [FRONT, 0.821, 0.691, 0.703],
  [-1.664, 0.825, 0.721, 0.706],
  [-1.51, 0.829, 0.748, 0.712],
  [-AXLE, 0.833, 0.785, 0.719],
  [-1.006, 0.828, 0.813, 0.722],
  [-0.826, 0.823, 0.826, 0.724],
  [-0.694, 0.822, 0.834, 0.726],
  [-0.273, 0.822, 0.849, 0.727],
  [0.17, 0.822, 0.864, 0.727],
  [0.571, 0.823, 0.879, 0.726],
  [0.891, 0.829, 0.892, 0.723],
  [1.2375, 0.835, 0.907, 0.715],
  [1.49, 0.83, 0.917, 0.708],
  [1.68, 0.826, 0.923, 0.705],
  [REAR, 0.82, 0.924, 0.702],
]
export const topY = (x: number) => spline(STATIONS, x, 2)
export const topZ = (x: number) => spline(STATIONS, x, 3)
export const crown = (x: number, s: number) => V(x, topY(x), s * topZ(x))
export const baseY = (x: number) =>
  0.157 + 0.012 * smooth(-1.579, FRONT, x) + 0.044 * smooth(1.59, REAR, x)
export const band = (x: number) => 0.378 + (0.034 * (x - FRONT)) / (REAR - FRONT)
const crease = (x: number) => 0.655 + (0.116 * (x - FRONT)) / (REAR - FRONT)
const TAIL = [
  [0.201, 0.764],
  [0.237, 0.782],
  [0.32, 0.809],
  [0.404, 0.82],
  [0.42, 0.82],
  [0.54, 0.819],
  [0.566, 0.811],
  [0.575, 0.8],
  [0.632, 0.798],
  [0.762, 0.799],
  [0.83, 0.784],
  [0.887, 0.758],
  [0.914, 0.729],
  [0.924, 0.702],
]
const NOSE = [
  [0.169, 0.791],
  [0.187, 0.805],
  [0.235, 0.812],
  [0.33, 0.824],
  [0.378, 0.828],
  [0.421, 0.829],
  [0.463, 0.827],
  [0.48, 0.821],
  [0.498, 0.817],
  [0.507, 0.818],
  [0.559, 0.817],
  [0.619, 0.815],
  [0.638, 0.812],
  [0.651, 0.804],
  [0.67, 0.777],
  [0.686, 0.739],
  [0.691, 0.703],
]
export function skin(x: number, y: number) {
  const w = spline(STATIONS, x)
  const h = topY(x),
    t = clamp((y - h + 0.211) / 0.211)
  const edge = Math.hypot(Math.abs(x) - AXLE, Math.max(0, y - HUB)) - RADIUS
  const lip = 0.01 * (1 - smooth(0.012, 0.059, edge))
  const mid = smooth(-0.99, -0.781, x) * smooth(1.019, 0.79, x)
  const lower = smooth(0.502, 0.167, y)
  const fold = crease(x)
  const rib = 0.0026 * bell(y, fold - 0.008, 0.019) - 0.0011 * bell(y, fold + 0.019, 0.015)
  const rocker = mid * (0.0185 * bell(y, 0.208, 0.033) - 0.019 * bell(y, 0.266, 0.079))
  const z =
    w +
    lip -
    (0.033 + 0.014 * mid) * lower +
    rocker -
    (w - topZ(x)) * (0.067 * t + 0.144 * t * t + 0.264 * t ** 4 + 0.525 * t ** 12) +
    rib
  const nose = spline(NOSE, y - (h - 0.691) * smooth(0.528, h, y))
  const rear = spline(TAIL, y - (h - 0.924) * smooth(0.662, h, y))
  return mix(mix(z, nose, smooth(-1.619, FRONT, x)), rear, smooth(1.69, REAR, x))
}
export const point = (x: number, y: number, s: number, d = 0) => V(x, y, s * (skin(x, y) + d))
const DOOR = [
  [0, -0.637, 0.394],
  [0.016, -0.675, 0.438],
  [0.061, -0.692, 0.463],
  [0.226, -0.716, 0.497],
  [0.58, -0.722, 0.523],
  [0.768, -0.72, 0.546],
  [0.913, -0.71, 0.561],
  [1, -0.694, 0.571],
]
const edgeX = (end: number, t: number) => spline(DOOR, t, end + 1)
export const doorSurface = (u: number, t: number, s: number) => {
  const x = mix(edgeX(0, t), edgeX(1, t), u)
  return point(x, mix(STEP, topY(x), t), s)
}
type Face = (u: number, v: number) => T.Vector3
function cladding(g: T.Group, f: Finish, s: number, face: Face, res: number) {
  // Split painted panels at the rubber waist moulding. Locate the paint edge in each column.
  const bands = new Map<number, number>()
  function cut(u: number) {
    let l = 0,
      h = 1
    if (bands.has(u)) return bands.get(u)!
    const a = face(u, 0)
    if (a.y < band(a.x)) {
      for (let j = 0; j < 16; j++) {
        const t = (l + h) * 0.5
        const p = face(u, t)
        if (p.y > band(p.x)) h = t
        else l = t
      }
    }
    bands.set(u, l)
    return l
  }
  patch(g, 'Lower cladding', f.lower, res, 23, (u, v) => face(u, cut(u) * v), s < 0)
  patch(g, 'Bodywork', f.paint, res, 56, (u, v) => face(u, mix(cut(u), 1, 1 - (1 - v) ** 1.41)), s < 0)
}
function moulding(g: T.Group, f: Finish, s: number, x0: number, x1: number) {
  const shape = (u: number, v: number) => {
    const x = mix(x0, x1, u)
    return point(x, band(x) + 0.022 * (v - 0.5), s, 0.002 + 0.0032 * Math.sin(v * PI) ** 0.45)
  }
  patch(g, 'Rubber waist moulding', f.dark, 78, 9, shape, s < 0)
  sweep(g, 'Belt reveal', f.seal, 0.00165, (u) => shape(u, 0.075), 70)
}
function doorJoint(i: number) {
  let t = 0.233
  for (let j = 0; j < 5; j++) {
    const x = edgeX(i, t)
    t = (band(x) - STEP) / (topY(x) - STEP)
  }
  return edgeX(i, t)
}
export function buildDoor(g: T.Group, f: Finish, s: number) {
  const face = (u: number, v: number) => doorSurface(u, v, s)
  cladding(g, f, s, face, 82)
  for (const j of [0, 1]) {
    const seam = (v: number) => face(j, v)
    sweep(g, 'Door shutline', f.seal, 0.0027, seam, 79)
    patch(g, 'Door return', f.paint, 67, 4, (u, v) => {
      const p = seam(u)
      p.z = mix(p.z, s * 0.743, v)
      p.x += (j ? -0.017 : 0.017) * v
      return p
    })
  }
  patch(g, 'Door cap', f.dark, 51, 8, (u, v) => {
    const p = face(u, 1)
    return p.lerp(V(p.x, p.y - 0.028, s * 0.705), v)
  })
  patch(g, 'Door flange', f.lower, 52, 4, (u, v) => {
    const p = face(u, 0)
    p.z = mix(p.z, 0.735 * s, v)
    return p
  })
  sweep(g, 'Door joint', f.seal, 0.0027, (t) => face(t, 0))
  moulding(g, f, s, doorJoint(0) + 0.003, doorJoint(1) - 0.003)
  addHandle(g, f, s)
  addMirror(g, f, s)
  createDoorTrim(g, f, s)
}
function fenders(g: T.Group, f: Finish, s: number) {
  const front = -AXLE - RADIUS,
    rear = AXLE + RADIUS
  for (const [start, end] of [
    [FRONT, front],
    [rear, REAR],
  ]) {
    cladding(
      g,
      f,
      s,
      (u, v) => {
        const x = mix(start, end, u)
        return point(x, mix(baseY(x), topY(x), v), s)
      },
      38,
    )
  }
  const intersections: number[] = []
  for (const axle of [-AXLE, AXLE]) {
    const arch = (u: number) =>
      point(axle - RADIUS * Math.cos(PI * u), HUB + RADIUS * Math.sin(PI * u), s)
    const outline = (u: number, v: number) => {
      const p = arch(u)
      return point(p.x, mix(p.y, topY(p.x), v), s)
    }
    // Separate slivers under the band so the wheel openings remain circular.
    let t0 = 0.065,
      t1 = 0.917
    for (let j = 0; j < 5; j++) {
      t0 = Math.asin((band(arch(t0).x) - HUB) / RADIUS) / PI
      t1 = 1 - Math.asin((band(arch(t1).x) - HUB) / RADIUS) / PI
    }
    intersections.push(arch(t0).x, arch(t1).x)
    for (const [start, end] of [
      [0, t0],
      [t1, 1],
    ])
      cladding(g, f, s, (u, v) => outline(mix(start, end, u), v), 15)
    patch(
      g,
      'Wheel arch',
      f.paint,
      108,
      46,
      (u, v) => outline(mix(t0, t1, u), 1 - (1 - v) ** 1.48),
      s < 0,
    )
    const seam = (t: number) => {
      if (t < 0.09) return point(axle - RADIUS, mix(baseY(axle - RADIUS), HUB, t / 0.09), s)
      if (t > 0.91) return point(axle + RADIUS, mix(HUB, baseY(axle + RADIUS), (t - 0.91) / 0.09), s)
      return arch((t - 0.09) / 0.82)
    }
    for (const [a, b, m] of [
      [0, 0.09 + 0.82 * t0, f.lower],
      [0.09 + 0.82 * t0, 0.09 + 0.82 * t1, f.paint],
      [0.09 + 0.82 * t1, 1, f.lower],
    ] as const) {
      const n = b - a > 0.5 ? 97 : 26
      const rim = (u: number) => seam(mix(a, b, u))
      sweep(g, 'Pressed rim', m, 0.003, rim, n)
      patch(g, 'Folded lip', m, n, 3, (u, v) => rim(u).add(V(0, 0, -s * 0.007 * v)))
    }
    patch(g, 'Wheelhouse', f.seal, 149, 3, (u, v) => {
      const p = seam(u)
      p.z = mix(p.z - 0.0069 * s, 0.555 * s, v)
      return p
    })
    patch(g, 'Wheel tub', f.seal, 112, 8, (u, v) => {
      const p = arch(u)
      return V(p.x, mix(0.16, p.y, v), 0.556 * s)
    })
    const guard = (u: number, v: number) => {
      const x = axle + RADIUS + 0.003 + 0.022 * (1 - v),
        y = 0.126 + 0.203 * v + 0.023 * u ** 3
      return V(x + 0.009 * u, y, mix(0.673, skin(x, y) + 0.003, u) * s)
    }
    patch(g, 'Splash guard', f.lower, 12, 14, guard)
    sweep(g, 'Splash guard edge', f.dark, 0.003, (t) => guard(1, t))
  }
  const [a, b, c, d] = intersections
  for (const [x, y] of [
    [FRONT, a - 0.002],
    [b + 0.002, doorJoint(0) - 0.003],
    [doorJoint(1) + 0.003, c - 0.002],
    [d + 0.002, REAR],
  ])
    moulding(g, f, s, x, y)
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
  add(body, 'Underbody', new T.BoxGeometry(3.933, 0.049, 1.1), f.seal, 0.057, 0.171)
  add(body, 'Floor pan', new T.BoxGeometry(1.73, 0.062, 1.432), f.dark, 0.019, 0.185)
  add(body, 'Toe board', new T.BoxGeometry(0.055, 0.53, 1.366), f.seal, -0.686, 0.461)
  add(body, 'Rear bulkhead', new T.BoxGeometry(0.204, 0.46, 1.11), f.seal, 1.386, 0.447)
  for (const s of [1, -1]) {
    fenders(body, f, s)
    patch(
      body,
      'Sill',
      f.lower,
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
      cladding(
        body,
        f,
        s,
        (u, v) => {
          const x = i ? mix(edgeX(i, v), flank, u) : mix(flank, edgeX(i, v), u)
          return point(x, mix(STEP, topY(x), v), s)
        },
        35,
      )
      const jamb = (v: number) => doorSurface(i, v, s)
      patch(body, 'Door jamb', f.paint, 68, 6, (u, v) => {
        const p = jamb(u)
        p.z = mix(p.z, 0.641 * s, v)
        p.x += (i ? 0.017 : -0.017) * v
        p.y -= 0.037 * v * u ** 6
        return p
      })
      patch(body, 'Jamb return', f.dark, 53, 4, (u, v) => {
        const p = jamb(u)
        return V(mix(p.x + (i ? 0.017 : -0.017), flank, v), p.y - 0.037 * u ** 6, 0.642 * s)
      })
      sweep(body, 'Jamb seal', f.seal, 0.009, (u) => jamb(u).setZ(0.732 * s))
    }
    patch(body, 'Threshold', f.lower, 66, 6, (u, v) => {
      const p = doorSurface(u, 0, s)
      return p.lerp(V(p.x, 0.183, 0.654 * s), v)
    })
    sweep(body, 'Scuff plate', f.dark, 0.011, (u) => V(mix(-0.55, 0.4, u), 0.232, 0.716 * s))
    for (const [start, end, y] of [
      [FRONT, -1.548, 0.498],
      [1.47, REAR, 0.564],
    ]) {
      const dx = Math.sqrt(RADIUS ** 2 - (y - HUB) ** 2)
      sweep(body, 'Cover joint', f.dark, 0.0022, (u) =>
        point(mix(start < 0 ? start : AXLE + dx, start < 0 ? -AXLE - dx : end, u), y, s, 0.001),
      )
    }
    addBadge(body, f, s)
    if (s === -1) addFuelDoor(body, f, s)
  }
}
