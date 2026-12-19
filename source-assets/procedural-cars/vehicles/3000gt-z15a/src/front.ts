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
  bell,
} from './geometry'
import { windshield } from './canopy'
import { crown } from './body'
import { brow } from './bumper'

const WIDTH = 0.626,
  SILL = 0.864
const HEIGHT = [
  [-2.23, 0.62],
  [-2.132, 0.65],
  [-1.997, 0.689],
  [-1.83, 0.727],
  [-1.53, 0.78],
  [-1.235, 0.811],
  [-1.012, 0.828],
  [-0.794, 0.841],
  [-0.623, 0.849],
]
const nose = (z: number) => {
  const [x, y] = brow(Math.abs(z))
  return V(x, y, z)
}
// The inner edges of the two fixed headlights define the crown of the nose.
function bonnet(u: number, t: number) {
  const a = nose(WIDTH * u),
    b = windshield(SILL * u, 0)
  const p = a.clone().lerp(b, t)
  const factor = Math.sin(t * PI)
  const z = Math.abs(p.z)
  const ridge = 0.355 + 0.227 * t
  p.y =
    spline(HEIGHT, p.x) +
    (a.y - spline(HEIGHT, a.x)) * (1 - smooth(0, 0.32, t)) +
    (b.y - spline(HEIGHT, b.x)) * smooth(0.759, 1, t)
  p.y +=
    factor *
    (0.009 * (1 - u * u) - 0.005 * bell(z, ridge + 0.023, 0.027) + 0.01 * bell(z, ridge - 0.041, 0.083))
  return p
}
function fender(s: number, u: number, t: number) {
  const inner = bonnet(s, t),
    outer = crown(mix(-1.83, -0.623, t), s)
  const q = inner.lerp(outer, u)
  const lip = nose(s * mix(WIDTH, 0.712, u)).sub(nose(s * WIDTH).lerp(nose(s * 0.712), u))
  const cowl = windshield(s * mix(SILL, 1, u), 0).sub(windshield(s * SILL, 0).lerp(windshield(s, 0), u))
  q.addScaledVector(lip, 1 - smooth(0, 0.255, t)).addScaledVector(cowl, smooth(0.82, 1, t))
  q.y += 0.013 * Math.sin(PI * u) * Math.sin(PI * t)
  return q
}
function panel(g: T.Group, f: Finish) {
  const lining = mat(0x202226, 0.051, 0.895)
  lining.name = 'Bonnet insulation'
  patch(g, 'Aluminium hood', f.paint, 174, 66, (u, v) => bonnet(2 * u - 1, v))
  patch(
    g,
    'Hood reinforcement',
    f.paint,
    122,
    20,
    (u, v) => bonnet(2 * u - 1, v).add(V(0, -0.014, 0)),
    true,
  )
  patch(
    g,
    'Acoustic pad',
    lining,
    82,
    28,
    (u, v) => {
      const x = 2 * u - 1,
        z = 0.887 * x * (1 - 0.029 * (2 * v - 1) ** 12)
      const t = mix(0.137 + 0.062 * x ** 6, 0.934 - 0.035 * x ** 6, v)
      const p = bonnet(z, t)
      p.y -= 0.0145 + 0.012 * (1 - x ** 32) * (1 - (2 * v - 1) ** 18)
      return p
    },
    true,
  )
  for (const s of [-1, 1]) {
    for (const fn of [(t: number) => bonnet(s, t), (t: number) => bonnet(2 * t - 1, (1 + s) * 0.5)]) {
      patch(g, 'Hood edge', f.paint, 154, 2, (u, v) => fn(u).add(V(0, -0.014 * v, 0)))
      sweep(g, 'Hood seal', f.seal, 0.00269, fn, 168)
    }
    sweep(
      g,
      'Inner pressing',
      f.paint,
      0.011,
      (t) => bonnet(s * 0.932, mix(0.05, 0.964, t)).add(V(0, -0.014, 0)),
      68,
    )
    sweep(
      g,
      'Brace',
      f.paint,
      0.01,
      (t) => bonnet(mix(-0.926, 0.926, t), s > 0 ? 0.961 : 0.067).add(V(0, -0.014, 0)),
      88,
    )
    for (let i = 0; i < 5; i++)
      oval(
        g,
        'Liner clip',
        f.dark,
        bonnet(s * 0.82, 0.215 + 0.161 * i).add(V(0, -0.026, 0)),
        0.009,
        0.004,
        0.009,
        12,
      )
    oval(g, 'Washer jet', f.dark, bonnet(s * 0.436, 0.927), 0.014, 0.005, 0.011, 16)
  }
  for (const side of [1, -1]) {
    for (let i = 0; i < 3; i++)
      sweep(
        g,
        'Hood stiffening rib',
        f.dark,
        0.006,
        (t) => {
          const u = side * mix(0.058, 0.796, t)
          const v = 0.306 + i * 0.215 + 0.048 * t
          return bonnet(u, v).add(V(0, -0.027, 0))
        },
        28,
      )
  }
  trace(g, 'Hood latch', f.chrome, 0.004, [
    V(-2.153, 0.633, -0.024),
    V(-2.153, 0.587, -0.019),
    V(-2.153, 0.587, 0.019),
    V(-2.153, 0.633, 0.024),
  ])
}

export function createNose(body: T.Group, car: T.Group, f: Finish, merge: (g: T.Group) => void) {
  const pivot = new T.Group(),
    hood = new T.Group()
  pivot.name = 'Hood'
  pivot.position.set(-0.679, 0.842, 0)
  car.add(pivot)
  panel(hood, f)
  merge(hood)
  hood.name = '3000GT bonnet'
  hood.position.copy(pivot.position).negate()
  pivot.add(hood)
  const stays: ((angle: number) => void)[] = []
  for (const s of [-1, 1]) {
    patch(body, 'Front wing', f.paint, 28, 96, (u, t) => fender(s, u, t), s < 0)
    patch(body, 'Apron', f.paint, 80, 5, (u, v) =>
      bonnet(s, 0.048 + 0.952 * u).add(V(0, -0.231 * v, s * 0.016 * v)),
    )
    sweep(body, 'Rubber strip', f.seal, 0.006, (t) =>
      bonnet(s, 0.048 + 0.952 * t).add(V(0, -0.028, -s * 0.005)),
    )
    patch(body, 'Rear cowl', f.dark, 32, 4, (u, v) =>
      windshield(u * s, 0).add(V(0.007 - 0.043 * v, -0.134 * v, 0)),
    )
    const base = V(-1.191, 0.706, 0.614 * s)
    const anchor = bonnet(0.942 * s, 0.738).add(V(0, -0.027, 0))
    oval(hood, 'Hinge bracket', f.dark, anchor, 0.032, 0.012, 0.016)
    const lift = new T.Group()
    lift.name = s === 1 ? 'Stay_L' : 'Stay_R'
    lift.position.copy(base)
    car.add(lift)
    const rod = add(lift, 'Piston', new T.CylinderGeometry(0.004, 0.004, 1, 14), f.chrome)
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
    const angle = -1.149 * t
    pivot.rotation.z = angle
    stays.forEach((fn) => fn(angle))
  }
  move(0)
  return move
}
