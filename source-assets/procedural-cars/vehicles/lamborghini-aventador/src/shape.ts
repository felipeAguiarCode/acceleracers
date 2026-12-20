import { V, mix, smooth, spline, clamp, PI } from './geometry'
const EDGE = [
  [0, -2.504, 0.381],
  [0.2, -2.49, 0.39],
  [0.422, -2.438, 0.412],
  [0.688, -2.375, 0.427],
  [0.81, -2.327, 0.447],
  [0.9, -2.216, 0.466],
  [0.948, -2.072, 0.499],
  [0.969, -1.89, 0.532],
]
export function noseEdge(z: number) {
  return V(spline(EDGE, Math.abs(z)), spline(EDGE, Math.abs(z), 2), z)
}
const FLANK = [
  [-2.186, 0.461],
  [-1.94, 0.55],
  [-1.7, 0.642],
  [-1.476, 0.745],
  [-1.331, 0.81],
]
export const hoodWidth = (x: number) => spline(FLANK, x)
const HAUNCH = [
  [0, 0.761],
  [0.32, 0.763],
  [0.64, 0.784],
  [0.81, 0.797],
  [0.882, 0.781],
  [0.935, 0.762],
  [0.969, 0.728],
]
export const screenBase = (u: number) =>
  V(-1.605 + 0.274 * u * u, spline(HAUNCH, 0.81 * Math.abs(u)), 0.81 * u)
export function noseSkin(x: number, z: number) {
  const a = Math.abs(z),
    p = noseEdge(z),
    t = clamp((x - p.x) / (screenBase(clamp(a / 0.81)).x - p.x))
  const crease = (center: number, r: number) => Math.max(0, 1 - Math.abs(a - center) / r)
  const dip =
    -0.023 * crease(mix(0.284, 0.444, t), 0.24) + 0.009 * crease(mix(0.271, 0.39, t), 0.035)
  const y =
    mix(p.y, spline(HAUNCH, a), t) +
    t * (1 - t) * (0.087 + 0.19 * smooth(0.55, 0.864, a)) +
    (dip + 0.013 * crease(0.793, 0.092)) * smooth(0.05, 0.32, t) * smooth(1, 0.79, t)
  return V(x, y, z)
}
export const TOP = 0.665,
  END = 1.944
export function hatch(u: number, v: number) {
  const w = mix(0.546, 0.59, v)
  return V(
    mix(TOP, END, v),
    mix(1.069, 0.837, v) - 0.014 * Math.sin(PI * v) + 0.013 * (1 - Math.abs(u)) * (1 - v),
    w * u,
  )
}
export function hoodEdge(a: number) {
  if (a <= 0.461)
    return spline(
      [
        [0, -2.191],
        [0.098, -2.184],
        [0.154, -2.218],
        [0.246, -2.224],
        [0.461, -2.186],
      ],
      a,
    )
  let lo = -2.186,
    hi = -1.331
  for (let i = 0; i < 19; i++) {
    const mid = (lo + hi) * 0.5
    if (hoodWidth(mid) < a) lo = mid
    else hi = mid
  }
  return hi
}
export const hood = (a: number, v: number) =>
  noseSkin(mix(hoodEdge(Math.abs(a)), screenBase(a / 0.81).x, v), a)
// The three lengthwise lines separate the glass, the folded shoulder and the door.
const BELT = [
  [-1.331, 0.797, 0.81],
  [-0.936, 0.698, 0.867],
  [-0.515, 0.727, 0.836],
  [0.228, 0.813, 0.785],
  [0.602, 0.853, 0.769],
  [0.9, 0.885, 0.755],
  [1.297, 0.887, 0.812],
  [1.77, 0.86, 0.826],
  [END, 0.858, 0.834],
]
export const belt = (x: number, s: number) => V(x, spline(BELT, x), s * spline(BELT, x, 2))
const SHOULDERS = [
  [-1.331, 0.728, 0.969],
  [-1.13, 0.709, 0.97],
  [-0.954, 0.616, 0.949],
  [-0.738, 0.617, 0.945],
  [0.2, 0.701, 0.928],
  [0.682, 0.765, 0.962],
  [1.027, 0.807, 1.003],
  [1.3, 0.84, 1.012],
  [1.592, 0.826, 0.992],
  [END, 0.755, 0.967],
]
export const ridge = (x: number, s: number) =>
  x < -1.331 ? noseSkin(x, s * 0.969) : V(x, spline(SHOULDERS, x), s * spline(SHOULDERS, x, 2))
