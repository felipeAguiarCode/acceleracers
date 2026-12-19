import { V, spline, mix } from './geometry'
// t from inner (centreline at front, trunk seam at back) to outer. Positive z.
export const FRONT = -0.716,
  REAR = 1.538
export const STRIP_TOP = 0.496,
  STRIP_BOTTOM = 0.456
export function trunkEdge(x: number) {
  return V(x, 0.845 - 0.025 * (x - 1.317), 0.629)
}
export function joinFront(t: number) {
  const z = 0.793 * t
  return V(
    FRONT,
    spline(
      [
        [0, 0.788],
        [0.46, 0.782],
        [0.665, 0.781],
        [0.746, 0.778],
        [0.784, 0.774],
        [0.793, 0.768],
      ],
      z,
    ),
    z,
  )
}
export function joinRear(t: number) {
  return V(
    REAR,
    spline(
      [
        [0, trunkEdge(REAR).y],
        [0.62, 0.838],
        [0.906, 0.833],
        [1, 0.818],
      ],
      t,
    ),
    mix(0.629, 0.794, t),
  )
}
// side function uses height y in metres, NOT normalized, sill .143. Strip sits 0.005 outward.
export function sideFront(y: number) {
  return V(
    FRONT,
    y,
    spline(
      [
        [0.143, 0.775],
        [0.2, 0.781],
        [0.245, 0.783],
        [0.351, 0.806],
        [0.456, 0.816],
        [0.496, 0.816],
        [0.687, 0.805],
        [0.768, 0.793],
      ],
      y,
    ),
  )
}
export function sideRear(y: number) {
  return V(
    REAR,
    y,
    spline(
      [
        [0.143, 0.773],
        [0.22, 0.78],
        [0.282, 0.8],
        [0.456, 0.816],
        [0.496, 0.817],
        [0.684, 0.812],
        [0.818, 0.794],
      ],
      y,
    ),
  )
}
