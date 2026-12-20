import { V, spline } from './geometry'
const nose = [
  [0, -2.143, 0.367],
  [0.345, -2.116, 0.375],
  [0.77, -1.996, 0.51],
  [1, -1.938, 0.554],
]
export function noseEdge(t: number, s: number) {
  return V(spline(nose, t, 1), spline(nose, t, 2), s * 1.034 * t)
}
export function aftEdge(t: number, s: number) {
  return V(2.098, 0.761 - 0.104 * t * t - 0.015 * t ** 4, s * 0.995 * t)
}
import { mix, clamp, smooth, bell, PI } from './geometry'
export const NOSE = -2.143,
  FIRE = -1.829,
  SCREEN = -0.612,
  HOOP = 0.832,
  AFT = 2.098
// Longitudinal stations in metres. Each row sets the upper skin from the
// centreline to the shoulder, the beltline, outer half width and lower edge.
const stations = [
  [-2.143, 0.367, 0.398, 0.449, 0.534, 0.554, 1.034, 0.339],
  [-1.931, 0.489, 0.514, 0.545, 0.618, 0.513, 1.067, 0.28],
  [-1.837, 0.557, 0.572, 0.61, 0.707, 0.511, 1.072, 0.213],
  [-1.674, 0.639, 0.65, 0.698, 0.786, 0.53, 1.073, 0.17],
  [-1.47, 0.709, 0.694, 0.748, 0.818, 0.539, 1.073, 0.145],
  [-1.253, 0.782, 0.717, 0.727, 0.794, 0.541, 1.069, 0.148],
  [-1.075, 0.855, 0.741, 0.742, 0.781, 0.547, 1.048, 0.145],
  [-0.822, 0.892, 0.77, 0.758, 0.775, 0.562, 1.01, 0.148],
  [-0.61, 0.859, 0.79, 0.779, 0.766, 0.577, 0.973, 0.158],
  [-0.412, 0.883, 0.811, 0.79, 0.762, 0.591, 0.966, 0.17],
  [-0.12, 0.96, 0.838, 0.807, 0.783, 0.599, 0.96, 0.188],
  [0.315, 1.055, 0.858, 0.828, 0.797, 0.621, 0.981, 0.222],
  [0.577, 1.071, 0.864, 0.837, 0.808, 0.62, 1.009, 0.234],
  [0.832, 1.05, 0.864, 0.844, 0.829, 0.597, 1.044, 0.217],
  [1.123, 0.997, 0.854, 0.852, 0.853, 0.582, 1.065, 0.145],
  [1.47, 0.919, 0.85, 0.858, 0.86, 0.561, 1.079, 0.136],
  [1.743, 0.861, 0.813, 0.815, 0.82, 0.57, 1.081, 0.19],
  [1.9, 0.815, 0.778, 0.766, 0.738, 0.575, 1.071, 0.274],
  [2.098, 0.761, 0.74, 0.716, 0.676, 0.642, 0.995, 0.41],
]
export const topY = (x: number) => spline(stations, x, 1)
export const well = (x: number) => Math.abs(x - (x < 0 ? -1.47 : 1.47))
export const rad = (x: number) => (x < 0 ? 0.41 : 0.425)
export const center = (x: number) => (x < 0 ? 0.385 : 0.398)
export const shoulderZ = (x: number) => spline(stations, x, 6)
export function arch(x: number) {
  const dx = well(x),
    r = rad(x)
  if (dx <= r) return center(x) + Math.sqrt(Math.max(0, r * r - dx * dx))
  const a = smooth(0, 0.062, dx - r)
  return mix(center(x), spline(stations, x, 7), a)
}
export function beltY(x: number) {
  const delta = well(x),
    base = spline(stations, x, 5)
  const y0 = (x < 0 ? 0.801 : 0.831) - 1.308 * delta ** 2
  return Math.max(base, Math.min(spline(stations, x, 4) - 0.002, y0))
}
export function upper(x: number, t: number, s: number) {
  const p = noseEdge(t, s),
    b = aftEdge(t, s)
  const u = 1 - smooth(NOSE, -1.765, x),
    v = smooth(1.845, AFT, x)
  // Curve over the driver's head. The same surface is sampled for both
  // the glazing and the peripheral carbon surround, avoiding a step at the seam.
  const sweep = smooth(-0.68, -0.19, x) * (1 - smooth(0.932, 1.563, x))
  const height = topY(x),
    rise = spline(stations, x, 2),
    roll = spline(stations, x, 4),
    belt = beltY(x)
  const a = spline(
    [
      [0, height],
      [0.153, height - 0.002],
      [0.31, mix(height, rise, 0.315)],
      [0.43, rise],
      [0.605, spline(stations, x, 3)],
      [0.82, roll],
      [0.919, mix(roll, belt, 0.05)],
      [0.981, mix(roll, belt, 0.469)],
      [1, belt],
    ],
    t,
  )
  const y =
    t < 0.43
      ? mix(a, mix(rise, height, Math.pow(Math.max(0, 1 - (t / 0.43) ** 2), 0.756)), 0.83 * sweep)
      : a
  const z = mix(0.973, 0.998, smooth(-1.31, 0.32, x)) * t + 0.04 * smooth(0.666, 0.91, t)
  const side = shoulderZ(x)
  const width =
    t <= 0.715
      ? z
      : mix(
          0.715 * mix(0.973, 0.998, smooth(-1.31, 0.32, x)) + 0.04 * smooth(0.666, 0.91, 0.715),
          side,
          1 - Math.max(0, 1 - (t - 0.715) / 0.285) ** 1.34,
        )
  return V(
    x + u * (p.x - NOSE),
    mix(mix(y, p.y, u), b.y, v),
    s * mix(mix(width, Math.abs(p.z), u), Math.abs(b.z), v),
  )
}
export function side(x: number, t: number, s: number) {
  const p = upper(x, 1, s)
  const base = arch(x)
  const y = mix(p.y, base, t)
  const waisted = smooth(-1.191, -0.748, x) * (1 - smooth(0.504, 1.17, x))
  const scoop = 0.34 * waisted * (0.24 + 0.76 * bell(x, 0.461, 0.73))
  const z =
    Math.abs(p.z) -
    0.024 * t +
    0.022 * Math.sin(PI * t) -
    scoop * (0.788 * smooth(0.014, 0.737, t) + 0.212 * t)
  const arc = 1 - clamp((well(x) - rad(x)) / 0.086)
  const zz = mix(z, Math.abs(p.z) + 0.007 * t, arc) + 0.023 * smooth(1.881, 2.098, x) * t
  return V(p.x + smooth(-1.937, NOSE, x) * 0.022 * t, y, s * zz)
}
