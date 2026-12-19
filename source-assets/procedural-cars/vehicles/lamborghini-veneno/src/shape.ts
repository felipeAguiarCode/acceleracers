import { V, mix, clamp, spline } from './geometry'
export const AXLE = 1.35,
  BREAK = 1.762,
  WALL = 0.569,
  HALF = 0.655
export const screenBase = (u: number) => V(-1.468 + 0.27 * u * u, 0.778 - 0.018 * u * u, 0.769 * u)
const CUT = [
  [0, -0.791, 0.22, 0.954],
  [0.4, -0.843, 0.455, 0.939],
  [0.68, -0.899, 0.614, 0.94],
  [0.82, -0.982, 0.689, 0.939],
  [0.93, -1.09, 0.732, 0.84],
  [1, -1.198, 0.76, 0.769],
]
export function doorFront(v: number, s: number) {
  return V(spline(CUT, v), spline(CUT, v, 2), s * spline(CUT, v, 3))
}
export const TAIL = [
  [0, 0.866, 0],
  [0.31, 0.815, 0.655],
  [0.385, 0.787, 0.712],
  [0.5, 0.867, 0.86],
  [0.59, 0.824, 0.967],
  [0.7, 0.728, 1.018],
  [0.81, 0.524, 1.024],
  [0.914, 0.348, 1.015],
  [1, 0.153, 0.999],
]
export function tailJoin(u: number, s: number) {
  let i = 0
  while (i < TAIL.length - 2 && u > TAIL[i + 1][0]) i++
  const a = TAIL[i],
    b = TAIL[i + 1],
    r = clamp((u - a[0]) / (b[0] - a[0]))
  return V(BREAK, mix(a[1], b[1], r), s * mix(a[2], b[2], r))
}
