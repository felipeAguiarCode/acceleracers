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
  [-0.108, 1.318, 0.644, 0.051],
  [-0.008, 1.355, 0.639, 0.046],
  [0.144, 1.371, 0.636, 0.044],
  [0.398, 1.381, 0.634, 0.043],
  [0.579, 1.374, 0.636, 0.043],
  [0.75, 1.354, 0.64, 0.039],
  [0.902, 1.306, 0.651, 0.036],
  [1.128, 1.204, 0.671, 0.032],
  [1.419, 1.044, 0.687, 0.023],
  [1.53, 0.99, 0.689, 0.022],
]
const rail = (x: number, s: number) => V(x, spline(ROOF, x), s * spline(ROOF, x, 2))
export function roof(x: number, u: number) {
  const p = rail(x, u)
  p.x +=
    (-0.093 * (1 - smooth(-0.108, 0.429, x)) +
      0.074 * smooth(0.42, 0.817, x) * (1 - smooth(0.817, 1.53, x))) *
    (1 - u * u)
  p.y += spline(ROOF, x, 3) * (1 - 0.58 * u * u - 0.42 * u ** 8)
  return p
}
export function windshield(u: number, t: number) {
  const p = V(-0.85 + 0.11 * u * u, 0.937 - 0.009 * u * u, u * 0.777)
  const a = Math.sin(PI * t)
  return p.lerp(roof(-0.108, u), t).add(V(-0.024 * a, 0.015 * a, 0.008 * u * a))
}
const doorTop = (t: number, s: number, rear: boolean) => doorSurface(t, 1, s, rear)
export function sideGlass(u: number, t: number, s: number, rear = false) {
  const b = doorTop(u, s, rear)
  const a = Math.sin(PI * t)
  const edge = rear ? u ** 3 : (1 - u) ** 3
  const x = rear ? mix(0.232, 0.902, u) : mix(-0.108, 0.232, u)
  return b
    .lerp(rail(x, s), t)
    .add(
      V(
        a * edge * (rear ? 0.073 : -0.024),
        rear ? 0 : 0.015 * a * edge,
        s * a * (0.018 - (rear ? 0 : 0.01 * edge)),
      ),
    )
}
export function deck(u: number, v: number) {
  const p = crown(mix(1.53, 2.035, v), u)
  p.y += mix(0.023, 0.022, v) * (1 - u * u)
  return p
}
function rear(u: number, t: number) {
  const p = roof(mix(0.817, 1.53, t), u)
  return p.addScaledVector(deck(0.918 * u, 0).sub(roof(1.53, u)), t * t)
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
  patch(body, 'Sedan roof', paint, 66, 66, (u, v) => roof(mix(-0.108, 0.817, v), 2 * u - 1))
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
  mirror.position.set(-0.223, 1.247, 0)
  mirror.rotation.y = -0.143
  add(mirror, 'Rear view mirror', new RoundedBoxGeometry(0.033, 0.064, 0.22, 3, 0.012), dark)
  add(
    mirror,
    'Mirror glass',
    new RoundedBoxGeometry(0.003, 0.053, 0.206, 2, 0.001),
    f.chrome,
    0.017,
  )
  trace(body, 'Mount', seal, 0.008, [windshield(0, 0.882), V(-0.251, 1.281, 0), V(-0.23, 1.251, 0)])
  for (const s of [-1, 1]) {
    const leading = (t: number) => windshield(s, t)
    patch(body, 'A pillar', paint, 8, 42, (u, t) => windshield(s * mix(0.954, 1, u), t))
    sweep(body, 'Front roof post', paint, 0.018, leading)
    sweep(body, 'Front door seal', seal, 0.011, (t) => leading(t).add(V(0.009, -0.007, -0.014 * s)))
    sweep(body, 'Drip channel', paint, 0.0098, (t) => rail(mix(-0.108, 0.902, t), s), 86)
    sweep(
      body,
      'Gutter seal',
      dark,
      0.005,
      (t) => rail(mix(-0.108, 0.902, t), s).add(V(0, -0.004, s * 0.011)),
      84,
    )
    patch(body, 'C pillar', paint, 22, 56, (u, v) => rear(s * mix(0.91, 1, u), v))
    const corner = (u: number, t: number) => {
      const lower = crown(mix(1.1, 1.53, u), s)
      const upper = rail(mix(0.902, 1.53, u), s)
      return lower
        .lerp(upper, t)
        .add(V(0.073 * (1 - u) * Math.sin(PI * t), 0, s * 0.018 * (1 - u) * Math.sin(PI * t)))
    }
    patch(body, 'C pillar return', paint, 53, 40, corner, s < 0)
    patch(body, 'C pillar lining', seal, 22, 8, (u, t) => {
      const p = crown(mix(1.1, 1.53, u), s)
      return p.lerp(V(p.x, 0.895, s * 0.512), t)
    })
    const post = (u: number, t: number) => {
      const p = sideGlass(1, t, s, false)
      return p.add(V(0.047 * (2 * u - 1), 0, s * (-0.006 + 0.006 * Math.sin(PI * u))))
    }
    patch(body, 'B pillar', dark, 12, 32, post, s < 0)
    patch(body, 'B pillar trim', seal, 15, 45, (u, t) => {
      const p = post(u, t)
      return p.add(V(0, 0, -s * 0.027))
    })
    add(
      body,
      'B pillar support',
      new RoundedBoxGeometry(0.084, 0.705, 0.06, 3, 0.012),
      dark,
      0.22,
      0.594,
      s * 0.712,
    )
    sweep(body, 'Rear door seal', seal, 0.013, (t) => corner(0, t))
    for (const j of [0, 1]) {
      sweep(body, 'B pillar edge', seal, 0.007, (t) => post(j, t).add(V(0, 0, s * 0.006)))
    }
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
    V(mix(1.105, 1.53, v), 0.887 + 0.061 * v, (2 * u - 1) * 0.661),
  )
  patch(body, 'Rear firewall', dark, 45, 6, (u, v) => {
    const p = deck(2 * u - 1, 0)
    p.y = mix(0.29, p.y, v)
    return p
  })
  patch(body, 'Front bulkhead', dark, 42, 4, (u, v) => {
    const p = windshield(2 * u - 1, 0)
    return p
      .lerp(V(-0.707, 0.265, p.z * 0.85), v)
      .add(V(-0.057 * smooth(0, 0.182, v) * (1 - v), 0, 0))
  })
}

