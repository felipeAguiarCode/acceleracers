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
  tex,
  PI,
  type Finish,
  oval,
} from './geometry'
import { windshield } from './canopy'
import { crown } from './body'
import { brow } from './bumper'

const PROFILE = [
  [-2.196, 0.701],
  [-2.101, 0.72],
  [-1.99, 0.744],
  [-1.89, 0.771],
  [-1.63, 0.827],
  [-1.36, 0.864],
  [-1, 0.89],
  [-0.692, 0.896],
  [-0.602, 0.911],
]
const WIDTH = 0.662
const EXTENT = 0.846
function bonnet(u: number, t: number) {
  const a = brow(WIDTH * u),
    b = windshield(EXTENT * u, 0)
  const p = a.clone().lerp(b, t)
  const profile = (x: number) => spline(PROFILE, x)
  const ridge = 0.489 + 0.34 * t
  const relief =
    0.014 * (1 - u * u) -
    0.004 * smooth(0.91, 1, Math.abs(u)) +
    0.012 * smooth(0.148, 0, Math.abs(Math.abs(u) - ridge))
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
  const x = mix(edge.x, -0.602, t)
  const outer =
    x < -1.86 ? edge.clone().lerp(crown(-1.86, s), (x - edge.x) / (-1.86 - edge.x)) : crown(x, s)
  const p = bonnet(s, t).lerp(outer, u)
  const first = brow(s * WIDTH).lerp(edge, u)
  const last = windshield(s * EXTENT, 0).lerp(windshield(s, 0), u)
  p.addScaledVector(a.sub(first), 1 - smooth(0, 0.32, t)).addScaledVector(
    b.sub(last),
    smooth(0.792, 1, t),
  )
  p.y += 0.016 * Math.sin(PI * t) * Math.sin(PI * u)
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
  const mark = mat(0xffffff, 0.34, 0.21)
  mark.name = 'Skyline • S emblem'
  mark.map = tex(210, 290, (c) => {
    c.fillStyle = '#ebe6db'
    c.fill(new Path2D('M11 78L196 8V212L11 282Z'))
    c.fillStyle = '#a51922'
    c.fill(new Path2D('M28 88L181 29V202L28 260Z'))
    c.fillStyle = '#eee6d7'
    c.fill(new Path2D('M53 227V186L138 154L45 137V99L155 54V93L75 123L163 137V181Z'))
  })
  mark.alphaTest = 0.4
  patch(g, 'Hood badge', mark, 6, 6, (u, v) =>
    bonnet((u - 0.5) * 0.062, 0.044 + v * 0.043).add(V(0, 0.002, 0)),
  )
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
  trace(g, 'Latch', f.chrome, 0.004, [
    V(-1.997, 0.737, -0.023),
    V(-1.997, 0.666, -0.019),
    V(-1.997, 0.666, 0.019),
    V(-1.997, 0.737, 0.023),
  ])
}
export function createNose(body: T.Group, car: T.Group, f: Finish, merge: (g: T.Group) => void) {
  const pivot = new T.Group(),
    hood = new T.Group()
  pivot.name = 'Hood'
  pivot.position.set(-0.627, 0.894, 0)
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
