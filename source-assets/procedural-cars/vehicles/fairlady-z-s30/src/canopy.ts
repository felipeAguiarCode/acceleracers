import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import * as T from 'three'
import { V, add, mix, patch, sweep, trace, spline, smooth, PI, oval, type Finish } from './geometry'
import { buildDoor, crown, doorTop, backX } from './body'
import { addPillarBadge, addScript } from './trim'
const ROOF = [
  [0.276, 1.186, 0.541, 0.054],
  [0.339, 1.211, 0.54, 0.05],
  [0.457, 1.222, 0.54, 0.052],
  [0.607, 1.223, 0.542, 0.05],
  [0.811, 1.198, 0.55, 0.052],
  [1.06, 1.139, 0.559, 0.046],
  [1.32, 1.054, 0.568, 0.036],
  [1.59, 0.957, 0.575, 0.028],
  [1.844, 0.872, 0.584, 0.017],
]
const rail = (x: number, s: number) => V(x, spline(ROOF, x), s * spline(ROOF, x, 2))
function roofPoint(x: number, u: number) {
  const front = 1 - smooth(0.276, 0.7, x),
    rear = smooth(0.64, 1.09, x)
  const p = rail(x, u)
  p.x += (-0.131 * front + 0.074 * rear) * (1 - u * u)
  p.y += spline(ROOF, x, 3) * (1 - 0.49 * u * u - 0.51 * u ** 10)
  return p
}
export function windshield(u: number, t: number) {
  const s = Math.sign(u),
    z = Math.abs(u)
  const a = V(-0.405 + 0.233 * z ** 2, 0.838 + 0.001 * z * z, s * 0.713 * z)
  const b = roofPoint(0.276, u)
  return a
    .lerp(b, t)
    .add(V(-0.027 * Math.sin(t * PI), 0.012 * Math.sin(t * PI), s * z * 0.012 * Math.sin(t * PI)))
}
const atDoor = (u: number, t: number, s: number) => {
  const p = doorTop(1, u, s)
  const r = rail(mix(0.276, 0.811, u), s)
  return p
    .lerp(r, t)
    .add(
      V(
        -0.027 * (1 - u) * Math.sin(t * PI),
        0.012 * (1 - u) * Math.sin(t * PI),
        s * 0.012 * Math.sin(t * PI),
      ),
    )
}
const rearGlass = (u: number, t: number) => roofPoint(mix(0.811, 1.844, t), u)
function pillar(x: number, t: number, s: number) {
  const p = crown(x, s)
  const b = rail(x, s)
  return p.lerp(b, t).add(V(0, 0, s * (0.012 + 0.036 * smooth(1.28, 1.82, x)) * Math.sin(t * PI)))
}
function glassPanel(
  body: T.Group,
  f: Finish,
  fn: (u: number, v: number) => T.Vector3,
  name: string,
  glazing = f.glass,
) {
  patch(body, name, glazing, 38, 22, fn)
  for (const j of [0, 1]) {
    for (const edge of [(t: number) => fn(j, t), (t: number) => fn(t, j)]) {
      sweep(body, 'Glass seal', f.seal, 0.012, edge)
      sweep(body, 'Window surround', f.chrome, 0.0068, (t) => edge(t).add(V(0.001, 0.008, 0)))
    }
  }
}
function buildGlass(body: T.Group, f: Finish) {
  const { chrome, dark, seal, paint, glass } = f
  glass.side = T.DoubleSide
  glass.forceSinglePass = true
  glass.opacity = 0.742
  // Small interior mirror, arm and a pair of padded sun visors.
  trace(
    body,
    'Mirror stem',
    dark,
    0.0075,
    [V(0.173, 1.239, 0), V(0.172, 1.211, 0), V(0.126, 1.169, 0)],
    8,
  )
  const mirror = new T.Group()
  body.add(mirror)
  mirror.position.set(0.129, 1.164, 0)
  mirror.rotation.y = 0.157
  add(mirror, 'Mirror housing', new RoundedBoxGeometry(0.023, 0.065, 0.204, 3, 0.011), dark)
  add(mirror, 'Mirror silvering', new RoundedBoxGeometry(0.003, 0.052, 0.188, 3, 0.001), chrome, 0.0125)
  for (const s of [1, -1]) {
    const visor = add(
      body,
      'Sun visor',
      new RoundedBoxGeometry(0.095, 0.022, 0.322, 2, 0.009),
      seal,
      0.315,
      1.192,
      s * 0.3,
    )
    visor.rotation.y = -s * 0.202
    visor.rotation.z = 0.167
  }
  const screen = (u: number, t: number) => windshield(mix(-0.957, 0.957, u), mix(0.033, 0.951, t))
  glassPanel(body, f, screen, 'Windscreen')
  patch(body, 'Roof', paint, 52, 46, (u, t) => roofPoint(mix(0.276, 0.811, t), 2 * u - 1))
  patch(body, 'Upper header', paint, 52, 6, (u, t) => windshield(2 * u - 1, mix(0.951, 1, t)))
  patch(body, 'Cowl seam', paint, 55, 4, (u, t) => windshield(2 * u - 1, 0.033 * t))
  for (const s of [1, -1]) {
    patch(body, 'A pillar', paint, 6, 33, (u, t) => windshield(s * mix(0.957, 1, u), t))
    const side = (t: number) => windshield(s, t)
    sweep(body, 'A pillar ridge', paint, 0.0145, side)
    sweep(body, 'A pillar liner', dark, 0.016, (t) => side(t).add(V(0.009, -0.005, -s * 0.012)))
    sweep(body, 'Drip rail', chrome, 0.0055, (t) => side(t).add(V(0, 0.002, s * 0.015)))
    sweep(body, 'Roof side', paint, 0.015, (t) => rail(mix(0.276, 0.82, t), s))
    sweep(body, 'Rain gutter', chrome, 0.006, (t) =>
      rail(mix(0.276, 1.234, t), s).add(V(0, 0.002, s * 0.013)),
    )
    const x0 = (t: number) => 0.844 - 0.003 * t
    const x1 = (t: number) => 1.043 + 0.193 * Math.sqrt(t) - 0.031 * t ** 10
    const top = 0.906,
      bottom = 0.042
    patch(body, 'B pillar', dark, 4, 18, (u, t) => pillar(mix(0.811, x0(t), u), t, s))
    patch(body, 'Fastback sail', paint, 55, 27, (u, t) => pillar(mix(x1(t), 1.844, u), t, s))
    for (const [a, b] of [
      [0, bottom],
      [top, 1],
    ]) {
      patch(body, 'Quarter panel', paint, 36, 8, (u, v) => {
        const t = mix(a, b, v)
        return pillar(mix(x0(t), x1(t), u), t, s)
      })
    }
    const quarter = (u: number, v: number) => {
      const t = mix(bottom, top, v)
      return pillar(mix(x0(t), x1(t), u), t, s)
    }
    glassPanel(body, f, quarter, 'Quarter glass')
    for (const i of [0, 1]) {
      for (const edge of [(t: number) => quarter(i, t), (t: number) => quarter(t, i)]) {
        sweep(body, 'Quarter chrome', chrome, 0.0065, (t) => edge(t).add(V(0, 0, 0.009 * s)))
      }
    }
    const badge = new T.Group()
    body.add(badge)
    badge.position.copy(pillar(1.309, 0.462, s)).add(V(0, 0.003, s * 0.006))
    badge.rotation.order = 'YXZ'
    badge.rotation.x = -s * 0.63
    badge.rotation.y = s * 0.146
    addPillarBadge(badge, f, s, V(0, 0, 0))
    const x = s === 1 ? 0.5 : 0.066
    const blade = (k: number) =>
      screen(mix(x + 0.005, x + 0.425, k), 0.044 + 0.023 * Math.sin(k * PI)).add(V(-0.009, 0.009, 0))
    sweep(body, 'Rubber blade', seal, 0.007, blade)
    sweep(body, 'Wiper spine', chrome, 0.003, (t) => blade(t).add(V(-0.004, 0.005, 0)))
    const mount = screen(x + 0.035, 0).add(V(-0.042, -0.003, 0))
    trace(body, 'Wiper arm', chrome, 0.005, [
      mount,
      mount.clone().add(V(0, 0.026, 0.046)),
      blade(0.51).add(V(-0.009, 0.009, 0)),
    ])
    oval(body, 'Wiper base', dark, mount, 0.023, 0.013, 0.02, 16)
  }
  const hatch = (u: number, t: number) => rearGlass(mix(-0.894, 0.894, u), mix(0.058, 0.888, t))
  glassPanel(body, f, hatch, 'Liftback glass')
  for (const s of [-1, 1]) {
    patch(body, 'Hatch side', paint, 9, 52, (u, t) => rearGlass(s * mix(0.894, 1, u), t))
    sweep(body, 'Hatch shut line', dark, 0.0035, (t) => rearGlass(s * 0.966, t))
  }
  for (const [a, b] of [
    [0, 0.058],
    [0.888, 1],
  ]) {
    patch(body, 'Hatch', paint, 54, 9, (u, t) => rearGlass(2 * u - 1, mix(a, b, t)))
  }
  sweep(body, 'Liftback hinge line', dark, 0.003, (t) => rearGlass(mix(-0.965, 0.965, t), 0.015))
  const wire = new T.MeshStandardMaterial({ color: 0x574636, roughness: 0.54 })
  wire.name = 'Rear defogger'
  for (let i = 1; i <= 11; i++)
    sweep(
      body,
      'Window heater',
      wire,
      0.00095,
      (u) => hatch(0.036 + 0.928 * u, i / 12).add(V(0.0006, 0.0013, 0)),
      35,
    )
  const last = (u: number) => {
    const z = u * Math.abs(crown(2.022, 1).z)
    return V(backX(z, 0.806), 0.806 + 0.006 * (1 - u * u), z)
  }
  const deck = (u: number, v: number) => {
    const p = rearGlass(u, 1).lerp(last(u), v)
    const base = rearGlass(1, 1).lerp(last(1), v)
    const c = crown(mix(1.844, 2.022, v), 1)
    p.x += (c.x - base.x) * u ** 4 * smooth(0, 1, v)
    p.y += (c.y - base.y) * Math.abs(u) ** 4 * smooth(0, 1, v)
    p.z += (c.z - base.z) * u * smooth(0, 1, v)
    return p
  }
  patch(body, 'Hatch lower lip', paint, 56, 18, (u, v) => deck(2 * u - 1, v))
  for (const s of [-1, 1]) {
    patch(body, 'Sail foot', paint, 18, 7, (u, v) =>
      crown(mix(1.844, 2.022, u), s)
        .lerp(deck(s, u), v)
        .add(V(0, 0, s * 0.012 * (1 - u) * Math.sin(v * PI))),
    )
    sweep(body, 'Tail seam', seal, 0.003, (u) => deck(0.966 * s, u))
  }
  sweep(body, 'Boot shut', dark, 0.003, (t) => deck(1.94 * t - 0.97, 0.93))
  const p = deck(0, 0.6)
  oval(body, 'Hatch release', chrome, p, 0.021, 0.018, 0.019, 24)
  oval(body, 'Hatch lock', dark, p.clone().add(V(0.014, 0.011, 0)), 0.008, 0.006, 0.008, 16)
  const badge = new T.Group()
  body.add(badge)
  badge.position.copy(deck(-0.6, 0.51)).add(V(0.003, 0.003, 0))
  badge.rotation.order = 'YXZ'
  badge.rotation.y = PI / 2 + 0.074
  badge.rotation.x = -1.115
  addScript(badge, f, 1, V(0, 0, 0))
  add(body, 'Luggage barrier', new T.BoxGeometry(1.01, 0.4, 1.238), seal, 1.39, 0.467)
  add(body, 'Cargo shelf', new T.BoxGeometry(0.993, 0.106, 1.24), dark, 1.392, 0.735)
  patch(body, 'Hatch lining', seal, 34, 14, (u, v) => {
    const p = rearGlass(mix(-0.996, 0.996, u), 1)
    p.y = mix(0.706, p.y, v)
    return p
  })
  for (const s of [-1, 1]) {
    patch(body, 'Quarter inside', dark, 34, 12, (u, v) => {
      const p = crown(mix(0.806, 1.857, u), s)
      p.z -= 0.014 * s
      return p.lerp(V(p.x, 0.731, s * 0.55), v)
    })
  }
}

