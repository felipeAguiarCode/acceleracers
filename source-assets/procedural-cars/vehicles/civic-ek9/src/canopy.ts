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
import { addPull } from './trim'
import { crown, buildDoor, doorSurface } from './body'

const LEAD = -0.134,
  PILLAR = 0.548,
  BACK = 1.148,
  TRUNK = 1.738
const ROOF = [
  [LEAD, 1.216, 0.632, 0.046],
  [-0.042, 1.261, 0.628, 0.048],
  [0.14, 1.295, 0.624, 0.053],
  [0.299, 1.31, 0.621, 0.054],
  [PILLAR, 1.314, 0.618, 0.055],
  [0.728, 1.309, 0.616, 0.052],
  [0.952, 1.295, 0.615, 0.051],
  [1.055, 1.282, 0.616, 0.049],
  [BACK, 1.259, 0.616, 0.048],
]
const rail = (x: number, s: number) => V(x, spline(ROOF, x), s * spline(ROOF, x, 2))
export function roof(x: number, u: number) {
  const p = rail(x, u)
  p.x += (-0.085 * (1 - smooth(LEAD, 0.356, x)) - 0.025 * smooth(0.56, BACK, x)) * (1 - u * u)
  p.y += spline(ROOF, x, 3) * (1 - 0.57 * u * u - 0.43 * u ** 8)
  return p
}
export function windshield(u: number, t: number) {
  const foot = V(-0.87 + 0.16 * u * u, 0.789 + 0.023 * u * u, 0.76 * u)
  const d = Math.sin(PI * t)
  return foot.lerp(roof(LEAD, u), t).add(V(-0.017 * d, 0.025 * d, 0.024 * u * d))
}
const arc = (t: number) => Math.sin(PI * t)
const rearSlope = (t: number) => 0.005 * arc(t) - 0.001 * arc(2 * t)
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
  const bottom = V(
    TRUNK + 0.152 * Math.sqrt(Math.max(0, 1 - u * u)),
    0.936 + 0.012 * (1 - u * u),
    0.714 * u,
  )
  const p = roof(BACK, u).lerp(bottom, v)
  return p.add(V(-0.024 * arc(v) * (u * u), 0.021 * arc(v), 0.029 * arc(v) * u))
}
function quarter(u: number, v: number, s: number) {
  const f = crown(mix(0.5, TRUNK, u), s)
  const p = f.lerp(rail(mix(PILLAR, BACK, u), s), v)
  const b = crown(TRUNK, s).lerp(rail(BACK, s), v)
  const side = backlight(s, 1 - v).sub(b)
  p.addScaledVector(side, u)
  return p.add(V(rearSlope(v) * (1 - u), 0.019 * arc(v) * (1 - u), s * 0.043 * arc(v) * (1 - u)))
}
function quarterWindow(body: T.Group, f: Finish, s: number) {
  const end = (v: number) => 0.691 - 0.084 * v - 0.098 * (1 - v) ** 9 - 0.228 * v ** 6
  const cut = (u: number, v: number) => quarter(u * end(v), v, s)
  const edge = (u: number, v: number) => cut(0.071 + u * 0.929, v * 0.915 + 0.033)
  const window = f.glass.clone()
  window.name = 'Quarter window'
  window.opacity = 0.702
  patch(body, 'Rear side glass', window, 38, 44, edge, s < 0)
  edgeSeal(body, f, edge, 0.009)
  const trim = (name: string, m: T.Material, fn: Surface) => {
    patch(body, name, m, 24, 38, fn, s < 0)
    patch(
      body,
      'Inner trim',
      f.dark,
      16,
      19,
      (u, v) => fn(u, v).add(V(0, -0.009, -0.014 * s)),
      s > 0,
    )
  }
  trim('Black B-post', f.dark, (u, v) => cut(0.071 * u, v))
  trim('C pillar', f.paint, (u, v) => quarter(mix(end(v), 1, u), v, s))
  trim('Lower moulding', f.dark, (u, v) => cut(0.071 + u * 0.929, v * 0.033))
  trim('Upper moulding', f.dark, (u, v) => cut(0.071 + u * 0.929, 0.948 + 0.052 * v))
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
function rear(body: T.Group, car: T.Group, f: Finish) {
  const hinge = new T.Group()
  hinge.name = 'Trunk'
  hinge.position.set(1.145, 1.279, 0)
  const lid = new T.Group()
  lid.name = 'EK9 hatch'
  lid.position.copy(hinge.position).negate()
  hinge.add(lid)
  car.add(hinge)

  // The liftgate is narrower than the fixed C-post at the waistline.
  const width = (v: number) => mix(0.939, 0.57 / 0.714, v)
  const border = (s: number, t: number) => backlight(s * width(t), t)
  const stayLinks: (() => void)[] = []
  const W = (v: number) => width(v) - 0.032 - 0.033 * (1 - v) ** 10 - 0.058 * v ** 9
  const pane = (u: number, v: number) => {
    const t = mix(0.067, 0.927, v)
    return backlight((u * 2 - 1) * W(t), t)
  }
  const tinted = f.glass.clone()
  tinted.name = 'EK9 • privacy rear glass'
  tinted.opacity = 0.733
  patch(lid, 'Rear windscreen', tinted, 84, 44, pane)
  edgeSeal(lid, f, pane, 0.008)
  for (const s of [1, -1]) {
    for (const [a, b] of [
      [0, 0.067],
      [0.927, 1],
    ]) {
      patch(
        lid,
        'Window surround',
        f.paint,
        55,
        6,
        (u, v) => {
          const t = mix(a, b, v)
          return backlight(s * u * width(t), t)
        },
        s < 0,
      )
    }
    patch(
      lid,
      'Liftgate frame',
      f.paint,
      18,
      38,
      (u, v) => {
        const t = mix(0.067, 0.927, v)
        return backlight(s * mix(W(t), width(t), u), t)
      },
      s < 0,
    )
    patch(
      body,
      'C-post return',
      f.paint,
      32,
      56,
      (u, v) => backlight(s * mix(width(v), 1, u), v),
      s < 0,
    )
    patch(body, 'Boot surround', f.paint, 52, 5, (u, v) =>
      border(s, u).add(V(-0.036 * v, -0.028 * v, s * 0.008 * v)),
    )
    patch(lid, 'Liftgate trim', f.dark, 48, 6, (u, v) =>
      border(s, u).add(V(-0.014 * v, -0.012 * v, -s * 0.022 * v)),
    )
    sweep(lid, 'Liftgate shutline', f.seal, 0.0028, (t) => border(s, t), 72)
    sweep(body, 'Liftgate gasket', f.seal, 0.012, (t) =>
      border(s, t).add(V(-0.022, -0.029, 0.005 * s)),
    )
    sweep(body, 'Roof gutter', f.dark, 0.006, (t) => roof(mix(LEAD, BACK, t), s * 0.926), 73)
    sweep(body, 'Roof reveal', f.paint, 0.003, (t) => roof(mix(LEAD, BACK, t), s * 0.904), 73)
    quarterWindow(body, f, s)
    const suffix = s > 0 ? '_L' : '_R'
    const base = V(1.705, 0.808, s * 0.55)
    const end = border(s, 0.43).add(V(-0.014, -0.024, -0.012 * s))
    add(
      body,
      'Hatch hinge',
      new T.CylinderGeometry(0.008, 0.008, 0.076, 16).rotateX(PI / 2),
      f.chrome,
      1.145,
      1.281,
      s * 0.416,
    )
    add(
      lid,
      'Hinge strap',
      new RoundedBoxGeometry(0.073, 0.011, 0.06, 2, 0.004),
      f.dark,
      1.16,
      1.261,
      s * 0.416,
    )
    const stay = new T.Group()
    stay.name = 'RearStay' + suffix
    stay.position.copy(base)
    car.add(stay)
    const len = 0.314
    add(stay, 'Lower socket', new T.SphereGeometry(0.016, 14, 10), f.chrome)
    add(stay, 'Lift cylinder', new T.CylinderGeometry(0.011, 0.011, len, 14), f.dark, 0, len / 2)
    add(
      stay,
      'Seal ring',
      new T.CylinderGeometry(0.0115, 0.0115, 0.009, 14),
      f.chrome,
      0,
      len - 0.005,
    )
    const ram = add(stay, 'RearRam' + suffix, new T.CylinderGeometry(0.005, 0.005, 1, 14), f.chrome)
    add(lid, 'Upper socket', new T.SphereGeometry(0.016, 14, 10), f.dark, end.x, end.y, end.z)
    add(
      body,
      'Mount plate',
      new RoundedBoxGeometry(0.06, 0.011, 0.038, 2, 0.003),
      f.dark,
      base.x,
      base.y - 0.012,
      base.z,
    )
    stayLinks.push(() => {
      const d = end
        .clone()
        .sub(hinge.position)
        .applyQuaternion(hinge.quaternion)
        .add(hinge.position)
        .sub(base)
      ram.scale.y = d.length() - len
      ram.position.y = len + ram.scale.y / 2
      stay.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize())
    })
  }
  sweep(lid, 'Upper gap', f.dark, 0.003, (t) => backlight((2 * t - 1) * width(0), 0), 83)
  const heater = mat(0x654233, 0.16, 0.55)
  heater.name = 'Rear demister'
  for (let i = 1; i <= 11; i++) {
    sweep(
      lid,
      'Heater wire',
      heater,
      0.00049,
      (t) => pane(mix(0.009, 0.991, t), i / 12).add(V(0.0007, 0.0007, 0)),
      57,
    )
  }
  const base = pane(0.553, 0.943).add(V(0.011, 0.012, 0))
  const blade = (v: number) =>
    pane(0.507 - 0.423 * v, 0.88 - 0.039 * Math.sin(v * PI)).add(V(0.009, 0.011, 0))
  oval(lid, 'Wiper spindle', f.dark, base, 0.026, 0.026, 0.021, 20)
  sweep(lid, 'Hatch wiper', f.seal, 0.0072, blade, 42)
  trace(lid, 'Rear wiper arm', f.dark, 0.009, [
    base,
    base.clone().add(V(0.021, 0.017, -0.036)),
    blade(0.484).add(V(0.012, 0.015, 0)),
    blade(0.52),
  ])
  // Luggage bay, wheel tub covers, weatherstripping and stainless sill.
  const carpet = mat(0x24262e, 0.013, 0.93)
  carpet.name = 'Cargo • felt'
  add(body, 'Trunk floor', new T.BoxGeometry(0.601, 0.062, 1.174), carpet, 1.495, 0.384)
  add(body, 'Boot liner', new T.BoxGeometry(0.04, 0.437, 1.105), carpet, 1.186, 0.628)
  add(body, 'Hatch sill', new T.BoxGeometry(0.131, 0.133, 1.138), f.dark, 1.8, 0.502)
  add(
    body,
    'Sill plate',
    new RoundedBoxGeometry(0.071, 0.009, 0.905, 2, 0.004),
    f.seal,
    1.799,
    0.569,
  )
  for (let i = -29; i <= 29; i++)
    add(body, 'Cargo grip', new T.BoxGeometry(0.061, 0.004, 0.004), f.dark, 1.8, 0.575, i * 0.015)
  for (const s of [-1, 1]) {
    add(
      body,
      'Trunk lining',
      new RoundedBoxGeometry(0.656, 0.416, 0.133, 3, 0.045),
      carpet,
      1.49,
      0.617,
      s * 0.596,
    )
    patch(body, 'Luggage trim', carpet, 45, 9, (u, v) => {
      const x = mix(1.21, TRUNK, u)
      return crown(x, s).lerp(V(x, 0.79, s * 0.529), v)
    })
    trace(body, 'Inner aperture', f.seal, 0.012, [
      V(1.808, 0.583, 0.411 * s),
      V(1.799, 0.594, 0.49 * s),
      V(1.763, 0.639, 0.516 * s),
      baseCorner(s),
      border(s, 1).add(V(-0.034, -0.027, 0)),
    ])
  }
  function baseCorner(s: number) {
    return V(1.752, 0.799, s * 0.543)
  }
  const openTrunk = (t: number) => {
    hinge.rotation.z = 1.36 * t
    for (const update of stayLinks) update()
  }
  openTrunk(0)
  return { openTrunk, lid }
}
function buildRoof(body: T.Group, f: Finish) {
  const { paint, dark, seal, glass } = f
  glass.side = T.DoubleSide
  glass.forceSinglePass = true
  glass.opacity = 0.568
  glass.name = 'Windscreen'
  patch(body, 'Civic roof', paint, 74, 78, (u, v) => roof(mix(LEAD, BACK, v), u * 2 - 1))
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
  mirror.position.set(-0.206, 1.164, 0)
  mirror.rotation.y = -0.127
  add(mirror, 'Rear view mirror', new RoundedBoxGeometry(0.033, 0.066, 0.225, 3, 0.012), dark)
  add(
    mirror,
    'Mirror glass',
    new RoundedBoxGeometry(0.003, 0.053, 0.209, 2, 0.001),
    f.chrome,
    0.017,
  )
  trace(body, 'Mirror mount', seal, 0.009, [
    windshield(0, 0.89),
    V(-0.238, 1.223, 0),
    V(-0.206, 1.164, 0),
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
export function createCanopy(body: T.Group, car: T.Group, f: Finish, merge: (g: T.Group) => void) {
  buildRoof(body, f)
  const { openTrunk, lid } = rear(body, car, f)
  const pivots: T.Group[] = []
  const sliders: ((v: number) => void)[] = []
  for (const s of [1, -1]) {
    const door = new T.Group()
    door.name = s > 0 ? 'Left door' : 'Right door'
    buildDoor(door, f, s)
    const glass = f.glass.clone()
    glass.name = 'Door glass'
    glass.opacity = 0.507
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
    patch(
      door,
      'Satin B pillar',
      f.dark,
      6,
      32,
      (u, v) => pane(0.966 + 0.034 * u, v).add(V(0, 0, 0.003 * s)),
      s < 0,
    )
    sweep(door, 'Sash', f.paint, 0.0125, (t) => pane(0, t))
    sweep(door, 'Window frame', f.paint, 0.012, (t) => pane(t, 1))

    addPull(door, f, s)
    patch(door, 'Quarter light base', f.seal, 19, 18, (u, t) =>
      pane(0.18 * u * (1 - t), t * 0.307).add(V(0, 0, s * 0.002)),
    )
    sweep(door, 'Window base', f.dark, 0.0101, (t) => pane(t, 0).add(V(0, 0, s * 0.004)))
    merge(door)
    const pivot = new T.Group()
    pivot.name = s === 1 ? 'Door_L' : 'Door_R'
    pivot.position.set(-0.782, 0.456, 0.801 * s)
    door.position.copy(pivot.position).negate()
    runner.position.copy(door.position)
    pivot.add(door, runner)
    car.add(pivot)
    pivots.push(pivot)
  }
  return {
    openTrunk,
    lid,
    setWindows: (t: number) => sliders.forEach((slide) => slide(t)),
    openDoors: (t: number) =>
      pivots.forEach((g, i) => {
        g.rotation.y = (i === 0 ? -1 : 1) * 1.138 * t
      }),
  }
}
