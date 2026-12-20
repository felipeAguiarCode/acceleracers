import { V, mix, smooth, spline, clamp, PI } from './geometry'
const EDGE = [
  [0, -2.308, 0.389],
  [0.155, -2.303, 0.393],
  [0.35, -2.27, 0.405],
  [0.665, -2.161, 0.449],
  [0.802, -2.1, 0.472],
  [0.88, -2.018, 0.495],
  [0.911, -1.94, 0.519],
  [0.93, -1.818, 0.542],
]
export function noseEdge(z: number) {
  const a = Math.abs(z)
  return V(spline(EDGE, a), spline(EDGE, a, 2), z)
}
const FLANK = [
  [-2.025, 0.494],
  [-1.818, 0.6],
  [-1.58, 0.69],
  [-1.34, 0.758],
  [-1.156, 0.799],
]
export function hoodWidth(x: number) {
  return spline(FLANK, x)
}
export const screenBase = (u: number) =>
  V(-1.39 + 0.234 * u * u, spline(haunch, 0.799 * Math.abs(u)), 0.799 * u)
const haunch = [
  [0, 0.773],
  [0.35, 0.781],
  [0.628, 0.8],
  [0.799, 0.816],
  [0.851, 0.804],
  [0.9, 0.772],
  [0.93, 0.738],
]
export function noseSkin(x: number, z: number) {
  const a = Math.abs(z),
    p = noseEdge(z)
  const baseX = screenBase(clamp(a / 0.799)).x
  const t = clamp((x - p.x) / (baseX - p.x))
  const crest = Math.max(0, 1 - Math.abs(a - mix(0.428, 0.356, t)) / 0.052) ** 2
  const y =
    mix(p.y, spline(haunch, a), t) +
    t * (1 - t) * (0.107 + 0.24 * smooth(0.55, 0.86, a)) +
    0.013 * crest * smooth(0.29, 0.4, t) * smooth(1, 0.88, t)
  return V(x, y, z)
}
export const TOP = 0.695,
  END = 1.805
export function hatch(u: number, v: number) {
  const w = mix(0.565, 0.59, v)
  return V(
    mix(TOP, END, v),
    mix(1.087, 0.844, v) - 0.02 * Math.sin(Math.PI * v) + 0.01 * (1 - u * u) * (1 - v),
    w * u,
  )
}
export function hoodEdge(a: number) {
  if (a <= 0.494)
    return spline(
      [
        [0, -2.07],
        [0.069, -2.07],
        [0.122, -2.108],
        [0.202, -2.099],
        [0.354, -2.064],
        [0.494, -2.025],
      ],
      a,
    )
  let lo = -2.025,
    hi = -1.156
  for (let j = 0; j < 19; j++) {
    const mid = (lo + hi) / 2
    if (hoodWidth(mid) < a) lo = mid
    else hi = mid
  }
  return hi
}
export const hood = (a: number, v: number) =>
  noseSkin(mix(hoodEdge(Math.abs(a)), screenBase(a / 0.799).x, v), a)
// Belt moulding, outer shoulder and lower flanks. The last section matches the tail cap.
const BELT = [
  [-1.156, 0.816, 0.799],
  [-0.878, 0.754, 0.842],
  [-0.382, 0.785, 0.827],
  [0.28, 0.854, 0.789],
  [0.596, 0.882, 0.762],
  [0.91, 0.922, 0.744],
  [1.275, 0.901, 0.802],
  [1.68, 0.866, 0.816],
  [END, 0.861, 0.817],
]
export const belt = (x: number, s: number) => V(x, spline(BELT, x), s * spline(BELT, x, 2))
const SHOULDER = [
  [-1.156, 0.738, 0.93],
  [-0.913, 0.67, 0.919],
  [-0.6, 0.664, 0.909],
  [0.46, 0.765, 0.911],
  [0.878, 0.828, 0.944],
  [1.28, 0.857, 0.947],
  [1.63, 0.801, 0.947],
  [END, 0.759, 0.949],
]
export const ridge = (x: number, s: number) =>
  x < -1.156 ? noseSkin(x, s * 0.93) : V(x, spline(SHOULDER, x), s * spline(SHOULDER, x, 2))
