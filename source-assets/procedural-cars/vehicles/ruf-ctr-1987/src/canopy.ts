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
import { deck } from './covers'

const ROOF = [
  [-0.008, 1.169, 0.585, 0.049],
  [0.066, 1.193, 0.582, 0.052],
  [0.196, 1.21, 0.581, 0.055],
  [0.389, 1.209, 0.58, 0.055],
  [0.547, 1.197, 0.577, 0.054],
  [0.66, 1.174, 0.571, 0.051],
  [0.806, 1.13, 0.564, 0.047],
  [0.976, 1.069, 0.551, 0.039],
  [1.102, 1.026, 0.53, 0.028],
  [1.191, 1.007, 0.515, 0.021],
]
const rail = (x: number, s: number) => V(x, spline(ROOF, x), s * spline(ROOF, x, 2))
function roof(x: number, u: number) {
  const p = rail(x, u)
  const sweepX =
    -0.113 * (1 - smooth(-0.008, 0.38, x)) +
    0.057 * smooth(0.36, 0.69, x) * (1 - smooth(0.682, 1.191, x))
  p.x += sweepX * (1 - u * u)
  p.y += spline(ROOF, x, 3) * (1 - 0.59 * u * u - 0.41 * u ** 8)
  return p
}
export function windshield(u: number, t: number) {
  const p = V(-0.599 + 0.187 * u * u, 0.838 - 0.007 * u * u, u * 0.705)
  const arc = Math.sin(PI * t)
  return p.lerp(roof(-0.008, u), t).add(V(-0.019 * arc, 0.017 * arc, 0.015 * arc * u))
}
function sideGlass(u: number, t: number, s: number) {
  const p = doorSurface(u, 1, s)
  const arc = Math.sin(t * PI)
  return p
    .lerp(rail(mix(-0.008, 0.66, u), s), t)
    .add(V(-0.019 * arc * (1 - u), 0.017 * arc * (1 - u), s * 0.015 * arc))
}
function pillar(x: number, t: number, s: number) {
  const b = crown(mix(0.553, 1.191, (x - 0.66) / 0.531), s)
  return b.lerp(rail(x, s), t).add(V(0, 0, s * 0.015 * Math.sin(t * PI)))
}
function rear(u: number, t: number) {
  const p = roof(mix(0.66, 1.191, t), u)
  const edge = roof(1.191, u)
  return p.addScaledVector(deck(u, 0).sub(edge), t * t)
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
  glass.opacity = 0.734
  patch(body, 'Coupe roof', paint, 66, 66, (u, v) => roof(mix(-0.008, 0.66, v), 2 * u - 1))
  patch(
    body,
    'Alcantara',
    seal,
    47,
    28,
    (u, v) => roof(mix(-0.008, 0.66, v), 2 * u - 1).add(V(0, -0.021, 0)),
    true,
  )
  const screen = (u: number, t: number) => windshield(mix(-0.946, 0.946, u), mix(0.048, 0.924, t))
  windowTrim(body, f, 'Windscreen', screen, glass, 0.017)
  const hatch = (u: number, v: number) => rear(mix(-0.887, 0.887, u), mix(0.085, 0.87, v))
  windowTrim(body, f, 'Rear window', hatch, glass, 0.014)
  for (const [a, b] of [
    [0, 0.048],
    [0.924, 1],
  ])
    patch(body, 'Front frame', paint, 56, 6, (u, v) => windshield(2 * u - 1, mix(a, b, v)))
  for (const [a, b] of [
    [0, 0.085],
    [0.87, 1],
  ])
    patch(body, 'Rear window frame', paint, 56, 7, (u, v) => rear(2 * u - 1, mix(a, b, v)))
  const filament = mat(0x50352a, 0.28, 0.48)
  filament.name = 'Defrost filaments'
  for (let i = 1; i < 15; i++)
    sweep(body, 'Rear defroster', filament, 0.00082, (t) =>
      hatch(0.02 + 0.96 * t, i / 15).add(V(0.001, 0.001, 0)),
    )
  // Period ventilation slots above the rear window.
  for (let i = -10; i <= 10; i++) {
    sweep(body, 'Roof vent', seal, 0.0033, (t) => rear((i + t * 0.756) * 0.058, 0.041), 6)
  }
  const mirror = new T.Group()
  body.add(mirror)
  mirror.position.set(-0.147, 1.118, 0)
  mirror.rotation.y = -0.143
  add(mirror, 'Rear view mirror', new RoundedBoxGeometry(0.033, 0.064, 0.22, 3, 0.012), dark)
  add(mirror, 'Mirror glass', new RoundedBoxGeometry(0.003, 0.053, 0.206, 2, 0.001), f.chrome, 0.017)
  trace(body, 'Mount', seal, 0.008, [windshield(0, 0.882), V(-0.172, 1.141, 0), V(-0.158, 1.13, 0)])
  for (const s of [-1, 1]) {
    const leading = (t: number) => windshield(s, t)
    patch(body, 'A pillar', paint, 8, 42, (u, t) => windshield(s * mix(0.946, 1, u), t))
    sweep(body, 'Front roof post', paint, 0.018, leading)
    sweep(body, 'Front door seal', seal, 0.011, (t) => leading(t).add(V(0.009, -0.007, -0.014 * s)))
    sweep(body, 'Drip channel', paint, 0.006, (t) => rail(mix(-0.008, 1.191, t), s), 86)
    sweep(
      body,
      'Gutter seal',
      dark,
      0.005,
      (t) => rail(mix(-0.008, 1.191, t), s).add(V(0, -0.004, s * 0.011)),
      84,
    )
    patch(body, 'C pillar', paint, 22, 56, (u, v) => rear(s * mix(0.887, 1, u), v))
    // Profile the curved quarter light and close the rest of the sail around it.
    const start = (t: number) => 0.693 + 0.015 * t
    const end = (t: number) =>
      spline(
        [
          [0, 0.968],
          [0.09, 1.04],
          [0.19, 1.064],
          [0.43, 1.04],
          [0.7, 0.967],
          [0.824, 0.894],
          [1, 0.788],
        ],
        t,
      )
    const lo = 0.068,
      hi = 0.89
    const panel = (u: number, t: number) => pillar(mix(start(t), end(t), u), t, s)
    const cut = (u: number, v: number) => panel(u, mix(lo, hi, v))
    patch(body, 'B pillar', seal, 9, 24, (u, t) => pillar(mix(0.66, start(t), u), t, s))
    patch(body, 'Rear pillar', paint, 32, 43, (u, t) => pillar(mix(end(t), 1.191, u), t, s))
    for (const [a, b] of [
      [0, lo],
      [hi, 1],
    ])
      patch(body, 'Quarter surround', paint, 36, 7, (u, v) => panel(u, mix(a, b, v)))
    windowTrim(body, f, 'Quarter glass', cut, glass, 0.014)
    patch(body, 'Shoulder lining', dark, 32, 7, (u, t) => {
      const p = crown(mix(0.553, 1.191, u), s)
      return p.lerp(V(p.x, 0.78, s * 0.49), t)
    })
    const startWiper = s === 1 ? 0.522 : 0.021
    const blade = (t: number) =>
      screen(startWiper + 0.435 * t, 0.035 + 0.037 * Math.sin(PI * t)).add(V(-0.01, 0.011, 0))
    const base = screen(startWiper + 0.368, 0).add(V(-0.029, -0.006, 0))
    sweep(body, 'Blade', seal, 0.0077, blade)
    trace(body, 'Wiper arm', dark, 0.0064, [
      base,
      base.clone().add(V(-0.014, 0.029, -0.02)),
      blade(0.44).add(V(-0.006, 0.006, 0)),
    ])
    oval(body, 'Blade pivot', dark, base, 0.016, 0.011, 0.016, 20)
  }
  patch(body, 'Parcel shelf', seal, 32, 6, (u, v) =>
    V(mix(0.851, 1.191, v), 0.807 + 0.04 * v, (2 * u - 1) * 0.592),
  )
  patch(body, 'Rear firewall', dark, 45, 6, (u, v) => {
    const p = deck(2 * u - 1, 0)
    p.y = mix(0.29, p.y, v)
    return p
  })
  patch(body, 'Front bulkhead', dark, 42, 4, (u, v) => {
    const p = windshield(2 * u - 1, 0)
    return p
      .lerp(V(-0.636, 0.265, p.z * 0.85), v)
      .add(V(-0.122 * smooth(0, 0.182, v) * (1 - v), 0, 0))
  })
}

