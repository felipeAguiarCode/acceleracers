import * as T from 'three'
import { V, mix, PI, smooth, spline, patch, sweep, trace, oval, add, type Finish } from './geometry'
import { DOOR_START, DOOR_END, sillZ, screenX, upperDoor } from './body'
import { surface, SPLIT } from './profile'
import type { Livery } from './livery'
const START = -0.462
const roofRows = [
  [START, 0.892, 0.313, 0.023],
  [-0.364, 0.909, 0.332, 0.021],
  [-0.207, 0.918, 0.338, 0.022],
  [-0.032, 0.917, 0.338, 0.022],
  [DOOR_END, 0.914, 0.335, 0.022],
  [SPLIT, 0.904, 0.326, 0.022],
]
export function roof(x: number, z: number) {
  const w = spline(roofRows, x, 2)
  const y = spline(roofRows, x)
  const t = z / w
  const rise = spline(roofRows, x, 3)
  const aft = 1 - smooth(START, -0.15, x)
  return V(x - 0.145 * (1 - t * t) * aft, y + rise * (1 - 0.55 * t * t - 0.45 * t ** 8), z)
}
const rail = (x: number, s: number) => roof(x, s * spline(roofRows, x, 2))
function windshield(u: number, v: number) {
  const base = surface(screenX(u), sillZ * u)
  const crest = roof(START, 0.313 * u)
  const arc = Math.sin(PI * v)
  return base.lerp(crest, v).add(V(-0.054 * arc, 0.05 * arc, u * 0.052 * arc))
}
function side(u: number, v: number, s: number) {
  const p = surface(mix(DOOR_START, DOOR_END, u), s * sillZ)
  const peak = rail(mix(START, DOOR_END, u), s)
  const arc = Math.sin(PI * v)
  return p.lerp(peak, v).add(V(-0.054 * arc * (1 - u) ** 2, 0.05 * arc * (1 - u) ** 2, 0.052 * arc * s))
}
function glazing(body: T.Group, f: Finish) {
  const glass = f.glass
  glass.side = T.DoubleSide
  glass.forceSinglePass = true
  glass.opacity = 0.535
  const strip = (u: number, v: number) => windshield(2 * u - 1, v)
  const r = (v: number) => 0.962 - 0.063 * (2 * v - 1) ** 8
  const pane = (u: number, v: number) => strip(0.5 + 0.5 * r(v) * (2 * u - 1), mix(0.012, 0.928, v))
  patch(body, 'Competition windscreen', glass, 128, 43, pane)
  for (const s of [1, -1]) {
    patch(
      body,
      'A post',
      f.paint,
      9,
      43,
      (u, v) => windshield(s * mix(r(v), 1, u), mix(0.012, 0.928, v)),
      s < 0,
    )
    sweep(body, 'Windscreen rubber', f.seal, 0.007, (u) => pane((s + 1) / 2, u))
    sweep(body, 'Window edge', f.dark, 0.0041, (t) => windshield(s, t))
    sweep(body, 'Windscreen rubber', f.seal, 0.007, (u) => pane(u, (s + 1) / 2), 112)
    const line = (u: number) => surface(screenX(u), u * sillZ * s, 0.001)
    sweep(body, 'Cowl', f.seal, 0.0046, line, 60)
  }
  for (const [a, b] of [
    [0, 0.012],
    [0.928, 1],
  ]) {
    patch(body, 'Screen rail', f.paint, 110, 8, (u, v) => strip(u, mix(a, b, v)))
  }
  patch(body, 'Roof spine', f.paint, 28, 34, (u, v) =>
    roof(mix(START, DOOR_END, v), 0.142 * (2 * u - 1)),
  )
  patch(body, 'Rear roof', f.paint, 44, 18, (u, v) => rail(mix(DOOR_END, SPLIT, v), 2 * u - 1))
  for (const s of [-1, 1]) {
    patch(body, 'Rear post', f.paint, 16, 25, (u, v) => side(1, v, s).lerp(panEnd(s, v), u), s < 0)
  }
  patch(body, 'Firewall', f.dark, 36, 9, (u, v) => {
    const p = panEnd(2 * u - 1, v)
    p.x -= 0.006
    p.y -= 0.006
    return p
  })
  patch(body, 'Bulkhead', f.seal, 6, 5, (u, v) => V(0.207, mix(0.118, 0.636, v), (u - 0.5) * 1.041))
  const blade = (t: number) => pane(0.481 + 0.152 * t, 0.024 + 0.78 * t).add(V(-0.008, 0.009, 0))
  sweep(body, 'Wiper', f.seal, 0.009, blade, 44)
  const mount = surface(-1.361, -0.083, 0.013)
  oval(body, 'Wiper pivot', f.dark, mount, 0.021, 0.021, 0.02)
  for (let j = 0; j < 2; j++) {
    const dz = j * -0.016
    trace(body, 'Wiper arm', f.dark, 0.0037, [
      mount,
      mount.clone().add(V(-0.02, 0.027, dz)),
      blade(0.342).add(V(-0.01, 0.026, dz)),
      blade(0.58),
    ])
  }
  for (const s of [-1, 1]) {
    const base = surface(-1.344, 0.563 * s, 0.002)
    trace(body, 'Mirror stalk', f.seal, 0.008, [
      base,
      base.clone().add(V(0.026, 0.045, 0.009 * s)),
      base.clone().add(V(0.039, 0.066, 0.021 * s)),
    ])
    const head = base.clone().add(V(0.036, 0.081, 0.017 * s))
    const shell = oval(body, 'Bullet mirror', f.dark, head, 0.071, 0.045, 0.056, 28)
    shell.rotation.y = s * 0.215
    const mirror = oval(
      body,
      'Reflector',
      f.chrome,
      head.clone().add(V(0.059, 0, -s * 0.014)),
      0.007,
      0.036,
      0.046,
      24,
    )
    mirror.rotation.y = s * 0.215
  }
}
export const panEnd = (s: number, v: number) =>
  surface(SPLIT, s * sillZ)
    .lerp(rail(SPLIT, s), v)
    .add(V(0, 0, s * 0.052 * Math.sin(v * PI)))
