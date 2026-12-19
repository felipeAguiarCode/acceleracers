import { mix, V, smooth, spline, bell, clamp } from './geometry'
export const FRONT = -1.83,
  REAR = 1.84,
  AXLE = 1.355
// x, centre, inner, crown, crown width, shoulder y/z, width
const sections = [
  [-1.83, 0.563, 0.553, 0.678, 0.79, 0.576, 0.902, 0.92],
  [-1.66, 0.602, 0.609, 0.721, 0.782, 0.622, 0.918, 0.941],
  [-1.355, 0.648, 0.639, 0.772, 0.782, 0.69, 0.933, 0.955],
  [-1.15, 0.665, 0.66, 0.766, 0.763, 0.695, 0.932, 0.948],
  [-1.01, 0.685, 0.681, 0.752, 0.76, 0.687, 0.926, 0.94],
  [-0.827, 0.707, 0.719, 0.741, 0.78, 0.676, 0.906, 0.92],
  [-0.635, 0.726, 0.729, 0.736, 0.764, 0.677, 0.883, 0.899],
  [-0.21, 0.718, 0.723, 0.73, 0.743, 0.678, 0.873, 0.89],
  [0.13, 0.72, 0.728, 0.751, 0.752, 0.686, 0.89, 0.909],
  [0.446, 0.75, 0.763, 0.802, 0.786, 0.721, 0.92, 0.941],
  [0.56, 0.79, 0.804, 0.828, 0.8, 0.744, 0.933, 0.954],
  [0.765, 0.817, 0.824, 0.855, 0.814, 0.771, 0.948, 0.967],
  [1.04, 0.848, 0.848, 0.887, 0.8, 0.799, 0.961, 0.974],
  [1.355, 0.85, 0.852, 0.904, 0.795, 0.811, 0.963, 0.977],
  [1.6, 0.843, 0.845, 0.892, 0.777, 0.794, 0.943, 0.956],
  [1.84, 0.84, 0.844, 0.872, 0.727, 0.769, 0.911, 0.927],
]
export const edgeY = (x: number) => spline(sections, x, 5)
export const edgeZ = (x: number) => spline(sections, x, 6)
export const crownZ = (x: number) => spline(sections, x, 4)
export const crownY = (x: number) => spline(sections, x, 3)
export const sillY = (x: number) => 0.116 + 0.071 * smooth(1.36, 1.84, x)
export function top(x: number, z: number) {
  const w = Math.abs(z),
    r = crownZ(x),
    h = crownY(x),
    b = edgeY(x),
    m = spline(sections, x, 2)
  const y =
    w <= 0.423
      ? mix(spline(sections, x, 1), m, smooth(0, 0.423, w))
      : w <= r
        ? mix(m, h, smooth(0.423, r, w))
        : mix(h, b, 1 - Math.sqrt(Math.max(0, 1 - clamp((w - r) / (edgeZ(x) - r)) ** 2)))
  return V(x, y, z)
}
export function side(x: number, y: number, s: number) {
  const t = clamp((edgeY(x) - y) / (edgeY(x) - sillY(x)))
  const tuck = mix(0.037, 0.075, smooth(1.12, 1.84, x))
  const centre = smooth(-1.02, -0.812, x) * smooth(0.91, 0.55, x)
  const w =
    mix(edgeZ(x), spline(sections, x, 7), 1 - (1 - clamp(t / 0.485)) ** 2) -
    tuck * smooth(0.69, 1, t) -
    centre *
      (0.026 * bell(y, 0.31, 0.155) +
        0.012 * bell(y, 0.625, 0.115) +
        0.018 * bell(y, 0.413, 0.061) * smooth(-0.755, 0.368, x) +
        0.009 * bell(y, 0.649, 0.029))
  return V(x, y, s * w)
}
