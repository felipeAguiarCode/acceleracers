import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import {
  V,
  add,
  patch,
  sweep,
  trace,
  oval,
  smooth,
  PI,
  mix,
  spline,
  mat,
  type Finish,
} from './geometry'
import { crown, buildDoor, doorSurface } from './body'

// x, rail height, half-width, camber of the roof.
const ROOF = [
  [0.013, 1.247, 0.642, 0.043],
  [0.126, 1.294, 0.636, 0.042],
  [0.247, 1.314, 0.629, 0.039],
  [0.424, 1.323, 0.626, 0.037],
  [0.567, 1.319, 0.625, 0.035],
  [0.674, 1.309, 0.626, 0.032],
  [0.798, 1.281, 0.628, 0.027],
  [0.925, 1.241, 0.631, 0.025],
  [1.087, 1.18, 0.638, 0.024],
  [1.327, 1.072, 0.646, 0.02],
  [1.497, 0.995, 0.658, 0.014],
  [1.646, 0.954, 0.662, 0.011],
]
const rail = (x: number, s: number) => V(x, spline(ROOF, x), s * spline(ROOF, x, 2))
function roof(x: number, u: number) {
  const p = rail(x, u)
  p.x +=
    (-0.095 * (1 - smooth(0.013, 0.412, x)) +
      0.105 * smooth(0.411, 0.637, x) * (1 - smooth(0.71, 1.646, x))) *
    (1 - u * u)
  p.y += spline(ROOF, x, 3) * (1 - 0.58 * u * u - 0.42 * u ** 8)
  return p
}
export function windshield(u: number, t: number) {
  const p = V(-0.692 + 0.09 * u * u, 0.896 + 0.015 * u * u, u * 0.774)
  const arc = Math.sin(PI * t)
  return p.lerp(roof(0.013, u), t).add(V(-0.021 * arc, 0.012 * arc, 0.009 * arc * u))
}
function sideGlass(u: number, t: number, s: number) {
  const b = doorSurface(u, 1, s)
  const arc = Math.sin(PI * t),
    ramp = (1 - u) ** 2
  return b
    .lerp(rail(mix(0.013, 0.671, u), s), t)
    .add(V(-0.021 * arc * ramp, 0.012 * arc * ramp, s * arc * (0.016 - 0.007 * ramp)))
}
function pillar(x: number, t: number, s: number) {
  const b = crown(mix(0.692, 1.646, (x - 0.671) / (1.646 - 0.671)), s)
  return b.lerp(rail(x, s), t).add(V(0, 0, s * 0.016 * Math.sin(PI * t)))
}
export function deck(u: number, v: number) {
  const x = mix(1.646, 2.115, v)
  const p = crown(x, u)
  p.y += 0.009 * (1 - u * u)
  return p
}
function rear(u: number, t: number) {
  const p = roof(mix(0.671, 1.646, t), u)
  const goal = deck(0.883 * u, 0)
  return p.addScaledVector(goal.sub(roof(1.646, u)), t * t)
}
type Surface = (u: number, v: number) => T.Vector3
function windowTrim(
  root: T.Group,
  f: Finish,
  name: string,
  surface: Surface,
  material = f.glass,
  r = 0.012,
) {
  patch(root, name, material, 48, 26, surface)
  for (const j of [0, 1]) {
    for (const line of [(t: number) => surface(j, t), (t: number) => surface(t, j)]) {
      sweep(root, 'Weatherstrip', f.seal, r, line)
      sweep(root, 'Window trim', f.dark, 0.0042, (t) => line(t).add(V(0, r * 0.77, 0)))
    }
  }
}
function buildRoof(body: T.Group, f: Finish) {
  const { paint, dark, seal, glass } = f
  glass.side = T.DoubleSide
  glass.forceSinglePass = true
  glass.opacity = 0.633
  patch(body, 'Coupe roof', paint, 66, 66, (u, v) => roof(mix(0.013, 0.671, v), 2 * u - 1))
  const screen = (u: number, t: number) => windshield(mix(-0.954, 0.954, u), mix(0.03, 0.946, t))
  windowTrim(body, f, 'Windscreen', screen, glass, 0.017)
  const hatch = (u: number, v: number) => rear(mix(-0.91, 0.91, u), mix(0.09, 0.907, v))
  windowTrim(body, f, 'Rear window', hatch, glass, 0.014)
  for (const [a, b] of [
    [0, 0.03],
    [0.946, 1],
  ])
    patch(body, 'Front frame', paint, 56, 6, (u, v) => windshield(2 * u - 1, mix(a, b, v)))
  for (const [a, b] of [
    [0, 0.09],
    [0.907, 1],
  ])
    patch(body, 'Rear window frame', paint, 56, 7, (u, v) => rear(2 * u - 1, mix(a, b, v)))
  const filament = mat(0x50352a, 0.28, 0.48)
  filament.name = 'Defrost filaments'
  for (let i = 1; i < 15; i++)
    sweep(body, 'Rear defroster', filament, 0.00082, (t) =>
      hatch(0.02 + 0.96 * t, i / 15).add(V(0.001, 0.001, 0)),
    )
  const rearBlade = (t: number) =>
    hatch(0.163 + 0.513 * t, 0.933 - 0.045 * Math.sin(PI * t)).add(V(0.009, 0.007, 0))
  sweep(body, 'Rear wiper', seal, 0.009, rearBlade, 52)
  trace(body, 'Rear wiper arm', dark, 0.006, [
    rear(-0.564, 0.89),
    rear(-0.557, 0.84).add(V(0.019, 0.018, 0)),
    rearBlade(0.51).add(V(0.008, 0.009, 0)),
  ])
  oval(body, 'Rear wiper pivot', seal, rear(-0.564, 0.89), 0.019, 0.017, 0.017, 18)
  const mirror = new T.Group()
  body.add(mirror)
  mirror.position.set(-0.046, 1.178, 0)
  mirror.rotation.y = -0.143
  add(mirror, 'Rear view mirror', new RoundedBoxGeometry(0.033, 0.064, 0.22, 3, 0.012), dark)
  add(
    mirror,
    'Mirror glass',
    new RoundedBoxGeometry(0.003, 0.053, 0.206, 2, 0.001),
    f.chrome,
    0.017,
  )
  trace(body, 'Mount', seal, 0.008, [
    windshield(0, 0.882),
    V(-0.068, 1.216, 0),
    V(-0.055, 1.183, 0),
  ])
  for (const s of [-1, 1]) {
    const leading = (t: number) => windshield(s, t)
    patch(body, 'A pillar', paint, 8, 42, (u, t) => windshield(s * mix(0.954, 1, u), t))
    sweep(body, 'Front roof post', paint, 0.018, leading)
    sweep(body, 'Front door seal', seal, 0.011, (t) => leading(t).add(V(0.009, -0.007, -0.014 * s)))
    sweep(body, 'Drip channel', paint, 0.0098, (t) => rail(mix(0.013, 0.926, t), s), 86)
    sweep(
      body,
      'Gutter seal',
      dark,
      0.005,
      (t) => rail(mix(0.013, 0.908, t), s).add(V(0, -0.004, s * 0.011)),
      84,
    )
    patch(body, 'C pillar', paint, 22, 56, (u, v) => rear(s * mix(0.91, 1, u), v))
    // Profile the curved quarter light and close the rest of the sail around it.
    const start = (t: number) => 0.737 - 0.035 * t
    const end = (t: number) =>
      spline(
        [
          [0, 1.197],
          [0.023, 1.241],
          [0.071, 1.254],
          [0.125, 1.245],
          [0.34, 1.171],
          [0.57, 1.058],
          [0.761, 0.974],
          [0.882, 0.901],
          [0.96, 0.806],
          [1, 0.748],
        ],
        t,
      )
    const lo = 0.023,
      hi = 0.963
    const panel = (u: number, t: number) => pillar(mix(start(t), end(t), u), t, s)
    const cut = (u: number, v: number) => panel(u, mix(lo, hi, v))
    patch(body, 'B pillar', dark, 9, 24, (u, t) => pillar(mix(0.671, start(t), u), t, s))
    patch(body, 'Rear pillar', paint, 32, 43, (u, t) => pillar(mix(end(t), 1.646, u), t, s))
    for (const [a, b] of [
      [0, lo],
      [hi, 1],
    ])
      patch(body, 'Quarter surround', paint, 36, 7, (u, v) => panel(u, mix(a, b, v)))
    windowTrim(body, f, 'Quarter glass', cut, glass, 0.014)
    patch(body, 'Shoulder lining', dark, 32, 7, (u, t) => {
      const p = crown(mix(0.692, 1.646, u), s)
      return p.lerp(V(p.x, 0.846, s * 0.491), t)
    })
    const startWiper = s === 1 ? 0.536 : 0.039
    const blade = (t: number) =>
      screen(startWiper + 0.435 * t, 0.035 + 0.037 * Math.sin(PI * t)).add(V(-0.01, 0.011, 0))
    const base = screen(startWiper + 0.061, 0).add(V(-0.006, 0.004, 0))
    sweep(body, 'Blade', seal, 0.0077, blade)
    trace(body, 'Wiper arm', dark, 0.0064, [
      base,
      base.clone().add(V(-0.014, 0.029, -0.02)),
      blade(0.51).add(V(-0.006, 0.006, 0)),
    ])
    oval(body, 'Blade pivot', dark, base, 0.016, 0.011, 0.016, 20)
  }
  patch(body, 'Parcel shelf', seal, 32, 6, (u, v) =>
    V(mix(1.076, 1.655, v), 0.846 + 0.047 * v, (2 * u - 1) * 0.661),
  )
  patch(body, 'Rear firewall', dark, 45, 6, (u, v) => {
    const p = deck(2 * u - 1, 0)
    p.y = mix(0.29, p.y, v)
    return p
  })
  patch(body, 'Front bulkhead', dark, 42, 4, (u, v) => {
    const p = windshield(2 * u - 1, 0)
    return p
      .lerp(V(-0.598, 0.265, p.z * 0.85), v)
      .add(V(-0.057 * smooth(0, 0.182, v) * (1 - v), 0, 0))
  })
}

