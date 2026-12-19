import * as T from 'three'
import { V, add, mix, patch, sweep, spline, smooth, trace, mat, PI, type Finish, oval } from './geometry'
import { windshield } from './canopy'
import { brow } from './bumper'
import { FRONT, point, crown, topY } from './body'

// A single stamped panel spans the two fixed headlights. Its leading
// edge and the top of the optical assemblies share the same curve.
const SILL = 0.886,
  HALF = 0.656
const HEIGHT = [
  [-1.922, 0.694],
  [-1.817, 0.714],
  [-1.63, 0.741],
  [-1.205, 0.795],
  [-0.88, 0.836],
  [-0.766, 0.844],
  [-0.656, 0.84],
]
function bonnet(u: number, t: number) {
  const r = Math.abs(u),
    s = Math.sign(u) || 1
  const start = brow(r * HALF, s)
  const end = windshield(SILL * u, 0)
  const p = start.clone().lerp(end, t)
  const ridge = 0.504 + 0.17 * t
  const fold = 0.004 * smooth(ridge - 0.029, ridge + 0.004, r) * smooth(ridge + 0.54, ridge + 0.01, r)
  const surf =
    spline(HEIGHT, p.x) -
    0.012 * r * r +
    (fold + 0.002 * (1 - r * r)) * Math.sin(PI * smooth(0, 0.98, t) ** 0.36)
  p.y = mix(mix(surf, start.y, 1 - smooth(0, 0.103, t)), end.y, smooth(0.81, 1, t))
  return p
}

function fender(body: T.Group, f: Finish, s: number) {
  const start = bonnet(s, 0),
    end = bonnet(s, 1)
  const split = (FRONT - start.x) / (end.x - start.x)
  const edge = bonnet(s, split)
  const shoulder = crown(FRONT, s)
  const toe = brow(1, s)
  const cross = (u: number) =>
    u < 0.36
      ? edge.clone().lerp(shoulder, u / 0.36)
      : point(FRONT, mix(topY(FRONT), toe.y, (u - 0.36) / 0.64), s)
  patch(
    body,
    'Wing tip',
    f.paint,
    32,
    50,
    (u, v) => {
      const outer = brow(mix(HALF, 1, v), s)
      const hood = bonnet(s, (outer.x - start.x) / (end.x - start.x))
      const c = cross(u)
      const chord = (c.z - edge.z) / (toe.z - edge.z)
      return V(
        outer.x,
        mix(hood.y, outer.y, chord) + (c.y - mix(edge.y, toe.y, chord)) * smooth(0, 1, v),
        mix(hood.z, outer.z, chord),
      )
    },
    s < 0,
  )
  patch(
    body,
    'Front wing',
    f.paint,
    27,
    78,
    (u, v) => {
      const a = bonnet(s, mix(split, 1, v)),
        b = crown(mix(FRONT, -0.656, v), s)
      const c = windshield(s * mix(SILL, 1, u), 0).sub(windshield(SILL * s, 0).lerp(windshield(s, 0), u))
      return a
        .lerp(b, u)
        .addScaledVector(c, smooth(0.77, 1, v))
        .add(V(0, 0.002 * Math.sin(PI * u) * Math.sin(PI * v), 0))
    },
    s < 0,
  )
}

function panel(g: T.Group, f: Finish) {
  const lining = mat(0x202226, 0.051, 0.895)
  lining.name = 'Bonnet insulation'

  const strip = (u: number, t: number) => bonnet(2 * u - 1, t)
  patch(g, 'Levin hood', f.paint, 122, 54, strip)
  patch(g, 'Reinforcement', f.paint, 76, 26, (u, v) => strip(u, v).add(V(0, -0.013, 0)), true)
  for (const side of [0, 1]) {
    const hem = (u: number) => strip(u, side)
    patch(g, 'Hem flange', side === 0 ? f.seal : f.paint, 106, 2, (u, v) =>
      hem(u).add(V(0, -0.013 * v, 0)),
    )
    sweep(g, 'Hood joint', f.seal, 0.00245, hem, 108)
  }
  patch(
    g,
    'Acoustic pad',
    lining,
    82,
    28,
    (u, v) => {
      const x = 2 * u - 1,
        z = 0.887 * x * (1 - 0.029 * (2 * v - 1) ** 12)
      const t = mix(0.115 + 0.025 * x ** 6, 0.934 - 0.035 * x ** 6, v)
      const p = bonnet(z, t)
      p.y -= 0.0145 + 0.012 * (1 - x ** 32) * (1 - (2 * v - 1) ** 18)
      return p
    },
    true,
  )
  for (const s of [-1, 1]) {
    const edge = (t: number) => bonnet(s, t)
    patch(g, 'Hood edge', f.paint, 72, 2, (u, v) => edge(u).add(V(0, -0.014 * v, 0)))
    sweep(g, 'Hood seal', f.seal, 0.00256, edge, 72)
    sweep(
      g,
      'Inner pressing',
      f.paint,
      0.011,
      (t) => bonnet(s * 0.932, mix(0.078, 0.964, t)).add(V(0, -0.014, 0)),
      68,
    )
    sweep(
      g,
      'Brace',
      f.paint,
      0.01,
      (t) => bonnet(mix(-0.926, 0.926, t), s > 0 ? 0.961 : 0.084).add(V(0, -0.014, 0)),
      88,
    )
    for (let i = 0; i < 5; i++)
      oval(
        g,
        'Liner clip',
        f.dark,
        bonnet(s * 0.82, 0.209 + 0.165 * i).add(V(0, -0.026, 0)),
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
          const v = 0.216 + i * 0.282 + 0.048 * t
          return bonnet(u, v).add(V(0, -0.027, 0))
        },
        28,
      )
  }
  trace(g, 'Hood latch', f.chrome, 0.004, [
    V(-1.83, 0.7, -0.024),
    V(-1.83, 0.65, -0.019),
    V(-1.83, 0.65, 0.019),
    V(-1.83, 0.7, 0.024),
  ])
}

export function createNose(body: T.Group, car: T.Group, f: Finish, merge: (g: T.Group) => void) {
  const pivot = new T.Group(),
    hood = new T.Group()
  pivot.name = 'Hood'
  pivot.position.set(-0.692, 0.837, 0)
  car.add(pivot)
  panel(hood, f)
  merge(hood)
  hood.name = 'Levin bonnet'
  hood.position.copy(pivot.position).negate()
  pivot.add(hood)
  const stays: ((angle: number) => void)[] = []
  for (const s of [-1, 1]) {
    fender(body, f, s)
    patch(body, 'Apron', f.paint, 80, 5, (u, v) => bonnet(s, u).add(V(0, -0.082 * v, s * 0.013 * v)))
    sweep(body, 'Rubber strip', f.seal, 0.006, (t) => bonnet(s, t).add(V(0, -0.028, -s * 0.005)))
    patch(body, 'Rear cowl', f.dark, 32, 4, (u, v) =>
      windshield(u * s, 0).add(V(0.007 - 0.043 * v, -0.134 * v, 0)),
    )
    const base = V(-1.196, 0.716, 0.638 * s)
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
  return { openHood: move }
}
