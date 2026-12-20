import { V, mix, spline, clamp, bell } from './geometry'
// x, waist half-width, shoulder half-width, centre height, shoulder height, base.
const STATIONS = [
  [-1.805, 0.968, 0.861, 0.649, 0.623, 0.079],
  [-1.712, 0.991, 0.878, 0.672, 0.695, 0.075],
  [-1.54, 1.004, 0.881, 0.697, 0.773, 0.074],
  [-1.327, 1.008, 0.88, 0.719, 0.793, 0.074],
  [-1.164, 1.004, 0.876, 0.735, 0.78, 0.075],
  [-0.974, 0.983, 0.856, 0.744, 0.749, 0.079],
  [-0.82, 0.951, 0.832, 0.747, 0.716, 0.087],
  [-0.654, 0.933, 0.807, 0.747, 0.693, 0.091],
  [-0.387, 0.923, 0.792, 0.745, 0.687, 0.095],
  [-0.141, 0.925, 0.795, 0.747, 0.701, 0.09],
  [0.096, 0.934, 0.8, 0.75, 0.724, 0.085],
  [0.27, 0.949, 0.808, 0.757, 0.735, 0.08],
  [0.55, 0.979, 0.839, 0.78, 0.763, 0.075],
  [0.772, 1.014, 0.867, 0.812, 0.797, 0.071],
  [0.979, 1.051, 0.898, 0.835, 0.826, 0.07],
  [1.255, 1.066, 0.926, 0.846, 0.845, 0.071],
  [1.506, 1.053, 0.922, 0.809, 0.829, 0.086],
  [1.638, 1.036, 0.916, 0.762, 0.799, 0.099],
  [1.8, 1.012, 0.889, 0.718, 0.75, 0.114],
]
export const edgeZ = (x: number) => spline(STATIONS, x, 2)
export const stepY = (x: number) => spline(STATIONS, x, 5)
export const edgeY = (x: number) => spline(STATIONS, x, 4)
export function deck(x: number, z: number) {
  const r = clamp(Math.abs(z) / edgeZ(x))
  const h = spline(STATIONS, x, 3)
  const t = 0.36 * r * r + 0.64 * r ** 4
  const crest = bell(x, -1.319, 0.42) * 0.066 + bell(x, 1.25, 0.515) * 0.06
  const hollow = 0.036 * bell(x, -1.286, 0.481) + 0.024 * bell(x, 1.156, 0.495)
  return (
    mix(h, edgeY(x), t) +
    crest * (1 - r) * r ** 6 * 5.58 -
    hollow * r * r * (1 - r) * 5 +
    0.025 * r ** 2 * (1 - r ** 6)
  )
}
export function outer(x: number, y: number) {
  const w = spline(STATIONS, x),
    t = clamp((y - stepY(x)) / (edgeY(x) - stepY(x)))
  const a = Math.min(Math.abs(x + 1.327), Math.abs(x - 1.255))
  const roll = 0.08 * t ** 3 + 0.25 * t ** 5 + 0.67 * t ** 12
  const lip = 0.004 * bell(Math.hypot(a, Math.max(0, y - 0.35)) - 0.397, 0.001, 0.024)
  return w - (w - edgeZ(x)) * roll - 0.021 * (1 - t) ** 3 + lip * (1 - roll)
}
export const skin = (x: number, y: number, s: number) => V(x, y, s * outer(x, y))
export const top = (x: number, z: number) => V(x, deck(x, z), z)
const OPENING = [
  [-1.225, 0],
  [-1.208, 0.337],
  [-1.156, 0.598],
  [-1.029, 0.832],
  [-0.862, 0.963],
  [-0.674, 0.997],
  [-0.354, 1],
  [-0.236, 0.981],
  [-0.106, 0.846],
  [-0.025, 0.55],
  [0.008, 0.216],
  [0.013, 0],
]
export function aperture(x: number) {
  return 0.228 * clamp(spline(OPENING, x))
}
