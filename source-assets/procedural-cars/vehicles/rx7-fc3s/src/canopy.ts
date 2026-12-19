import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { V, add, patch, sweep, trace, oval, smooth, PI, mix, spline, mat, type Finish } from './geometry'
import { crown, buildDoor, doorSurface } from './body'

const ROOF = [
  [0.11, 1.193, 0.572, 0.044],
  [0.19, 1.211, 0.568, 0.047],
  [0.343, 1.221, 0.566, 0.047],
  [0.532, 1.222, 0.565, 0.048],
  [0.696, 1.217, 0.563, 0.048],
  [0.816, 1.201, 0.56, 0.048],
]
function roof(x: number, u: number) {
  const arc = 1 - u * u
  const bias = -0.084 + 0.13 * smooth(0.11, 0.816, x)
  return V(
    x + arc * bias,
    spline(ROOF, x) + spline(ROOF, x, 3) * (1 - 0.61 * u * u - 0.39 * u ** 8),
    spline(ROOF, x, 2) * u,
  )
}
export function windshield(u: number, t: number) {
  const b = V(-0.658 + 0.103 * u * u, 0.834 - 0.006 * u * u, u * 0.728)
  const k = Math.sin(PI * t)
  return b.lerp(roof(0.11, u), t).add(V(-0.018 * k, 0.021 * k, 0.018 * k * u))
}
function bPost(t: number, s: number) {
  const a = doorSurface(1, 1, s)
  return a
    .lerp(roof(0.596, s), t)
    .add(V(0.041 * Math.sin(t * PI), 0.014 * Math.sin(t * PI), s * 0.018 * Math.sin(t * PI)))
}
function sideGlass(u: number, t: number, s: number) {
  const a = windshield(s, t),
    b = bPost(t, s)
  const lip = doorSurface(u, 1, s).sub(windshield(s, 0).lerp(bPost(0, s), u))
  const rail = roof(mix(0.11, 0.596, u), s).sub(roof(0.11, s).lerp(roof(0.596, s), u))
  return a
    .lerp(b, u)
    .addScaledVector(lip, 1 - t)
    .addScaledVector(rail, t)
}
// Rear glass rolls continuously from the roof around the sail panels.
function cPost(t: number, s: number) {
  const a = crown(1.22, s),
    b = roof(0.816, s)
  return a
    .lerp(b, t)
    .add(V(-0.024 * Math.sin(PI * t), -0.018 * Math.sin(PI * t), s * 0.024 * Math.sin(PI * t)))
}
function hatch(u: number, t: number) {
  const s = Math.sign(u) || 1
  const k = Math.abs(u)
  const side = t < 0.47 ? cPost(1 - t / 0.47, s) : crown(mix(1.22, 1.81, (t - 0.47) / 0.53), s)
  const sideLine = roof(0.816, s).lerp(V(1.81, 0.864, 0.69 * s), t)
  const p = roof(0.816, u).lerp(V(1.81, 0.864 + 0.018 * (1 - u * u), 0.69 * u), t)
  p.y += 0.024 * Math.sin(t * PI) * (1 - u ** 8)
  p.z += u * 0.034 * Math.sin(t * PI) * (1 - u ** 8)
  return p.addScaledVector(side.sub(sideLine), k ** 5.5)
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
  patch(root, name, material, 72, 48, surface)
  for (const j of [0, 1]) {
    for (const line of [(t: number) => surface(j, t), (t: number) => surface(t, j)]) {
      sweep(root, 'Weatherstrip', f.seal, r, line, 82)
      sweep(root, 'Window trim', f.dark, 0.0042, (t) => line(t).add(V(0, r * 0.77, 0)))
    }
  }
}
function buildRoof(body: T.Group, f: Finish) {
  const { paint, dark, seal, glass } = f
  glass.side = T.DoubleSide
  glass.forceSinglePass = true
  glass.opacity = 0.692
  patch(body, 'Coupe roof', paint, 64, 40, (u, v) => roof(mix(0.11, 0.816, v), 2 * u - 1))
  const screen = (u: number, t: number) => windshield(mix(-0.95, 0.95, u), mix(0.039, 0.947, t))
  windowTrim(body, f, 'Windscreen', screen, glass, 0.014)
  const hatchGlass = glass.clone()
  hatchGlass.opacity = 0.801
  hatchGlass.name = 'Panoramic rear glass'
  const rear = (u: number, t: number) => hatch(mix(-0.979, 0.979, u), mix(0.023, 0.984, t))
  windowTrim(body, f, 'Rear window', rear, hatchGlass, 0.014)
  for (const [a, b] of [
    [0, 0.039],
    [0.947, 1],
  ])
    patch(body, 'Front frame', paint, 56, 6, (u, v) => windshield(2 * u - 1, mix(a, b, v)))
  for (const [a, b] of [
    [0, 0.023],
    [0.984, 1],
  ])
    patch(body, 'Rear frame', seal, 78, 5, (u, v) => hatch(2 * u - 1, mix(a, b, v)))
  const filament = mat(0x352525, 0.18, 0.55)
  filament.name = 'Defrost filaments'
  for (let i = 1; i < 16; i++)
    sweep(body, 'Rear defroster', filament, 0.00073, (t) =>
      rear(0.088 + 0.824 * t, i / 16).add(V(0.0006, 0.001, 0)),
    )
  const rearBlade = (t: number) => rear(0.42 + 0.311 * t, 0.59 - 0.474 * t).add(V(0.008, 0.012, 0))
  sweep(body, 'Rear wiper', seal, 0.008, rearBlade, 52)
  trace(body, 'Rear wiper arm', dark, 0.0063, [
    rear(0.26, 0.85),
    rear(0.289, 0.801).add(V(0.019, 0.018, 0)),
    rearBlade(0.51).add(V(0.008, 0.009, 0)),
  ])
  oval(body, 'Rear wiper pivot', seal, rear(0.26, 0.85), 0.019, 0.017, 0.017, 18)
  const mirror = new T.Group()
  body.add(mirror)
  mirror.position.set(-0.044, 1.119, 0)
  mirror.rotation.y = 0.143
  add(mirror, 'Rear view mirror', new RoundedBoxGeometry(0.033, 0.064, 0.22, 3, 0.012), dark)
  add(mirror, 'Mirror glass', new RoundedBoxGeometry(0.003, 0.053, 0.206, 2, 0.001), f.chrome, 0.017)
  trace(body, 'Mount', seal, 0.008, [windshield(0, 0.872), V(-0.072, 1.16, 0), V(-0.058, 1.123, 0)])
  for (const s of [-1, 1]) {
    const front = (t: number) => windshield(s, t)
    patch(body, 'A pillar', paint, 10, 42, (u, t) => windshield(s * mix(0.95, 1, u), t))
    sweep(body, 'Front roof post', paint, 0.015, front)
    sweep(body, 'Roof channel', paint, 0.0115, (t) => roof(mix(0.11, 0.816, t), s), 62)
    sweep(body, 'Front door seal', seal, 0.0095, (t) => front(t).add(V(0.009, -0.007, -0.014 * s)))
    patch(
      body,
      'Sail panel',
      paint,
      32,
      44,
      (u, v) => {
        const p = bPost(v, s).lerp(cPost(v, s), u)
        const low = crown(mix(0.79, 1.22, u), s).sub(bPost(0, s).lerp(cPost(0, s), u))
        const high = roof(mix(0.596, 0.816, u), s).sub(roof(0.596, s).lerp(roof(0.816, s), u))
        return p.addScaledVector(low, 1 - v).addScaledVector(high, v)
      },
      s < 0,
    )
    patch(body, 'Sail interior', dark, 32, 5, (u, t) => {
      const p = crown(mix(0.79, 1.81, u), s)
      return p.lerp(V(p.x, 0.703, s * 0.504), t)
    })
    patch(body, 'Hatch edge', seal, 14, 72, (u, v) => hatch(s * mix(0.979, 1, u), v))
    sweep(body, 'Rear post', paint, 0.011, (t) => cPost(t, s), 58)
    sweep(body, 'Hatch seal', seal, 0.008, (t) => hatch(s, t), 86)
    const start = s === 1 ? 0.038 : 0.531
    const blade = (t: number) =>
      screen(start + 0.414 * t, 0.033 + 0.034 * Math.sin(PI * t)).add(V(-0.01, 0.01, 0))
    const foot = screen(start + 0.045, 0).add(V(-0.019, -0.005, 0))
    sweep(body, 'Blade', seal, 0.0074, blade)
    trace(body, 'Wiper arm', dark, 0.006, [
      foot,
      foot.clone().add(V(-0.006, 0.027, 0.022)),
      blade(0.51).add(V(-0.006, 0.006, 0)),
    ])
    oval(body, 'Blade pivot', dark, foot, 0.016, 0.011, 0.016, 20)
  }
  patch(body, 'Shelf', seal, 44, 5, (u, v) =>
    V(mix(0.973, 1.91, v), 0.757 + 0.057 * v, (2 * u - 1) * 0.627),
  )
  patch(body, 'Rear firewall', dark, 44, 4, (u, v) => V(1.804, mix(0.224, 0.86, v), 1.41 * (u - 0.5)))
  patch(body, 'Front bulkhead', dark, 42, 4, (u, v) => {
    const p = windshield(2 * u - 1, 0)
    return p.lerp(V(-0.613, 0.245, p.z * 0.89), v)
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
    glass.opacity = 0.626
    const pane = (u: number, t: number) => sideGlass(u, t, s)
    const edge = (u: number, t: number) => {
      const corner = 0.045 * (1 - smooth(0, 0.166, t)) + 0.093 * smooth(0.794, 1, t) ** 2
      return pane(mix(0.041 + corner * 0.54, 0.938 - corner, u), mix(0.041, 0.918, t))
    }
    windowTrim(door, f, 'Door glass', edge, glass, 0.012)
    for (const i of [0, 1]) {
      patch(door, 'Side window frame', f.paint, 12, 42, (u, v) => edge(i, v).lerp(pane(i, v), u))
      patch(door, 'Side window frame', f.paint, 42, 12, (u, v) => edge(u, i).lerp(pane(u, i), v))
      sweep(door, 'Door line', f.seal, 0.0029, (t) => pane(i, t).add(V(0, 0, s * 0.004)))
    }
    sweep(door, 'Door channel', f.dark, 0.007, (t) => pane(t, 1).add(V(0, -0.003, s * 0.01)))
    sweep(door, 'Outer sill seal', f.dark, 0.009, (t) => edge(t, 0).add(V(0, -0.006, s * 0.007)), 42)
    merge(door)
    const pivot = new T.Group()
    pivot.name = s === 1 ? 'Door_L' : 'Door_R'
    pivot.position.set(-0.571, 0.711, s * 0.766)
    door.position.copy(pivot.position).negate()
    pivot.add(door)
    car.add(pivot)
    hinges.push(pivot)
  }
  return (t: number) =>
    hinges.forEach((g, i) => {
      g.rotation.y = (i === 0 ? -1 : 1) * 1.074 * t
    })
}