export function shoulder(x: number, s: number, t: number) {
  const a = belt(x, s),
    b = ridge(x, s)
  const p = a.clone().lerp(b, t)
  const curve = Math.sin(Math.PI * t)
  p.y += curve * (0.007 + 0.009 * smooth(0.34, 1.085, x))
  p.z += s * curve * (0.011 + 0.035 * smooth(0.48, 1, x))
  if (x < -0.9) {
    const q = noseSkin(-1.156, s * mix(0.799, 0.93, t))
    const ref = belt(-1.156, s).lerp(ridge(-1.156, s), t)
    ref.y += curve * 0.007
    ref.z += s * curve * 0.011
    p.addScaledVector(q.sub(ref), 1 - smooth(-1.156, -0.899, x))
  }
  if (x > 1.44) {
    const target =
      t < 0.64
        ? V(x, 0.861, 0.817 * s).lerp(V(x, 0.816, 0.923 * s), t / 0.64)
        : V(x, 0.816, 0.923 * s).lerp(V(x, 0.759, 0.949 * s), (t - 0.64) / 0.36)
    p.lerp(target, smooth(1.44, END, x))
  }
  return p
}
export const base = (x: number) => 0.133 + 0.041 * smooth(1.47, END, x)
export const sill = (x: number) => 0.207 + 0.046 * (x + 0.91)
const STANCE = [
  [-1.818, 0.94],
  [-1.58, 0.953],
  [-1.31, 0.961],
  [-0.96, 0.946],
  [-0.59, 0.912],
  [-0.08, 0.899],
  [0.448, 0.905],
  [0.932, 0.951],
  [1.32, 0.962],
  [1.68, 0.96],
  [END, 0.949],
]
export function skin(x: number, y: number, s: number, extra = 0) {
  const p = ridge(x, 1),
    w = spline(STANCE, x)
  const h = clamp((y - 0.388) / (p.y - 0.388)),
    d = clamp((0.388 - y) / (0.388 - base(x)))
  let z = mix(w, p.z, h ** 2.7) - 0.035 * d ** 2
  const center = smooth(-1.23, -0.787, x) * smooth(1.136, 0.608, x)
  const channel = 0.311 + 0.047 * (x + 0.9)
  z -=
    center *
    (0.064 * smooth(channel + 0.115, channel - 0.079, y) +
      0.014 * smooth(p.y - 0.122, p.y - 0.015, y))
  z += 0.0045 * center * smooth(0.056, 0, Math.abs(y - channel))
  const arch =
    Math.hypot(Math.abs(x) - 1.31, Math.max(0, y - (x < 0 ? 0.328 : 0.346))) -
    (x < 0 ? 0.364 : 0.382)
  z += 0.0068 * smooth(0.05, 0.019, arch) * smooth(0, 0.08, p.y - y)
  const front =
    y > 0.338 ? mix(0.94, 0.93, (y - 0.338) / 0.204) : mix(0.91, 0.94, (y - 0.133) / 0.205)
  z = mix(z, front, smooth(-1.731, -1.818, x))
  const end =
    y > 0.681
      ? mix(0.953, 0.949, (y - 0.681) / 0.078)
      : y > 0.412
        ? mix(0.949, 0.953, (y - 0.412) / 0.269)
        : y > 0.243
          ? mix(0.933, 0.949, (y - 0.243) / 0.169)
          : mix(0.898, 0.933, (y - 0.174) / 0.069)
  z = mix(z, end, smooth(1.715, END, x))
  return V(x, y, (z + extra) * s)
}
export const DOOR_A = -0.898,
  DOOR_B = 0.32
export function crease(end: number, t: number) {
  return end ? 0.206 + 0.261 * (1 - (1 - t) ** 1.39) : -0.871 - 0.02 * Math.sin(t * PI) + 0.017 * t
}
export function doorSide(x: number, t: number, s: number) {
  return skin(x, mix(sill(x), ridge(x, s).y, t), s)
}
export const shoulderX = (end: number, t: number) =>
  end ? mix(DOOR_B, 0.467, t) : mix(DOOR_A, -0.854, t)
