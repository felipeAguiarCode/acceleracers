import * as T from 'three'
import { V, add, mix, smooth, PI, spline, sweep, patch, type Finish } from './geometry'
import { FRONT, REAR, crown } from './body'
import { windshield } from './canopy'
// Low, rounded leading edge, a raised center blister and the recessed wiper tray.
const bonnet = [
  [FRONT, 0.673, 0.477, 0.012],
  [-1.303, 0.7, 0.482, 0.019],
  [-1.08, 0.722, 0.491, 0.019],
  [-0.858, 0.739, 0.501, 0.02],
  [-0.65, 0.757, 0.52, 0.021],
  [-0.454, 0.768, 0.54, 0.02],
]
export function hood(u: number, v: number) {
  const x = mix(FRONT, -0.454, v)
  const power =
    smooth(0.16, 0.46, v) *
    (1 - smooth(0.765, 0.978, v)) *
    (1 - smooth(0.21, 0.51, Math.abs(u))) *
    0.029 *
    (1 - u * u)
  return V(
    x,
    spline(bonnet, x) + spline(bonnet, x, 3) * (1 - u * u) + power,
    spline(bonnet, x, 2) * u,
  )
}
export function deck(u: number, v: number) {
  return V(
    mix(1.108, REAR, v),
    mix(0.822, 0.816, v ** 2.7) + 0.006 * Math.sin(PI * v) + 0.012 * (1 - u * u),
    0.514 * u,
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
          .lerp(crown(mix(-0.454, -0.283, v), s), u),
      )
    } else {
      const corner = (u: number, v: number) => {
        const x = mix(0.77, 1.108, v)
        return crown(x, s).lerp(V(x, mix(0.794, 0.822, v), s * mix(0.668, 0.514, v)), u)
      }
      patch(body, 'Scuttle return', f.paint, 14, 34, corner)
      patch(body, 'Rear ledge', f.seal, 11, 29, (u, v) =>
        corner(1, v).add(V(0, -0.09 * u, -0.007 * s * u)),
      )
      if (s === 1)
        sweep(
          body,
          'Filler cap',
          f.seal,
          0.0023,
          (t) => {
            const a = 2 * PI * t
            return ridge(0.452 + 0.151 * Math.cos(a), 0.5 + 0.432 * Math.sin(a)).add(V(0, 0.0009, 0))
          },
          64,
        )
    }
  }
  const bridge = (u: number, v: number) => {
    const w = 2 * u - 1
    if (front) return form(w, 1).lerp(windshield(w, 0), v)
    return V(
      mix(0.945, 1.108, v),
      mix(0.793, 0.822, v) + 0.012 * (1 - w * w),
      w * mix(0.588, 0.514, v),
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
    pivot.position.copy(front ? V(-0.454, 0.77, 0) : V(1.108, 0.831, 0))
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
    if (front) sweep(panel, 'Trunk line', f.seal, 0.0023, (t) => outer(t, 0))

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
    const base = front ? V(-0.658, 0.652, 0.475 * s) : V(1.208, 0.731, 0.491 * s)
    const end = front ? V(-1.222, 0.679, 0.456 * s) : V(1.691, 0.762, 0.477 * s)
    group.position.copy(base)
    car.add(group)
    const length = 0.338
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
