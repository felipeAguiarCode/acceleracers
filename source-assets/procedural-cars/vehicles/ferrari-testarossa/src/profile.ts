import { V, clamp, mix, smooth, spline, bell } from './geometry'
// x, crown, shoulder, shoulder half width, widest half width, lower edge
const SECTIONS = [
  [-2.158, 0.552, 0.542, 0.811, 0.885, 0.111],
  [-2, 0.588, 0.585, 0.811, 0.889, 0.109],
  [-1.745, 0.638, 0.646, 0.811, 0.889, 0.102],
  [-1.52, 0.675, 0.712, 0.816, 0.901, 0.109],
  [-1.32, 0.708, 0.745, 0.818, 0.902, 0.119],
  [-1.125, 0.74, 0.755, 0.812, 0.895, 0.123],
  [-0.805, 0.758, 0.752, 0.806, 0.885, 0.125],
  [-0.32, 0.768, 0.763, 0.804, 0.88, 0.127],
  [0.03, 0.779, 0.774, 0.812, 0.903, 0.128],
  [0.36, 0.792, 0.787, 0.842, 0.941, 0.129],
  [0.51, 0.814, 0.799, 0.861, 0.959, 0.129],
  [0.8, 0.843, 0.818, 0.89, 0.979, 0.13],
  [1.08, 0.851, 0.834, 0.907, 0.987, 0.13],
  [1.4, 0.856, 0.838, 0.91, 0.988, 0.13],
  [1.715, 0.85, 0.824, 0.904, 0.981, 0.13],
]
export const edge = (x: number) => spline(SECTIONS, x, 2)
export const span = (x: number) => spline(SECTIONS, x, 3)
export const sills = (x: number) => spline(SECTIONS, x, 5)
export function crown(x: number, z: number) {
  const mid = spline(SECTIONS, x, 1)
  const t = clamp(Math.abs(z) / span(x))
  return mix(mid, edge(x), smooth(0.41, 0.97, t)) + 0.006 * (1 - t * t) * smooth(-2.158, -1.6, x)
}
export const hood = (x: number, z: number) => V(x, crown(x, z), z)
const FRONT = [
  [0.102, 0.835],
  [0.14, 0.854],
  [0.178, 0.867],
  [0.265, 0.881],
  [0.355, 0.887],
  [0.448, 0.89],
  [0.482, 0.889],
]
const BACK = [
  [0.13, 0.892],
  [0.172, 0.932],
  [0.205, 0.953],
  [0.32, 0.974],
  [0.465, 0.981],
  [0.516, 0.981],
  [0.61, 0.978],
  [0.73, 0.967],
  [0.794, 0.948],
  [0.824, 0.904],
]
export const crease = (x: number) => 0.482 + 0.034 * clamp((x + 1.745) / 3.46)
export const skirt = (x: number) => 0.178 + 0.027 * clamp((x + 1.745) / 3.46)
export function width(x: number, y: number) {
  const a = crease(x),
    b = span(x),
    c = spline(SECTIONS, x, 4),
    h = edge(x)
  const u = clamp((y - a) / (h - a))
  const bottom =
    c - (0.051 + 0.008 * smooth(-0.6, 0.6, x)) * Math.pow(clamp((a - y) / (a - sills(x))), 2)
  const upper = b + (c - b) * Math.pow(Math.max(0, 1 - u * u), 0.435)
  const basic = y < a ? bottom : upper
  const m = mix(basic, y > 0.482 ? basic : spline(FRONT, y), 1 - smooth(-1.745, -1.47, x))
  return mix(m, spline(BACK, y), smooth(1.51, 1.715, x))
}
export const wall = (x: number, y: number, s: number) => V(x, y, s * width(x, y))
export const cutEnd = (y: number) => 0.796 - 0.052 * ((y - 0.48) / 0.235) ** 2
export const halfInlet = (x: number) =>
  Math.min(0.232, 0.216 * Math.pow(Math.max(0.000021, (x + 0.675) / 1.201), 0.391))
export function depth(x: number, y: number) {
  const fromEdge = halfInlet(x) - Math.abs(y - 0.499)
  const lip = smooth(0, 0.029, fromEdge) * smooth(0, 0.04, cutEnd(y) - x)
  return Math.max(0, width(x, y) - 0.762) * lip * smooth(-0.671, 0.636, x)
}
export function panel(x: number, y: number, s: number) {
  const p = wall(x, y, s)
  p.z -= s * depth(x, y)
  return p
}
export function arch(x: number) {
  const rear = x > 0,
    r = rear ? 0.38 : 0.365,
    axle = rear ? 1.275 : -1.275
  const dx = Math.abs(x - axle)
  return (rear ? 0.336 : 0.323) + Math.sqrt(Math.max(0, r * r - dx * dx)) + 0.002 * bell(dx, 0, 0.15)
}
