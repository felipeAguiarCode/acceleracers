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
import { createAudioDeck } from './audioDeck'
import { addPull, addDecal } from './trim'
import { crown, buildDoor, doorSurface, REAR } from './body'

const LEAD = 0.117,
  PILLAR = 0.61,
  BACK = 0.794,
  TRUNK = 1.747
const ROOF = [
  [LEAD, 1.114, 0.582, 0.055],
  [0.185, 1.14, 0.573, 0.057],
  [0.292, 1.157, 0.568, 0.06],
  [0.456, 1.166, 0.565, 0.064],
  [0.565, 1.163, 0.562, 0.065],
  [PILLAR, 1.154, 0.564, 0.071],
  [0.694, 1.121, 0.567, 0.097],
  [BACK, 1.074, 0.576, 0.12],
]
const rail = (x: number, s: number) => V(x, spline(ROOF, x), s * spline(ROOF, x, 2))
function roof(x: number, u: number) {
  const p = rail(x, u)
  p.x += (-0.135 * (1 - smooth(LEAD, 0.356, x)) + 0.043 * smooth(0.56, BACK, x)) * (1 - u * u)
  p.y += spline(ROOF, x, 3) * (1 - 0.57 * u * u - 0.43 * u ** 8)
  return p
}
export function windshield(u: number, t: number) {
  const foot = V(-0.683 + 0.199 * u * u, 0.764 + 0.01 * u * u, 0.752 * u)
  const d = Math.sin(PI * t)
  return foot.lerp(roof(LEAD, u), t).add(V(-0.017 * d, 0.025 * d, 0.024 * u * d))
}
const arc = (t: number) => Math.sin(PI * t)
const rearSlope = (t: number) => 0.091 * arc(t) - 0.013 * arc(2 * t)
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
  p.y += 0.031 * (1 - u * u)
  return p
}
function backlight(u: number, v: number) {
  const p = roof(BACK, u).lerp(deck(u, 0), v)
  const a = arc(v)
  // The curved glass wraps onto the shoulders, leaving a narrow painted sail panel.
  p.y += a * (0.008 - 0.051 * u ** 4)
  p.x -= a * (0.013 + 0.076 * u * u)
  p.z += a * u * 0.045
  return p
}
function quarter(u: number, v: number, s: number) {
  const foot = crown(mix(0.727, TRUNK, u), s)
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
const span = (t: number) => 0.966 - 0.012 * t - 0.045 * (1 - t) ** 6 - 0.085 * t ** 6
const hatch = (u: number, t: number) => backlight(span(t) * u, mix(0.014, 0.953, t))
const inner = (v: number) => 0.951 - 0.034 * (1 - v) ** 4 - 0.121 * v ** 6
function rear(body: T.Group, car: T.Group, f: Finish) {
  const hinge = new T.Group(),
    lid = new T.Group()
  hinge.name = 'Trunk'
  hinge.position.set(0.829, 1.158, 0)
  lid.name = 'Trunk lid'
  lid.position.copy(hinge.position).negate()
  hinge.add(lid)
  car.add(hinge)
  const pane = (u: number, v: number) => hatch(inner(v) * (2 * u - 1), mix(0.026, 0.957, v))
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
      f.lower,
      16,
      54,
      (u, v) => hatch(s * mix(inner(v), 1, u), mix(0.026, 0.957, v)),
      s < 0,
    )
    patch(
      body,
      'Sail rail',
      f.paint,
      9,
      54,
      (u, v) => backlight(s * mix(span(v), 1, u), mix(0.014, 0.953, v)),
      s < 0,
    )
    patch(body, 'Quarter panel', f.paint, 52, 41, (u, v) => quarter(u, v, s), s < 0)
    patch(
      body,
      'Quarter lining',
      f.dark,
      28,
      21,
      (u, v) => quarter(u, v, s).add(V(0, -0.009, -0.015 * s)),
      s > 0,
    )
    addDecal(body, s, (u, v) => quarter(u, v, s))
    sweep(body, 'Door perimeter', f.seal, 0.0075, (t) => quarter(0, t, s).add(V(0, 0, -0.003 * s)))
    sweep(body, 'Rear glass gutter', f.paint, 0.004, (t) => backlight(s, t))
    patch(body, 'Parcel shelf trim', f.dark, 36, 6, (u, v) => {
      const p = quarter(u, 0, s)
      return p.lerp(V(p.x, 0.723, 0.59 * s), v)
    })
    const border = (t: number) => hatch(s, t)
    patch(body, 'Hatch channel', f.lower, 56, 4, (u, v) =>
      border(u).add(V(0, -0.029 * v, -0.013 * v * s)),
    )
    sweep(body, 'Hatch gasket', f.seal, 0.008, (t) => border(t).add(V(0, -0.013, 0)))
    sweep(body, 'Hatch gutter', f.seal, 0.003, (t) => border(t))
    sweep(lid, 'Glass surround', f.lower, 0.011, (t) => border(t).add(V(0, -0.008, -0.014 * s)))
    sweep(lid, 'Seal', f.seal, 0.005, (t) => border(t).add(V(0, -0.012, -0.029 * s)))
    sweep(body, 'Rain channel', f.lower, 0.0022, (t) => roof(mix(LEAD, BACK, t), s * 0.931), 72)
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
      0.829,
      1.158,
      hingePoint.z,
    )
    add(
      lid,
      'Hinge strap',
      new RoundedBoxGeometry(0.063, 0.009, 0.052, 2, 0.003),
      f.lower,
      0.853,
      1.156,
      hingePoint.z,
    )
    const stay = new T.Group()
    stay.name = 'RearStay' + suffix
    stay.position.copy(base)
    car.add(stay)
    const len = 0.393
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
    [0.957, 1],
  ])
    patch(lid, 'Hatch header', f.lower, 72, 6, (u, v) => hatch(2 * u - 1, mix(a, b, v)))
  for (const [a, b] of [
    [0, 0.014],
    [0.953, 1],
  ])
    patch(body, 'Rear header', f.paint, 72, 6, (u, v) => backlight(2 * u - 1, mix(a, b, v)))
  for (const v of [0, 1]) {
    sweep(body, 'Boot seal', f.seal, 0.008, (t) => hatch(2 * t - 1, v).add(V(0, -0.013, 0)))
    sweep(lid, 'Liftback rim', f.lower, 0.009, (t) => hatch(2 * t - 1, v).add(V(0, -0.006, 0)))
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
  patch(body, 'Hatch lip', f.paint, 72, 16, (u, v) => deck(2 * u - 1, v))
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
  createAudioDeck(body, f)
  const openTrunk = (t: number) => {
    hinge.rotation.z = 1.14 * t
    stayLinks.forEach((update) => update())
  }
  openTrunk(0)
  return openTrunk
}
function buildRoof(body: T.Group, f: Finish) {
  const { paint, dark, seal, glass } = f
  glass.side = T.DoubleSide
  glass.forceSinglePass = true
  glass.opacity = 0.657
  patch(body, 'Fortune roof', paint, 74, 78, (u, v) => roof(mix(LEAD, BACK, v), u * 2 - 1))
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
    patch(body, 'Windscreen edge', f.lower, 64, 6, (u, t) => windshield(2 * u - 1, mix(a, b, t)))
  const mirror = new T.Group()
  body.add(mirror)
  mirror.position.set(-0.047, 1.062, 0)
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
    V(-0.069, 1.102, 0),
    V(-0.05, 1.064, 0),
  ])
  for (const s of [1, -1]) {
    patch(body, 'A pillar', f.lower, 9, 42, (u, t) => windshield(s * mix(0.946, 1, u), t), s < 0)
    const leading = (t: number) => windshield(s, t)
    sweep(body, 'Front roof post', f.lower, 0.015, leading, 61)
    sweep(body, 'Door gasket', seal, 0.012, (t) => leading(t).add(V(0.01, -0.005, -s * 0.004)))
    sweep(body, 'Rain gutter', f.lower, 0.013, (t) => rail(mix(LEAD, BACK, t), s), 72)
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
      .lerp(V(-0.55, 0.285, p.z * 0.892), v)
      .add(V(-0.038 * smooth(0, 0.12, v) * (1 - v), 0, 0))
  })
  // Soft padded cover behind the defroster vents and inner dash trim.
  patch(body, 'Cowl trim', dark, 60, 16, (u, v) => {
    const edge = windshield(2 * u - 1, 0).add(V(0.013, -0.01, 0))
    return edge.lerp(V(-0.512, 0.734, (2 * u - 1) * 0.681), v)
  })
  patch(body, 'Upper firewall', dark, 48, 9, (u, v) =>
    V(-0.512, mix(0.593, 0.736, v), (u - 0.5) * 1.358),
  )
}
export function createCanopy(body: T.Group, car: T.Group, f: Finish, _merge: (g: T.Group) => void) {
  buildRoof(body, f)
  const openTrunk = rear(body, car, f)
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

    addPull(door, f, s, pane)
    patch(door, 'Quarter light base', f.seal, 19, 18, (u, t) =>
      pane(0.112 * u * (1 - t), t * 0.223).add(V(0, 0, s * 0.002)),
    )
    sweep(door, 'Window base', f.dark, 0.0101, (t) => pane(t, 0).add(V(0, 0, s * 0.004)))
    const pivot = new T.Group()
    pivot.name = s === 1 ? 'Door_L' : 'Door_R'
    pivot.position.set(-0.57, 0.579, 0.87 * s)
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
  return { openDoors, setWindows, openTrunk }
}
