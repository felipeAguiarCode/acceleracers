import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { V, add, mix, patch, sweep, smooth, clamp, PI, mat, oval, type Finish } from './geometry'

const FRONT = -1.738,
  REAR = 1.733,
  STEP = 0.262,
  HUB = 0.28,
  RADIUS = 0.323
const STAMP = 'Mille side'
const bottom = (x: number) =>
  0.192 + 0.043 * smooth(1.441, 1.61, Math.abs(x)) + 0.009 * smooth(0.69, 0.985, x)
const top = (x: number) =>
  x < -0.652
    ? mix(0.717, 0.841, (x - FRONT) / 1.086)
    : x < -0.59
      ? mix(0.841, 0.861, (x + 0.652) / 0.062)
      : mix(0.861, 0.873, (x + 0.59) / 2.323)
const edgeZ = (x: number) =>
  x < -0.652
    ? 0.674
    : x < -0.59
      ? mix(0.674, 0.737, (x + 0.652) / 0.062)
      : mix(0.737, 0.75, (x + 0.59) / 2.323)
const jamb = (i: number, t: number) =>
  i ? 0.621 - 0.011 * t - 0.022 * smooth(0.058, 0, t) : -0.59 + 0.018 * smooth(0.05, 0, t)
const out = (x: number, y: number) => {
  const w = 0.77 - 0.038 * smooth(-1.419, FRONT, x) - 0.006 * smooth(1.54, REAR, x)
  const radius = Math.hypot(
    Math.min(Math.abs(x + 1.115), Math.abs(x - 1.247)),
    Math.max(0, y - HUB),
  )
  const flare = 0.0158 * (1 - smooth(0.32, 0.363, radius))
  const fold = 0.571 + 0.012 * x,
    belt = top(x)
  const val =
    w +
    flare -
    0.015 * clamp((fold - y) / 0.33) -
    0.012 * smooth(0.262, 0.257, y) -
    0.006 * smooth(0.228, 0.204, y)
  const centre = smooth(-1.03, -0.79, x) * smooth(1.121, 0.88, x)
  const swage = centre * (0.005 * smooth(0.425, 0.43, y) - 0.005 * smooth(0.435, 0.442, y))
  const taper = 0.012 * clamp((y - fold) / (belt - fold))
  const corner = smooth(belt - 0.044, belt, y)
  return mix(val + swage - taper, edgeZ(x), corner ** 2)
}
export const point = (x: number, y: number, s: number, d = 0) => V(x, y, s * (out(x, y) + d))
type Surface = (u: number, v: number) => T.Vector3
function metal(g: T.Group, f: Finish, s: number, surface: Surface, steps = 55, rows = 86) {
  const obj = patch(g, STAMP, f.paint, steps, rows, surface, s < 0)
  const { position, normal } = obj.geometry.attributes,
    d = 0.00035
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      y = position.getY(i)
    const dx = (out(x + d, y) - out(x - d, y)) / (2 * d),
      dy = (out(x, y + d) - out(x, y - d)) / (2 * d)
    const n = V(-dx, -dy, s).normalize()
    normal.setXYZ(i, n.x, n.y, n.z)
  }
}
export function box(
  g: T.Object3D,
  name: string,
  m: T.Material,
  x: number,
  y: number,
  z: number,
  l: number,
  h: number,
  w: number,
  r = 0.004,
) {
  return add(g, name, new RoundedBoxGeometry(l, h, w, 2, r), m, x, y, z)
}
const door = (i: number, v: number, s: number) => {
  const x = jamb(i, v)
  return point(x, mix(STEP, top(x), v), s)
}
function quarter(g: T.Group, f: Finish, s: number) {
  for (const x0 of [-1.115, 1.247]) {
    const arch = (u: number) =>
      point(x0 - RADIUS * Math.cos(PI * u), HUB + RADIUS * Math.sin(PI * u), s)
    const lip = (t: number) =>
      t < 0.08
        ? point(x0 - RADIUS, mix(bottom(x0 - RADIUS), HUB, t / 0.08), s)
        : t > 0.92
          ? point(x0 + RADIUS, mix(HUB, bottom(x0 + RADIUS), (t - 0.92) / 0.08), s)
          : arch((t - 0.08) / 0.84)
    metal(
      g,
      f,
      s,
      (u, v) => {
        const p = arch(u)
        return point(p.x, mix(p.y, top(p.x), v), s)
      },
      100,
      76,
    )
    sweep(g, 'Arch hem', f.paint, 0.0026, lip, 150)
    patch(g, STAMP, f.paint, 156, 2, (u, v) => lip(u).add(V(0, 0, -0.016 * v * s)))
    patch(g, 'Wheelhouse', f.seal, 156, 3, (u, v) => {
      const p = lip(u)
      p.z = mix(p.z - 0.015 * s, 0.519 * s, v)
      return p
    })
    patch(g, 'Wheel tub', f.seal, 84, 4, (u, v) => {
      const p = arch(u)
      return V(p.x, mix(0.18, p.y, v), 0.519 * s)
    })
  }
  const a = -1.115 + RADIUS,
    b = 1.247 - RADIUS
  for (const [x, y] of [
    [FRONT, -1.115 - RADIUS],
    [a, b],
    [1.247 + RADIUS, REAR],
  ]) {
    const middle = x === a
    metal(
      g,
      f,
      s,
      (u, v) => {
        const at = mix(x, y, u)
        return point(at, mix(bottom(at), middle ? STEP : top(at), v), s)
      },
      middle ? 88 : 25,
      middle ? 12 : 77,
    )
    patch(g, 'Under sill', f.paint, 42, 3, (u, v) => {
      const xx = mix(x, y, u)
      const p = point(xx, bottom(xx), s)
      return p.lerp(V(xx, p.y - 0.005, 0.495 * s), v)
    })
  }
  for (const i of [0, 1]) {
    const flank = i ? b : a
    metal(
      g,
      f,
      s,
      (u, v) => {
        const x = i ? mix(jamb(i, v), flank, u) : mix(flank, jamb(i, v), u)
        return point(x, mix(STEP, top(x), v), s)
      },
      i ? 48 : 84,
    )
    patch(g, 'Door jamb', f.paint, 75, 3, (u, v) =>
      door(i, u, s).add(V((i ? 1 : -1) * 0.017 * v, -0.013 * v * u ** 7, -s * 0.096 * v)),
    )
    sweep(g, 'Jamb rubber', f.seal, 0.01, (t) =>
      door(i, t, s).add(V(i ? 0.014 : -0.014, -0.009, -s * 0.071)),
    )
    patch(g, 'Inner wall', f.dark, 49, 4, (u, v) => {
      const p = door(i, u, s)
      return V(mix(p.x + (i ? 0.016 : -0.016), flank, v), p.y - 0.014 * u ** 6, s * 0.67)
    })
  }
  patch(g, 'Sill step', f.paint, 32, 6, (u, v) =>
    door(0, 0, s)
      .lerp(door(1, 0, s), u)
      .lerp(V(mix(-0.584, 0.608, u), 0.232, s * 0.64), v),
  )
  box(g, 'Scuff plate', f.dark, 0.013, 0.251, 0.686 * s, 1.025, 0.022, 0.052, 0.009)
  sweep(g, 'Rocker crease', f.seal, 0.00142, (t) => point(mix(a, b, t), 0.26, s, 0.0006))
  sweep(g, 'Fender seam', f.seal, 0.00185, (t) => {
    const x = mix(FRONT, -0.598, t)
    return point(x, mix(0.682, 0.762, t), s, 0.001)
  })
  // Reinforcement shelf underneath each fixed quarter window.
  patch(g, 'Quarter shelf', f.dark, 54, 3, (u, v) => {
    const x = mix(0.611, REAR, u)
    return point(x, top(x), s).lerp(V(x, top(x) - 0.022, 0.642 * s), v)
  })
  patch(g, 'Cargo side trim', f.dark, 36, 4, (u, v) =>
    V(mix(0.634, 1.725, u), mix(0.624, 0.85, v), s * 0.656),
  )
  box(g, 'Quarter lining', f.dark, 0.772, 0.458, 0.665 * s, 0.226, 0.357, 0.06, 0.015)
  if (s > 0) {
    const pos = (u: number, v: number) => {
      const t = PI * 2 * u
      return point(
        1.278 + 0.063 * v * Math.cos(t),
        0.743 + 0.063 * v * Math.sin(t),
        s,
        0.001 + 0.003 * v,
      )
    }
    sweep(g, 'Filler surround', f.seal, 0.0044, (t) => pos(t, 1))
    patch(g, 'Locking cap', f.dark, 54, 5, (u, v) => pos(u, 0.012 + 0.968 * v))
    const p = pos(0, 0)
    box(g, 'Fuel cap grip', f.dark, p.x, p.y, p.z + 0.008, 0.088, 0.021, 0.022, 0.006).rotation.z =
      -0.23
    oval(g, 'Fuel lock', f.chrome, p.add(V(0, 0, 0.019)), 0.008, 0.008, 0.002, 16)
  }
}
export function createBody(body: T.Group, f: Finish) {
  const carpet = mat(0x24252a, 0.015, 0.91)
  box(body, 'Floor pan', f.seal, 0, 0.197, 0, 3.51, 0.032, 1.028, 0.015)
  box(body, 'Front carpet', carpet, 0.032, 0.216, 0, 1.57, 0.043, 1.381, 0.009)
  box(body, 'Firewall', f.seal, -0.648, 0.543, 0, 0.034, 0.627, 1.321, 0.012)
  box(body, 'Rear riser', f.seal, 1.208, 0.318, 0, 0.942, 0.209, 1.032, 0.005)
  for (const s of [-1, 1]) quarter(body, f, s)
}
function mirror(g: T.Group, f: Finish, s: number) {
  const base = V(-0.471, 0.936, s * 0.74)
  const shell = mat(0x1e1f21, 0.11, 0.36)
  box(g, 'Mirror arm', f.dark, -0.467, 0.918, 0.797 * s, 0.077, 0.045, 0.139, 0.02).rotation.y =
    0.12 * s
  box(g, 'Mirror boot', f.seal, base.x, 0.932, base.z, 0.113, 0.095, 0.04, 0.017)
  const cap = new T.Group()
  cap.position.set(-0.462, 0.955, s * 0.875)
  cap.rotation.y = -s * 0.27
  g.add(cap)
  box(cap, 'Mirror housing', shell, 0, 0, 0, 0.091, 0.122, 0.198, 0.035)
  box(cap, 'Mirror lip', f.seal, 0.035, 0.002, 0, 0.031, 0.115, 0.192, 0.014)
  box(cap, 'Mirror silver', mat(0x9eacbc, 0.84, 0.12), 0.048, 0.003, 0, 0.008, 0.092, 0.163, 0.01)
}
function doorCard(g: T.Group, f: Finish, s: number) {
  const cloth = mat(0x48494c, 0.01, 0.91)
  const plastic = mat(0x292c30, 0.01, 0.53)
  box(g, 'Door card', plastic, 0.009, 0.554, 0.697 * s, 1.138, 0.521, 0.048, 0.025)
  box(g, 'Card fabric', cloth, -0.014, 0.602, 0.67 * s, 1.032, 0.218, 0.015, 0.007)
  box(g, 'Door pocket', f.dark, -0.139, 0.394, 0.649 * s, 0.714, 0.098, 0.056, 0.021)
  box(g, 'Stowage recess', f.seal, -0.149, 0.439, 0.648 * s, 0.673, 0.01, 0.038, 0.004)
  box(g, 'Armrest', plastic, 0.065, 0.535, 0.627 * s, 0.426, 0.054, 0.088, 0.023)
  box(g, 'Door pull', f.dark, -0.071, 0.581, 0.626 * s, 0.043, 0.127, 0.044, 0.016).rotation.z =
    -0.61
  box(g, 'Release bezel', f.seal, -0.168, 0.724, 0.663 * s, 0.132, 0.062, 0.034, 0.012)
  box(g, 'Interior latch', plastic, -0.171, 0.724, 0.645 * s, 0.088, 0.027, 0.028, 0.007)
  const disc = (
    name: string,
    m: T.Material,
    x: number,
    y: number,
    z: number,
    r: number,
    w: number,
  ) => {
    add(g, name, new T.CylinderGeometry(r, r, w, 24), m, x, y, z * s).rotation.x = PI / 2
  }
  disc('Manual winder', f.dark, -0.299, 0.584, 0.65, 0.028, 0.036)
  box(g, 'Winder handle', f.dark, -0.345, 0.554, 0.626 * s, 0.137, 0.016, 0.019, 0.007).rotation.z =
    0.6
  disc('Winder knob', plastic, -0.401, 0.515, 0.603, 0.018, 0.038)
  disc('Speaker', f.seal, -0.464, 0.414, 0.665, 0.072, 0.022)
  for (let j = -7; j <= 7; j++)
    box(
      g,
      'Speaker grating',
      plastic,
      -0.464,
      0.414 + 0.008 * j,
      0.652 * s,
      0.124 * Math.sqrt(1 - (j / 8) ** 2),
      0.0035,
      0.004,
      0.001,
    )
}
export function buildDoor(g: T.Group, f: Finish, s: number) {
  const face = (u: number, v: number) => {
    const x = mix(jamb(0, v), jamb(1, v), u)
    return point(x, mix(STEP, top(x), v), s)
  }
  metal(g, f, s, face, 92, 113)
  for (const i of [0, 1]) {
    sweep(g, 'Door shutline', f.seal, 0.0026, (v) => face(i, v))
    patch(g, 'Door hem', f.paint, 68, 5, (u, v) =>
      face(i, u).add(V((i ? -1 : 1) * 0.019 * v, 0, -s * 0.072 * v)),
    )
    patch(g, 'Door fold', f.paint, 45, 4, (u, v) =>
      face(u, i).lerp(V(mix(-0.575, 0.608, u), i ? 0.811 : 0.29, 0.688 * s), v),
    )
  }
  sweep(g, 'Lower joint', f.seal, 0.0023, (t) => face(t, 0))
  // The two-door Uno uses a vertical recessed pull in its trailing edge.
  patch(g, 'Finger pocket', f.seal, 10, 33, (u, v) =>
    point(0.606 - (0.01 + 0.041 * Math.sin(v * PI) ** 0.64) * u, 0.606 + 0.123 * v, s, 0.003),
  )
  box(g, 'Vertical latch', f.dark, 0.598, 0.668, s * 0.778, 0.022, 0.114, 0.017, 0.006)
  const lock = point(0.554, 0.785, s, 0.004)
  oval(g, 'Latch gasket', f.seal, lock, 0.021, 0.021, 0.005, 22)
  oval(g, 'Key cylinder', f.chrome, lock.clone().add(V(0, 0, s * 0.004)), 0.016, 0.016, 0.006, 24)
  box(g, 'Keyway', f.seal, lock.x, lock.y, lock.z + 0.01 * s, 0.002, 0.013, 0.002, 0.001)
  mirror(g, f, s)
  doorCard(g, f, s)
}
