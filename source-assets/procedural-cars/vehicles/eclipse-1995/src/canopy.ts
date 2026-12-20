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
import { crown, buildDoor, doorSurface, REAR } from './body'

const LEAD = -0.071,
  PILLAR = 0.498,
  BACK = 0.805,
  TRUNK = 1.736
const ROOF = [
  [LEAD, 1.226, 0.618, 0.052],
  [0.03, 1.253, 0.609, 0.051],
  [0.147, 1.265, 0.602, 0.051],
  [0.293, 1.271, 0.598, 0.052],
  [0.407, 1.269, 0.595, 0.052],
  [PILLAR, 1.262, 0.596, 0.054],
  [0.625, 1.241, 0.601, 0.059],
  [0.737, 1.211, 0.611, 0.061],
  [BACK, 1.185, 0.62, 0.064],
]
const rail = (x: number, s: number) => V(x, spline(ROOF, x), s * spline(ROOF, x, 2))
export function roof(x: number, u: number) {
  const p = rail(x, u)
  p.x += (-0.119 * (1 - smooth(LEAD, 0.278, x)) + 0.057 * smooth(0.48, BACK, x)) * (1 - u * u)
  p.y += spline(ROOF, x, 3) * (1 - 0.57 * u * u - 0.43 * u ** 8)
  return p
}
export function windshield(u: number, t: number) {
  const foot = V(-0.9 + 0.193 * u * u, 0.864 - 0.008 * u * u, 0.769 * u)
  const d = Math.sin(PI * t)
  return foot.lerp(roof(LEAD, u), t).add(V(-0.017 * d, 0.025 * d, 0.024 * u * d))
}
const arc = (t: number) => Math.sin(PI * t)
const rearSlope = (t: number) => 0.037 * arc(t) - 0.009 * arc(2 * t)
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
function deck(u: number, v: number) {
  const p = crown(mix(TRUNK, REAR, v), u)
  p.y += mix(0.027, 0.025, v) * (1 - u * u)
  return p
}
function backlight(u: number, v: number) {
  const p = roof(BACK, u).lerp(deck(u, 0), v)
  const a = arc(v)
  // The curved glass wraps onto the shoulders, leaving a narrow painted sail panel.
  p.y += a * (0.036 - 0.053 * u ** 4)
  p.x -= a * (0.013 + 0.062 * u * u)
  p.z += a * u * 0.019
  return p
}
function quarter(u: number, v: number, s: number) {
  const foot = crown(mix(0.604, TRUNK, u), s)
  const peak = rail(mix(PILLAR, BACK, u), s)
  const p = foot.lerp(peak, v)
  const a = arc(v)
  const end = backlight(s, 1 - v)
  const b = crown(TRUNK, s).lerp(rail(BACK, s), v)
  return p
    .addScaledVector(end.sub(b), u)
    .add(V(rearSlope(v) * (1 - u), 0.019 * a * (1 - u), s * a * (1 - u) * 0.043))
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
// Width of the moving hatch, then the inset along the glass frit.
const span = (t: number) => 0.953 - 0.041 * t - 0.036 * (1 - t) ** 6 - 0.019 * t ** 5
const hatch = (u: number, t: number) => backlight(span(t) * u, mix(0.014, 1, t))
const inner = (v: number) => 0.946 - 0.055 * (1 - v) ** 5 - 0.141 * v ** 4
function rear(body: T.Group, car: T.Group, f: Finish) {
  const hinge = new T.Group(),
    lid = new T.Group()
  hinge.name = 'Trunk'
  hinge.position.set(0.842, 1.218, 0)
  lid.name = 'Trunk lid'
  lid.position.copy(hinge.position).negate()
  hinge.add(lid)
  car.add(hinge)
  const pane = (u: number, v: number) => hatch(inner(v) * (2 * u - 1), mix(0.026, 0.916, v))
  const tinted = f.glass.clone()
  tinted.name = 'Rear windscreen'
  tinted.opacity = 0.77
  patch(lid, 'Backlight', tinted, 68, 40, pane)
  edgeSeal(lid, f, pane, 0.008)
  const stayLinks: (() => void)[] = []
  for (const s of [-1, 1]) {
    patch(
      lid,
      'Rear screen pillar',
      f.dark,
      16,
      54,
      (u, v) => hatch(s * mix(inner(v), 1, u), mix(0.026, 0.916, v)),
      s < 0,
    )
    patch(
      body,
      'Sail rail',
      f.paint,
      9,
      54,
      (u, v) => backlight(s * mix(span(v), 1, u), mix(0.014, 1, v)),
      s < 0,
    )
    // Fixed teardrop quarterlight, divided from the frameless door glass by a black pillar.
    const begin = (v: number) => 0.043 + 0.046 * v ** 3
    const glassEnd = (v: number) =>
      spline(
        [
          [0, 0.581],
          [0.067, 0.603],
          [0.147, 0.595],
          [0.32, 0.535],
          [0.62, 0.399],
          [0.87, 0.265],
          [0.96, 0.189],
          [1, 0.132],
        ],
        v,
      )
    const window = (u: number, v: number) => quarter(mix(begin(v), glassEnd(v), u), v, s)
    patch(body, 'B pillar', f.dark, 16, 42, (u, v) => quarter(u * begin(v), v, s), s < 0)
    patch(body, 'C pillar', f.paint, 52, 48, (u, v) => quarter(mix(glassEnd(v), 1, u), v, s), s < 0)
    const light = (u: number, v: number) => window(u, mix(0.041, 0.955, v))
    const smoked = f.glass.clone()
    smoked.name = 'Quarter glass'
    smoked.opacity = 0.762
    patch(body, 'Quarterlight', smoked, 49, 31, light, s < 0)
    edgeSeal(body, f, light, 0.011)
    for (const [a, b] of [
      [0, 0.041],
      [0.955, 1],
    ])
      patch(body, 'Window surround', f.dark, 48, 5, (u, v) => window(u, mix(a, b, v)))
    patch(
      body,
      'C pillar liner',
      f.dark,
      28,
      24,
      (u, v) => quarter(mix(glassEnd(v), 1, u), v, s).add(V(0, -0.008, -0.014 * s)),
      s > 0,
    )
    sweep(body, 'Door perimeter', f.seal, 0.0075, (t) => quarter(0, t, s).add(V(0, 0, -0.003 * s)))
    sweep(body, 'Rear glass gutter', f.paint, 0.004, (t) => backlight(s, t))
    patch(body, 'Parcel shelf trim', f.dark, 36, 6, (u, v) => {
      const p = quarter(u, 0, s)
      return p.lerp(V(p.x, 0.702, 0.589 * s), v)
    })
    const border = (t: number) => hatch(s, t)
    patch(body, 'Hatch channel', f.dark, 56, 4, (u, v) =>
      border(u).add(V(0, -0.029 * v, -0.013 * v * s)),
    )
    sweep(body, 'Hatch gasket', f.seal, 0.008, (t) => border(t).add(V(0, -0.013, 0)))
    sweep(body, 'Hatch gutter', f.seal, 0.003, (t) => border(t))
    sweep(lid, 'Glass surround', f.dark, 0.011, (t) => border(t).add(V(0, -0.008, -0.014 * s)))
    sweep(lid, 'Seal', f.seal, 0.005, (t) => border(t).add(V(0, -0.012, -0.029 * s)))
    sweep(body, 'Rain channel', f.dark, 0.0022, (t) => roof(mix(LEAD, BACK, t), s * 0.931), 72)
    // The lower mounts are fixed, the sockets on the glass follow its hinge.
    const base = border(0.879).add(V(0, -0.034, -0.019 * s))
    const end = border(0.391).add(V(0, -0.023, -0.014 * s))
    const suffix = s > 0 ? '_L' : '_R'
    const hingePoint = hatch(s * 0.626, 0)
    add(
      body,
      'Hatch hinge',
      new T.CylinderGeometry(0.008, 0.008, 0.068, 16).rotateX(PI / 2),
      f.dark,
      0.842,
      1.218,
      hingePoint.z,
    )
    add(
      lid,
      'Hinge strap',
      new RoundedBoxGeometry(0.063, 0.009, 0.052, 2, 0.003),
      f.dark,
      0.876,
      1.214,
      hingePoint.z,
    )
    const stay = new T.Group()
    stay.name = 'RearStay' + suffix
    stay.position.copy(base)
    car.add(stay)
    const len = 0.362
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
  for (const [a, b] of [
    [0, 0.026],
    [0.916, 1],
  ])
    patch(lid, 'Hatch header', a === 0 ? f.dark : f.paint, 72, 6, (u, v) =>
      hatch(2 * u - 1, mix(a, b, v)),
    )
  for (const [a, b] of [[0, 0.014]])
    patch(body, 'Rear header', f.paint, 72, 6, (u, v) => backlight(2 * u - 1, mix(a, b, v)))
  for (const v of [0, 1]) {
    sweep(body, 'Boot seal', f.seal, 0.008, (t) => hatch(2 * t - 1, v).add(V(0, -0.013, 0)))
    sweep(lid, 'Liftback rim', f.dark, 0.009, (t) => hatch(2 * t - 1, v).add(V(0, -0.006, 0)))
    sweep(lid, 'Liftback seam', f.dark, 0.0026, (t) => hatch(2 * t - 1, v))
  }
  const lock = hatch(0, 1).add(V(-0.014, -0.016, 0))
  add(
    lid,
    'Hatch latch',
    new RoundedBoxGeometry(0.039, 0.029, 0.081, 2, 0.008),
    f.dark,
    lock.x,
    lock.y,
    0,
  )
  trace(lid, 'Latch striker', f.chrome, 0.003, [
    V(lock.x, lock.y, -0.014),
    V(lock.x, lock.y - 0.031, -0.014),
    V(lock.x, lock.y - 0.031, 0.014),
    V(lock.x, lock.y, 0.014),
  ])
  patch(body, 'Sill', f.dark, 63, 8, (u, v) =>
    hatch(2 * u - 1, 1).add(V(-0.026 * v, -0.184 * v, 0)),
  )
  patch(lid, 'Liftback deck', f.paint, 72, 24, (u, v) => deck((u * 2 - 1) * span(1), v))
  patch(lid, 'Deck underside', f.dark, 62, 12, (u, v) =>
    deck((u * 2 - 1) * span(1), v).add(V(0, -0.013, 0)),
  )
  for (const sign of [-1, 1]) {
    patch(body, 'Shoulder cap', f.paint, 16, 24, (u, v) => deck(sign * mix(span(1), 1, u), v))
    sweep(body, 'Deck gap', f.seal, 0.0036, (t) => deck(sign * span(1), t))
  }
  sweep(lid, 'Liftback lip', f.paint, 0.008, (t) =>
    deck((t * 2 - 1) * span(1), 1).add(V(0, -0.006, 0)),
  )
  const blade = (u: number) =>
    pane(0.27 + 0.514 * u, 0.919 - 0.05 * Math.sin(u * PI)).add(V(0.005, 0.01, 0))
  sweep(lid, 'Hatch wiper', f.seal, 0.008, blade)
  trace(lid, 'Wiper arm', f.dark, 0.006, [
    hatch(0.528, 0.945),
    hatch(0.486, 0.907).add(V(0.009, 0.016, 0)),
    blade(0.48).add(V(0, 0.008, 0)),
  ])
  oval(lid, 'Rear wiper pivot', f.dark, hatch(0.528, 0.945), 0.018, 0.016, 0.018, 14)
  const heater = mat(0x674939, 0.191, 0.402)
  heater.name = 'Demister'
  for (let i = 1; i <= 14; i++)
    sweep(
      lid,
      'Defrost line',
      heater,
      0.00052,
      (u) => pane(mix(0.006, 0.994, u), i / 15).add(V(0, 0.0009, 0)),
      49,
    )
  const openTrunk = (t: number) => {
    hinge.rotation.z = 1.14 * t
    stayLinks.forEach((update) => update())
  }
  openTrunk(0)
  return { openTrunk, lid }
}
function buildRoof(body: T.Group, f: Finish) {
  const { paint, dark, seal, glass } = f
  glass.side = T.DoubleSide
  glass.forceSinglePass = true
  glass.opacity = 0.657
  patch(body, 'DSM roof', paint, 74, 78, (u, v) => roof(mix(LEAD, BACK, v), u * 2 - 1))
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
    patch(body, 'Windscreen edge', f.dark, 64, 6, (u, t) => windshield(2 * u - 1, mix(a, b, t)))
  const mirror = new T.Group()
  body.add(mirror)
  mirror.position.set(-0.194, 1.139, 0)
  mirror.rotation.y = 0.127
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
    V(-0.213, 1.185, 0),
    V(-0.195, 1.144, 0),
  ])
  for (const s of [1, -1]) {
    patch(body, 'A pillar', f.dark, 9, 42, (u, t) => windshield(s * mix(0.946, 1, u), t), s < 0)
    const leading = (t: number) => windshield(s, t)
    sweep(body, 'Front roof post', f.dark, 0.015, leading, 61)
    sweep(body, 'Door gasket', seal, 0.012, (t) => leading(t).add(V(0.01, -0.005, -s * 0.004)))
    sweep(body, 'Rain gutter', f.dark, 0.013, (t) => rail(mix(LEAD, BACK, t), s), 72)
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
      .lerp(V(-0.706, 0.285, p.z * 0.892), v)
      .add(V(-0.038 * smooth(0, 0.12, v) * (1 - v), 0, 0))
  })
  // Soft padded cover behind the defroster vents and inner dash trim.
  patch(body, 'Cowl trim', dark, 60, 16, (u, v) => {
    const edge = windshield(2 * u - 1, 0).add(V(0.013, -0.01, 0))
    return edge.lerp(V(-0.661, 0.788, (2 * u - 1) * 0.681), v)
  })
  patch(body, 'Upper firewall', dark, 48, 9, (u, v) =>
    V(-0.661, mix(0.604, 0.788, v), (u - 0.5) * 1.358),
  )
}
export function createCanopy(body: T.Group, car: T.Group, f: Finish, _merge: (g: T.Group) => void) {
  buildRoof(body, f)
  const { openTrunk, lid } = rear(body, car, f)
  const adjustWindows: ((t: number) => void)[] = []
  const pivots: T.Group[] = []
  for (const s of [1, -1]) {
    const door = new T.Group()
    door.name = s > 0 ? 'Left door' : 'Right door'
    buildDoor(door, f, s)
    const glass = f.glass.clone()
    glass.name = 'Door window'
    glass.opacity = 0.647
    const pane = (u: number, v: number) => sideGlass(u, v, s)
    // Trim the visible glass along the curved guides instead of translating the
    // full pane through the inner trim and the handle during a window movement.
    const slide = new T.Group()
    slide.name = s === 1 ? 'Glass_L' : 'Glass_R'
    slide.userData.dynamic = true
    door.add(slide)
    const cols = 54,
      rows = 38
    const mesh = patch(slide, 'Side window', glass, cols - 1, rows, pane, s < 0)
    const position = mesh.geometry.getAttribute('position')
    const normal = mesh.geometry.getAttribute('normal')
    const vertices = position.array.slice(),
      normals = normal.array.slice()
    adjustWindows.push((t) => {
      slide.visible = t < 0.999
      if (!slide.visible) return
      for (let j = 0; j <= rows; j++) {
        const sample = j * (1 - t),
          a = Math.floor(sample),
          b = Math.min(rows, a + 1),
          v = sample - a
        for (let i = 0; i < cols * 3; i++) {
          const k = a * cols * 3 + i,
            l = b * cols * 3 + i,
            d = j * cols * 3 + i
          position.array[d] = mix(vertices[k], vertices[l], v)
          normal.array[d] = mix(normals[k], normals[l], v)
        }
      }
      mesh.geometry.normalizeNormals()
      position.needsUpdate = true
      normal.needsUpdate = true
    })
    for (const i of [0, 1]) sweep(door, 'Satin trim', f.seal, 0.008, (t) => pane(i, t))
    sweep(door, 'Upper window edge', f.dark, 0.0098, (t) => pane(t, 1))

    patch(door, 'Quarter light base', f.seal, 19, 18, (u, t) =>
      pane(0.112 * u * (1 - t), t * 0.223).add(V(0, 0, s * 0.002)),
    )
    sweep(door, 'Window base', f.dark, 0.0101, (t) => pane(t, 0).add(V(0, 0, s * 0.004)))
    const pivot = new T.Group()
    pivot.name = s === 1 ? 'Door_L' : 'Door_R'
    pivot.position.set(-0.769, 0.645, 0.806 * s)
    door.position.copy(pivot.position).negate()
    pivot.add(door)
    car.add(pivot)
    pivots.push(pivot)
  }
  const openDoors = (t: number) =>
    pivots.forEach((g, i) => {
      g.rotation.y = (i === 0 ? -1 : 1) * 1.18 * t
    })
  const setWindows = (t: number) => adjustWindows.forEach((adjust) => adjust(t))
  return { openDoors, setWindows, openTrunk, lid }
}
