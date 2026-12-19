import * as T from 'three'
import { V, add, mix, patch, sweep, spline, smooth, trace, mat, PI, type Finish, oval } from './geometry'
import { windshield } from './canopy'
import { lens } from './bumper'
import { FRONT, point, crown } from './body'

const SILL = 0.909
const HEIGHT = [
  [-2.053, 0.638],
  [-1.985, 0.663],
  [-1.796, 0.706],
  [-1.611, 0.742],
  [-1.395, 0.773],
  [-1.238, 0.792],
  [-1.012, 0.813],
  [-0.833, 0.822],
  [-0.694, 0.834],
]
// Two raised longitudinal pressings define the bonnet in reflected light.
function bonnet(u: number, t: number) {
  const a = lens(0.77 * Math.abs(u), 1, Math.sign(u) || 1)
  const b = windshield(SILL * u, 0)
  const p = a.clone().lerp(b, t)
  const r = Math.abs(u)
  const ridge = 0.628 - 0.108 * t
  const flange =
    0.014 * smooth(ridge - 0.043, ridge + 0.029, r) - 0.013 * smooth(ridge + 0.034, ridge + 0.343, r)
  p.y =
    spline(HEIGHT, p.x) +
    (a.y - spline(HEIGHT, a.x)) * (1 - smooth(0, 0.36, t)) +
    (b.y - spline(HEIGHT, b.x)) * smooth(0.797, 1, t)
  p.y += Math.sin(t * PI) * (0.009 * (1 - r * r) - flange)
  return p
}
function fender(body: T.Group, f: Finish, s: number) {
  const edgeX = bonnet(s, 0).x,
    tip = bonnet(s, 1).x
  const split = (FRONT - edgeX) / (tip - edgeX)
  // In front of the wing the leading corner narrows to a point on the hood seam.
  // Keep the lateral profile monotone right up to the curved edge of the lens.
  const cross = (u: number) => {
    if (u < 0.274) {
      const p = bonnet(s, split)
      return p.lerp(crown(FRONT, s), u / 0.274).add(V(0, 0.0022 * Math.sin((PI * u) / 0.274), 0))
    }
    return point(FRONT, mix(0.691, 0.638, (u - 0.274) / 0.726), s)
  }
  const start = bonnet(s, split)
  const gap = Math.abs(cross(1).z) - Math.abs(start.z)
  patch(
    body,
    'Headlight eyebrow',
    f.paint,
    72,
    64,
    (u, v) => {
      const end = lens(0.77 + 0.23 * v, 1, s)
      const t = (end.x - edgeX) / (tip - edgeX)
      const h = bonnet(s, t)
      const c = cross(u)
      const mixZ = Math.abs(c.z - start.z) / gap
      const mixY = (c.y - 0.638) / (start.y - 0.638)
      return V(end.x, mix(0.638, h.y, mixY), mix(h.z, end.z, mixZ))
    },
    s < 0,
  )
  patch(
    body,
    'Front wing',
    f.paint,
    34,
    74,
    (u, v) => {
      const a = bonnet(s, mix(split, 1, v))
      const b = crown(mix(FRONT, -0.694, v), s)
      const cowl = windshield(s * mix(SILL, 1, u), 0).sub(
        windshield(SILL * s, 0).lerp(windshield(s, 0), u),
      )
      return a
        .lerp(b, u)
        .addScaledVector(cowl, smooth(0.78, 1, v))
        .add(V(0, (0.0022 + 0.004 * Math.sin(PI * v)) * Math.sin(PI * u) * (1 - v ** 8), 0))
    },
    s < 0,
  )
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
    V(-1.968, 0.646, -0.024),
    V(-1.968, 0.607, -0.019),
    V(-1.968, 0.607, 0.019),
    V(-1.968, 0.646, 0.024),
  ])
}

export function createNose(body: T.Group, car: T.Group, f: Finish, merge: (g: T.Group) => void) {
  const pivot = new T.Group(),
    hood = new T.Group()
  pivot.name = 'Hood'
  pivot.position.set(-0.725, 0.824, 0)
  car.add(pivot)
  panel(hood, f)
  merge(hood)
  hood.name = 'Silvia bonnet'
  hood.position.copy(pivot.position).negate()
  pivot.add(hood)
  const stays: ((angle: number) => void)[] = []
  for (const s of [-1, 1]) {
    fender(body, f, s)
    patch(body, 'Apron', f.paint, 80, 5, (u, v) =>
      bonnet(s, 0.048 + 0.952 * u).add(V(0, -0.082 * v, s * 0.013 * v)),
    )
    sweep(body, 'Rubber strip', f.seal, 0.006, (t) =>
      bonnet(s, 0.048 + 0.952 * t).add(V(0, -0.028, -s * 0.005)),
    )
    patch(body, 'Rear cowl', f.dark, 32, 4, (u, v) =>
      windshield(u * s, 0).add(V(0.007 - 0.043 * v, -0.134 * v, 0)),
    )
    const base = V(-1.238, 0.708, 0.633 * s)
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
    const angle = -1.121 * t
    pivot.rotation.z = angle
    stays.forEach((fn) => fn(angle))
  }
  move(0)
  return move
}
