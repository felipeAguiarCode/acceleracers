import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import {
  V,
  add,
  mix,
  patch,
  sweep,
  trace,
  spline,
  smooth,
  PI,
  oval,
  mat,
  type Finish,
} from './geometry'
import { createDoor, doorPoint, windFoot } from './body'
import { edgeY, edgeZ, top, REAR, hatchZ, FRONT } from './shape'

export const LEAD = 0.01,
  PILLAR = 0.535,
  BACK = 0.874
const profile = [
  [LEAD, 1.264, 0.608, 0.027],
  [0.074, 1.287, 0.604, 0.024],
  [0.188, 1.305, 0.603, 0.018],
  [0.416, 1.31, 0.604, 0.016],
  [0.654, 1.301, 0.603, 0.016],
  [0.796, 1.285, 0.597, 0.019],
  [BACK, 1.267, 0.592, 0.02],
]
const arc = (t: number) => Math.sin(PI * t)
export function roof(x: number, u: number) {
  const d = 1 - u * u
  return V(
    x - 0.051 * (1 - smooth(LEAD, 0.346, x)) * d,
    spline(profile, x) + spline(profile, x, 3) * (0.6 * d + 0.4 * (1 - u ** 8)),
    spline(profile, x, 2) * u,
  )
}
const rail = (x: number, s: number) => roof(x, s)
export function windshield(u: number, t: number) {
  return windFoot(u)
    .lerp(roof(LEAD, u), t)
    .add(V(-0.019 * arc(t), 0.019 * arc(t), 0.01 * u * arc(t)))
}
function sideGlass(u: number, t: number, s: number) {
  const w = doorPoint(u, 1, s).lerp(rail(mix(LEAD, PILLAR, u), s), t)
  return w.add(V(-0.019 * arc(t) * (1 - u) ** 3, 0.019 * arc(t) * (1 - u) ** 3, 0.01 * s * arc(t)))
}
export function backlight(u: number, v: number) {
  const x = mix(BACK, REAR, v)
  return roof(BACK, u)
    .lerp(top(REAR, u * 0.64), v)
    .setZ(u * hatchZ(x))
    .add(V(0, 0.015 * arc(v), 0))
}
const backEdge = (x: number, s: number) => V(x, edgeY(x), s * edgeZ(x))
function post(u: number, v: number, s: number) {
  const p = doorPoint(1, 1, s)
    .lerp(rail(PILLAR, s), v)
    .add(V(0, 0, s * 0.01 * arc(v)))
  const q = backEdge(0.88, s).lerp(rail(BACK, s), v)
  return p.lerp(q, u)
}
function quarterWindow(body: T.Group, f: Finish, s: number) {
  const tint = f.glass.clone()
  tint.opacity = 0.78
  tint.name = 'Smoke quarter glass'
  patch(body, 'Sail panel', f.paint, 27, 34, (u, v) => post(u, v, s), s < 0)
  patch(body, 'Pillar lining', f.dark, 21, 22, (u, v) => post(u, v, s).add(V(0, -0.013, -0.017 * s)))
  for (const x of [0.579, 0.642]) {
    const at = (u: number, v: number) =>
      post(x + 0.055 * u, 0.132 + 0.734 * v, s).add(V(0, 0, s * 0.002))
    patch(body, 'Pillar vent', f.seal, 5, 21, at)
    sweep(body, 'Pillar ridge', f.paint, 0.0025, (t) => at(1, t))
  }
  sweep(body, 'Door return', f.seal, 0.007, (t) => post(0, t, s))
  sweep(body, 'Sail panel joint', f.seal, 0.002, (t) => post(t, 0, s))
  // Quarter glass spans the post, lower rail and the slanted side of the hatch.
  const triangle = (u: number, v: number) => {
    const high = backlight(s, u)
    const x = mix(0.88, REAR, u)
    const base = backEdge(x, s)
    const ridge = top(x, hatchZ(x) * s)
    const edge = base.lerp(ridge, smooth(0, 0.471, u))
    const pt = edge.lerp(high, v)
    return pt.add(V(0, 0.004 * arc(u) * v, 0.004 * s * arc(v) * (1 - u)))
  }
  const pane = (u: number, v: number) =>
    triangle(mix(0.023, 0.876, u), mix(0.063 + 0.166 * u ** 4, 0.934 - 0.176 * u ** 4, v))
  patch(body, 'Quarter glass', tint, 45, 23, pane, s < 0)
  edgeSeal(body, f, pane, 0.009)
  for (const j of [0, 1]) {
    patch(body, 'Quarter frame', f.dark, 42, 6, (u, v) =>
      triangle(mix(0.023, 0.876, u), j).lerp(pane(u, j), v),
    )
    patch(body, 'Quarter return', f.dark, 6, 27, (u, v) =>
      triangle(j, v).lerp(triangle(j ? 0.876 : 0.023, v), u),
    )
  }
  patch(body, 'Quarter ledge', f.paint, 51, 14, (u, v) => {
    const x = mix(0.88, REAR, u)
    return backEdge(x, s).lerp(triangle(u, 0), v)
  })
  patch(body, 'Parcel shelf', f.dark, 43, 5, (u, v) => {
    const a = triangle(u, 0)
    return a.lerp(V(a.x, 0.863, s * 0.565), v)
  })
  sweep(body, 'Backlight rain gutter', f.dark, 0.014, (t) =>
    backlight(s, t).add(V(0, -0.011, s * 0.007)),
  )
}
export function createLiftback(body: T.Group, hatch: T.Group, f: Finish) {
  const tint = f.glass.clone()
  tint.opacity = 0.618
  tint.name = 'Tailgate glass'
  const pane = (u: number, v: number) => backlight(mix(-0.965, 0.965, u), mix(0.038, 0.956, v))
  patch(hatch, 'Tailgate glass', tint, 50, 39, pane)
  edgeSeal(hatch, f, pane, 0.009)
  for (const i of [0, 1]) {
    patch(hatch, 'Liftback trim', f.dark, 54, 4, (u, v) =>
      backlight(2 * u - 1, i).lerp(backlight(2 * u - 1, i ? 0.956 : 0.038), v),
    )
    patch(hatch, 'Liftback trim', f.dark, 6, 41, (u, v) =>
      backlight((2 * i - 1) * mix(0.965, 1, u), v),
    )
    sweep(hatch, 'Liftback channel', f.seal, 0.009, (t) => backlight(2 * i - 1, t))
    quarterWindow(body, f, 2 * i - 1)
  }
  const heater = mat(0x855947, 0.156, 0.388)
  heater.name = 'Demister'
  for (let i = 0; i < 15; i++)
    sweep(hatch, 'Heater filament', heater, 0.00049, (t) => pane(t, (i + 1) / 16).add(V(0, 0.001, 0)))
  const base = backlight(0.06, 0.956)
  oval(hatch, 'Wiper spindle', f.dark, base, 0.035, 0.026, 0.026)
  const blade = (t: number) =>
    backlight(-0.061 - 0.773 * t, 0.909 - 0.054 * arc(t)).add(V(0, 0.012, 0))
  sweep(hatch, 'Rear wiper', f.seal, 0.0075, blade)
  trace(hatch, 'Rear arm', f.dark, 0.008, [
    base,
    base.clone().add(V(-0.024, 0.019, -0.06)),
    blade(0.47).add(V(0, 0.007, 0)),
  ])
}
function mirror(g: T.Group, f: Finish, s: number) {
  const p = doorPoint(0.128, 1, s)
  const pod = new T.Group()
  pod.position.copy(p).add(V(0.025, 0.068, 0.153 * s))
  pod.rotation.y = s * 0.263
  g.add(pod)
  add(pod, 'Black mirror shell', new RoundedBoxGeometry(0.101, 0.109, 0.184, 3, 0.022), f.dark)
  add(pod, 'Mirror trim', new RoundedBoxGeometry(0.015, 0.102, 0.179, 2, 0.011), f.seal, 0.051, 0, 0)
  add(
    pod,
    'Mirror lens',
    new RoundedBoxGeometry(0.007, 0.087, 0.159, 2, 0.003),
    f.chrome,
    0.059,
    0,
    0,
  )
  trace(g, 'Mirror support', f.dark, 0.024, [
    p,
    p.clone().add(V(-0.016, 0.031, 0.065 * s)),
    pod.position.clone().add(V(-0.019, -0.023, -s * 0.057)),
  ])
}
export function createHood(car: T.Group, f: Finish) {
  const pivot = new T.Group(),
    panel = new T.Group()
  pivot.name = 'Hood'
  panel.name = 'Hood panel'
  pivot.position.set(-0.713, 0.806, 0)
  panel.position.copy(pivot.position).negate()
  car.add(pivot)
  pivot.add(panel)
  const at = (u: number, v: number) => {
    const z = (u - 0.5) * 1.104
    const x = mix(FRONT, windFoot(z / edgeZ(-0.625)).x, v)
    return top(x, z).add(
      V(0, 0.013 * smooth(0.445, 0.366, Math.abs(z)) * smooth(0, 0.39, v) * (1 - 0.5 * v), 0),
    )
  }
  patch(panel, 'Power dome', f.paint, 87, 52, at)
  patch(panel, 'Hood pad', f.dark, 55, 31, (u, v) => at(u, v).add(V(0, -0.015, 0)), true)
  for (const i of [0, 1]) {
    patch(panel, 'Hood fold', f.paint, 43, 4, (u, v) => at(i, u).add(V(0, -0.016 * v, 0)))
    patch(panel, 'Hood hem', f.paint, 54, 4, (u, v) => at(u, i).add(V(0, -0.016 * v, 0)))
    sweep(panel, 'Brace', f.paint, 0.014, (t) => at(0.037 + i * 0.926, t).add(V(0, -0.032, 0)))
    sweep(panel, 'Brace', f.paint, 0.014, (t) => at(t, 0.034 + i * 0.931).add(V(0, -0.032, 0)))
    sweep(panel, 'Bonnet brace', f.dark, 0.012, (t) =>
      at(mix(0.094, 0.906, t), mix(0.145, 0.826, i ? t : 1 - t)).add(V(0, -0.039, 0)),
    )
    oval(panel, 'Washer jet', f.seal, at(0.255 + 0.49 * i, 0.885), 0.014, 0.006, 0.012, 14)
  }
  sweep(panel, 'Leading seam', f.seal, 0.0025, (t) => at(t, 0))
  return (t: number) => {
    pivot.rotation.z = -1.149 * t
  }
}
type Surface = (u: number, v: number) => T.Vector3
function edgeSeal(root: T.Group, f: Finish, fn: Surface, r = 0.008) {
  for (const j of [0, 1])
    for (const curve of [(t: number) => fn(j, t), (t: number) => fn(t, j)]) {
      sweep(root, 'Black weatherstrip', f.seal, r, curve, 55)
      sweep(
        root,
        'Weatherstrip highlight',
        f.dark,
        0.0029,
        (t) => curve(t).add(V(0, r * 0.84, 0)),
        52,
      )
    }
}
function buildRoof(body: T.Group, f: Finish) {
  const { paint, dark, seal, glass } = f
  glass.side = T.DoubleSide
  glass.forceSinglePass = true
  glass.opacity = 0.595
  glass.name = 'Windscreen'
  patch(body, 'Two-door roof', paint, 74, 78, (u, v) => roof(mix(LEAD, BACK, v), u * 2 - 1))
  patch(
    body,
    'Headliner',
    f.dark,
    45,
    42,
    (u, v) => roof(mix(LEAD, BACK, v), u * 2 - 1).add(V(0, -0.008, 0)),
    true,
  )
  const screen = (u: number, t: number) => windshield(mix(-0.946, 0.946, u), mix(0.017, 0.952, t))
  patch(body, 'Windscreen', glass, 62, 36, screen)
  edgeSeal(body, f, screen, 0.014)
  for (const [a, b] of [
    [0, 0.017],
    [0.952, 1],
  ])
    patch(body, 'Windscreen edge', paint, 64, 6, (u, t) => windshield(2 * u - 1, mix(a, b, t)))
  for (const s of [1, -1]) {
    patch(body, 'A pillar', paint, 9, 42, (u, t) => windshield(s * mix(0.946, 1, u), t), s < 0)
    const leading = (t: number) => windshield(s, t)
    sweep(body, 'Front roof post', paint, 0.015, leading, 61)
    sweep(body, 'Door gasket', seal, 0.012, (t) => leading(t).add(V(0.01, -0.005, -s * 0.004)))
    sweep(body, 'Rain gutter', paint, 0.013, (t) => rail(mix(LEAD, BACK, t), s), 72)
    sweep(
      body,
      'Roof edge seal',
      dark,
      0.0057,
      (t) => rail(mix(LEAD, BACK, t), s).add(V(0, -0.004, s * 0.008)),
      72,
    )
    const start = s > 0 ? 0.54 : 0.042
    const blade = (t: number) =>
      screen(start + 0.419 * t, 0.015 + 0.032 * Math.sin(PI * t)).add(V(-0.008, 0.01, 0))
    const base = screen(start + 0.021, 0).add(V(-0.004, 0.003, 0))
    sweep(body, 'Wiper blade', seal, 0.0063, blade)
    trace(body, 'Wiper arm', dark, 0.0056, [
      base,
      base.clone().add(V(-0.014, 0.028, -0.02)),
      blade(0.46).add(V(-0.008, 0.007, 0)),
    ])
    oval(body, 'Wiper pivot', dark, base, 0.013, 0.01, 0.016, 16)
  }
  patch(body, 'Cowl', dark, 52, 7, (u, v) => {
    const p = windshield(2 * u - 1, 0)
    return p
      .lerp(V(-0.637, 0.295, p.z * 0.892), v)
      .add(V(-0.038 * smooth(0, 0.12, v) * (1 - v), 0, 0))
  })
  // Soft padded cover behind the defroster vents and inner dash trim.
  patch(body, 'Cowl trim', dark, 60, 16, (u, v) => {
    const edge = windshield(2 * u - 1, 0).add(V(0.013, -0.01, 0))
    return edge.lerp(V(-0.61, 0.786, (2 * u - 1) * 0.681), v)
  })
  patch(body, 'Upper firewall', dark, 48, 9, (u, v) =>
    V(-0.61, mix(0.593, 0.786, v), (u - 0.5) * 1.358),
  )
}
export function createCanopy(body: T.Group, car: T.Group, f: Finish) {
  buildRoof(body, f)
  const pivots: T.Group[] = []
  const sliders: ((v: number) => void)[] = []
  for (const s of [1, -1]) {
    const door = new T.Group()
    door.name = s === 1 ? 'Left door' : 'Right door'
    createDoor(door, f, s)
    const glass = f.glass.clone()
    glass.name = 'Door glass'
    glass.opacity = 0.56
    const pane = (u: number, v: number) => sideGlass(u, v, s)
    const runner = new T.Group()
    runner.name = s > 0 ? 'Glass_L' : 'Glass_R'
    const win = patch(runner, 'Side window', glass, 53, 38, pane, s < 0)
    win.renderOrder = 3
    const geo = win.geometry
    sliders.push((t) => {
      runner.visible = t < 0.987
      if (!runner.visible) return
      const pos = geo.getAttribute('position')
      for (let row = 0; row <= 38; row++)
        for (let col = 0; col <= 53; col++) {
          const p = pane(col / 53, (row * (1 - t)) / 38)
          pos.setXYZ(row * 54 + col, p.x, p.y, p.z)
        }
      pos.needsUpdate = true
      geo.computeVertexNormals()
      geo.computeBoundingSphere()
    })
    for (const i of [0, 1]) sweep(door, 'Satin trim', f.seal, 0.008, (t) => pane(i, t))
    sweep(door, 'Upper window edge', f.dark, 0.0098, (t) => pane(t, 1))

    mirror(door, f, s)
    patch(door, 'Quarter light base', f.seal, 19, 18, (u, t) =>
      pane(0.18 * u * (1 - t), t * 0.307).add(V(0, 0, s * 0.002)),
    )
    sweep(door, 'Window base', f.dark, 0.0101, (t) => pane(t, 0).add(V(0, 0, s * 0.004)))

    const pivot = new T.Group()
    pivot.name = s === 1 ? 'Door_L' : 'Door_R'
    pivot.position.set(-0.626, 0.518, 0.805 * s)
    door.position.copy(pivot.position).negate()
    runner.position.copy(door.position)
    pivot.add(door, runner)
    car.add(pivot)
    pivots.push(pivot)
  }
  return {
    setWindows: (t: number) => sliders.forEach((slide) => slide(t)),
    openDoors: (t: number) =>
      pivots.forEach((g, i) => {
        g.rotation.y = (i === 0 ? -1 : 1) * 1.123 * t
      }),
  }
}
// Telescoping gas springs follow actual ball joints, even during animation export.
export function installStays(car: T.Group, pivot: T.Group, f: Finish) {
  const rods = [1, -1].map((s) => {
    const group = new T.Group()
    group.name = s > 0 ? 'Stay_L' : 'Stay_R'
    const base = V(1.168, 0.874, 0.585 * s)
    const end = V(1.57, 1.003, 0.617 * s)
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
      s > 0 ? 'Ram_L' : 'Ram_R',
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
    pivot.rotation.z = 1.082 * amount
    rods.forEach((update) => update())
  }
}
