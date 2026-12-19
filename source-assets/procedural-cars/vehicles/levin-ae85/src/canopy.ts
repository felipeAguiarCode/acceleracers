import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { V, add, mix, patch, sweep, trace, spline, smooth, PI, oval, mat, type Finish } from './geometry'
import { crown, buildDoor, doorSurface, REAR } from './body'

const LEAD = -0.046,
  PILLAR = 0.374,
  BACK = 0.949,
  TRUNK = 1.773
const ROOF = [
  [LEAD, 1.272, 0.554, 0.035],
  [0.02, 1.294, 0.552, 0.031],
  [0.16, 1.303, 0.551, 0.029],
  [PILLAR, 1.307, 0.551, 0.028],
  [0.595, 1.306, 0.551, 0.028],
  [0.79, 1.3, 0.554, 0.028],
  [0.9, 1.291, 0.558, 0.027],
  [BACK, 1.277, 0.561, 0.027],
]
const rail = (x: number, s: number) => V(x, spline(ROOF, x), s * spline(ROOF, x, 2))
function roof(x: number, u: number) {
  const p = rail(x, u)
  p.x += (-0.081 * (1 - smooth(LEAD, 0.247, x)) + 0.047 * smooth(0.513, BACK, x)) * (1 - u * u)
  p.y += spline(ROOF, x, 3) * (1 - 0.575 * u * u - 0.425 * u ** 8)
  return p
}
export function windshield(u: number, t: number) {
  const p = V(-0.766 + 0.11 * u * u, 0.844 - 0.004 * u * u, 0.715 * u)
  const arc = Math.sin(PI * t)
  return p.lerp(roof(LEAD, u), t).add(V(-0.006 * arc, 0.009 * arc, 0.009 * arc * u))
}
function sideGlass(u: number, t: number, s: number) {
  const foot = doorSurface(u, 1, s)
  const arc = Math.sin(PI * t)
  const h = (1 - u) ** 3
  const p = foot.lerp(rail(mix(LEAD, PILLAR, u), s), t)
  return p.add(V(-0.006 * arc * h, 0.009 * arc * h, arc * s * (0.018 - 0.009 * h)))
}
function deck(u: number, v: number) {
  const p = crown(mix(TRUNK, REAR, v), u)
  p.y += 0.012 * (1 - u * u)
  return p
}
function backlight(u: number, v: number) {
  const b = deck(u, 0)
  const arc = Math.sin(PI * v)
  return roof(BACK, u)
    .lerp(b, v)
    .add(V(0.004 * arc, 0.014 * arc, 0.009 * arc * u))
}
function quarter(u: number, v: number, s: number) {
  const foot = crown(mix(0.537, TRUNK, u), s)
  const peak = rail(mix(PILLAR, BACK, u), s)
  const curve = Math.sin(PI * v)
  return foot.lerp(peak, v).add(V(0.004 * curve * u, 0.014 * curve * u, s * curve * (0.018 - 0.009 * u)))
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
  const W = (t: number) => 0.911 - 0.029 * (2 * t - 1) ** 14
  const pane = (u: number, v: number) => backlight(W(v) * (2 * u - 1), mix(0.047, 0.923, v))
  const tinted = f.glass.clone()
  tinted.name = 'Rear windscreen'
  tinted.opacity = 0.63
  patch(body, 'Backlight', tinted, 68, 40, pane)
  edgeSeal(body, f, pane, 0.013)
  for (const s of [-1, 1]) {
    patch(
      body,
      'Rear screen pillar',
      f.paint,
      16,
      54,
      (u, v) => backlight(s * mix(W(v), 1, u), mix(0.047, 0.923, v)),
      s < 0,
    )
    const fin = (v: number) => 1 - 0.166 / (1.236 - 0.661 * v) - 0.069 * v ** 11 - 0.074 * (1 - v) ** 10
    const quarterPane = (u: number, v: number) => {
      const t = mix(0.064, 0.922, v)
      return quarter(mix(0.076 + 0.103 * t, fin(t), u), t, s)
    }
    patch(
      body,
      'C pillar inner',
      f.dark,
      24,
      36,
      (u, v) => quarter(mix(fin(v), 1, u), v, s).add(V(-0.005, -0.005, -0.012 * s)),
      s > 0,
    )
    const shade = tinted.clone()
    shade.name = 'Quarter glass'
    shade.opacity = 0.65
    patch(body, 'Rear quarter window', shade, 29, 46, quarterPane, s < 0)
    edgeSeal(body, f, quarterPane, 0.012)
    patch(body, 'Centre post', f.paint, 12, 44, (u, v) => quarter(u * (0.076 + 0.103 * v), v, s), s < 0)
    patch(body, 'C pillar', f.paint, 42, 52, (u, v) => quarter(mix(fin(v), 1, u), v, s), s < 0)
    for (const [a, b] of [
      [0, 0.064],
      [0.922, 1],
    ]) {
      patch(body, 'Window surround', f.seal, 26, 7, (u, v) => {
        const t = mix(a, b, v)
        return quarter(mix(0.076 + 0.103 * t, fin(t), u), t, s)
      })
    }
    sweep(body, 'Quarter window divider', f.seal, 0.004, (t) => quarter(0, t, s))
    sweep(body, 'Quarter glass base', f.dark, 0.009, (t) => quarter(t * fin(0), 0, s))
    sweep(body, 'Rear screen edge', f.paint, 0.006, (t) => backlight(s, t))
    patch(body, 'Parcel shelf trim', f.dark, 36, 6, (u, v) => {
      const p = quarter(u, 0, s)
      return p.lerp(V(p.x, 0.743, 0.589 * s), v)
    })
  }
  for (const [a, b] of [
    [0, 0.047],
    [0.923, 1],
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
  patch(body, 'Hatch lip', f.paint, 72, 43, (u, v) => deck(2 * u - 1, v))
  for (const s of [-1, 1]) {
    sweep(body, 'Trunk seam', f.seal, 0.0021, (t) => {
      const p = deck(1, t)
      return deck((s * 0.664) / p.z, t)
    })
  }
  sweep(body, 'Liftback hinge seam', f.dark, 0.0026, (u) => backlight((2 * u - 1) * 0.951, 0))
  for (const s of [-1, 1]) {
    sweep(
      body,
      'Liftback seam',
      f.seal,
      0.0024,
      (t) => backlight(s * mix(0.951, 0.664 / deck(1, 0).z, t), t),
      74,
    )
    sweep(body, 'Rain channel', f.dark, 0.0055, (t) => roof(mix(LEAD, BACK, t), s * 0.951), 72)
  }
  patch(body, 'Parcel shelf', f.dark, 67, 12, (u, v) =>
    V(0.936 + 0.898 * v, 0.843 + 0.051 * v, (u - 0.5) * 1.336),
  )
  for (const s of [-1, 1]) {
    const mid = V(1.28, 0.865, s * 0.419)
    oval(body, 'Speaker trim', f.seal, mid, 0.095, 0.014, 0.13)
    oval(body, 'Speaker grille', f.dark, mid.add(V(0, 0.006, 0)), 0.089, 0.012, 0.12)
  }
  // Liftback wiper parks low on the slanted rear glass.
  const blade = (t: number) => pane(0.509 + 0.409 * t, 0.924 - 0.018 * t).add(V(0.005, 0.01, 0))
  const joint = backlight(0.165, 0.965)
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
  glass.opacity = 0.612
  patch(body, 'Liftback roof', paint, 74, 78, (u, v) => roof(mix(LEAD, BACK, v), u * 2 - 1))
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
  mirror.position.set(-0.122, 1.197, 0)
  mirror.rotation.y = -0.127
  add(mirror, 'Rear view mirror', new RoundedBoxGeometry(0.033, 0.066, 0.225, 3, 0.012), dark)
  add(mirror, 'Mirror glass', new RoundedBoxGeometry(0.003, 0.053, 0.209, 2, 0.001), f.chrome, 0.017)
  trace(body, 'Mirror mount', seal, 0.009, [
    windshield(0, 0.89),
    V(-0.138, 1.232, 0),
    V(-0.123, 1.198, 0),
  ])
  for (const s of [1, -1]) {
    patch(body, 'A pillar', paint, 9, 42, (u, t) => windshield(s * mix(0.946, 1, u), t), s < 0)
    const leading = (t: number) => windshield(s, t)
    sweep(body, 'Front roof post', paint, 0.015, leading, 61)
    sweep(body, 'Door gasket', seal, 0.012, (t) => leading(t).add(V(0.01, -0.005, -s * 0.004)))
    sweep(body, 'Rain gutter', paint, 0.011, (t) => rail(mix(LEAD, BACK, t), s), 72)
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
    return p.lerp(V(-0.662, 0.303, p.z * 0.892), v).add(V(-0.038 * smooth(0, 0.12, v) * (1 - v), 0, 0))
  })
  // Soft padded cover behind the defroster vents and inner dash trim.
  patch(body, 'Cowl trim', dark, 60, 16, (u, v) => {
    const edge = windshield(2 * u - 1, 0).add(V(0.013, -0.01, 0))
    return edge.lerp(V(-0.635, 0.751, (2 * u - 1) * 0.681), v)
  })
  patch(body, 'Upper firewall', dark, 48, 9, (u, v) =>
    V(-0.638, mix(0.658, 0.753, v), (u - 0.5) * 1.358),
  )
  rear(body, f)
}
export function createCanopy(body: T.Group, car: T.Group, f: Finish, merge: (g: T.Group) => void) {
  buildRoof(body, f)
  const pivots: T.Group[] = []
  const slides: Array<(t: number) => void> = []
  for (const s of [1, -1]) {
    const door = new T.Group()
    door.name = 'Door panel'
    buildDoor(door, f, s)
    const glass = f.glass.clone()
    glass.name = 'Door window'
    glass.opacity = 0.594
    const pane = (u: number, v: number) => sideGlass(u, v, s)
    const runner = new T.Group()
    runner.name = s === 1 ? 'Glass_L' : 'Glass_R'
    const mesh = patch(runner, 'Side window', glass, 40, 28, pane, s < 0)
    mesh.renderOrder = 3
    const geo = mesh.geometry
    const pos = geo.attributes.position as T.BufferAttribute
    pos.setUsage(T.DynamicDrawUsage)
    // Reveal the part of the curved pane above the weather strip.
    slides.push((travel: number) => {
      runner.visible = travel < 0.991
      if (!runner.visible) return
      for (let y = 0; y <= 28; y++) {
        const h = ((1 - travel) * y) / 28
        for (let x = 0; x <= 40; x++) {
          const point = pane(x / 40, h)
          pos.setXYZ(41 * y + x, point.x, point.y, point.z)
        }
      }
      pos.needsUpdate = true
      geo.computeVertexNormals()
      geo.computeBoundingSphere()
    })
    for (const i of [0, 1]) sweep(door, 'Satin trim', f.seal, 0.011, (t) => pane(i, t))
    sweep(door, 'Upper window edge', f.dark, 0.012, (t) => pane(t, 1))
    patch(door, 'B pillar finish', f.paint, 7, 32, (u, t) =>
      pane(1 - (0.032 + 0.035 * t) * u, t).add(V(0, 0, s * 0.0017)),
    )
    patch(door, 'Mirror mount', f.seal, 19, 18, (u, t) =>
      pane(0.143 * u * (1 - t), t * 0.312).add(V(0, 0, s * 0.002)),
    )
    sweep(door, 'Window base', f.dark, 0.0101, (t) => pane(t, 0).add(V(0, 0, s * 0.004)))
    merge(door)
    const pivot = new T.Group()
    pivot.name = s === 1 ? 'Door_L' : 'Door_R'
    pivot.position.set(-0.672, 0.65, 0.766 * s)
    door.position.copy(pivot.position).negate()
    runner.position.copy(door.position)
    pivot.add(door, runner)
    car.add(pivot)
    pivots.push(pivot)
  }
  const openDoors = (t: number) =>
    pivots.forEach((g, i) => {
      g.rotation.y = (i === 0 ? -1 : 1) * 1.18 * t
    })
  const setWindows = (t: number) => slides.forEach((move) => move(T.MathUtils.clamp(t, 0, 1)))
  return { openDoors, setWindows }
}
