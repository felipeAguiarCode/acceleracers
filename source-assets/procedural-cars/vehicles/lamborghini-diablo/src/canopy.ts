import * as T from 'three'
import { V, mat, mix, smooth, sweep, patch, add, PI, trace, type Finish } from './geometry'
import { TOP, END, screenBase, hatch, belt, DOOR_A, DOOR_B } from './shape'
import { buildDoor } from './doors'
const FRONT = -0.366
const rearRoof = TOP
export function roof(u: number, t: number) {
  const z = mix(0.615, 0.546, t) * u
  return V(
    mix(-0.482 + 0.116 * u * u, rearRoof, t),
    mix(1.102 - 0.022 * u * u, 1.085 - 0.021 * Math.abs(u), t) +
      0.023 * Math.max(0, Math.sin(PI * t)) ** 1.06,
    z,
  )
}
export function wind(u: number, t: number) {
  const p = screenBase(u).lerp(roof(u, 0), t)
  return p.add(V(-0.014 * Math.sin(PI * t), 0.014 * Math.sin(PI * t), 0))
}
export function rail(x: number, s: number) {
  if (x <= FRONT) return wind(s, (x + 1.331) / (FRONT + 1.331))
  if (x <= TOP) return roof(s, (x - FRONT) / (TOP - FRONT))
  return roof(s, 1).lerp(belt(0.806, s), (x - TOP) / (0.806 - TOP))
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
  const third = (v: number) => mix(DOOR_B, 0.16, v)
  for (const i of [0, 1, 2, 3, 4]) {
    const owner = i === 1 || i === 2 ? moving : body
    const pane = (u: number, v: number) => {
      const knots = [-1.331, DOOR_A, FRONT, third(v), 0.624 - 0.234 * v, 0.806]
      let x = mix(knots[i], knots[i + 1], u)
      if (i === 4) x = u < 0.2 ? mix(knots[i], TOP, u * 5) : mix(TOP, 0.806, (u - 0.2) * 1.25)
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
      patch(body, 'C pillar', f.paint, 43, 9, (u, v) =>
        pane(u, 0.055 * (1 - u) + 0.945 * v).add(V(0, 0.002, 0.004 * s)),
      )
      sweep(body, 'Quarter window seal', f.seal, 0.009, (v) => pane(0, v))
    }
  }
  sweep(body, 'Cant rail', f.paint, 0.018, (u) => windowTop(mix(-1.331, FRONT, u)))
  sweep(body, 'Roof return', f.paint, 0.017, (u) => windowTop(mix(FRONT, TOP, u)))
  sweep(body, 'Glass divider', f.seal, 0.017, (v) => sidePane(third(v), v, s))
  sweep(body, 'Quarter pane strut', f.seal, 0.009, (v) => sidePane(0.304 - 0.033 * v, v, s))
  // The high outer rails taper to a flat deck either side of the engine.
  const pillar = (x: number, u: number) => {
    const w = hatch(s, (x - TOP) / (END - TOP))
    const a = x < 0.806 ? rail(x, s) : belt(x, s)
    const ridge = w.clone()
    ridge.y = mix(1.064, w.y, smooth(TOP, 1.83, x))
    ridge.z += s * 0.025 * smooth(TOP, 0.885, x)
    const p = ridge.lerp(a, u)
    p.y += 0.021 * Math.sin(u * PI) * smooth(TOP, 0.8, x) * smooth(END, 1.425, x)
    return p
  }
  for (const [a, b] of [
    [TOP, 0.806],
    [0.806, END],
  ]) {
    patch(body, 'Rear sail', f.paint, 64, 24, (u, v) => pillar(mix(a, b, u), v), s > 0)
    patch(body, 'Buttress return', f.paint, 64, 7, (u, v) => {
      const x = mix(a, b, u)
      return hatch(s, (x - TOP) / (END - TOP)).lerp(pillar(x, 0), v)
    })
  }
  const throat = (u: number, v: number) => {
    const x = mix(0.885 + 0.071 * v, 1.43 - 0.022 * v, u)
    const p = pillar(x, mix(0.239, 0.914, v))
    return p.add(V(0, 0.003 + 0.003 * v, s * 0.003))
  }
  patch(body, 'Radiator intake', f.seal, 36, 15, throat)
  for (let j = 0; j < 6; j++) {
    patch(body, 'Intake screen', f.dark, 4, 8, (u, v) =>
      throat(0.073 + 0.067 * j + 0.019 * u, v).add(V(0, 0.002, s * 0.003)),
    )
  }
  const cowl = (u: number, v: number) => {
    const p = throat(mix(0.294 - 0.084 * v, 1, u), v)
    return p.add(
      V(
        0,
        0.035 * (1 - u) ** 1.7 * (0.66 + 0.45 * Math.sin(PI * v)) + 0.001,
        s * 0.014 * (1 - u) ** 2,
      ),
    )
  }
  patch(body, 'Radiator cowl', f.paint, 32, 16, cowl)
  for (const v of [0, 1]) {
    patch(body, 'Radiator side', f.paint, 34, 5, (u, t) =>
      throat(mix(0.294 - 0.084 * v, 1, u), v).lerp(cowl(u, v), t),
    )
  }
  sweep(body, 'Intake lip', f.paint, 0.006, (v) => cowl(0, v))
  patch(body, 'Inner quarter', f.dark, 27, 9, (u, v) => {
    const p = seam(mix(0.31, 0.82, u))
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
  add(body, 'Rear bulkhead', new T.BoxGeometry(0.054, 0.687, 1.481), f.dark, 0.627, 0.504, 0)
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
    0.986,
    0,
  )
  mirror.rotation.y = -0.173
  add(mirror, 'Rearview glass', new T.BoxGeometry(0.005, 0.057, 0.217), f.chrome, 0.017, 0, 0)
  trace(body, 'Windshield mount', f.seal, 0.014, [
    wind(0, 0.872),
    V(-0.466, 1.02, 0),
    V(-0.443, 0.985, 0),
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
    const origin = V(-0.912, 0.635, 0.9 * s)
    pivot.position.copy(origin)
    door.position.copy(pivot.position).negate()
    pivot.add(door)
    car.add(pivot)
    buildDoor(door, f, s)
    const glass = sideWindows(body, door, f, s)
    const arm = new T.Group()
    arm.name = s > 0 ? 'ScissorStay_L' : 'ScissorStay_R'
    arm.position.copy(V(-0.933, 0.344, 0.827 * s))
    car.add(arm)
    const socket = V(-0.673, 0.539, 0.82 * s)
    add(arm, 'Hinge socket', new T.SphereGeometry(0.022, 14, 9), f.dark)
    add(arm, 'Lift assist', new T.CylinderGeometry(0.013, 0.015, 0.218, 16), f.dark, 0, 0.109, 0)
    add(arm, 'Clamp', new T.CylinderGeometry(0.016, 0.016, 0.016, 16), f.chrome, 0, 0.21, 0)
    const ram = add(
      arm,
      s > 0 ? 'ScissorRam_L' : 'ScissorRam_R',
      new T.CylinderGeometry(0.008, 0.008, 1, 12),
      f.chrome,
    )
    add(
      door,
      'Door joint',
      new T.SphereGeometry(0.019, 12, 9),
      f.chrome,
      socket.x,
      socket.y,
      socket.z,
    )
    const move = (t: number) => {
      const kick = smooth(0, 0.28, t)
      pivot.position.copy(origin).add(V(0.014 * kick, 0.016 * t, s * (0.107 * kick + 0.028 * t)))
      pivot.rotation.set(s * 0.226 * t, -s * (0.144 * kick + 0.143 * t), 1.115 * t, 'YXZ')
      const d = socket
        .clone()
        .sub(origin)
        .applyQuaternion(pivot.quaternion)
        .add(pivot.position)
        .sub(arm.position)
      const len = d.length()
      arm.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize())
      ram.scale.y = len - 0.216
      ram.position.y = (len + 0.216) / 2
    }
    move(0)
    return { move, glass }
  })
  return {
    openDoors: (t: number) => sides.forEach((side) => side.move(t)),
    setWindows: (t: number) => sides.forEach((side) => side.glass(t)),
  }
}
