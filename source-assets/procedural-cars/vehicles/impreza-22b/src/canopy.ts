import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { V, add, mix, patch, sweep, trace, spline, smooth, PI, oval, mat, type Finish } from './geometry'
import { addPull } from './trim'
import { crown, buildDoor, doorSurface } from './body'

const LEAD = 0.013,
  PILLAR = 0.536,
  BACK = 0.883,
  TRUNK = 1.49
const ROOF = [
  [LEAD, 1.263, 0.625, 0.057],
  [0.088, 1.298, 0.612, 0.049],
  [0.21, 1.323, 0.608, 0.051],
  [0.386, 1.333, 0.606, 0.056],
  [PILLAR, 1.33, 0.608, 0.056],
  [0.69, 1.317, 0.614, 0.055],
  [0.797, 1.294, 0.62, 0.057],
  [BACK, 1.253, 0.629, 0.067],
]
const rail = (x: number, s: number) => V(x, spline(ROOF, x), s * spline(ROOF, x, 2))
function roof(x: number, u: number) {
  const p = rail(x, u)
  p.x += (-0.085 * (1 - smooth(LEAD, 0.356, x)) - 0.025 * smooth(0.56, BACK, x)) * (1 - u * u)
  p.y += spline(ROOF, x, 3) * (1 - 0.57 * u * u - 0.43 * u ** 8)
  return p
}
export function windshield(u: number, t: number) {
  const foot = V(-0.72 + 0.145 * u * u, 0.854 - 0.009 * u * u, 0.777 * u)
  const d = Math.sin(PI * t)
  return foot.lerp(roof(LEAD, u), t).add(V(-0.017 * d, 0.025 * d, 0.024 * u * d))
}
const arc = (t: number) => Math.sin(PI * t)
const rearSlope = (t: number) => 0.015 * arc(t) - 0.004 * arc(2 * t)
function sideGlass(u: number, t: number, s: number) {
  const foot = doorSurface(u, 1, s)
  const p = foot.lerp(rail(mix(LEAD, PILLAR, u), s), t)
  const h = (1 - u) ** 3
  return p.add(
    V(
      -0.017 * arc(t) * h + rearSlope(t) * u ** 3,
      0.025 * arc(t) * h + 0.019 * arc(t) * u ** 3,
      s * arc(t) * (0.043 - 0.019 * h),
    ),
  )
}