export function shoulder(x: number, s: number, t: number) {
  const a = belt(x, s),
    b = ridge(x, s)
  const p = a.clone().lerp(b, t)
  const curve = Math.sin(Math.PI * t)
  p.y += curve * (0.005 + 0.021 * smooth(0.4, 1.14, x))
  p.z += s * curve * (0.004 + 0.024 * smooth(0.48, 1, x))
  if (x < -0.95) {
    const q = noseSkin(-1.331, s * mix(0.81, 0.969, t))
    const ref = belt(-1.331, s).lerp(ridge(-1.331, s), t)
    ref.y += curve * 0.005
    ref.z += s * curve * 0.004
    p.addScaledVector(q.sub(ref), 1 - smooth(-1.331, -0.955, x))
  }
  const chamfer = 0.62
  const fold = t < chamfer ? t / chamfer : (1 - t) / (1 - chamfer)
  p.y += 0.011 * (fold - curve * 0.46) * smooth(-0.883, -0.65, x) * smooth(0.917, 0.612, x)
  if (x > 1.48) {
    const target =
      t < 0.64
        ? V(x, 0.858, 0.834 * s).lerp(V(x, 0.813, 0.932 * s), t / 0.64)
        : V(x, 0.813, 0.932 * s).lerp(V(x, 0.755, 0.967 * s), (t - 0.64) / 0.36)
    p.lerp(target, smooth(1.48, END, x))
  }
  return p
}
export const base = (x: number) => 0.122 + 0.058 * smooth(1.5, END, x)
export const sill = (x: number) => 0.203 + 0.069 * (x + 0.96)
const STANCE = [
  [-1.89, 0.982],
  [-1.569, 0.99],
  [-1.35, 1.002],
  [-1.043, 0.991],
  [-0.93, 0.969],
  [-0.613, 0.937],
  [-0.1, 0.913],
  [0.183, 0.874],
  [0.478, 0.964],
  [0.769, 0.993],
  [1.109, 1.007],
  [1.39, 1.01],
  [1.749, 1.002],
  [END, 0.984],
]
export function skin(x: number, y: number, s: number, extra = 0) {
  const p = ridge(x, 1),
    w = spline(STANCE, x)
  const h = clamp((y - 0.34) / (p.y - 0.34)),
    d = clamp((0.34 - y) / (0.34 - base(x)))
  let z = mix(w, p.z, h ** 2.1) - 0.042 * d ** 1.7
  const center = smooth(-1.121, -0.889, x) * smooth(0.669, 0.312, x)
  const line = 0.278 + 0.069 * (x + 0.96)
  z -= center * (0.029 * smooth(line + 0.076, line - 0.039, y) + 0.039 * smooth(0, 0.1, p.y - y))
  z +=
    center *
    (0.014 * smooth(0.07, 0, Math.abs(y - line)) -
      0.018 * smooth(0.045, 0.0, Math.abs(y - (line + 0.049))))
  const arch =
    Math.hypot(Math.abs(x) - 1.35, Math.max(0, y - (x < 0 ? 0.331 : 0.355))) -
    (x < 0 ? 0.366 : 0.393)
  z += 0.0085 * smooth(0.05, 0.018, arch) * smooth(0, 0.068, p.y - y)
  const front =
    y > 0.341 ? mix(0.982, 0.969, (y - 0.341) / 0.191) : mix(0.947, 0.982, (y - 0.122) / 0.219)
  z = mix(z, front, smooth(-1.758, -1.89, x))
  const end =
    y > 0.681
      ? mix(0.969, 0.967, (y - 0.681) / 0.074)
      : y > 0.412
        ? mix(0.984, 0.969, (y - 0.412) / 0.269)
        : y > 0.243
          ? mix(0.951, 0.984, (y - 0.243) / 0.169)
          : mix(0.929, 0.951, (y - 0.18) / 0.063)
  z = mix(z, end, smooth(1.748, END, x))
  return V(x, y, (z + extra) * s)
}
export const DOOR_A = -0.921,
  DOOR_B = 0.235
export function crease(end: number, t: number) {
  return end
    ? 0.17 + 0.173 * t + 0.009 * Math.sin(t * PI)
    : -0.856 - 0.063 * t - 0.008 * Math.sin(t * PI)
}
export function doorSide(x: number, t: number, s: number) {
  return skin(x, mix(sill(x), ridge(x, s).y, t), s)
}
export const shoulderX = (end: number, t: number) =>
  end ? mix(DOOR_B, 0.343, t) : mix(DOOR_A, -0.919, t)
export const blade = (t: number) => 0.482 + 0.265 * t - 0.031 * Math.sin(PI * t)
