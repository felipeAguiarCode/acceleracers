import * as T from 'three'
import {
  V,
  add,
  mix,
  patch,
  sweep,
  spline,
  smooth,
  trace,
  mat,
  PI,
  type Finish,
  oval,
} from './geometry'
import { windshield } from './canopy'
import { crown } from './body'
import { brow } from './bumper'

const PROFILE = [
  [-2.19, 0.69],
  [-2.12, 0.699],
  [-1.96, 0.743],
  [-1.86, 0.771],
  [-1.64, 0.82],
  [-1.34, 0.875],
  [-1.1, 0.912],
  [-0.85, 0.937],
  [-0.74, 0.936],
]
const WIDTH = 0.628
const EXTENT = 0.817
function bonnet(u: number, t: number) {
  const a = brow(WIDTH * u),
    b = windshield(EXTENT * u, 0)
  const p = a.clone().lerp(b, t)
  const profile = (x: number) => spline(PROFILE, x)
  const ridge = 0.351 + 0.515 * t
  const relief =
    0.014 * (1 - u * u) -
    0.004 * smooth(0.91, 1, Math.abs(u)) +
    0.016 * smooth(0.195, 0, Math.abs(Math.abs(u) - ridge))
  p.y =
    profile(p.x) +
    (a.y - profile(a.x)) * (1 - smooth(0, 0.267, t)) +
    (b.y - profile(b.x)) * smooth(0.748, 1, t) +
    relief * Math.sin(PI * t)
  return p
}
function wingSurface(u: number, t: number, s: number) {
  const z = mix(WIDTH, 0.72, u) * s,
    a = brow(z),
    b = windshield(mix(EXTENT, 1, u) * s, 0)
  const edge = brow(s * 0.72)
  const x = mix(edge.x, -0.74, t)
  const outer =
    x < -1.86 ? edge.clone().lerp(crown(-1.86, s), (x - edge.x) / (-1.86 - edge.x)) : crown(x, s)
  const p = bonnet(s, t).lerp(outer, u)
  const first = brow(s * WIDTH).lerp(edge, u)
  const last = windshield(s * EXTENT, 0).lerp(windshield(s, 0), u)
  p.addScaledVector(a.sub(first), 1 - smooth(0, 0.32, t)).addScaledVector(
    b.sub(last),
    smooth(0.792, 1, t),
  )
  p.y += 0.012 * Math.sin(PI * t) * Math.sin(PI * u)
  return p
}

// Single smooth sheet, separated from both wings at the actual bonnet shut line.
function shell(g: T.Group, f: Finish) {
  patch(g, 'Hood panel', f.paint, 116, 72, (u, v) => bonnet(2 * u - 1, v))
  const lining = mat(0x171a1f, 0.08, 0.87)
  lining.name = 'Bonnet acoustic insulation'
  patch(
    g,
    'Sound insulation',
    lining,
    64,
    38,
    (u, v) => bonnet(2 * u - 1, v).add(V(0, -0.016, 0)),
    true,
  )
  scoop(g, f)
  for (const s of [-1, 1]) {
    for (const fn of [
      (t: number) => bonnet(s, t),
      (t: number) => bonnet(2 * t - 1, (1 + s) * 0.5),
    ]) {
      patch(g, 'Hood edge', f.paint, 78, 3, (u, v) => fn(u).add(V(0, -0.016 * v, 0)))
      sweep(g, 'Panel gap', f.seal, 0.0031, fn, 96)
    }
    sweep(g, 'Pressed stiffener', f.dark, 0.011, (t) =>
      bonnet(s * (0.87 - 0.059 * Math.sin(t * PI)), mix(0.062, 0.935, t)).add(V(0, -0.018, 0)),
    )
    sweep(g, 'Crossmember', f.dark, 0.0085, (t) =>
      bonnet(mix(-0.86, 0.86, t), s === 1 ? 0.062 : 0.935).add(V(0, -0.018, 0)),
    )
    oval(g, 'Washer jet', f.dark, bonnet(s * 0.447, 0.914), 0.016, 0.006, 0.011, 15)
  }
  add(g, 'Latch reinforcement', new T.BoxGeometry(0.026, 0.012, 0.097), f.dark, -1.997, 0.713, 0)
  trace(g, 'Latch', f.chrome, 0.004, [
    V(-1.997, 0.721, -0.023),
    V(-1.997, 0.666, -0.019),
    V(-1.997, 0.666, 0.019),
    V(-1.997, 0.721, 0.023),
  ])
}
export function createNose(body: T.Group, car: T.Group, f: Finish, merge: (g: T.Group) => void) {
  const pivot = new T.Group(),
    hood = new T.Group()
  pivot.name = 'Hood'
  pivot.position.set(-0.765, 0.927, 0)
  car.add(pivot)
  shell(hood, f)
  merge(hood)
  hood.name = 'Hood skin'
  hood.position.copy(pivot.position).negate()
  pivot.add(hood)
  const stays: ((angle: number) => void)[] = []
  for (const s of [-1, 1]) {
    patch(body, 'Front wing', f.paint, 28, 96, (u, t) => wingSurface(u, t, s), s < 0)
    patch(body, 'Apron', f.paint, 80, 5, (u, v) =>
      bonnet(s, 0.126 + 0.874 * u).add(V(0, -0.225 * v, s * 0.016 * v)),
    )
    sweep(body, 'Rubber strip', f.seal, 0.006, (t) =>
      bonnet(s, 0.126 + 0.874 * t).add(V(0, -0.028, -s * 0.005)),
    )
    patch(body, 'Rear cowl', f.dark, 32, 4, (u, v) =>
      windshield(u * s, 0).add(V(0.007 - 0.043 * v, -0.134 * v, 0)),
    )
    const base = V(-1.194, 0.73, 0.59 * s)
    const anchor = bonnet(0.942 * s, 0.738).add(V(0, -0.027, 0))
    oval(hood, 'Hinge bracket', f.dark, anchor, 0.032, 0.012, 0.016)
    const lift = new T.Group()
    lift.name = s === 1 ? 'FrontStay_L' : 'FrontStay_R'
    lift.position.copy(base)
    car.add(lift)
    const rod = add(
      lift,
      s === 1 ? 'FrontRam_L' : 'FrontRam_R',
      new T.CylinderGeometry(0.004, 0.004, 1, 14),
      f.chrome,
    )
    add(lift, 'Lift cylinder', new T.CylinderGeometry(0.008, 0.008, 0.176, 16), f.dark, 0, 0.088)
    stays.push((angle: number) => {
      const dir = anchor
        .clone()
        .sub(pivot.position)
        .applyAxisAngle(V(0, 0, 1), angle)
        .add(pivot.position)
        .sub(base)
      rod.scale.y = dir.length()
      rod.position.y = rod.scale.y / 2
      lift.quaternion.setFromUnitVectors(V(0, 1, 0), dir.normalize())
    })
  }
  const move = (t: number) => {
    const angle = -1.09 * t
    pivot.rotation.z = angle
    stays.forEach((fn) => fn(angle))
  }
  move(0)
  return move
}

