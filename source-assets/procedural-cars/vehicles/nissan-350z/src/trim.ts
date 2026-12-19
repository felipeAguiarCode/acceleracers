import * as T from 'three'
import { V, PI, mat, trace, oval, sweep, patch, tex, spline, type Finish } from './geometry'
import { crown, side } from './shape'

const silver = mat(0xbdc2ca, 0.675, 0.285)
silver.name = 'Satin aluminium'
const mirrorGlass = mat(0xa2b8c4, 0.964, 0.068)
mirrorGlass.name = 'Mirror glass'
function emblem() {
  const m = mat(0xffffff, 0.415, 0.291)
  m.name = 'Z fender medallion'
  m.map = tex(384, 384, (c) => {
    c.fillStyle = '#10141a'
    c.fillRect(0, 0, 384, 384)
    const rim = c.createLinearGradient(190, 28, 198, 350)
    for (const [st, col] of [
      [0, 'white'],
      [0.38, '#cdd2dd'],
      [0.5, '#838c98'],
      [0.76, 'white'],
      [1, '#dbe2ec'],
    ] as const)
      rim.addColorStop(st, col)
    c.strokeStyle = rim
    c.lineWidth = 15
    c.beginPath()
    c.arc(192, 192, 182, 0, PI * 2)
    c.stroke()
    c.fillStyle = rim
    c.fill(new Path2D('M82 88 H322 L309 109 L116 261 H274 L254 292 H44 L58 269 L251 118 H62Z'))
    for (let i = 0; i < 3; i++) {
      c.beginPath()
      c.arc(156 + i * 36, 192, 7.7, 0, PI * 2)
      c.fillStyle = '#171a20'
      c.fill()
    }
  })
  return m
}
let medallion: T.MeshStandardMaterial | undefined
export function addSideDetails(body: T.Group, f: Finish, s: number) {
  const ring = (r: number, t: number, d: number) =>
    side(-0.748 + s * r * Math.cos(t * 2 * PI), 0.594 + r * Math.sin(t * 2 * PI), s, d)
  const face = (medallion ??= emblem())
  const disc = patch(body, 'Z fender medallion', face, 54, 6, (u, v) =>
    ring(0.038 * (v + 0.0001), u, 0.005 + 0.002 * (1 - v * v)),
  )
  const uv = disc.geometry.attributes.uv
  for (let i = 0; i < uv.count; i++) {
    const t = uv.getX(i) * 2 * PI,
      r = uv.getY(i) * 0.501
    uv.setXY(i, 0.5 + r * Math.cos(t), 0.5 + r * Math.sin(t))
  }
  sweep(body, 'Fender bezel', f.chrome, 0.0025, (t) => ring(0.039, t, 0.004), 64)
  sweep(body, 'Backing', f.seal, 0.003, (t) => ring(0.039, t, 0.002), 64)
  if (s < 0) {
    const circle = (t: number) =>
      side(1.571 + 0.084 * Math.cos(t * 2 * PI), 0.722 + 0.079 * Math.sin(t * 2 * PI), s, 0.0007)
    sweep(body, 'Petrol flap', f.seal, 0.0021, circle, 68)
    sweep(
      body,
      'Flap lip',
      f.paint,
      0.0019,
      (t) => {
        const p = circle(t)
        return side(1.571 + 0.955 * (p.x - 1.571), 0.722 + 0.953 * (p.y - 0.722), s, 0.0009)
      },
      68,
    )
  }
}
export function addHandle(door: T.Group, f: Finish, s: number) {
  const bead = (x: number, y: number, d: number) => side(0.717 + x + y * 0.121, 0.803 + y, s, d)
  // The recess follows the contour of the door and the swept-back sash.
  const plate = (m: T.Material, w: number, h: number, d: number, rise: number, shift = 0) => {
    const pt = (u: number, v: number) => {
      const t = v * 2 - 1
      return bead(
        shift + (u * 2 - 1) * w * (0.935 + 0.065 * Math.sqrt(1 - t * t) - 0.062 * t ** 12),
        t * h,
        d + rise * Math.sin(PI * u) ** 0.45 * Math.sin(PI * v) ** 0.3,
      )
    }
    patch(door, 'Door pull', m, 18, 30, pt, s < 0)
    for (const e of [0, 1]) {
      sweep(door, 'Grip rim', m, 0.0017, (t) => pt(e, t))
      sweep(door, 'Grip rim', m, 0.0016, (t) => pt(t, e))
    }
  }
  plate(f.dark, 0.045, 0.105, 0.0017, 0.004)
  plate(silver, 0.041, 0.1, 0.004, 0.0055)
  plate(f.dark, 0.023, 0.075, 0.01, 0.002, 0.012)
  plate(silver, 0.023, 0.088, 0.0125, 0.017, -0.013)
  const p = bead(-0.01, 0.072, 0.024)
  if (s > 0) {
    oval(door, 'Barrel', f.dark, p, 0.009, 0.009, 0.0025, 20)
    oval(door, 'Keyway', f.chrome, p.clone().add(V(0, 0, 0.002)), 0.0068, 0.0068, 0.002, 16)
    sweep(door, 'Slot', f.seal, 0.001, (t) => p.clone().add(V(0, t * 0.007 - 0.003, 0.004)), 8)
  }
}
export function addMirror(door: T.Group, f: Finish, s: number) {
  const base = crown(-0.31, s)
  oval(door, 'Mirror base', f.dark, base, 0.118, 0.027, 0.044, 32)
  trace(door, 'Mirror arm', f.dark, 0.024, [
    base,
    V(-0.308, 0.93, 0.862 * s),
    V(-0.301, 0.943, 0.921 * s),
  ])
  const sections = [
    [0, -0.023, 0.016, 0.012],
    [0.06, -0.019, 0.046, 0.024],
    [0.18, -0.012, 0.069, 0.046],
    [0.38, 0.001, 0.08, 0.056],
    [0.59, 0.005, 0.083, 0.058],
    [0.813, 0.008, 0.074, 0.053],
    [0.936, 0.009, 0.057, 0.042],
    [0.987, 0.007, 0.032, 0.024],
    [1, 0.006, 0.0001, 0.0001],
  ]
  const cover = (u: number, t: number) => {
    const theta = 2 * PI * u,
      x = spline(sections, t),
      w = spline(sections, t, 2),
      h = spline(sections, t, 3)
    return V(
      -0.292 + x + (Math.cos(theta) > 0 ? 0.57 : 1) * w * Math.cos(theta),
      0.966 + h * Math.sin(theta) + 0.004 * t,
      s * (0.843 + 0.206 * t),
    )
  }
  patch(door, 'Mirror housing', f.paint, 58, 41, cover)
  const glass = (t: number, r: number) => {
    const a = 2 * PI * t
    const z = 0.946 + 0.093 * r * Math.cos(a)
    return V(-0.231 + (z - 0.946) * 0.064 - 0.007 * r * r, 0.967 + 0.048 * r * Math.sin(a), s * z)
  }
  patch(door, 'Mirror gasket', f.dark, 56, 5, (u, v) => glass(u, 1.109 * v).add(V(-0.0045, 0, 0)))
  patch(door, 'Mirror glass', mirrorGlass, 56, 8, (u, v) => glass(u, v))
  sweep(door, 'Mirror gasket', f.dark, 0.005, (u) => glass(u, 1.032), 61)
}
