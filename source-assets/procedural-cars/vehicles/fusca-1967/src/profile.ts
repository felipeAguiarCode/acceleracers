import { clamp, mix, smooth, spline, bell } from './geometry'
// x, width at waist, upper edge elevation, width at upper edge
const SECTIONS = [
  [-1.936, 0.382, 0.407, 0.343],
  [-1.86, 0.454, 0.597, 0.378],
  [-1.71, 0.489, 0.712, 0.397],
  [-1.505, 0.523, 0.806, 0.418],
  [-1.237, 0.556, 0.862, 0.435],
  [-0.996, 0.593, 0.894, 0.461],
  [-0.83, 0.621, 0.909, 0.514],
  [-0.68, 0.652, 0.909, 0.616],
  [-0.6, 0.659, 0.909, 0.644],
  [-0.3, 0.677, 0.91, 0.658],
  [0, 0.682, 0.911, 0.66],
  [0.48, 0.677, 0.914, 0.653],
  [0.69, 0.667, 0.916, 0.637],
  [0.942, 0.645, 0.917, 0.603],
  [1.171, 0.614, 0.938, 0.567],
  [1.32, 0.571, 1.011, 0.521],
  [1.391, 0.552, 1.038, 0.487],
  [1.55, 0.508, 0.936, 0.427],
  [1.708, 0.474, 0.81, 0.403],
  [1.848, 0.433, 0.63, 0.376],
  [1.976, 0.379, 0.384, 0.333],
]
export const GUIDE = [
  [-0.417, 1.332, 0.552, 1.389],
  [-0.365, 1.358, 0.556, 1.432],
  [-0.21, 1.389, 0.564, 1.48],
  [0.041, 1.409, 0.57, 1.513],
  [0.338, 1.404, 0.57, 1.514],
  [0.561, 1.377, 0.564, 1.489],
  [0.775, 1.322, 0.555, 1.447],
  [0.984, 1.235, 0.538, 1.379],
  [1.194, 1.142, 0.516, 1.269],
  [1.391, 1.038, 0.487, 1.119],
]

// Blend the window surround and the rear quarter into one continuous surface.
// The cross-section converges at the start of the engine deck.
export function sail(x: number, y: number, old: number) {
  if (x <= 0.797 || x > 1.391 || y <= 0.51) return old
  const bottom = spline(SECTIONS, x),
    top = spline(GUIDE, x, 2)
  const q = clamp((y - 0.428) / (spline(GUIDE, x) - 0.428))
  const width = mix(bottom, top, q ** 2.246)
  return mix(old, width, smooth(0.797, 1.12, x) * smooth(0.51, 0.81, y))
}
export const shoulder = (x: number) => spline(SECTIONS, x, 2)
export function flank(x: number, y: number) {
  const h = shoulder(x),
    w = spline(SECTIONS, x),
    top = spline(SECTIONS, x, 3)
  const blend = smooth(-0.83, -0.625, x) * smooth(1.5, 1.094, x)
  const q = clamp((y - 0.24) / (h - 0.24))
  const high = mix(0.56, 0.31, 1 - blend)
  const crown = w - 0.034 * (1 - clamp(q / high)) ** 1.68 + 0.0025 * bell(y, 0.825, 0.018) * blend
  const r = clamp((q - high) / (1 - high))
  return sail(x, y, mix(crown, top, r ** 2.508))
}