export function createCanopy(body: T.Group, car: T.Group, f: Finish) {
  buildRoof(body, f)

  const windows: T.Group[] = [],
    hinges: T.Group[] = []
  for (const isRear of [false, true])
    for (const s of [1, -1]) {
      const door = new T.Group()
      const suffix = s > 0 ? '_L' : '_R'
      door.name = (isRear ? 'Rear ' : '') + (s > 0 ? 'Left door' : 'Right door')
      buildDoor(door, f, s, isRear)
      const glass = f.glass.clone()
      glass.name = 'Door window'
      glass.opacity = 0.655
      const pane = (u: number, t: number) =>
        sideGlass(isRear ? mix(0.049, 1, u) : u * 0.947, t, s, isRear)
      const slide = new T.Group()
      slide.name = (isRear ? 'RearGlass' : 'Glass') + suffix
      slide.userData.dynamic = true
      door.add(slide)
      windows.push(slide)
      patch(slide, 'Door glass', glass, 53, 33, pane, s < 0)
      sweep(slide, 'Glass edge', f.dark, 0.0035, (t) => pane(t, 1))
      if (!isRear)
        patch(door, 'Mirror mount', f.seal, 12, 12, (u, t) =>
          pane(0.169 * u * (1 - t), 0.286 * t).add(V(0, 0, s * 0.002)),
        )
      if (isRear) {
        const quarter = (t: number) => pane(0.79 + 0.165 * t, t).add(V(0, 0, 0.004 * s))
        sweep(door, 'Division bar', f.dark, 0.009, quarter)
        sweep(door, 'Vent seal', f.seal, 0.006, (t) => pane(1, t))
      }
      sweep(body, 'Upper seal', f.seal, 0.014, (t) => pane(t, 1))
      sweep(
        door,
        'Outer sill seal',
        f.dark,
        0.01,
        (t) => pane(t, 0).add(V(0, -0.006, s * 0.009)),
        48,
      )
      const pivot = new T.Group()
      pivot.name = (isRear ? 'RearDoor' : 'Door') + suffix
      pivot.position.set(isRear ? 0.207 : -0.79, 0.715, s * 0.813)
      door.position.copy(pivot.position).negate()
      pivot.add(door)
      car.add(pivot)
      hinges.push(pivot)
    }
  const openDoors = (t: number) =>
    hinges.forEach((g, i) => {
      g.rotation.y = (i % 2 === 0 ? -1 : 1) * (i < 2 ? 1.123 : 0.957) * t
    })
  const setWindows = (t: number) =>
    windows.forEach((glass, i) => {
      glass.position.set(0, -0.479 * t, (i % 2 === 0 ? -1 : 1) * 0.067 * t)
      glass.visible = t < 0.995
    })
  return { openDoors, setWindows }
}
