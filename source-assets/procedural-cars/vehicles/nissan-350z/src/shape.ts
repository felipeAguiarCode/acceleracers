import { V, mix, smooth, bell, spline, clamp, PI } from './geometry'
export const FRONT = -1.72,
  REAR = 1.718,
  AXLE = 1.325,
  STEP = 0.267
// x, belt line height, upper half width, max half width, sill height.
const SECTIONS = [
  [FRONT, 0.753, 0.729, 0.866, 0.16],
  [-1.564, 0.817, 0.735, 0.89, 0.156],
  [-1.342, 0.862, 0.742, 0.903, 0.151],
  [-1.119, 0.867, 0.764, 0.895, 0.149],
  [-0.919, 0.866, 0.781, 0.877, 0.146],
  [-0.66, 0.876, 0.798, 0.866, 0.147],
  [-0.515, 0.883, 0.808, 0.864, 0.148],
  [-0.204, 0.902, 0.807, 0.858, 0.149],
  [0.154, 0.924, 0.8, 0.859, 0.152],
  [0.464, 0.941, 0.794, 0.865, 0.156],
  [0.775, 0.953, 0.79, 0.879, 0.161],
  [1.04, 0.961, 0.778, 0.901, 0.171],
  [1.325, 0.966, 0.767, 0.9075, 0.182],
  [1.524, 0.963, 0.753, 0.9, 0.202],
  [REAR, 0.957, 0.739, 0.882, 0.245],
]
export const baseY = (x: number) => spline(SECTIONS, x, 4)
export const topY = (x: number) => spline(SECTIONS, x, 1)
export const topZ = (x: number) => spline(SECTIONS, x, 2)
export const crown = (x: number, s: number) => V(x, topY(x), s * topZ(x))
const low = [
  [0, 0.065],
  [0.044, 0.029],
  [0.105, 0.019],
  [0.17, 0.02],
  [0.245, 0.013],
  [0.48, 0.01],
  [0.758, 0.006],
  [0.93, 0.002],
  [1, 0],
]
// The belt crease fades out over the wheel housings.
export function section(x: number, y: number) {
  const base = baseY(x),
    top = topY(x),
    width = spline(SECTIONS, x, 3)
  const shoulder = spline(
    [
      [-1.72, 0.517],
      [-1.36, 0.56],
      [-0.866, 0.648],
      [-0.625, 0.669],
      [0.505, 0.708],
      [0.948, 0.701],
      [1.351, 0.636],
      [REAR, 0.643],
    ],
    x,
  )
  const waisted = smooth(-1.19, -0.651, x) * smooth(1.211, 0.59, x)
  const r = Math.sqrt(
    (Math.abs(x) - AXLE) ** 2 + (Math.max(y, x < 0 ? 0.33 : 0.339) - (x < 0 ? 0.33 : 0.339)) ** 2,
  )
  const rim = bell(r, 0.381, 0.073)
  const dif = width - topZ(x)
  const dy = y - shoulder
  const arc = (dy + Math.hypot(dy, 0.014)) * 0.5
  const rise = clamp(arc / (top - shoulder + 0.000049 / (top - shoulder)))
  const q = clamp((y - base) / (shoulder - base))
  const lower = spline(low, q) * (1 - 0.21 * rim)
  const upper =
    dif * mix(1 - Math.sqrt(Math.max(0, 1 - rise ** 2)), rise * 0.557 + rise ** 2 * 0.443, waisted)
  const flare = bell(Math.abs(x), AXLE, 0.365)
  return (
    width -
    upper -
    lower +
    0.0112 * rim * smooth(0.005, 0.156, top - y) * (1 - 0.52 * flare) -
    0.0042 * bell(y, base + 0.163, 0.022) * waisted -
    0.0017 * bell(r, 0.462, 0.048) * smooth(0.04, 0.116, top - y)
  )
}
export const side = (x: number, y: number, s: number, off = 0) => V(x, y, s * (section(x, y) + off))
const HOOD = [
  [-1.927, 0.651, 0.48],
  [-1.72, 0.738, 0.534],
  [-1.54, 0.8, 0.572],
  [-1.325, 0.847, 0.612],
  [-1, 0.889, 0.664],
  [-0.795, 0.903, 0.695],
  [-0.66, 0.908, 0.711],
]
export const hoodWidth = (x: number) => spline(HOOD, x, 2)
export function hood(x: number, z: number) {
  const t = clamp((x + 1.927) / 1.267),
    w = hoodWidth(x),
    q = Math.abs(z) / w
  const line = 0.162 + 0.162 * t
  const rib =
    (0.0078 * bell(Math.abs(z), line, 0.019) - 0.002 * bell(Math.abs(z), line + 0.031, 0.019)) *
    smooth(0, 0.175, t) *
    smooth(1.16, 0.92, t)
  return V(x, spline(HOOD, x) - (0.009 + 0.012 * Math.sin(t * PI * 0.73)) * q * q + rib, z)
}
export function fender(x: number, t: number, s: number) {
  const a = hood(x, s * hoodWidth(x)),
    b = crown(x, s)
  const p = a.lerp(b, t)
  p.y += 0.012 * Math.sin(t * PI) * smooth(-1.72, -1.39, x) * smooth(-0.68, -1.19, x)
  return p
}
export function deck(x: number, z: number) {
  const u = 1.718 - x
  return V(x, topY(x) + (0.038 + 0.175 * u) * (1 - (z / topZ(x)) ** 2), z)
}
