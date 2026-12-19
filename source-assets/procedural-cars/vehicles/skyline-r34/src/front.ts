import * as T from 'three'
import { V, add, mix, patch, sweep, spline, smooth, trace, mat, PI, type Finish, oval } from './geometry'
import { windshield } from './canopy'
import { crown } from './body'
import { brow } from './bumper'

const PROFILE = [
  [-2.154, 0.765],
  [-2.088, 0.786],
  [-1.89, 0.82],
  [-1.63, 0.851],
  [-1.34, 0.879],
  [-1, 0.904],
  [-0.692, 0.925],
  [-0.61, 0.931],
]
const EXTENT = 0.846
function bonnet(u: number, t: number) {
  const a = brow(0.49 * u),
    b = windshield(EXTENT * u, 0)
  const p = a.clone().lerp(b, t)
  const profile = (x: number) => spline(PROFILE, x)
  const relief = 0.012 * (1 - u * u) - 0.006 * smooth(0.91, 1, Math.abs(u))
  p.y =
    profile(p.x) +
    (a.y - profile(a.x)) * (1 - smooth(0, 0.267, t)) +
    (b.y - profile(b.x)) * smooth(0.748, 1, t) +
    relief * Math.sin(PI * t)
  return p
}
function wingSurface(u: number, t: number, s: number) {
  const z = mix(0.49, 0.72, u) * s,
    a = brow(z),
    b = windshield(mix(EXTENT, 1, u) * s, 0)
  const edge = brow(s * 0.72)
  const x = mix(edge.x, -0.602, t)
  const outer =
    x < -1.86 ? edge.clone().lerp(crown(-1.86, s), (x - edge.x) / (-1.86 - edge.x)) : crown(x, s)
  const p = bonnet(s, t).lerp(outer, u)
  const first = brow(s * 0.49).lerp(edge, u)
  const last = windshield(s * EXTENT, 0).lerp(windshield(s, 0), u)
  p.addScaledVector(a.sub(first), 1 - smooth(0, 0.32, t)).addScaledVector(
    b.sub(last),
    smooth(0.792, 1, t),
  )
  p.y += 0.009 * Math.sin(PI * t) * Math.sin(PI * u)
  return p
}
// The expanding channel uses a real cut in the bonnet mesh. Both boundaries share samples.
function shell(g: T.Group, f: Finish) {
  const insert = mat(0x171e24, 0.62, 0.28)
  insert.name = 'NACA duct'
  const w = (t: number) =>
    spline(
      [
        [0, 0.029],
        [0.25, 0.041],
        [0.55, 0.073],
        [0.88, 0.105],
        [1, 0.106],
      ],
      t,
    )
  const channel = (u: number, t: number) => bonnet(0.597 + w(t) * u, mix(0.532, 0.736, t))
  const slope = (u: number, t: number) => channel(u, t).add(V(0, -0.031 * t ** 1.46 - 0.002, 0))
  patch(g, 'Hood front', f.paint, 112, 33, (u, v) => bonnet(2 * u - 1, 0.532 * v))
  patch(g, 'Hood rear', f.paint, 112, 20, (u, v) => bonnet(2 * u - 1, 0.736 + 0.264 * v))
  patch(g, 'NACA ramp', insert, 20, 32, (u, v) => slope(2 * u - 1, v))
  for (const s of [-1, 1]) {
    patch(g, 'Hood surround', f.paint, s === 1 ? 22 : 90, 32, (u, v) => {
      const a = 0.597 + s * w(v)
      return bonnet(s === 1 ? mix(a, 1, u) : mix(-1, a, u), mix(0.532, 0.736, v))
    })
    patch(g, 'Intake cheek', insert, 32, 3, (u, v) => channel(s, u).lerp(slope(s, u), v))
    sweep(g, 'Intake lip', insert, 0.0042, (t) => channel(s, t))
    sweep(g, 'Intake lip', insert, 0.004, (t) => channel(2 * t - 1, (1 + s) / 2))
  }
  patch(g, 'Air inlet', f.seal, 28, 5, (u, v) => slope(2 * u - 1, 1).lerp(channel(2 * u - 1, 1), v))
  for (const i of [0, 1])
    sweep(g, 'Vent louvre', f.dark, 0.0016, (t) =>
      channel(1.98 * t - 0.99, 0.983).add(V(0, -0.011 * (i + 1), 0)),
    )
  const lining = mat(0x141923, 0.033, 0.83)
  lining.name = 'Carbon bonnet backing'
  patch(
    g,
    'Sound insulation',
    lining,
    58,
    39,
    (u, v) =>
      bonnet(2 * u - 1, v).add(
        V(
          0,
          -0.016 -
            0.022 *
              smooth(0.501, 0.737, v) *
              smooth(0.795, 0.746, v) *
              smooth(0.18, 0.094, Math.abs(2 * u - 1 - 0.597)),
          0,
        ),
      ),
    true,
  )
  for (const s of [-1, 1]) {
    for (const fn of [(t: number) => bonnet(s, t), (t: number) => bonnet(2 * t - 1, (1 + s) * 0.5)]) {
      patch(g, 'Hood edge', f.paint, 78, 3, (u, v) => fn(u).add(V(0, -0.016 * v, 0)))
      sweep(g, 'Panel gap', f.seal, 0.0031, fn, 96)
    }
    sweep(g, 'Carbon reinforcement', f.dark, 0.011, (t) =>
      bonnet(s * (0.87 - 0.059 * Math.sin(t * PI)), mix(0.062, 0.935, t)).add(V(0, -0.018, 0)),
    )
    sweep(g, 'Crossmember', f.dark, 0.0085, (t) =>
      bonnet(mix(-0.86, 0.86, t), s === 1 ? 0.062 : 0.935).add(V(0, -0.018, 0)),
    )
    oval(g, 'Washer jet', f.dark, bonnet(s * 0.447, 0.914), 0.016, 0.006, 0.011, 15)
  }
  trace(g, 'Latch', f.chrome, 0.004, [
    V(-2.042, 0.762, -0.023),
    V(-2.042, 0.723, -0.019),
    V(-2.042, 0.723, 0.019),
    V(-2.042, 0.762, 0.023),
  ])
}
export function createNose(body: T.Group, car: T.Group, f: Finish, merge: (g: T.Group) => void) {
  const pivot = new T.Group(),
    hood = new T.Group()
  pivot.name = 'Hood'
  pivot.position.set(-0.627, 0.926, 0)
  car.add(pivot)
  shell(hood, f)
  merge(hood)
  hood.name = 'V-spec II bonnet'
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
    const base = V(-1.194, 0.794, 0.545 * s)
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
    const angle = -1.09 * t
    pivot.rotation.z = angle
    stays.forEach((fn) => fn(angle))
  }
  move(0)
  return move
}
