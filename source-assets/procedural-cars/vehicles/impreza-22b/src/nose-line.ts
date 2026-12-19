import { V, spline } from './geometry'
// Hood shut line shared by the nose moulding, lamp tops and fender caps.
const NOSE = [
  [0, -2.055, 0.715, 0],
  [0.38, -2.045, 0.716, 0.341],
  [0.52, -2.032, 0.708, 0.465],
  [0.8, -1.985, 0.7, 0.661],
  [0.9, -1.937, 0.704, 0.681],
  [0.96, -1.871, 0.713, 0.692],
  [1, -1.68, 0.742, 0.704],
]
export function noseEdge(t: number, s: number) {
  return V(spline(NOSE, t), spline(NOSE, t, 2), s * spline(NOSE, t, 3))
}