export function createCanopy(body: T.Group, car: T.Group, f: Finish) {
  buildRoof(body, f)
  const windows: T.Group[] = []
  const hinges: T.Group[] = []
  for (const s of [1, -1]) {
    const door = new T.Group()
    door.name = s > 0 ? 'Left door' : 'Right door'
    buildDoor(door, f, s)
    const glass = f.glass.clone()
    glass.name = 'Door window'
    glass.opacity = 0.659
    const pane = (u: number, t: number) => sideGlass(u, t, s)
    const slide = new T.Group()
    slide.name = s > 0 ? 'Glass_L' : 'Glass_R'
    slide.userData.dynamic = true
    door.add(slide)
    windows.push(slide)
    patch(slide, 'Door glass', glass, 48, 30, pane)
    sweep(slide, 'Glass edge', f.dark, 0.004, (t) => pane(t, 1))

    patch(body, 'Window finisher', f.seal, 6, 24, (u, t) => pane(1 - (0.039 + 0.018 * t) * u, t))
    patch(door, 'Mirror mount', f.seal, 12, 12, (u, t) => pane(0.127 * u * (1 - t), t * 0.258))
    sweep(body, 'Upper seal', f.seal, 0.012, (t) => pane(t, 1))
    sweep(door, 'Outer sill seal', f.dark, 0.01, (t) => pane(t, 0).add(V(0, -0.006, s * 0.009)), 42)

    const pivot = new T.Group()
    pivot.name = s === 1 ? 'Door_L' : 'Door_R'
    pivot.position.set(-0.744, 0.715, s * 0.818)
    door.position.copy(pivot.position).negate()
    pivot.add(door)
    car.add(pivot)
    hinges.push(pivot)
  }
  const openDoors = (t: number) =>
    hinges.forEach((g, i) => {
      g.rotation.y = (i === 0 ? -1 : 1) * 1.105 * t
    })

  const setWindows = (t: number) =>
    windows.forEach((glass, i) => {
      glass.position.set(0, -0.432 * t, (i === 0 ? -1 : 1) * 0.058 * t)
      glass.visible = t < 0.995
    })
  return { openDoors, setWindows }
}