// The sealed duct leading to the top-mounted intercooler has a curved mouth,
// a rolled rim and separate vertical vanes set back from the opening.
function scoop(g: T.Group, f: Finish) {
  const front = (u: number) => 0.532 + 0.024 * u * u
  const ground = (u: number, v: number) =>
    bonnet((0.535 - 0.044 * v) * u, mix(front(u), 0.879 - 0.021 * u * u, v))
  const roof = (u: number, v: number) => {
    const p = ground(u, v)
    const up = Math.pow(Math.max(0, 1 - u ** 10), 0.319)
    p.y += 0.096 * up * (1 - v) ** 1.3 * (1 - 0.062 * u * u) + 0.002
    return p
  }
  patch(g, 'Hood scoop', f.paint, 142, 40, (u, v) => roof(2 * u - 1, v))
  const lip = (u: number, v: number) => {
    const a = 2 * PI * u
    const z = Math.cos(a),
      y = Math.sin(a)
    const max = Math.max(Math.abs(z), Math.abs(y))
    const outer = ground(z / max, 0).lerp(roof(z / max, 0), 0.5 + (y / max) * 0.5)
    const w = 0.871 * Math.sign(z) * Math.abs(z) ** 0.33
    const h = Math.sign(y) * Math.abs(y) ** 0.49
    const inner = ground(w, 0)
    inner.y += 0.0435 + 0.03 * h - 0.005 * w * w
    inner.x += 0.002 - 0.002 * h
    const p = outer.lerp(inner, v)
    p.x -= 0.009 * Math.sin(PI * v)
    return p
  }
  patch(g, 'Hood lip', f.paint, 184, 9, lip)
  const span = (u: number) => lip(u, 1)
  const mouth = (u: number, v: number) => span(u).add(V(0.057 * v, -0.001 * v, 0))
  patch(g, 'Hood duct', f.dark, 144, 8, mouth)
  const center = ground(0, 0).add(V(0.061, 0.043, 0))
  patch(g, 'Hood intake mesh', f.seal, 128, 10, (u, v) => mouth(u, 1).lerp(center, v))
  for (let j = -18; j <= 18; j++) {
    const t = j / 18
    const p = ground(0.794 * t, 0).add(V(0.049, 0.041, 0))
    add(g, 'Intake screen', new T.BoxGeometry(0.002, 0.049, 0.0013), f.dark, p.x, p.y, p.z)
  }
  for (const k of [-1, 0, 1]) {
    const p = ground(0.431 * k, 0).add(V(0.026, 0.042, 0))
    add(g, 'Scoop divider', new T.BoxGeometry(0.049, 0.063, 0.007), f.dark, p.x, p.y, p.z)
    add(
      g,
      'Scoop fin',
      new T.BoxGeometry(0.005, 0.061, 0.005),
      f.paint,
      p.x - 0.025,
      p.y,
      p.z,
    ).name = 'Hood lip'
  }
  for (const s of [-1, 1]) {
    const side = (u: number, v: number) => roof(s, u).lerp(ground(s * 1.024, u), v)
    patch(g, 'Hood scoop', f.paint, 70, 4, side)
    sweep(g, 'Scoop seam', f.dark, 0.0014, (u) => side(u, 0.865))
    const inner = (u: number, v: number) =>
      ground(s * 0.9 * u, 0.048 + 0.758 * v).add(V(0, -0.023, 0))
    sweep(g, 'Intercooler duct seal', f.seal, 0.01, (u) => inner(1, u))
    sweep(g, 'Intercooler duct seal', f.seal, 0.01, (u) => inner(u, (s + 1) / 2))
  }
}
