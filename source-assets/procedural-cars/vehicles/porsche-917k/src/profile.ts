import { V, spline, mix, smooth, clamp } from './geometry'
export const NOSE = -2.158,
  TAIL = 2.115,
  SPLIT = 0.214
// Longitudinal stations. Half width, spine, wheel hump, shoulder edge, hump offset.
const SECTIONS = [
  [NOSE, 0.769, 0.261, 0.242, 0.219, 0.627],
  [-2.14, 0.811, 0.284, 0.262, 0.221, 0.638],
  [-2.069, 0.873, 0.323, 0.307, 0.237, 0.667],
  [-1.965, 0.904, 0.367, 0.381, 0.289, 0.68],
  [-1.79, 0.925, 0.426, 0.494, 0.383, 0.691],
  [-1.565, 0.941, 0.499, 0.603, 0.488, 0.715],
  [-1.382, 0.951, 0.552, 0.666, 0.598, 0.733],
  [-1.185, 0.955, 0.581, 0.697, 0.66, 0.731],
  [-1.017, 0.952, 0.599, 0.693, 0.651, 0.712],
  [-0.846, 0.937, 0.607, 0.668, 0.621, 0.68],
  [-0.703, 0.917, 0.612, 0.644, 0.584, 0.626],
  [-0.456, 0.902, 0.605, 0.625, 0.571, 0.591],
  [-0.173, 0.895, 0.604, 0.624, 0.572, 0.594],
  [0.077, 0.895, 0.61, 0.635, 0.593, 0.556],
  [SPLIT, 0.897, 0.627, 0.648, 0.616, 0.55],
  [0.513, 0.923, 0.641, 0.677, 0.661, 0.688],
  [0.824, 0.968, 0.645, 0.724, 0.706, 0.769],
  [1.15, 0.99, 0.658, 0.762, 0.747, 0.838],
  [1.43, 0.986, 0.669, 0.785, 0.769, 0.856],
  [1.72, 0.966, 0.684, 0.797, 0.784, 0.817],
  [1.96, 0.928, 0.694, 0.811, 0.8, 0.771],
  [TAIL, 0.904, 0.704, 0.823, 0.814, 0.727],
]
export const width = (x: number) => spline(SECTIONS, x)
export const edge = (x: number) => spline(SECTIONS, x, 4)
export const top = (x: number, z: number) => {
  const center = spline(SECTIONS, x, 2),
    crest = spline(SECTIONS, x, 3)
  const k = spline(SECTIONS, x, 5),
    w = width(x)
  const t = Math.abs(z)
  const lobe = mix(0.475, 0.324, smooth(-0.777, 1.115, x))
  const flank = clamp((t - k) / (w - k))
  const blend = smooth(Math.min(k - 0.01, lobe), k, t)
  const bulb =
    mix(center, crest, blend) -
    (crest - edge(x)) * (0.57 * flank ** 2 + 0.27 * flank ** 5 + 0.16 * flank ** 12)
  const wing =
    crest -
    0.008 +
    0.008 * smooth(0.39, 0.737, t) -
    (crest - edge(x)) * (0.54 * flank ** 3 + 0.46 * flank ** 12)
  return mix(bulb, mix(center, wing, smooth(0.313, 0.345, t)), smooth(0.946, 1.664, x))
}
export const surface = (x: number, z: number, d = 0) => V(x, top(x, z) + d, z)
export const radius = (x: number) => (x < 0 ? 0.336 : 0.357)
export const axleY = (x: number) => (x < 0 ? 0.304 : 0.33)
export const sideZ = (x: number, y: number) => {
  const h = edge(x)
  const t = clamp((h - y) / 0.122)
  const inset =
    0.035 +
    0.029 * smooth(-1.71, -1.21, x) -
    0.041 * smooth(-0.93, -0.727, x) -
    0.011 * smooth(0.611, 1.18, x)
  const depth = 1 - smooth(0.101, 0.332, y)
  return width(x) + 0.005 * t * (1 - t) - inset * depth
}
export const frontEdge = -2.069,
  endLight = -1.565
export const aperture = (v: number) =>
  (0.132 + 0.021 * v) * Math.max(0, 1 - Math.abs(2 * v - 1) ** 2.5) ** 0.43
export function lens(u: number, v: number, s: number) {
  const x = mix(frontEdge, endLight, v)
  return surface(x, s * (0.676 + aperture(v) * (2 * u - 1)))
}
