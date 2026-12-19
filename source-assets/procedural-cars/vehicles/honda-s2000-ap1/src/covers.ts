import * as T from 'three'
import { V, add, mix, smooth, PI, spline, sweep, patch, type Finish } from './geometry'
import { FRONT, REAR, crown } from './body'
import { windshield } from './canopy'
// Long bonnet sitting between the two almost level AP1 fender crests.
const bonnet = [
  [FRONT, 0.728, 0.534, 0.016],
  [-1.43, 0.753, 0.541, 0.019],
  [-1.25, 0.777, 0.549, 0.019],
  [-1.038, 0.799, 0.557, 0.017],
  [-0.689, 0.816, 0.581, 0.016],
  [-0.435, 0.828, 0.603, 0.016],
]
export function hood(u: number, v: number) {
  const x = mix(FRONT, -0.435, v)
  const shoulder = smooth(0.345, 0.687, Math.abs(u)) * (1 - smooth(0.69, 0.863, Math.abs(u)))
  const h =
    spline(bonnet, x) +
    spline(bonnet, x, 3) * (1 - u * u) +
    0.0095 * shoulder * Math.sin(v * PI) ** 0.7
  return V(x, h, spline(bonnet, x, 2) * u)
}
export function deck(u: number, v: number) {
  return V(
    mix(1.247, REAR, v),
    mix(0.894, 0.885, v * v) + 0.003 * Math.sin(PI * v) + 0.011 * (1 - u * u),
    0.554 * u,
  )
}
function walls(body: T.Group, f: Finish, front: boolean) {
  const form = front ? hood : deck
  const end = front ? 1 : 0
  for (const s of [-1, 1]) {
    const ridge = (u: number, t: number) => {
      const p = form(s, u),
        out = crown(p.x, s)
      return V(p.x, mix(p.y, out.y, front ? smooth(0, 1, t) : t), mix(p.z, out.z, t))
    }
    patch(body, front ? 'Front shoulder' : 'Rear shoulder', f.paint, 74, 17, ridge)
    sweep(body, 'Panel gap', f.seal, 0.0024, (t) => form(s, t), 77)
    patch(body, 'Gutter', f.paint, 70, 5, (u, v) =>
      form(s, u).add(V(0, -v * 0.078, -s * 0.013 * Math.sin(v * PI * 0.5))),
    )
    patch(body, 'Inner wing', f.dark, 64, 6, (u, v) => {
      const p = form(s, u)
      p.y = mix(p.y - 0.04, 0.27, v)
      p.z -= 0.009 * s
      return p
    })
    sweep(body, 'Weatherstrip', f.seal, 0.007, (u) => form(s, u).add(V(0, -0.026, -0.009 * s)))
    if (front) {
      patch(body, 'Cowl wing', f.paint, 22, 16, (u, v) =>
        ridge(1, u)
          .lerp(windshield(s, 0), v)
          .lerp(crown(mix(-0.435, -0.107, v), s), u),
      )
    } else {
      const corner = (u: number, v: number) => {
        const x = mix(0.805, 1.247, v)
        return crown(x, s).lerp(V(x, mix(0.867, 0.894, v), s * mix(0.7, 0.554, v)), u)
      }
      patch(body, 'Scuttle return', f.paint, 14, 34, corner)
      patch(body, 'Rear ledge', f.seal, 11, 29, (u, v) =>
        corner(1, v).add(V(0, -0.09 * u, -0.007 * s * u)),
      )
    }
  }
  const bridge = (u: number, v: number) => {
    const w = 2 * u - 1
    if (front) return form(w, 1).lerp(windshield(w, 0), v)
    return V(
      mix(1.102, 1.247, v),
      mix(0.876, 0.894, v) + 0.011 * (1 - w * w),
      w * mix(0.607, 0.554, v),
    )
  }
  patch(body, front ? 'Cowl' : 'Deck bridge', front ? f.dark : f.paint, 82, 22, bridge)
  sweep(body, 'Lid return line', f.seal, 0.0028, (t) => form(t * 2 - 1, end))
  if (front) {
    for (let i = 0; i < 88; i++)
      sweep(
        body,
        'Cowl vent',
        f.seal,
        0.0038,
        (t) => bridge(0.039 + (0.922 * i) / 87, mix(0.133, 0.82, t)).add(V(0, 0.001, 0)),
        5,
      )
    for (const s of [-1, 1]) {
      const p = hood(0.602 * s, 0.933)
      add(body, 'Washer nozzle', new T.SphereGeometry(0.009, 14, 8), f.dark, p.x, p.y, p.z)
    }
  }
  patch(body, 'Aperture return', f.dark, 28, 6, (u, v) =>
    form(2 * u - 1, end).add(V(0, -0.443 * v, 0)),
  )
}
export function createCovers(body: T.Group, car: T.Group, f: Finish) {
  const setup = (front: boolean) => {
    const pivot = new T.Group(),
      panel = new T.Group()
    pivot.name = front ? 'Engine' : 'Trunk'
    panel.name = front ? 'Bonnet panel' : 'Trunk panel'
    pivot.position.copy(front ? V(-0.435, 0.828, 0) : V(1.247, 0.9, 0))
    panel.position.copy(pivot.position).negate()
    pivot.add(panel)
    car.add(pivot)
    walls(body, f, front)
    const at = front ? hood : deck
    const outer = (u: number, v: number) => at(u * 2 - 1, v)
    patch(panel, front ? 'Bonnet' : 'Boot lid', f.paint, 79, 62, outer)
    patch(panel, 'Sound blanket', f.dark, 52, 41, (u, v) => outer(u, v).add(V(0, -0.023, 0)), true)
    for (const k of [0, 1]) {
      patch(panel, 'Hem', f.paint, 51, 3, (u, v) => outer(k, u).add(V(0, -0.024 * v, 0)))
      patch(panel, 'Fold', f.paint, 51, 3, (u, v) => outer(u, k).add(V(0, -0.024 * v, 0)))
      sweep(panel, 'Frame rib', f.dark, 0.014, (t) =>
        outer(mix(0.024, 0.976, t), 0.055 + 0.89 * k).add(V(0, -0.033, 0)),
      )
      sweep(panel, 'Frame rib', f.dark, 0.013, (t) =>
        outer(0.033 + 0.934 * k, t).add(V(0, -0.033, 0)),
      )
    }

    const open = installStays(car, pivot, f, front)
    open(0)
    return { panel, open }
  }
  const a = setup(true),
    b = setup(false)
  return { openHood: a.open, openTrunk: b.open, deckPanel: b.panel, trunkPanel: a.panel }
}
function installStays(car: T.Group, pivot: T.Group, f: Finish, front: boolean) {
  const rods = [1, -1].map((s) => {
    const group = new T.Group()
    group.name = (front ? 'Front' : 'Rear') + (s > 0 ? 'Stay_L' : 'Stay_R')
    const base = front ? V(-0.671, 0.731, 0.521 * s) : V(1.393, 0.76, 0.53 * s)
    const end = front ? V(-1.283, 0.749, 0.504 * s) : V(1.803, 0.827, 0.508 * s)
    group.position.copy(base)
    car.add(group)
    const length = 0.329
    add(
      group,
      'Gas spring',
      new T.CylinderGeometry(0.011, 0.011, length, 12),
      f.dark,
      0,
      length / 2,
      0,
    )
    add(group, 'Collar', new T.CylinderGeometry(0.0135, 0.0135, 0.019, 12), f.seal, 0, length, 0)
    const rod = add(
      group,
      (front ? 'Front' : 'Rear') + (s > 0 ? 'Ram_L' : 'Ram_R'),
      new T.CylinderGeometry(0.005, 0.005, 1, 12),
      f.chrome,
    )
    add(group, 'Ball joint', new T.SphereGeometry(0.017, 12, 8), f.dark)
    add(
      pivot.children[0],
      'Gas strut eye',
      new T.SphereGeometry(0.019, 12, 8),
      f.dark,
      end.x,
      end.y,
      end.z,
    )
    return () => {
      const axis = end
        .clone()
        .sub(pivot.position)
        .applyQuaternion(pivot.quaternion)
        .add(pivot.position)
        .sub(base)
      const span = axis.length()
      group.quaternion.setFromUnitVectors(V(0, 1, 0), axis.normalize())
      rod.scale.y = span - length
      rod.position.y = mix(length, span, 0.5)
    }
  })
  return (amount: number) => {
    pivot.rotation.z = (front ? -1.161 : 1.238) * amount
    rods.forEach((update) => update())
  }
}
