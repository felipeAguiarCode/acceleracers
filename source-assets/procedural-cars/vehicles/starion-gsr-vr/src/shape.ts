import { V, mix, clamp, spline, smooth, bell } from './geometry'
export const FRONT = -1.732,
  REAR = 1.775,
  AXLE = 1.2175
export const hatchZ = (x: number) => 0.592 + (0.048 * (x - 0.874)) / 0.901
// Longitudinal stations in metres: hood, fold, shoulder, half-width at
// shoulder, maximum arch width, outer ridge of flare, sill return.
const nodes = [
  [FRONT, 0.666, 0.672, 0.717, 0.725, 0.831, 0.618, 0.802],
  [-1.52, 0.714, 0.718, 0.758, 0.731, 0.863, 0.684, 0.812],
  [-1.218, 0.755, 0.759, 0.8, 0.74, 0.87, 0.725, 0.825],
  [-0.915, 0.78, 0.787, 0.82, 0.747, 0.856, 0.667, 0.829],
  [-0.728, 0.795, 0.801, 0.833, 0.751, 0.833, 0.623, 0.837],
  [-0.62, 0.802, 0.809, 0.839, 0.753, 0.824, 0.616, 0.839],
  [-0.304, 0.812, 0.818, 0.849, 0.751, 0.823, 0.614, 0.842],
  [0.145, 0.831, 0.836, 0.861, 0.749, 0.824, 0.617, 0.844],
  [0.574, 0.862, 0.865, 0.876, 0.751, 0.835, 0.646, 0.849],
  [0.71, 0.877, 0.879, 0.88, 0.752, 0.852, 0.689, 0.852],
  [0.878, 0.897, 0.896, 0.887, 0.755, 0.867, 0.742, 0.84],
  [1.219, 0.921, 0.914, 0.898, 0.758, 0.8725, 0.77, 0.836],
  [1.515, 0.937, 0.923, 0.909, 0.762, 0.866, 0.755, 0.815],
  [REAR, 0.948, 0.927, 0.915, 0.765, 0.825, 0.718, 0.757],
]
export const edgeY = (x: number) => spline(nodes, x, 3)
export const edgeZ = (x: number) => spline(nodes, x, 4)
export const sillY = (x: number) =>
  0.135 + 0.007 * smooth(-1.52, -0.856, x) + 0.049 * smooth(1.34, REAR, x)
export const belt = (x: number) => mix(0.5065, 0.5295, (x - FRONT) / (REAR - FRONT))
export function top(x: number, z: number) {
  const w = Math.abs(z)
  const u = clamp(w / (x < 0.54 ? 0.552 : hatchZ(x)))
  const m = spline(nodes, x, 2)
  const v = clamp((w - (x < 0.54 ? 0.552 : hatchZ(x))) / (edgeZ(x) - (x < 0.54 ? 0.552 : hatchZ(x))))
  return V(x, mix(spline(nodes, x, 1), m, u ** 1.79) + (edgeY(x) - m) * (1 - (1 - v) ** 1.46), z)
}
const nose = [
  [0.135, 0.802],
  [0.28, 0.82],
  [0.395, 0.831],
  [0.487, 0.826],
  [0.503, 0.825],
  [0.59, 0.826],
  [0.683, 0.792],
  [0.717, 0.725],
]
const rear = [
  [0.191, 0.757],
  [0.318, 0.82],
  [0.49, 0.825],
  [0.59, 0.816],
  [0.835, 0.811],
  [0.915, 0.765],
]
export function side(x: number, y: number, s: number) {
  const h = edgeY(x),
    z = edgeZ(x),
    b = belt(x),
    w = spline(nodes, x, 5),
    r = spline(nodes, x, 6)
  const t = clamp((h - y) / (h - r)),
    q = smooth(-0.806, -0.547, x) * smooth(0.836, 0.536, x)
  const slope = mix(z, w - 0.011, t * 0.525 + smooth(0.57, 1, t) * 0.475)
  const base = slope + 0.006 * bell(y, r - 0.061, 0.102)
  const line = base - 0.005 * smooth(r - 0.022, b + 0.019, y)
  const upper = mix(line, w - 0.009, smooth(b + 0.07, b + 0.018, y))
  const lower = mix(w - 0.012, w - 0.052 - q * 0.019, clamp((b - 0.027 - y) / 0.246))
  const lowerEdge = mix(lower, spline(nodes, x, 7), smooth(0.241, sillY(x), y))
  const center = mix(lowerEdge, upper, smooth(b - 0.03, b + 0.015, y)) + 0.007 * bell(y, b, 0.018)
  const a = spline(nose, y - (h - 0.717) * smooth(0.62, h, y)) + (z - 0.725) * smooth(0.66, h, y)
  const c = spline(rear, y - (h - 0.915) * smooth(0.79, h, y)) + (z - 0.765) * smooth(0.82, h, y)
  const width = mix(mix(center, a, smooth(-1.534, FRONT, x)), c, smooth(1.54, REAR, x))
  return V(x, y, s * width)
}
