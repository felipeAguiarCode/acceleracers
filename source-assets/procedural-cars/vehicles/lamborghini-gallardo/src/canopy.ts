import * as T from 'three'
import { V, mat, mix, sweep, patch, add, PI, trace, type Finish } from './geometry'
import { TOP, END, screenBase, hatch, belt, DOOR_A, DOOR_B } from './shape'
import { buildDoor } from './doors'
const FRONT = -0.222
const rearRoof = 0.695
function roof(u: number, t: number) {
  const z = mix(0.616, 0.565, t) * u
  return V(
    mix(-0.374 + 0.152 * u * u, rearRoof, t),
    mix(1.131 - 0.019 * u * u, 1.097 - 0.01 * u * u, t) + 0.047 * Math.sin(PI * t) ** 0.935,
    z,
  )
}
export function wind(u: number, t: number) {
  const p = screenBase(u).lerp(roof(u, 0), t)
  return p.add(V(-0.019 * Math.sin(PI * t), 0.021 * Math.sin(PI * t), 0))
}
export function rail(x: number, s: number) {
  if (x <= FRONT) return wind(s, (x + 1.156) / (FRONT + 1.156))
  if (x <= TOP) return roof(s, (x - FRONT) / (TOP - FRONT))
  return roof(s, 1).lerp(belt(1.245, s), (x - TOP) / (1.245 - TOP))
}
export function sidePane(x: number, v: number, s: number) {
  const p = belt(x, s).lerp(rail(x, s), v)
  p.z += s * 0.013 * Math.sin(PI * v)
  return p
}
function sideWindows(body: T.Group, door: T.Group, f: Finish, s: number) {
  const smoked = f.glass.clone()
  smoked.name = 'Side glass'
  smoked.side = T.DoubleSide
  smoked.opacity = 0.695
  const moving = new T.Group()
  moving.name = 'Retractable glass'
  moving.userData.dynamic = true
  door.add(moving)
  const windowTop = (x: number) => sidePane(x, 1, s)
  const seam = (x: number) => sidePane(x, 0, s)
  const third = (v: number) => mix(DOOR_B, 0.224, v)
  for (const i of [0, 1, 2, 3, 4]) {
    const owner = i === 1 || i === 2 ? moving : body
    const pane = (u: number, v: number) => {
      const knots = [-1.156, DOOR_A, FRONT, third(v), 0.593 + 0.01 * v, 1.245]
      let x = mix(knots[i], knots[i + 1], u)
      if (i === 4) x = u < 0.2 ? mix(knots[i], TOP, u * 5) : mix(TOP, 1.245, (u - 0.2) * 1.25)
      return sidePane(x, v, s)
    }
    if (i !== 2)
      patch(
        owner,
        'Side glazing',
        i === 4 ? f.seal : smoked,
        i === 1 ? 90 : 38,
        16,
        i === 1 ? (u, v) => sidePane(mix(DOOR_A, third(v), u), v, s) : pane,
        s < 0,
      )
    sweep(i === 1 || i === 2 ? door : body, 'Windowsill', f.seal, 0.009, (u) => pane(u, 0))
    sweep(body, 'Glass surround', f.seal, 0.014, (u) => pane(u, 1))
    if ([1, 3, 4].includes(i))
      patch(i === 1 ? door : body, 'Blackout', f.dark, 6, 14, (u, v) =>
        pane(u * (i === 3 ? 0.138 : 0.107), v).add(V(0, 0, 0.003 * s)),
      )
    if (i === 4) {
      for (const pos of [0.14, 0.21, 0.28, 0.35, 0.42, 0.49, 0.56, 0.63, 0.7, 0.77, 0.84, 0.91]) {
        sweep(
          body,
          'Intake vane',
          f.dark,
          0.005,
          (v) => pane(pos + 0.045 * v, 0.065 + 0.78 * v).add(V(0, 0, 0.004 * s)),
          12,
        )
      }
      patch(body, 'Quarter intake', f.paint, 25, 12, (u, v) =>
        pane(u, 0.88 + 0.12 * v).add(V(0, 0, 0.005 * s)),
      )
    }
  }
  sweep(body, 'Cant rail', f.paint, 0.022, (u) => windowTop(mix(-1.156, FRONT, u)))
  sweep(body, 'Roof return', f.paint, 0.018, (u) => windowTop(mix(FRONT, TOP, u)))
  sweep(body, 'Glass divider', f.seal, 0.012, (v) => sidePane(third(v), v, s))
  sweep(body, 'Intake lip', f.paint, 0.013, (u) => seam(mix(0.592, 1.245, u)))
  for (const [a, b] of [
    [0.695, 1.245],
    [1.245, END],
  ]) {
    const bridge = (u: number, v: number) => {
      const x = mix(a, b, u)
      const w = hatch(s, (x - TOP) / (END - TOP))
      const target = x < 1.245 ? rail(x, s) : belt(x, s)
      return w.lerp(target, v)
    }
    patch(body, 'Flying buttress', f.paint, 36, 15, bridge, s > 0)
  }
  patch(body, 'Inner quarter', f.dark, 27, 9, (u, v) => {
    const p = seam(mix(0.349, 1.245, u))
    return p.lerp(V(p.x, 0.205, 0.722 * s), v)
  })
  return (t: number) => {
    moving.position.set(0.04 * t, -0.339 * t, -s * 0.05 * t)
    moving.visible = t < 0.996
  }
}
export function createCanopy(body: T.Group, car: T.Group, f: Finish) {
  const tint = f.glass.clone()
  tint.name = 'Windscreen'
  tint.side = T.DoubleSide
  tint.opacity = 0.572
  patch(body, 'Windshield', tint, 72, 34, (u, v) => wind(2 * u - 1, v))
  patch(body, 'Roof', f.paint, 60, 42, (u, v) => roof(u * 2 - 1, v))
  patch(body, 'Roof liner', f.dark, 32, 24, (u, v) => roof(u * 2 - 1, v).add(V(0, -0.026, 0)))
  for (const k of [0, 1]) {
    const edge = (u: number) => wind(2 * u - 1, k)
    sweep(body, 'Windshield seal', f.seal, 0.009, edge, 68)
    patch(body, 'Frit band', f.seal, 58, 5, (u, v) =>
      wind(2 * u - 1, k + (k ? -0.05 : 0.067) * v).add(V(0.003, -0.003, 0)),
    )
  }
  add(body, 'Rear bulkhead', new T.BoxGeometry(0.054, 0.687, 1.481), f.dark, 0.644, 0.504, 0)
  patch(body, 'Cabin rear glass', tint, 38, 12, (u, v) =>
    roof(1 - 2 * u, 1).lerp(V(0.657, 0.821, 0.667 * (1 - 2 * u)), v),
  )
  const seals = mat(0x141518, 0.19, 0.487)
  const mirror = add(
    body,
    'Rearview mirror',
    new T.BoxGeometry(0.032, 0.068, 0.23),
    f.dark,
    -0.425,
    1.016,
    0,
  )
  mirror.rotation.y = -0.173
  add(mirror, 'Rearview glass', new T.BoxGeometry(0.005, 0.057, 0.217), f.chrome, 0.017, 0, 0)
  trace(body, 'Windshield mount', f.seal, 0.014, [
    wind(0, 0.872),
    V(-0.466, 1.05, 0),
    V(-0.443, 1.012, 0),
  ])
  sweep(body, 'Rear window top', seals, 0.021, (t) => roof(2 * t - 1, 1))
  const sides = [1, -1].map((s) => {
    trace(body, 'Windshield wiper', f.dark, 0.008, [
      wind(0.83 * s, 0.05),
      wind(0.62 * s, 0.112),
      wind(0.27 * s, 0.104),
    ])
    sweep(body, 'Wiper blade', f.dark, 0.008, (t) =>
      wind((0.806 - 0.79 * t) * s, 0.113 - 0.011 * t),
    )
    sweep(body, 'A pillar lining', seals, 0.027, (t) => wind(0.973 * s, t).add(V(0.01, -0.01, 0)))
    sweep(body, 'Roof lining', seals, 0.023, (t) => roof(0.951 * s, t).add(V(0, -0.021, 0)))
    patch(body, 'Back corner', seals, 7, 7, (u, v) => {
      const a = roof(s, 1).lerp(V(0.657, 0.821, 0.667 * s), v)
      return a.lerp(V(0.67, 0.802, 0.755 * s), u)
    })
    const pivot = new T.Group(),
      door = new T.Group()
    pivot.name = s > 0 ? 'Door_L' : 'Door_R'
    door.name = s > 0 ? 'Left door' : 'Right door'
    pivot.position.set(-0.883, 0.67, 0.884 * s)
    door.position.copy(pivot.position).negate()
    pivot.add(door)
    car.add(pivot)
    buildDoor(door, f, s)
    const glass = sideWindows(body, door, f, s)
    return { pivot, s, glass }
  })
  return {
    openDoors: (t: number) =>
      sides.forEach(({ pivot, s }) => {
        pivot.rotation.y = -1.045 * s * t
        pivot.rotation.z = 0.029 * t
      }),
    setWindows: (t: number) => sides.forEach(({ glass }) => glass(t)),
  }
}
