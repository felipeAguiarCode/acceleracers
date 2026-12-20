import { V, spline, mix, smooth, clamp } from './geometry'
export function noseEdge(t: number, s: number) {
  return V(-2.223 + 0.307 * (0.695 * t * t + 0.305 * t ** 4), 0.47 + 0.076 * t ** 2, s * 0.775 * t)
}
// Stations run from front to back. y is up. The last two fields describe
// the spring line of the canopy and its intersection with the deck.
const stations = [
  [-1.69, 0.492, 0, 0.492],
  [-1.63, 0.537, 0.156, 0.494],
  [-1.525, 0.626, 0.275, 0.497],
  [-1.35, 0.761, 0.378, 0.503],
  [-1.04, 0.909, 0.451, 0.514],
  [-0.68, 0.986, 0.489, 0.528],
  [-0.32, 1.012, 0.501, 0.548],
  [0, 1.005, 0.495, 0.551],
  [0.305, 0.977, 0.463, 0.557],
  [0.48, 0.959, 0.429, 0.56],
  [0.85, 0.914, 0.415, 0.56],
  [1.43, 0.829, 0.411, 0.558],
  [1.819, 0.781, 0.404, 0.55],
  [2.04, 0.763, 0.38, 0.533],
]
export const SCUTTLE = -1.69,
  BOW = 0.48,
  AFT = 2.04
export const crown = (x: number) => spline(stations, x, 1)
export const half = (x: number) =>
  x < -1.63 ? 0.156 * Math.sqrt(clamp((x - SCUTTLE) / 0.06)) : spline(stations, x, 2)
export const edgeY = (x: number) => spline(stations, x, 3)
export function bubble(x: number, t: number, s: number) {
  const a = t * 1.5707963267948966
  return V(x, mix(edgeY(x), crown(x), Math.cos(a) ** 0.853), s * half(x) * Math.sin(a))
}
export function apron(x: number, t: number, s: number) {
  const reach = 0.702 - 0.17 * smooth(-1.24, -0.515, x) + 0.175 * smooth(-0.3, 0.92, x)
  const edge = edgeY(x)
  return V(
    x,
    edge +
      (0.094 + 0.084 * smooth(-0.91, 0.64, x)) * t -
      0.053 * t * t +
      0.034 * Math.sin(t * Math.PI),
    s * mix(half(x), reach, t),
  )
}
