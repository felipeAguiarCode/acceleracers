import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { V, add, patch, sweep, trace, oval, smooth, PI, mix, spline, mat, type Finish } from './geometry'
import { crown, buildDoor, doorSurface } from './body'
import { deck } from './deck'

const ROOF = [
  [-0.008, 1.197, 0.562, 0.053],
  [0.066, 1.226, 0.559, 0.054],
  [0.196, 1.24, 0.557, 0.056],
  [0.411, 1.239, 0.556, 0.056],
  [0.54, 1.22, 0.554, 0.057],
  [0.66, 1.191, 0.551, 0.057],
  [0.83, 1.142, 0.548, 0.052],
  [1.01, 1.08, 0.543, 0.044],
  [1.168, 1.018, 0.542, 0.035],
  [1.296, 0.97, 0.538, 0.028],
  [1.392, 0.937, 0.533, 0.021],
]
const rail = (x: number, s: number) => V(x, spline(ROOF, x), s * spline(ROOF, x, 2))
function roof(x: number, u: number) {
  const p = rail(x, u)
  const sweepX =
    -0.113 * (1 - smooth(-0.008, 0.38, x)) +
    0.108 * smooth(0.36, 0.69, x) * (1 - smooth(0.682, 1.392, x))
  p.x += sweepX * (1 - u * u)
  p.y += spline(ROOF, x, 3) * (1 - 0.59 * u * u - 0.41 * u ** 8)
  return p
}
export function windshield(u: number, t: number) {
  const p = V(-0.599 + 0.187 * u * u, 0.872 - 0.007 * u * u, u * 0.688)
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
  const b = crown(mix(0.553, 1.392, (x - 0.66) / 0.732), s)
  return b.lerp(rail(x, s), t).add(V(0, 0, s * 0.015 * Math.sin(t * PI)))
}
function rear(u: number, t: number) {
  const p = roof(mix(0.66, 1.392, t), u)
  const edge = roof(1.392, u)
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
  // Follow the roof curvature at all four edges of the recessed sunroof.
  const power = (t: number) => Math.sign(t) * Math.abs(t) ** 0.18
  sweep(
    body,
    'Sunroof seam',
    dark,
    0.0021,
    (t) => roof(0.328 + 0.218 * power(Math.cos(2 * PI * t)), 0.751 * power(Math.sin(2 * PI * t))),
    148,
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
  const rearBlade = (t: number) =>
    hatch(0.163 + 0.513 * t, 0.933 - 0.045 * Math.sin(PI * t)).add(V(0.009, 0.007, 0))
  sweep(body, 'Rear wiper', seal, 0.009, rearBlade, 52)
  trace(body, 'Rear wiper arm', dark, 0.006, [
    rear(-0.564, 0.934),
    rear(-0.557, 0.887).add(V(0.019, 0.018, 0)),
    rearBlade(0.51).add(V(0.008, 0.009, 0)),
  ])
  oval(body, 'Rear wiper pivot', seal, rear(-0.564, 0.934), 0.019, 0.017, 0.017, 18)
  const mirror = new T.Group()
  body.add(mirror)
  mirror.position.set(-0.147, 1.159, 0)
  mirror.rotation.y = -0.143
  add(mirror, 'Rear view mirror', new RoundedBoxGeometry(0.033, 0.064, 0.22, 3, 0.012), dark)
  add(mirror, 'Mirror glass', new RoundedBoxGeometry(0.003, 0.053, 0.206, 2, 0.001), f.chrome, 0.017)
  trace(body, 'Mount', seal, 0.008, [windshield(0, 0.882), V(-0.172, 1.188, 0), V(-0.158, 1.161, 0)])
  for (const s of [-1, 1]) {
    const leading = (t: number) => windshield(s, t)
    patch(body, 'A pillar', paint, 8, 42, (u, t) => windshield(s * mix(0.946, 1, u), t))
    sweep(body, 'Front roof post', paint, 0.018, leading)
    sweep(body, 'Front door seal', seal, 0.011, (t) => leading(t).add(V(0.009, -0.007, -0.014 * s)))
    sweep(body, 'Drip channel', paint, 0.0128, (t) => rail(mix(-0.008, 1.322, t), s), 86)
    sweep(
      body,
      'Gutter seal',
      dark,
      0.005,
      (t) => rail(mix(-0.008, 1.304, t), s).add(V(0, -0.004, s * 0.011)),
      84,
    )
    patch(body, 'C pillar', paint, 22, 56, (u, v) => rear(s * mix(0.887, 1, u), v))
    // Profile the curved quarter light and close the rest of the sail around it.
    const start = (t: number) => 0.707 + 0.004 * t
    const end = (t: number) =>
      spline(
        [
          [0, 0.969],
          [0.056, 1.045],
          [0.16, 1.135],
          [0.33, 1.181],
          [0.55, 1.174],
          [0.76, 1.117],
          [0.87, 1.03],
          [1, 0.941],
        ],
        t,
      )
    const lo = 0.069,
      hi = 0.855
    const panel = (u: number, t: number) => pillar(mix(start(t), end(t), u), t, s)
    const cut = (u: number, v: number) => panel(u, mix(lo, hi, v))
    patch(body, 'B pillar', seal, 9, 24, (u, t) => pillar(mix(0.66, start(t), u), t, s))
    patch(body, 'Rear pillar', paint, 32, 43, (u, t) => pillar(mix(end(t), 1.392, u), t, s))
    for (const [a, b] of [
      [0, lo],
      [hi, 1],
    ])
      patch(body, 'Quarter surround', paint, 36, 7, (u, v) => panel(u, mix(a, b, v)))
    windowTrim(body, f, 'Quarter glass', cut, glass, 0.014)
    patch(body, 'Shoulder lining', dark, 32, 7, (u, t) => {
      const p = crown(mix(0.553, 1.392, u), s)
      return p.lerp(V(p.x, 0.78, s * 0.49), t)
    })
    patch(body, 'C-pillar foot', paint, 15, 8, (u, t) => {
      const q = deck(s, 0).lerp(crown(1.392, s), u)
      q.z += 0.022 * s * Math.sin(PI * u)
      return pillar(1.392, 1 - u, s).lerp(q, t)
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
    V(mix(0.914, 1.39, v), 0.825 + 0.05 * v, (2 * u - 1) * 0.592),
  )
  patch(body, 'Rear firewall', dark, 45, 6, (u, v) => {
    const p = deck(2 * u - 1, 0)
    p.y = mix(0.29, p.y, v)
    return p
  })
  patch(body, 'Front bulkhead', dark, 42, 4, (u, v) => {
    const p = windshield(2 * u - 1, 0)
    return p.lerp(V(-0.636, 0.265, p.z * 0.85), v).add(V(-0.122 * smooth(0, 0.182, v) * (1 - v), 0, 0))
  })
}

export function createCanopy(body: T.Group, car: T.Group, f: Finish, merge: (g: T.Group) => void) {
  buildRoof(body, f)
  const hinges: T.Group[] = []
  for (const s of [1, -1]) {
    const door = new T.Group()
    door.name = 'Door panel'
    buildDoor(door, f, s)
    const glass = f.glass.clone()
    glass.name = 'Door window'
    glass.opacity = 0.685
    const pane = (u: number, t: number) => sideGlass(u, t, s)
    windowTrim(door, f, 'Door glass', pane, glass, 0.014)
    sweep(door, 'Vent pane bar', f.dark, 0.012, (t) => pane(0.256 - 0.222 * t, t), 42)
    sweep(door, 'Outer sill seal', f.dark, 0.01, (t) => pane(t, 0).add(V(0, -0.006, s * 0.009)), 42)
    merge(door)
    const pivot = new T.Group()
    pivot.name = s === 1 ? 'Door_L' : 'Door_R'
    pivot.position.set(-0.651, 0.711, s * 0.757)
    door.position.copy(pivot.position).negate()
    pivot.add(door)
    car.add(pivot)
    hinges.push(pivot)
  }
  return (t: number) =>
    hinges.forEach((g, i) => {
      g.rotation.y = (i === 0 ? -1 : 1) * 1.063 * t
    })
}