export function createCanopy(
  body: T.Group,
  car: T.Group,
  f: Finish,
  kit: Livery,
  merge: (g: T.Group) => void,
) {
  glazing(body, f)
  const hinges: T.Group[] = []
  for (const s of [1, -1]) {
    const door = new T.Group()
    door.name = 'Butterfly door'
    upperDoor(door, f, kit, s)
    const glass = f.glass.clone()
    glass.name = 'Door window'
    glass.opacity = 0.532
    const ext = (u: number, v: number) => side(u, v, s)
    const low = (t: number) => 0.018 + 0.053 * (2 * t - 1) ** 8
    const high = (t: number) => 0.868 - 0.049 * (2 * t - 1) ** 8
    const pane = (u: number, v: number) => ext(mix(low(v), high(v), u), mix(0.062, 0.885, v))
    patch(door, 'Side screen', glass, 34, 26, pane, s < 0)
    for (const j of [0, 1]) {
      const a = j ? 0.885 : 0,
        b = j ? 1 : 0.062
      patch(door, 'Door sill', f.paint, 37, 8, (u, v) => ext(u, mix(a, b, v)), s < 0)
      patch(
        door,
        'Door frame',
        f.paint,
        14,
        32,
        (u, v) => ext(j ? mix(high(v), 1, u) : u * low(v), mix(0.062, 0.885, v)),
        s < 0,
      )
      sweep(door, 'Lockstrip', f.dark, 0.005, (t) => pane(j, t))
      sweep(door, 'Glazing gasket', f.seal, 0.005, (t) => pane(t, j))
      sweep(door, 'Door shutline', f.seal, 0.0034, (t) => ext(j, t))
    }
    for (const [m, n] of [
      [0.524, 0.927],
      [0.887, 0.927],
      [0.887, 0.145],
      [0.524, 0.145],
    ]) {
      oval(door, 'Vent screw', f.chrome, pane(m, n).add(V(0, 0, s * 0.003)), 0.005, 0.005, 0.005, 12)
    }
    for (const i of [0.524, 0.887])
      sweep(door, 'Sliding pane', f.chrome, 0.0022, (t) =>
        pane(i, 0.145 + 0.782 * t).add(V(0, 0, 0.003 * s)),
      )
    for (const j of [0.145, 0.927])
      sweep(door, 'Slider track', f.chrome, 0.0023, (t) =>
        pane(0.524 + 0.363 * t, j).add(V(0, 0, 0.003 * s)),
      )
    patch(
      door,
      'Upper door',
      f.paint,
      18,
      28,
      (u, v) => {
        const x = mix(START, DOOR_END, v)
        return roof(x, s * mix(0.142, spline(roofRows, x, 2), u))
      },
      s < 0,
    )
    sweep(door, 'Roof cut', f.dark, 0.0035, (t) => roof(mix(START, DOOR_END, t), 0.142 * s))
    sweep(door, 'Roof cross cut', f.seal, 0.0026, (t) => roof(DOOR_END, s * mix(0.142, 0.335, t)))
    for (const x of [-0.337, -0.048]) {
      const p = roof(x, s * 0.142)
      const clip = add(
        body,
        'Hinge pin',
        new T.CylinderGeometry(0.006, 0.006, 0.06, 12),
        f.chrome,
        p.x,
        p.y + 0.003,
        p.z,
      )
      clip.rotation.z = PI / 2
    }
    merge(door)
    const pivot = new T.Group()
    pivot.name = s === 1 ? 'Door_L' : 'Door_R'
    pivot.position.set(-0.136, 0.928, 0.142 * s)
    door.position.copy(pivot.position).negate()
    pivot.add(door)
    car.add(pivot)
    hinges.push(pivot)
  }
  return (amount: number) =>
    hinges.forEach((hinge, i) => {
      const direction = i === 0 ? 1 : -1
      hinge.rotation.set(-direction * 1.24 * amount, direction * 0.152 * amount, -0.043 * amount, 'YXZ')
    })
}