function doorFrame(g: T.Group, f: Finish, s: number) {
  const glass = f.glass.clone()
  glass.name = 'Door window'
  glass.opacity = 0.725
  const frame = (u: number, t: number) => atDoor(u, t, s)
  patch(g, 'Window', glass, 38, 23, frame)
  for (const j of [0, 1]) {
    for (const edge of [(t: number) => frame(j, t), (t: number) => frame(t, j)]) {
      sweep(g, 'Door window seal', f.seal, 0.0115, edge, 55)
      sweep(g, 'Bright window frame', f.chrome, 0.006, (t) => edge(t).add(V(0, 0, s * 0.008)), 55)
    }
  }
  sweep(g, 'Lower weatherstrip', f.seal, 0.009, (t) => frame(t, 0).add(V(0, 0, -s * 0.012)))
}
export function createCanopy(body: T.Group, car: T.Group, f: Finish, merge: (g: T.Group) => void) {
  buildGlass(body, f)
  const hinges: T.Group[] = []
  for (const s of [1, -1]) {
    const door = new T.Group()
    buildDoor(door, f, s)
    doorFrame(door, f, s)
    merge(door)
    const hinge = new T.Group()
    hinge.name = s > 0 ? 'Door_L' : 'Door_R'
    hinge.position.set(-0.343, 0.71, s * 0.764)
    door.name = 'Door panel'
    door.position.copy(hinge.position).negate()
    hinge.add(door)
    car.add(hinge)
    hinges.push(hinge)
  }
  return (t: number) =>
    hinges.forEach((g, i) => {
      g.rotation.y = (i === 0 ? -1 : 1) * t * 1.128
    })
}
