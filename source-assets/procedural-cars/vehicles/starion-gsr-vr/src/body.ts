import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import {
  add,
  V,
  mix,
  clamp,
  sweep,
  trace,
  patch,
  mat,
  PI,
  oval,
  smooth,
  bell,
  tex,
  type Finish,
} from './geometry'
import { edgeY, edgeZ, sillY, belt, side, top, AXLE, FRONT, REAR } from './shape'

export const A = -0.625,
  B = 0.607,
  STEP = 0.204
const rear = (t: number) => B + 0.154 * (1 - smooth(0, 0.555, t)) + 0.011 * smooth(0.7, 1, t)
const front = (t: number) => A + 0.017 * (1 - t) ** 2
const surface = (x: number, v: number, s: number) => side(x, mix(STEP, edgeY(x), v), s)
export const doorPoint = (u: number, v: number, s: number) => surface(mix(front(v), rear(v), u), v, s)
const crown = (x: number, s: number) => side(x, edgeY(x), s)
export const windFoot = (u: number) => top(mix(-0.757, A, u * u), edgeZ(A) * u)
export const AXIAL = 'Starion side'
const corner = (x: number, s: number, t: number) => side(x, mix(sillY(x), edgeY(x), t), s)

function opening(body: T.Group, f: Finish, s: number, cx: number) {
  const r = cx < 0 ? 0.3515 : 0.357,
    h = 0.316
  const edge = (u: number, delta = 0) => {
    const a = PI * clamp((u - 0.113) / 0.774),
      t = clamp(Math.min(u, 1 - u) / 0.113)
    const x = cx - (r + delta + 0.021 * (1 - t)) * Math.cos(a)
    const y = mix(sillY(x), h, t) + (r + delta) * Math.sin(a)
    return side(x, y, s)
  }
  const outside = (u: number, v: number) => {
    const p = edge(u)
    const y = mix(p.y, edgeY(p.x), v)
    const pt = side(p.x, y, s)
    const d = Math.hypot(pt.x - cx, Math.max(0, pt.y - h)) - r
    const w = (cx < 0 ? 0.861 : 0.864) - 0.031 * (1 - smooth(0.15, 0.409, y))
    pt.z = mix(
      pt.z,
      s * w,
      (1 - smooth(0.013, 0.068, d)) * (1 - smooth(0.72, 1, v)) * smooth(0, 0.044, Math.min(u, 1 - u)),
    )
    return pt
  }
  patch(body, AXIAL, f.paint, 120, 40, outside, s < 0)
  const liner = (u: number) => edge(u).setZ(s * (cx < 0 ? 0.557 : 0.552))
  patch(body, 'Rolled arch return', f.paint, 112, 2, (u, v) =>
    outside(u, 0).add(V(0, 0, -0.027 * s * v)),
  )
  patch(body, 'Wheel housing', f.dark, 108, 3, (u, v) =>
    outside(u, 0)
      .add(V(0, 0, -0.026 * s))
      .lerp(liner(u), v),
  )
  patch(body, 'Wheel housing liner', f.seal, 105, 1, (u, v) => liner(u).lerp(V(cx, h, 0.555 * s), v))
  sweep(body, 'Arch lip', f.paint, 0.0031, (t) => outside(t, 0), 112)
  return [edge(0).x, edge(1).x]
}
function molding(g: T.Group, f: Finish, s: number, x0: number, x1: number) {
  const line = (t: number, d: number, z = 0) => {
    const x = mix(x0, x1, t)
    return side(x, belt(x) + d, s).add(V(0, 0, s * z))
  }
  patch(g, 'Side rub strip', f.paint, 55, 9, (u, v) =>
    line(u, 0.038 * (v - 0.5), 0.0065 * Math.sin(v * PI) ** 0.4),
  )
  sweep(g, 'Rub strip seam', f.seal, 0.0016, (t) => line(t, -0.02))
  sweep(g, 'Rub strip seam', f.dark, 0.0011, (t) => line(t, 0.019))
}
function jamb(body: T.Group, f: Finish, s: number, fn: (t: number) => number) {
  patch(body, 'Door jamb', f.paint, 37, 6, (t, v) => {
    const a = surface(fn(t), t, s)
    return a.lerp(V(a.x, a.y, s * 0.716), v)
  })
  sweep(body, 'Door rubber', f.seal, 0.009, (t) => surface(fn(t), t, s).setZ(s * 0.734))
}
function hardware(body: T.Group, f: Finish, s: number) {
  const marker = side(-0.773, 0.582, s)
  oval(body, 'Marker trim', f.seal, marker, 0.036, 0.022, 0.006, 20)
  oval(
    body,
    'Amber repeater',
    mat(0xf9810b, 0.29, 0.203),
    marker.add(V(0, 0, 0.005 * s)),
    0.03,
    0.017,
    0.007,
    20,
  )
  if (s < 0) {
    const fuel = (u: number, v: number) => {
      const x = 1.485 + 0.219 * u - 0.008 * (1 - 2 * u) * (1 - (2 * v - 1) ** 10)
      return side(x, 0.714 + 0.151 * v, s).add(V(0, 0, -0.001))
    }
    for (const k of [0, 1]) {
      sweep(body, 'Fuel flap seam', f.seal, 0.0022, (t) => fuel(k, t))
      sweep(body, 'Fuel flap seam', f.seal, 0.0022, (t) => fuel(t, k))
    }
    oval(body, 'Fuel lid lock', f.dark, fuel(0.78, 0.8), 0.013, 0.013, 0.005, 12)
  }
  const badge = mat(0xffffff, 0.32, 0.26)
  badge.name = 'GSR-VR badge'
  badge.map = tex(576, 114, (c) => {
    c.fillStyle = '#111419'
    c.fillRect(0, 0, 576, 114)
    c.fillStyle = '#f4f6fe'
    c.font = 'italic 900 93px Arial'
    c.fillText('GSR-', 10, 92, 309)
    c.fillStyle = '#fa3224'
    c.fillText('VR', 325, 92, 218)
  })
  patch(body, 'Model tag', badge, 14, 5, (u, v) =>
    side(0.728 + s * (u - 0.5) * 0.146, 0.661 + v * 0.029, s).add(V(0, 0, s * 0.0028)),
  )
}
export function createBody(body: T.Group, f: Finish) {
  add(body, 'Underbody', new RoundedBoxGeometry(3.99, 0.058, 1.172, 2, 0.015), f.seal, 0, 0.152, 0)
  for (const s of [-1, 1]) {
    const [a, b] = opening(body, f, s, -AXLE),
      [c, d] = opening(body, f, s, AXLE)
    for (const [p, q] of [
      [FRONT, a],
      [d, REAR],
    ])
      patch(body, AXIAL, f.paint, 21, 40, (u, v) => corner(mix(p, q, u), s, v), s < 0)
    patch(body, AXIAL, f.paint, 30, 45, (u, v) => surface(mix(b, front(v), u), v, s), s < 0)
    patch(body, AXIAL, f.paint, 34, 42, (u, v) => surface(mix(rear(v), c, u), v, s), s < 0)
    patch(
      body,
      AXIAL,
      f.paint,
      88,
      6,
      (u, v) => {
        const x = mix(b, c, u)
        return side(x, mix(sillY(x), STEP, v), s)
      },
      s < 0,
    )
    patch(body, 'Sill return', f.paint, 48, 3, (u, v) => {
      const x = mix(b, c, u)
      return side(x, STEP, s).lerp(V(x, 0.206, 0.717 * s), v)
    })
    patch(body, 'Skirt lip', f.dark, 48, 4, (u, v) => {
      const x = mix(b, c, u)
      return side(x, sillY(x), s).add(V(0, -0.011 * v, s * 0.004 * v))
    })
    patch(body, 'Belly', f.dark, 44, 2, (u, v) => {
      const x = mix(b, c, u)
      return side(x, sillY(x), s).lerp(V(x, 0.128, 0.57 * s), v)
    })
    add(
      body,
      'Door step',
      new RoundedBoxGeometry(1.46, 0.061, 0.099, 2, 0.015),
      f.dark,
      0.065,
      0.186,
      0.693 * s,
    )
    add(
      body,
      'Sill plate',
      new RoundedBoxGeometry(0.97, 0.009, 0.066, 1, 0.004),
      f.chrome,
      0.071,
      0.219,
      0.703 * s,
    )
    jamb(body, f, s, front)
    jamb(body, f, s, rear)
    for (const k of [0, 1]) sweep(body, 'Door shut line', f.seal, 0.003, (t) => doorPoint(k, t, s))
    sweep(body, 'Door sill line', f.seal, 0.0027, (t) => doorPoint(t, 0, s))
    for (const [start, end] of [
      [FRONT, -AXLE - 0.294],
      [-AXLE + 0.304, A],
      [B, AXLE - 0.297],
      [AXLE + 0.297, REAR],
    ])
      molding(body, f, s, start, end)
    // Fender top wraps around the corners of the cowl to the A-pillars.
    patch(body, 'Front wing', f.paint, 60, 22, (u, v) => {
      const w = mix(0.552, edgeZ(A), v)
      const x = mix(FRONT, windFoot(w / edgeZ(A)).x, u)
      return top(x, mix(0.552, edgeZ(x), v) * s)
    })
    sweep(body, 'Bonnet gap', f.seal, 0.0025, (t) =>
      top(mix(FRONT, windFoot(0.552 / edgeZ(A)).x, t), 0.552 * s),
    )
    for (const x of [-0.739, 0.766]) {
      add(
        body,
        'Cabin side trim',
        new RoundedBoxGeometry(0.199, 0.51, 0.085, 2, 0.013),
        f.dark,
        x,
        0.472,
        0.704 * s,
      )
    }
    hardware(body, f, s)
    sweep(body, 'Fender line', f.paint, 0.0025, (t) => crown(mix(FRONT, A, t), s))
  }
}
export function createDoor(door: T.Group, f: Finish, s: number) {
  const skin = (u: number, v: number) => doorPoint(u, v, s)
  patch(door, AXIAL, f.paint, 73, 56, skin, s < 0)
  molding(door, f, s, A + 0.005, B)
  const panel = mat(0x222229, 0.108, 0.601)
  panel.name = 'Textured vinyl'
  const inner = (u: number, v: number) =>
    skin(u, v)
      .setZ(s * (0.735 - 0.008 * bell(v, 0.339, 0.12)))
      .add(V(0, 0.012 - 0.032 * v, 0))
  patch(door, 'Interior panel', panel, 40, 28, inner, s > 0)
  for (const k of [0, 1]) {
    patch(door, 'Door return', f.paint, 36, 3, (u, v) => skin(k, u).lerp(inner(k, u), v))
    patch(door, 'Door cap', k ? f.dark : f.paint, 45, 3, (u, v) => skin(u, k).lerp(inner(u, k), v))
    sweep(door, 'Door seal', f.seal, 0.007, (t) => inner(k, t))
  }
  const rect = (
    m: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    r = 0.005,
  ) => add(door, 'Door trim', new RoundedBoxGeometry(w, h, d, 2, r), m, x, y, z * s)
  rect(f.dark, -0.002, 0.535, 0.752, 1.167, 0.173, 0.017)
  rect(mat(0x9b2026, 0.11, 0.54), -0.005, 0.596, 0.739, 1.158, 0.009, 0.009, 0.003)
  rect(panel, 0.019, 0.424, 0.719, 0.802, 0.062, 0.082, 0.016)
  rect(f.seal, -0.226, 0.557, 0.736, 0.197, 0.057, 0.021)
  rect(f.chrome, -0.231, 0.559, 0.721, 0.145, 0.025, 0.014)
  trace(door, 'Door pull', f.dark, 0.021, [
    V(-0.077, 0.435, 0.694 * s),
    V(-0.136, 0.524, 0.689 * s),
    V(-0.136, 0.524, 0.738 * s),
  ])
  for (const [r, z, m] of [
    [0.074, 0.749, f.seal],
    [0.065, 0.745, panel],
    [0.054, 0.741, f.dark],
  ] as const)
    add(
      door,
      'Door speaker',
      new T.CylinderGeometry(r, r, 0.009, 40),
      m,
      -0.453,
      0.347,
      z * s,
    ).rotation.x = PI / 2
  const p = side(0.497, 0.733, s)
  rect(f.seal, p.x, p.y, p.z * s + 0.004, 0.171, 0.048, 0.012, 0.004)
  rect(f.dark, p.x, p.y + 0.006, p.z * s + 0.009, 0.153, 0.025, 0.013)
  const lock = side(0.563, 0.662, s)
  oval(door, 'Lock rim', f.dark, lock, 0.016, 0.016, 0.005, 18)
  oval(door, 'Cylinder', f.chrome, lock.add(V(0, 0, s * 0.004)), 0.011, 0.011, 0.003, 14)
}
