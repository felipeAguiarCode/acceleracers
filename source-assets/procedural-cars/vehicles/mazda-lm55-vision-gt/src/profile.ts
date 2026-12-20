import { spline, V } from './geometry'
const nose = [
  [0, 0.588, 0],
  [0.358, 0.575, 0.414],
  [0.566, 0.612, 0.644],
  [0.729, 0.681, 0.856],
  [0.82, 0.684, 0.959],
  [0.92, 0.628, 1.02],
  [1, 0.477, 1.042],
]
const tail = [
  [0, 0.591, 0],
  [0.33, 0.551, 0.35],
  [0.54, 0.492, 0.627],
  [0.681, 0.557, 0.785],
  [0.77, 0.619, 0.9],
  [0.866, 0.592, 1.003],
  [1, 0.355, 1.037],
]
export const frontSeam = (t: number, s: number) =>
  V(-1.889, spline(nose, t), s * spline(nose, t, 2))
export const rearSeam = (t: number, s: number) => V(1.905, spline(tail, t), s * spline(tail, t, 2))

// The top shell is lofted along the axles. Distinct control rails form
// the glasshouse, the air channels and the lips of both wheel arches.
import { mix, smooth } from './geometry'
export const LO = -1.889,
  HI = 1.905
export const NOSE = -1.845,
  SCUTTLE = -1.133,
  CAB = 0.154,
  LID = 0.242,
  AFT = 1.526
// x, roof, screen, base of glass, shoulder, valley, inside brow, crown, outside brow, waist
const height = [
  [-1.889, 0.588, 0.587, 0.579, 0.575, 0.595, 0.648, 0.684, 0.632, 0.477],
  [-1.731, 0.626, 0.626, 0.618, 0.593, 0.561, 0.706, 0.766, 0.731, 0.527],
  [-1.48, 0.692, 0.686, 0.673, 0.628, 0.552, 0.753, 0.801, 0.781, 0.504],
  [-1.287, 0.721, 0.718, 0.702, 0.665, 0.591, 0.713, 0.776, 0.741, 0.563],
  [-1.133, 0.741, 0.741, 0.724, 0.701, 0.652, 0.692, 0.736, 0.697, 0.631],
  [-1.043, 0.824, 0.816, 0.786, 0.724, 0.68, 0.677, 0.702, 0.671, 0.617],
  [-0.756, 0.992, 0.986, 0.914, 0.752, 0.675, 0.652, 0.647, 0.621, 0.547],
  [-0.578, 1.048, 1.037, 0.974, 0.77, 0.701, 0.648, 0.618, 0.567, 0.501],
  [-0.384, 1.077, 1.066, 1.009, 0.79, 0.715, 0.628, 0.568, 0.495, 0.418],
  [-0.197, 1.079, 1.066, 1.015, 0.835, 0.728, 0.602, 0.497, 0.418, 0.321],
  [0.088, 1.061, 1.039, 0.991, 0.881, 0.743, 0.584, 0.441, 0.345, 0.252],
  [0.278, 1.042, 1.024, 0.975, 0.869, 0.727, 0.56, 0.419, 0.334, 0.227],
  [0.562, 0.963, 0.938, 0.876, 0.796, 0.675, 0.567, 0.481, 0.398, 0.269],
  [0.827, 0.885, 0.86, 0.806, 0.737, 0.608, 0.542, 0.602, 0.499, 0.362],
  [1.029, 0.811, 0.791, 0.752, 0.7, 0.576, 0.663, 0.741, 0.679, 0.468],
  [1.22, 0.744, 0.738, 0.694, 0.663, 0.55, 0.736, 0.794, 0.722, 0.536],
  [1.45, 0.667, 0.652, 0.641, 0.633, 0.537, 0.773, 0.819, 0.795, 0.539],
  [1.613, 0.629, 0.618, 0.608, 0.583, 0.531, 0.747, 0.801, 0.772, 0.493],
  [1.777, 0.611, 0.592, 0.57, 0.535, 0.514, 0.658, 0.729, 0.665, 0.443],
  [1.905, 0.591, 0.582, 0.558, 0.536, 0.492, 0.563, 0.621, 0.584, 0.355],
]
export const axles = [
  [-1.45, 0.357, 0.384],
  [1.45, 0.369, 0.397],
]
export function arch(x: number) {
  const [origin, cy, r] = axles[x < 0 ? 0 : 1]
  const d = Math.abs(x - origin)
  if (d < r) return cy + Math.sqrt(r * r - d * d)
  return cy
}
export function hull(x: number, t: number, s: number) {
  const a = smooth(-1.846, -1.61, x) * smooth(1.886, 1.66, x)
  const sh = smooth(-1.121, -0.652, x) * smooth(0.945, 0.394, x)
  const spine = smooth(-1.1, -0.57, x) * smooth(0.426, 0.038, x)
  const brow = arch(x)
  const y = (col: number) => spline(height, x, col)
  const pts = [
    [0, y(1), 0],
    [0.165, y(2), 0.189 - 0.012 * spine],
    [0.285, y(3), 0.317 + 0.007 * spine],
    [0.4, y(4), 0.454 + 0.009 * sh],
    [0.54, y(5), 0.619 + 0.029 * sh],
    [0.69, Math.max(y(6), a * (brow - 0.009)), 0.765 + 0.012 * sh],
    [0.813, Math.max(y(7), a * (brow + 0.02)), 0.912 + 0.016 * sh],
    [0.937, Math.max(y(8), a * (brow + 0.014)), 1.013 + 0.009 * sh],
    [
      1,
      mix(y(9), brow, smooth(0.389, 0.346, Math.min(Math.abs(x + 1.45), Math.abs(x - 1.45)))),
      1.041 - 0.031 * sh,
    ],
  ]
  const p = V(x, spline(pts, t, 1), s * spline(pts, t, 2))
  const d = Math.min(Math.abs(x + 1.45), Math.abs(x - 1.45))
  const fade = smooth(0.456, 0.186, d)
  const lip = 1 - smooth(0.341, 0.398, d)
  const l = smooth(0.845, 1, t)
  p.y += l * mix(0, brow - p.y, lip)
  if (fade > 0 && t > 0.74) p.y = Math.max(p.y, (brow + 0.042 * (1 - l)) * fade)
  if (x < -1.754) p.lerp(frontSeam(t, s), smooth(-1.754, LO, x))
  if (x > 1.755) p.lerp(rearSeam(t, s), smooth(1.755, HI, x))
  p.x = x
  return p
}