export function createCanopy(body: T.Group, car: T.Group, f: Finish) {
  buildRoof(body, f)
  const pivots: T.Group[] = [],
    windows: ((t: number) => void)[] = []
  for (const s of [1, -1]) {
    const door = new T.Group()
    door.name = s === 1 ? 'Left door' : 'Right door'
    buildDoor(door, f, s)
    const glass = f.glass.clone()
    glass.name = 'Side window'
    glass.opacity = 0.59
    const pane = (u: number, v: number) => sideGlass(u, v, s)
    const runner = new T.Group()
    runner.name = s > 0 ? 'Glass_L' : 'Glass_R'
    const frame = (v: number) => 0.22 - 0.169 * v
    const mainPane = (u: number, v: number) => pane(mix(frame(v), 1, u), v)
    patch(door, 'Vent pane', glass, 18, 21, (u, v) => pane(u * frame(v), v), s < 0)
    patch(door, 'Mirror mount', f.seal, 14, 22, (u, v) => pane(u * frame(v * 0.437), v * 0.437))
    sweep(door, 'Window divider', f.dark, 0.012, (t) => pane(frame(t), t))
    const win = patch(runner, 'Movable window', glass, 56, 36, mainPane, s < 0)
    win.renderOrder = 2
    const geo = win.geometry
    windows.push((t: number) => {
      runner.visible = t < 0.987
      if (!runner.visible) return
      const pos = geo.getAttribute('position')
      for (let j = 0; j <= 36; j++)
        for (let i = 0; i <= 56; i++) {
          const p = mainPane(i / 56, (j / 36) * (1 - t))
          pos.setXYZ(j * 57 + i, p.x, p.y, p.z)
        }
      pos.needsUpdate = true
      geo.computeVertexNormals()
      geo.computeBoundingSphere()
    })
    for (const i of [0, 1]) {
      sweep(door, 'Window seal', f.dark, 0.009, (t) => pane(t, i))
      sweep(door, 'Window seal', f.dark, 0.011, (t) => pane(i, t))
    }
    const pivot = new T.Group()
    pivot.name = s === 1 ? 'Door_L' : 'Door_R'
    pivot.position.set(-0.651, 0.673, 0.758 * s)
    door.position.copy(pivot.position).negate()
    runner.position.copy(door.position)
    pivot.add(door, runner)
    car.add(pivot)
    pivots.push(pivot)
  }
  return {
    setWindows: (amount: number) => windows.forEach((fn) => fn(amount)),
    openDoors: (t: number) =>
      pivots.forEach((g, i) => (g.rotation.y = (i === 0 ? -1 : 1) * 1.103 * t)),
  }
}