function backlight(u: number, v: number) {
  const p = roof(BACK, u).lerp(crown(TRUNK, u).add(V(0, 0.023 * (1 - u * u), 0)), v)
  return p.add(V(-0.024 * arc(v) * (u * u), 0.021 * arc(v), 0.029 * arc(v) * u))
}
function quarter(u: number, v: number, s: number) {
  const f = crown(mix(0.495, TRUNK, u), s)
  const p = f.lerp(rail(mix(PILLAR, BACK, u), s), v)
  const b = crown(TRUNK, s).lerp(rail(BACK, s), v)
  const side = backlight(s, 1 - v).sub(b)
  p.addScaledVector(side, u)
  return p.add(V(rearSlope(v) * (1 - u), 0.019 * arc(v) * (1 - u), s * 0.043 * arc(v) * (1 - u)))
}
function quarterWindow(body: T.Group, f: Finish, s: number) {
  const end = (v: number) => 0.772 - 0.075 * v - 0.129 * (1 - v) ** 15 - 0.214 * v ** 6
  const cut = (u: number, v: number) => quarter(u * end(v), v, s)
  const edge = (u: number, v: number) => cut(0.081 + u * 0.919, v * 0.915 + 0.033)
  const window = f.glass.clone()
  window.name = 'Quarter window'
  window.opacity = 0.733
  patch(body, 'Rear side glass', window, 38, 44, edge, s < 0)
  edgeSeal(body, f, edge, 0.009)
  const trim = (name: string, m: T.Material, fn: Surface) => {
    patch(body, name, m, 24, 38, fn, s < 0)
    patch(body, 'Inner trim', f.dark, 16, 19, (u, v) => fn(u, v).add(V(0, -0.009, -0.014 * s)), s > 0)
  }
  trim('Black B-post', f.dark, (u, v) => cut(0.081 * u, v))
  trim('C pillar', f.paint, (u, v) => quarter(mix(end(v), 1, u), v, s))
  trim('Lower moulding', f.dark, (u, v) => cut(0.081 + u * 0.919, v * 0.033))
  trim('Upper moulding', f.dark, (u, v) => cut(0.081 + u * 0.919, 0.948 + 0.052 * v))
  sweep(body, 'Quarter light surround', f.seal, 0.009, (t) => cut(1, t))
  sweep(body, 'Rear quarter channel', f.dark, 0.005, (t) => cut(1, t).add(V(0.007, 0, s * 0.003)))
  sweep(body, 'Lower belt', f.seal, 0.01, (t) => cut(t, 0))
  sweep(body, 'Door perimeter', f.seal, 0.0065, (t) => cut(0, t))
  patch(body, 'Rear trim ledge', f.dark, 36, 12, (u, v) => {
    let p = quarter(u, 0, s)
    return p.lerp(V(p.x, 0.782, 0.598 * s), v)
  })
}
type Surface = (u: number, v: number) => T.Vector3
function edgeSeal(root: T.Group, f: Finish, fn: Surface, r = 0.008) {
  for (const j of [0, 1])
    for (const curve of [(t: number) => fn(j, t), (t: number) => fn(t, j)]) {
      sweep(root, 'Black weatherstrip', f.seal, r, curve, 55)
      sweep(root, 'Weatherstrip highlight', f.dark, 0.0029, (t) => curve(t).add(V(0, r * 0.84, 0)), 52)
    }
}
function rear(body: T.Group, f: Finish) {
  const W = (t: number) => 0.928 - 0.057 * t - 0.062 * (1 - t) ** 7 - 0.056 * t ** 7
  const pane = (u: number, v: number) => backlight(W(v) * (2 * u - 1), mix(0.037, 0.962, v))
  const tinted = f.glass.clone()
  tinted.name = 'Rear windscreen'
  tinted.opacity = 0.733
  patch(body, 'Backlight', tinted, 68, 40, pane)
  edgeSeal(body, f, pane, 0.009)
  for (const s of [-1, 1]) {
    patch(
      body,
      'Rear screen pillar',
      f.paint,
      16,
      54,
      (u, v) => backlight(s * mix(W(v), 1, u), mix(0.037, 0.962, v)),
      s < 0,
    )
    quarterWindow(body, f, s)
    sweep(body, 'C-post ridge', f.paint, 0.0032, (t) => backlight(s, t))
  }
  for (const [a, b] of [
    [0, 0.037],
    [0.962, 1],
  ])
    patch(body, 'Rear header', f.paint, 72, 8, (u, v) => backlight(u * 2 - 1, mix(a, b, v)))
  const heater = mat(0x674939, 0.191, 0.402)
  heater.name = 'Demister'
  for (let i = 1; i <= 14; i++)
    sweep(
      body,
      'Defrost line',
      heater,
      0.00052,
      (u) => pane(mix(0.006, 0.994, u), i / 15).add(V(0, 0.0009, 0)),
      49,
    )

  for (const s of [-1, 1]) {
    sweep(body, 'Roof gutter', f.dark, 0.006, (t) => roof(mix(LEAD, BACK, t), s * 0.926), 73)
    sweep(body, 'Roof reveal', f.paint, 0.003, (t) => roof(mix(LEAD, BACK, t), s * 0.904), 73)
  }
  patch(body, 'Parcel shelf', f.dark, 43, 12, (u, v) =>
    V(1.016 + 0.479 * v, 0.818 + 0.07 * v, (u - 0.5) * 1.328),
  )
  for (const s of [1, -1]) {
    const mid = V(1.322, 0.865, s * 0.402)
    oval(body, 'Speaker trim', f.seal, mid, 0.084, 0.02, 0.117)
    oval(body, 'Speaker grille', f.dark, mid.add(V(0, 0.008, 0)), 0.077, 0.019, 0.106)
  }
  // Rear wiper parks low on the slanted rear glass.
  const blade = (t: number) => pane(0.433 + 0.404 * t, 0.925 - 0.171 * t).add(V(0.005, 0.01, 0))
  const joint = backlight(0.046, 0.986)
  sweep(body, 'Rear blade', f.dark, 0.007, blade)
  trace(body, 'Wiper arm', f.seal, 0.0055, [
    joint,
    joint.clone().add(V(-0.028, 0.025, -0.008)),
    blade(0.406).add(V(0.012, 0.011, 0)),
    blade(0.513),
  ])
  oval(body, 'Rear wiper base', f.seal, joint, 0.022, 0.018, 0.021)
}
function buildRoof(body: T.Group, f: Finish) {
  const { paint, dark, seal, glass } = f
  glass.side = T.DoubleSide
  glass.forceSinglePass = true
  glass.opacity = 0.621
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
  const mirror = new T.Group()
  body.add(mirror)
  mirror.position.set(-0.093, 1.248, 0)
  mirror.rotation.y = -0.127
  add(mirror, 'Rear view mirror', new RoundedBoxGeometry(0.033, 0.066, 0.225, 3, 0.012), dark)
  add(mirror, 'Mirror glass', new RoundedBoxGeometry(0.003, 0.053, 0.209, 2, 0.001), f.chrome, 0.017)
  trace(body, 'Mirror mount', seal, 0.009, [
    windshield(0, 0.89),
    V(-0.128, 1.283, 0),
    V(-0.095, 1.25, 0),
  ])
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
    return p.lerp(V(-0.637, 0.295, p.z * 0.892), v).add(V(-0.038 * smooth(0, 0.12, v) * (1 - v), 0, 0))
  })
  // Soft padded cover behind the defroster vents and inner dash trim.
  patch(body, 'Cowl trim', dark, 60, 16, (u, v) => {
    const edge = windshield(2 * u - 1, 0).add(V(0.013, -0.01, 0))
    return edge.lerp(V(-0.61, 0.825, (2 * u - 1) * 0.681), v)
  })
  patch(body, 'Upper firewall', dark, 48, 9, (u, v) => V(-0.61, mix(0.593, 0.825, v), (u - 0.5) * 1.358))
  rear(body, f)
}
export function createCanopy(body: T.Group, car: T.Group, f: Finish, merge: (g: T.Group) => void) {
  buildRoof(body, f)
  const pivots: T.Group[] = []
  for (const s of [1, -1]) {
    const door = new T.Group()
    door.name = 'Door panel'
    buildDoor(door, f, s)
    const glass = f.glass.clone()
    glass.name = 'Door window'
    glass.opacity = 0.609
    const pane = (u: number, v: number) => sideGlass(u, v, s)
    patch(door, 'Side window', glass, 53, 38, pane, s < 0)
    for (const i of [0, 1]) sweep(door, 'Satin trim', f.seal, 0.008, (t) => pane(i, t))
    sweep(door, 'Upper window edge', f.dark, 0.0098, (t) => pane(t, 1))

    addPull(door, f, s)
    patch(door, 'Quarter light base', f.seal, 19, 18, (u, t) =>
      pane(0.18 * u * (1 - t), t * 0.307).add(V(0, 0, s * 0.002)),
    )
    sweep(door, 'Window base', f.dark, 0.0101, (t) => pane(t, 0).add(V(0, 0, s * 0.004)))
    merge(door)
    const pivot = new T.Group()
    pivot.name = s === 1 ? 'Door_L' : 'Door_R'
    pivot.position.set(-0.635, 0.597, 0.806 * s)
    door.position.copy(pivot.position).negate()
    pivot.add(door)
    car.add(pivot)
    pivots.push(pivot)
  }
  return (t: number) =>
    pivots.forEach((g, i) => {
      g.rotation.y = (i === 0 ? -1 : 1) * 1.18 * t
    })
}
