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
  [-2.2, 0.557],
  [-2.163, 0.584],
  [-2.055, 0.649],
  [-1.86, 0.724],
  [-1.621, 0.788],
  [-1.31, 0.834],
  [-1.11, 0.854],
  [-0.9, 0.864],
  [-0.707, 0.862],
]
const WIDTH = 0.647
const EXTENT = 0.838
function bonnet(u: number, t: number) {
  const a = brow(WIDTH * u),
    b = windshield(EXTENT * u, 0)
  const p = a.clone().lerp(b, t)
  const profile = (x: number) => spline(PROFILE, x)
  const ridge = 0.397 + 0.374 * t
  const fillet = 0.162 + 0.033 * t
  const rise = smooth(0.155, 0.386, t) * smooth(0.892, 0.73, t)
  const offset = 0.438 - 0.06 * t
  const bulge = smooth(fillet + 0.055, fillet - 0.052, Math.abs(p.z - offset)) * 0.041 * rise
  const relief =
    0.014 * (1 - u * u) -
    0.004 * smooth(0.91, 1, Math.abs(u)) +
    0.008 * smooth(0.134, 0, Math.abs(Math.abs(u) - ridge))
  p.y =
    profile(p.x) +
    (a.y - profile(a.x)) * (1 - smooth(0, 0.267, t)) +
    (b.y - profile(b.x)) * smooth(0.748, 1, t) +
    relief * Math.sin(PI * t) +
    bulge
  return p
}
function wingSurface(u: number, t: number, s: number) {
  const z = mix(WIDTH, 0.72, u) * s,
    a = brow(z),
    b = windshield(mix(EXTENT, 1, u) * s, 0)
  const edge = brow(s * 0.72)
  const x = mix(edge.x, -0.707, t)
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
  addBonnetPins(g, f)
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
  add(g, 'Latch reinforcement', new T.BoxGeometry(0.026, 0.012, 0.097), f.dark, -1.997, 0.661, 0)
  trace(g, 'Latch', f.chrome, 0.004, [
    V(-1.997, 0.666, -0.023),
    V(-1.997, 0.612, -0.019),
    V(-1.997, 0.612, 0.019),
    V(-1.997, 0.666, 0.023),
  ])
}
export function createNose(body: T.Group, car: T.Group, f: Finish, merge: (g: T.Group) => void) {
  const pivot = new T.Group(),
    hood = new T.Group()
  pivot.name = 'Hood'
  pivot.position.set(-0.813, 0.853, 0)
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
    const base = V(-1.249, 0.678, 0.59 * s)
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

function addBonnetPins(g: T.Group, f: Finish) {
  const parts = new T.Group()
  parts.name = 'Bonnet pins'
  parts.userData.dynamic = true
  parts.visible = false
  g.add(parts)
  const steel = mat(0xaeb3c2, 0.705, 0.27)
  steel.name = 'Hood pin • brushed steel'
  for (const side of [-1, 1]) {
    const pin = new T.Group()
    parts.add(pin)
    const p = bonnet(0.761 * side, 0.182)
    const normal = bonnet(0.761 * side, 0.1825)
      .sub(p)
      .cross(bonnet(0.762 * side, 0.182).sub(p))
      .normalize()
      .multiplyScalar(-side)
    pin.quaternion.setFromUnitVectors(V(0, 1, 0), normal)
    pin.position.copy(p)
    add(pin, 'Hood pin pad', new T.CylinderGeometry(0.031, 0.033, 0.007, 32), f.dark)
    add(pin, 'Hood pin plate', new T.CylinderGeometry(0.028, 0.03, 0.004, 36), steel, 0, 0.004)
    add(pin, 'Hood pin plug', new T.CylinderGeometry(0.008, 0.008, 0.015, 14), f.dark, 0, 0.01)
    for (let k = 0; k < 4; k++) {
      const t = k * PI * 0.5
      oval(
        pin,
        'Hood pin rivet',
        f.chrome,
        V(0.024 * Math.cos(t), 0.006, 0.024 * Math.sin(t)),
        0.0022,
        0.0018,
        0.0022,
        12,
      )
    }
    trace(pin, 'Cotter clip', steel, 0.0016, [
      V(-0.02, 0.012, -0.003),
      V(0.014, 0.012, -0.003),
      V(0.034, 0.012, 0),
      V(0.023, 0.012, 0.012),
      V(0.008, 0.012, 0.009),
      V(-0.01, 0.012, 0.009),
      V(-0.018, 0.011, 0.01),
    ])
  }
}
