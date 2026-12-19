import * as T from 'three'
import {
  V,
  add,
  mix,
  smooth,
  patch,
  spline,
  sweep,
  trace,
  PI,
  oval,
  mat,
  bell,
  type Finish,
} from './geometry'
import { createBumper } from './bumper'
import { FRONT, crown } from './body'
import { windshield } from './canopy'

const JOINT = 0.894
const HALF = PI / 2
const TIP = -2.132
const OUTER = 0.554
const REAR = 0.636
const PROFILE = [
  [TIP, 0.59],
  [-2, 0.636],
  [-1.844, 0.68],
  [-1.684, 0.717],
  [-1.454, 0.749],
  [-1.26, 0.773],
  [-1.091, 0.788],
  [-0.912, 0.797],
  [-0.782, 0.806],
]
const frontX = (z: number) => TIP + 0.272 * Math.pow(Math.abs(z) / OUTER, 2.78)
const backX = (z: number) => -0.917 + 0.114 * (z / REAR) ** 2
const expansion = (v: number) => 0.68 * v + 0.32 * v * v
const edgeZ = (x: number) =>
  mix(OUTER, REAR, expansion((x - frontX(OUTER)) / (backX(REAR) - frontX(OUTER))))
const sideAt = (v: number) => mix(0.34, 0.396, v)
const sideWidth = (v: number) => 0.103 - 0.043 * v - 0.024 * (1 - v) ** 7 - 0.018 * v ** 7
const scoopWidth = (v: number) => 0.246 + 0.039 * v - 0.045 * (1 - v) ** 7 - 0.038 * v ** 7
// The shallow dip and the stretched centre dome are part of the panel
// geometry. All trim and lettering get their positions from the same skin.
export function hoodPoint(x: number, z: number) {
  const a = Math.abs(z)
  let h = spline(PROFILE, x) - 0.018 * (a / 0.63) ** 2
  const rounded = smooth(-1.81, -1.38, x) * smooth(-0.822, -1.045, x)
  const rise = smooth(-2.002, -1.788, x) * smooth(-0.89, -1.29, x)
  const crease = bell(a, 0.537 + 0.017 * x, 0.025)
  h += 0.049 * rise * (1 - smooth(0.286, 0.408, a)) + 0.005 * rounded * crease
  h += 0.025 * smooth(-1.923, -1.827, x) * smooth(-1.793, -1.674, x) * (1 - smooth(0.254, 0.334, a))
  h += 0.016 * rounded * smooth(0.51, 0.633, a)
  const v = (x + 1.551) / 0.422
  h -=
    0.013 *
    smooth(-0.077, 0.123, v) *
    smooth(1.06, 0.924, v) *
    (1 - smooth(0.012, 0.078, Math.abs(a - sideAt(v))))
  return V(x, h, z)
}
function leading(a: number, s: number) {
  if (a <= JOINT) {
    const z = (OUTER * s * Math.sin(a)) / Math.sin(JOINT)
    return hoodPoint(frontX(z), z)
  }
  const u = (a - JOINT) / (HALF - JOINT)
  const p = hoodPoint(frontX(OUTER), s * OUTER).lerp(crown(FRONT, s), u)
  return p.add(V(-0.015 * Math.sin(PI * u), 0.009 * Math.sin(PI * u), s * 0.029 * Math.sin(PI * u)))
}
function side(s: number, t: number) {
  const x = mix(frontX(OUTER), backX(REAR), t)
  return hoodPoint(x, s * edgeZ(x))
}
function wing(s: number, u: number, t: number) {
  const i = side(s, t)
  const o = crown(mix(FRONT, -0.71, t), s)
  const bend = leading(mix(JOINT, HALF, u), s).sub(side(s, 0).lerp(crown(FRONT, s), u))
  return i
    .lerp(o, u)
    .addScaledVector(bend, (1 - t) ** 3)
    .add(V(0, 0.018 * Math.sin(u * PI) * Math.sin(t * PI), 0))
}
function apron(body: T.Group, f: Finish) {
  const { seal, paint, dark } = f
  for (const s of [-1, 1]) {
    patch(body, 'Rolled front wing', paint, 32, 82, (u, v) => wing(s, u, v), s < 0)
    sweep(body, 'Wing joint', seal, 0.0022, (t) => side(s, t), 83)
    sweep(body, 'Headlamp reveal', dark, 0.0016, (t) => wing(s, t, 0))
    const flange = (u: number, v: number) =>
      side(s, u).add(V(0, -0.014 * smooth(0, 0.29, v) - 0.017 * v * v, -s * 0.055 * v))
    patch(body, 'Bonnet channel', paint, 66, 11, flange)
    patch(body, 'Wing understructure', dark, 63, 3, (u, v) => flange(u, 1).add(V(0, -v * 0.197, 0)))
    for (let n = 1; n <= 5; n++)
      oval(body, 'Wing bolt', f.chrome, flange(n / 6, 0.6), 0.008, 0.006, 0.008, 14)
    patch(body, 'Side cowl', paint, 24, 8, (u, v) =>
      wing(s, u, 1).lerp(windshield(s * mix(REAR / 0.76, 1, u), 0), v),
    )
  }
  const cowl = (u: number, v: number) => {
    const z = REAR * (2 * u - 1)
    return hoodPoint(backX(z), z).lerp(windshield(z / 0.76, 0), v)
  }
  patch(body, 'Cowl grille', dark, 52, 8, cowl)
  patch(body, 'Cowl return', seal, 50, 3, (u, v) => cowl(u, 0).add(V(0, -0.224 * v, 0)))
  for (let i = 0; i < 55; i++)
    sweep(body, 'Cowl slit', seal, 0.0026, (t) => cowl(0.022 + i * 0.0177, 0.3 + 0.524 * t), 5)
  patch(body, 'Upper tie bar', paint, 62, 6, (u, v) =>
    V(-1.929 + 0.055 * v + 0.047 * (2 * u - 1) ** 2, 0.561, 0.998 * (u - 0.5)),
  )
  add(body, 'Front cross member', new T.BoxGeometry(0.058, 0.102, 1.017), f.dark, -1.896, 0.498)
  for (const s of [-1, 1]) {
    patch(body, 'Headlamp carrier', f.dark, 42, 12, (u, v) =>
      leading(u * JOINT, s).add(V(0.003, -v * 0.136, 0)),
    )
    sweep(body, 'Rubber bonnet stop', f.seal, 0.006, (t) =>
      leading(t * JOINT, s).add(V(0.002, -0.011, 0)),
    )
  }
}
function vents(panel: T.Group, f: Finish) {
  const mesh = mat(0x464b53, 0.45, 0.38)
  mesh.name = 'Bonnet • expanded vents'
  const lining = mat(0x090d13, 0.04, 0.71)
  lining.name = 'ST205 • vent recess'
  type Surface = (u: number, v: number, d: number) => T.Vector3
  function outlet(p: Surface, nx: number, ny: number) {
    patch(panel, 'Heat extractor', lining, nx, ny, (u, v) => p(u, v, 0.0061))
    for (const i of [0, 1]) {
      for (const edge of [
        (t: number, d: number) => p(i, t, d),
        (t: number, d: number) => p(t, i, d),
      ]) {
        patch(panel, 'Recess reveal', f.dark, 32, 6, (u, v) => edge(u, 0.006 + 0.007 * v))
        sweep(panel, 'Heat extractor rim', f.paint, 0.0041, (t) => edge(t, 0.0094), 36)
        sweep(panel, 'Recess trim', f.seal, 0.0021, (t) => edge(t, 0.0099), 36)
      }
    }
    for (const j of [-1, 1]) {
      for (let i = -ny + 1; i < nx; i++) {
        const lo = Math.max(0, -i / ny),
          hi = Math.min(1, (nx - i) / ny)
        if (hi <= lo) continue
        sweep(
          panel,
          'Diamond grille',
          mesh,
          0.00097,
          (t) => {
            const v = mix(lo, hi, t)
            const u = (i + v * ny) / nx
            return p(j === 1 ? u : 1 - u, v, 0.0078)
          },
          8,
        )
      }
    }
  }
  const centre = (u: number, v: number, d: number) => {
    const z = (2 * u - 1) * scoopWidth(v)
    const x = -1.823 + 0.142 * v + 0.022 * (z / 0.28) ** 2
    return hoodPoint(x, z).add(V(0, d, 0))
  }
  outlet(centre, 38, 11)
  // Two shallow raised fingers split the main extractor, and a separate
  // offset inlet faces oncoming air on the timing-belt side.
  for (const i of [0.333, 0.667])
    sweep(panel, 'Extractor rib', f.dark, 0.003, (t) => centre(i, t, 0.01))
  for (const s of [1, -1]) {
    const blade = (u: number, v: number, d: number) => {
      const z = s * (sideAt(v) + sideWidth(v) * (u - 0.5))
      return hoodPoint(-1.551 + v * 0.422 + 0.017 * (u - 0.5), z).add(V(0, d, 0))
    }
    outlet(blade, 6, 26)
  }
  const funnel = (u: number, v: number) => {
    const z = -0.24 + (2 * u - 1) * 0.068 * (1 - 0.2 * v)
    const x = -1.904 + 0.127 * v + 0.016 * (2 * u - 1) ** 6
    const p = hoodPoint(x, z)
    p.y += 0.038 * (1 - (2 * u - 1) ** 8) * (1 - smooth(0, 1, v)) + 0.003
    return p
  }
  patch(panel, 'Timing belt scoop', f.paint, 36, 27, funnel)
  patch(panel, 'Offset air inlet', f.seal, 32, 8, (u, v) => {
    const p = funnel(u, 0)
    return p.lerp(hoodPoint(p.x, p.z), v)
  })
  sweep(panel, 'Inlet edge', f.paint, 0.003, (u) => funnel(u, 0))
}
function emblem(panel: T.Group, f: Finish) {
  const badge = mat(0xe4ebed, 0.7, 0.21)
  badge.name = 'Toyota oval'
  const ring = (w: number, h: number, x: number, d: number) => (t: number) => {
    const p = hoodPoint(x + Math.sin(2 * PI * t) * h, Math.cos(2 * PI * t) * w)
    return p.add(V(-0.001, d, 0))
  }
  patch(panel, 'Enamel field', f.seal, 44, 8, (u, v) => ring(0.054 * v, 0.036 * v, -2.047, 0.003)(u))
  sweep(panel, 'Toyota emblem', badge, 0.0036, ring(0.054, 0.036, -2.047, 0.0048), 62)
  sweep(panel, 'Toyota loop', badge, 0.0034, ring(0.012, 0.032, -2.047, 0.006), 48)
  sweep(panel, 'Toyota crown', badge, 0.003, ring(0.041, 0.012, -2.029, 0.006), 48)
}
function lid(car: T.Group, f: Finish, merge: (g: T.Group) => void) {
  const pivot = new T.Group(),
    panel = new T.Group()
  pivot.name = 'Hood'
  panel.name = 'Hood panel'
  pivot.position.set(-0.861, 0.793, 0)
  const p = (u: number, v: number) => {
    const z = u * 2 - 1
    const x = mix(frontX(OUTER * z), backX(REAR * z), v)
    return hoodPoint(x, z * mix(OUTER, REAR, expansion(v)))
  }
  patch(panel, 'Aluminium hood', f.paint, 138, 102, p)
  patch(panel, 'Inner skin', f.paint, 82, 63, (u, v) => p(u, v).add(V(0, -0.009, 0)), true)
  for (const k of [0, 1]) {
    for (const edge of [(t: number) => p(k, t), (t: number) => p(t, k)]) {
      patch(panel, 'Folded hem', f.paint, 82, 3, (u, v) => edge(u).add(V(0, -0.009 * v, 0)))
      sweep(panel, 'Bonnet return seam', f.seal, 0.0017, (t) => edge(t).add(V(0, -0.001, 0)), 82)
    }
    const s = 2 * k - 1
    sweep(panel, 'Stiffening channel', f.paint, 0.009, (t) =>
      p(0.5 + 0.452 * s, 0.056 + 0.86 * t).add(V(0, -0.015, 0)),
    )
    sweep(panel, 'Diagonal stamping', f.paint, 0.008, (t) =>
      p(0.5 + 0.42 * s * t, 0.138 + 0.638 * t).add(V(0, -0.014, 0)),
    )
    sweep(panel, 'Hinge flange', f.dark, 0.007, (t) =>
      p(0.5 + 0.425 * s, 0.883 + 0.117 * t).add(V(0, -0.019, 0)),
    )
    for (const v of [0.895, 0.958])
      oval(panel, 'Bolt', f.chrome, p(0.5 + 0.425 * s, v).add(V(0, -0.025, 0)), 0.01, 0.006, 0.01, 16)
    oval(panel, 'Washer jet', f.seal, p(0.5 + 0.226 * s, 0.876), 0.009, 0.006, 0.007, 14)
  }
  trace(panel, 'Latch', f.chrome, 0.004, [
    V(-2.015, 0.617, -0.02),
    V(-2.015, 0.579, -0.02),
    V(-2.015, 0.579, 0.02),
    V(-2.015, 0.617, 0.02),
  ])
  vents(panel, f)
  emblem(panel, f)
  merge(panel)
  panel.position.copy(pivot.position).negate()
  pivot.add(panel)
  car.add(pivot)
  return (t: number) => {
    pivot.rotation.z = -1.11 * t
  }
}
export function createNose(body: T.Group, car: T.Group, f: Finish, merge: (g: T.Group) => void) {
  apron(body, f)
  const frontLights = createBumper(body, f, leading)
  const openHood = lid(car, f, merge)
  return { openHood, frontLights }
}
