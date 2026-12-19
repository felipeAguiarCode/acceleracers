import { V, clamp, mix, smooth, spline } from './geometry'

// Body stations in metres. The mesh is split along the black waist moulding.
// Longitudinal position, crown, fender height, crown half-span, outer radius, waist, floor.
const STATIONS = [
  [-2.304, 0.431, 0.435, 0.54, 0.72, 0.398, 0.083],
  [-2.172, 0.48, 0.512, 0.63, 0.765, 0.398, 0.083],
  [-2.017, 0.511, 0.573, 0.685, 0.895, 0.398, 0.083],
  [-1.894, 0.541, 0.615, 0.71, 0.929, 0.398, 0.083],
  [-1.73, 0.577, 0.673, 0.738, 0.945, 0.398, 0.081],
  [-1.525, 0.607, 0.737, 0.756, 0.962, 0.434, 0.091],
  [-1.295, 0.637, 0.787, 0.77, 0.97, 0.459, 0.095],
  [-1.107, 0.669, 0.779, 0.776, 0.963, 0.479, 0.099],
  [-0.926, 0.699, 0.749, 0.785, 0.946, 0.492, 0.103],
  [-0.776, 0.72, 0.728, 0.79, 0.932, 0.5, 0.105],
  [-0.501, 0.722, 0.712, 0.77, 0.914, 0.515, 0.105],
  [-0.196, 0.728, 0.72, 0.756, 0.907, 0.535, 0.108],
  [0.14, 0.75, 0.739, 0.751, 0.914, 0.555, 0.109],
  [0.444, 0.789, 0.764, 0.756, 0.933, 0.57, 0.111],
  [0.631, 0.832, 0.782, 0.766, 0.958, 0.581, 0.111],
  [0.85, 0.867, 0.801, 0.779, 0.979, 0.595, 0.111],
  [1.04, 0.877, 0.821, 0.79, 0.99, 0.604, 0.112],
  [1.263, 0.865, 0.832, 0.803, 0.993, 0.614, 0.112],
  [1.493, 0.844, 0.814, 0.826, 0.987, 0.624, 0.113],
  [1.738, 0.81, 0.776, 0.868, 0.97, 0.635, 0.113],
]
export const top = (x: number) => spline(STATIONS, x, 1)
export const edge = (x: number) => spline(STATIONS, x, 2)
export const span = (x: number) => spline(STATIONS, x, 3)
export const envelope = (x: number) => spline(STATIONS, x, 4)
export const waist = (x: number) => spline(STATIONS, x, 5)
export const floor = (x: number) => spline(STATIONS, x, 6)
export const lineWidth = (x: number) => 0.009 + 0.008 * clamp((x + 1.73) / 1.71)
export const sill = (x: number) =>
  spline(
    [
      [-1.73, 0.112],
      [-1.1, 0.13],
      [-0.8, 0.137],
      [0.9, 0.151],
      [1.738, 0.165],
    ],
    x,
  )
const FRONT = [
  [0.081, 0.909],
  [0.109, 0.918],
  [0.126, 0.921],
  [0.218, 0.932],
  [0.317, 0.945],
  [0.383, 0.946],
  [0.398, 0.945],
]
const REAR = [
  [0.113, 0.881],
  [0.165, 0.925],
  [0.214, 0.941],
  [0.313, 0.958],
  [0.415, 0.967],
  [0.48, 0.97],
  [0.547, 0.966],
  [0.672, 0.954],
  [0.73, 0.934],
  [0.758, 0.908],
  [0.776, 0.868],
]
export function crown(x: number, z: number) {
  const q = Math.abs(z) / span(x)
  const dip = 0.045 * smooth(-2.1, -1.325, x) * (1 - smooth(-1.22, -0.844, x))
  return mix(top(x), edge(x), smooth(0.24, 1, q)) - dip * Math.sin(Math.min(q, 1) * Math.PI) ** 2
}
export const skin = (x: number, z: number) => V(x, crown(x, z), z)
export function width(x: number, y: number) {
  const a = waist(x),
    f = floor(x),
    w = envelope(x)
  const u = clamp((y - a) / (edge(x) - a))
  const v = clamp((a - y) / (a - f))
  const upper = span(x) + (w - span(x)) * Math.sqrt(Math.max(0, 1 - u * u))
  const pinch = 0.038 * smooth(-1.25, -0.82, x) * (1 - smooth(0.91, 1.25, x))
  const lower =
    w -
    0.048 * v * v -
    pinch * Math.sin(Math.PI * v) ** 2 +
    0.017 * Math.exp(-(((v - 0.855) / 0.097) ** 2))
  const base = mix(y < a ? lower : upper, spline(FRONT, y), y <= 0.398 ? 1 - smooth(-1.73, -1.48, x) : 0)
  return mix(base, spline(REAR, y), smooth(1.528, 1.738, x))
}
export const wall = (x: number, y: number, s: number) => V(x, y, s * width(x, y))
export const A = -0.776,
  B = 0.444
export function doorRear(y: number) {
  return spline(
    [
      [0.245, 0.21],
      [0.27, 0.264],
      [0.305, 0.298],
      [0.42, 0.344],
      [0.68, 0.445],
      [0.768, 0.428],
    ],
    y,
  )
}
export function doorFront(y: number) {
  return spline(
    [
      [0.245, -0.688],
      [0.253, -0.725],
      [0.285, -0.768],
      [0.346, -0.781],
      [0.54, -0.785],
      [0.681, -0.786],
      [0.75, -0.77],
    ],
    y,
  )
}
export function arch(x: number) {
  const radius = x < 0 ? 0.366 : 0.384
  const t = (Math.abs(x) - 1.29) / radius
  return (x < 0 ? 0.327 : 0.339) + Math.sqrt(Math.max(0, 1 - t * t)) * radius
}
export function inletLo(x: number) {
  const k = clamp((x + 0.723) / 1.46)
  return mix(0.275, 0.194, smooth(0, 0.57, k)) + 0.16 * k ** 4
}
export const inletHi = (x: number) => 0.385 + 0.041 * clamp((x + 0.723) / 1.46)
export function flute(x: number, y: number) {
  const lo = inletLo(x),
    hi = inletHi(x)
  const t = clamp((y - lo) / (hi - lo))
  const ramp = smooth(-0.758, -0.64, x) * smooth(0, 0.27, t) * smooth(0.995, 0.77, t)
  return ramp * (0.027 + 0.071 * smooth(-0.142, 0.572, x)) * (1 - smooth(0.71, 0.763, x))
}
export function panel(x: number, y: number, s: number) {
  const p = wall(x, y, s)
  p.z -= s * flute(x, y)
  return p
}
