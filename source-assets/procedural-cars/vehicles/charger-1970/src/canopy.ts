import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import {
  V,
  add,
  mix,
  patch,
  sweep,
  trace,
  spline,
  smooth,
  PI,
  oval,
  mat,
  tex,
  type Finish,
} from './geometry'
import { addPull } from './trim'
import { crown, buildDoor, doorSurface } from './body'

// Roof and side windows follow the points on the tops of the door and quarter panel.
const LEAD = -0.173,
  PILLAR = 0.561,
  BACK = 1.016,
  TRUNK = 1.732
const ROOF = [
  [LEAD, 1.275, 0.669, 0.048],
  [-0.092, 1.288, 0.666, 0.045],
  [0.13, 1.295, 0.665, 0.05],
  [0.363, 1.302, 0.665, 0.053],
  [PILLAR, 1.303, 0.667, 0.056],
  [0.726, 1.299, 0.67, 0.054],
  [0.869, 1.293, 0.673, 0.049],
  [0.97, 1.281, 0.679, 0.05],
  [BACK, 1.256, 0.686, 0.051],
]
const rail = (x: number, s: number) => V(x, spline(ROOF, x), s * spline(ROOF, x, 2))
function roof(x: number, u: number) {
  const p = rail(x, u)
  p.x += (-0.085 * (1 - smooth(LEAD, 0.356, x)) - 0.025 * smooth(0.56, BACK, x)) * (1 - u * u)
  p.y += spline(ROOF, x, 3) * (1 - 0.57 * u * u - 0.43 * u ** 8)
  return p
}
export function windshield(u: number, t: number) {
  const foot = V(-0.781 + 0.175 * u * u, 0.938 + 0.005 * u * u, 0.858 * u)
  const d = Math.sin(PI * t)
  return foot.lerp(roof(LEAD, u), t).add(V(-0.017 * d, 0.025 * d, 0.024 * u * d))
}
const arc = (t: number) => Math.sin(PI * t)

const parting = (v: number, s: number) =>
  crown(0.531, s)
    .lerp(rail(PILLAR, s), v)
    .add(V(0.012 * arc(v), 0.006 * arc(v), 0.018 * arc(v) * s))
const ventEdge = (v: number, s: number) =>
  crown(-0.259, s)
    .lerp(rail(-0.131, s), v)
    .add(V(-0.006 * arc(v), 0.004 * arc(v), 0.025 * arc(v) * s))
function sideGlass(u: number, v: number, s: number) {
  const p = ventEdge(v, s)
    .lerp(parting(v, s), u)
    .add(V(0, 0.0032 * v * Math.sin(u * PI), 0.0017 * s * arc(u)))
  return p.add(
    V(
      0,
      (crown(mix(-0.259, 0.531, u), s).y - mix(crown(-0.259, s).y, crown(0.531, s).y, u)) * (1 - v),
      0,
    ),
  )
}
// Recessed, nearly upright rear glass flanked by the two long flying buttresses.
function sail(u: number, v: number) {
  const x = mix(1.498, TRUNK, u)
  const p = roof(BACK, 0.899 + 0.101 * u).lerp(
    crown(x, 0.861 + 0.139 * u).add(V(0, 0.018 * (1 - (0.861 + 0.139 * u) ** 2), 0)),
    v,
  )
  p.z += 0.022 * arc(v) * (0.899 + 0.101 * u)
  p.y += 0.012 * arc(v)
  return p
}
function backlight(u: number, v: number) {
  const p = sail(0, v)
  const x = p.x - (1 - u * u) * (0.023 - 0.036 * v)
  return V(x, p.y + (0.034 - 0.02 * v) * (1 - u * u), p.z * u).lerp(
    roof(BACK, 0.899 * u),
    1 - smooth(0, 0.23, v),
  )
}
function quarter(u: number, v: number, s: number) {
  const p = crown(mix(0.531, TRUNK, u), s).lerp(rail(mix(PILLAR, BACK, u), s), v)
  const a = parting(v, s).sub(crown(0.531, s).lerp(rail(PILLAR, s), v))
  const b = sail(1, 1 - v)
    .multiply(V(1, 1, s))
    .sub(crown(TRUNK, s).lerp(rail(BACK, s), v))
  return p.add(a.lerp(b, u))
}
function quarterWindow(body: T.Group, f: Finish, s: number, vinyl: T.Material) {
  const end = (v: number) => 0.604 - 0.211 * v - 0.092 * (1 - v) ** 8 - 0.245 * v ** 3
  const cut = (u: number, v: number) => quarter(u * end(v), v, s)
  const edge = (u: number, v: number) => cut(0.025 + u * 0.975, v * 0.915 + 0.033)
  const window = f.glass.clone()
  window.name = 'Quarter window'
  window.opacity = 0.546
  patch(body, 'Rear side glass', window, 38, 44, edge, s < 0)
  edgeSeal(body, f, edge, 0.009)
  const trim = (name: string, m: T.Material, fn: Surface) => {
    patch(body, name, m, 24, 38, fn, s < 0)
    patch(
      body,
      'Inner trim',
      f.dark,
      16,
      19,
      (u, v) => fn(u, v).add(V(0, -0.009, -0.014 * s)),
      s > 0,
    )
  }
  trim('Quarter separator', f.chrome, (u, v) => cut(0.025 * u, v))
  trim('Sail panel', vinyl, (u, v) => quarter(mix(end(v), 1, u), v, s))
  trim('Lower moulding', f.chrome, (u, v) => cut(0.025 + u * 0.975, v * 0.033))
  trim('Upper moulding', vinyl, (u, v) => cut(0.025 + u * 0.975, 0.948 + 0.052 * v))
  sweep(body, 'Quarter light surround', f.seal, 0.009, (t) => cut(1, t))
  sweep(body, 'Rear quarter channel', f.chrome, 0.0075, (t) =>
    cut(1, t).add(V(0.007, 0, s * 0.003)),
  )
  sweep(body, 'Lower belt', f.chrome, 0.009, (t) => cut(t, 0.015))
  const script = mat(0xe8ecf8, 0.38, 0.23)
  script.name = 'Charger • sail script'
  script.map = tex(640, 160, (c) => {
    c.font = 'bold italic 112px Georgia, serif'
    c.textAlign = 'center'
    c.scale(1.21, 1)
    c.lineWidth = 12
    c.strokeStyle = '#141619'
    c.strokeText('Charger', 264, 111, 494)
    c.fillStyle = 'white'
    c.fillText('Charger', 264, 111, 494)
  })
  script.alphaTest = 0.35
  patch(body, 'Charger', script, 27, 12, (u, v) =>
    quarter(0.658 + 0.235 * (s > 0 ? u : 1 - u), 0.118 + 0.141 * v, s).add(V(0, 0.002, 0.003 * s)),
  )

  sweep(body, 'Door perimeter', f.seal, 0.0065, (t) => cut(0, t))
  patch(body, 'Rear trim ledge', f.dark, 36, 12, (u, v) => {
    let p = quarter(u, 0, s)
    return p.lerp(V(p.x, 0.872, 0.665 * s), v)
  })
}
type Surface = (u: number, v: number) => T.Vector3
function edgeSeal(root: T.Group, f: Finish, fn: Surface, r = 0.008) {
  for (const j of [0, 1])
    for (const curve of [(t: number) => fn(j, t), (t: number) => fn(t, j)]) {
      sweep(root, 'Black weatherstrip', f.seal, r, curve, 55)
      sweep(root, 'Bright reveal', f.chrome, 0.007, (t) => curve(t).add(V(0, r * 0.77, 0)), 52)
    }
}
function rear(body: T.Group, f: Finish, vinyl: T.Material) {
  const W = (t: number) => 0.979 - 0.005 * t - 0.083 * (1 - t) ** 10 - 0.075 * t ** 9
  const pane = (u: number, v: number) => backlight(W(v) * (2 * u - 1), mix(0.037, 0.962, v))
  const tinted = f.glass.clone()
  tinted.name = 'Rear windscreen'
  tinted.opacity = 0.548
  patch(body, 'Backlight', tinted, 68, 40, pane)
  edgeSeal(body, f, pane, 0.009)
  for (const s of [-1, 1]) {
    patch(
      body,
      'Rear screen pillar',
      vinyl,
      16,
      54,
      (u, v) => backlight(s * mix(W(v), 1, u), mix(0.037, 0.962, v)),
      s < 0,
    )
    quarterWindow(body, f, s, vinyl)
    patch(body, 'Inner sail', vinyl, 27, 54, (u, v) => sail(u, v).multiply(V(1, 1, s)), s < 0)
    sweep(body, 'Sail crease', vinyl, 0.0023, (t) => sail(1, t).multiply(V(1, 1, s)))
    patch(
      body,
      'Rear shelf shoulder',
      vinyl,
      22,
      16,
      (u, v) => {
        const a = sail(u, 1)
        return a
          .lerp(crown(TRUNK, a.z / 0.82).add(V(0, 0.018 * (1 - (a.z / 0.82) ** 2), 0)), v)
          .multiply(V(1, 1, s))
      },
      s < 0,
    )
  }
  for (const [a, b] of [
    [0, 0.037],
    [0.962, 1],
  ])
    patch(body, 'Rear header', vinyl, 72, 8, (u, v) => backlight(u * 2 - 1, mix(a, b, v)))

  patch(body, 'Upper rear scuttle', f.paint, 58, 21, (u, v) => {
    const p = backlight(u * 2 - 1, 1)
    return p.lerp(crown(TRUNK, p.z / 0.82).add(V(0, 0.018 * (1 - (p.z / 0.82) ** 2), 0)), v)
  })
  patch(body, 'Package tray', f.dark, 55, 19, (u, v) =>
    V(mix(1.177, 1.592, v), 0.898 + 0.013 * v, (u - 0.5) * 1.53),
  )
}
function buildRoof(body: T.Group, f: Finish) {
  const { dark, seal, glass } = f
  const paint = f.paint
  glass.side = T.DoubleSide
  glass.forceSinglePass = true
  glass.opacity = 0.491
  glass.name = 'Windscreen'
  patch(body, 'Two-door roof', paint, 74, 78, (u, v) => roof(mix(LEAD, BACK, v), u * 2 - 1))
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
  mirror.position.set(-0.259, 1.234, 0)
  mirror.rotation.y = 0.147
  add(mirror, 'Rear view mirror', new RoundedBoxGeometry(0.033, 0.066, 0.225, 3, 0.012), dark)
  add(
    mirror,
    'Mirror glass',
    new RoundedBoxGeometry(0.003, 0.053, 0.209, 2, 0.001),
    f.chrome,
    0.017,
  )
  trace(body, 'Mirror mount', seal, 0.009, [
    windshield(0, 0.89),
    V(-0.296, 1.272, 0),
    V(-0.26, 1.243, 0),
  ])
  for (const s of [1, -1]) {
    patch(body, 'A pillar', paint, 9, 42, (u, t) => windshield(s * mix(0.946, 1, u), t), s < 0)
    const leading = (t: number) => windshield(s, t)
    sweep(body, 'Front roof post', f.chrome, 0.0123, leading, 61)
    sweep(body, 'Door gasket', seal, 0.012, (t) => leading(t).add(V(0.01, -0.005, -s * 0.004)))
    sweep(body, 'Rain gutter', f.chrome, 0.009, (t) => rail(mix(LEAD, BACK, t), s), 72)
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
    trace(body, 'Wiper arm', f.chrome, 0.0056, [
      base,
      base.clone().add(V(-0.014, 0.028, -0.02)),
      blade(0.46).add(V(-0.008, 0.007, 0)),
    ])
    oval(body, 'Wiper pivot', dark, base, 0.013, 0.01, 0.016, 16)
  }
  patch(body, 'Cowl', dark, 52, 7, (u, v) => {
    const p = windshield(2 * u - 1, 0)
    return p
      .lerp(V(-0.637, 0.295, p.z * 0.892), v)
      .add(V(-0.038 * smooth(0, 0.12, v) * (1 - v), 0, 0))
  })
  // Soft padded cover behind the defroster vents and inner dash trim.
  patch(body, 'Cowl trim', dark, 60, 16, (u, v) => {
    const edge = windshield(2 * u - 1, 0).add(V(0.013, -0.01, 0))
    return edge.lerp(V(-0.61, 0.883, (2 * u - 1) * 0.769), v)
  })
  patch(body, 'Upper firewall', dark, 48, 9, (u, v) =>
    V(-0.61, mix(0.593, 0.883, v), (u - 0.5) * 1.52),
  )
  rear(body, f, paint)
}
export function createCanopy(body: T.Group, car: T.Group, f: Finish, merge: (g: T.Group) => void) {
  buildRoof(body, f)
  const pivots: T.Group[] = []
  const sliders: ((v: number) => void)[] = []
  for (const s of [1, -1]) {
    const door = new T.Group()
    door.name = 'Door panel'
    buildDoor(door, f, s)
    const glass = f.glass.clone()
    glass.name = 'Door glass'
    glass.opacity = 0.507
    const pane = (u: number, v: number) => sideGlass(u, v, s)
    const runner = new T.Group()
    runner.name = s > 0 ? 'Glass_L' : 'Glass_R'
    const win = patch(runner, 'Side window', glass, 53, 38, pane, s < 0)
    win.renderOrder = 3
    const geo = win.geometry
    sliders.push((t) => {
      runner.visible = t < 0.987
      if (!runner.visible) return
      const pos = geo.getAttribute('position')
      for (let row = 0; row <= 38; row++)
        for (let col = 0; col <= 53; col++) {
          const p = pane(col / 53, (row * (1 - t)) / 38)
          pos.setXYZ(row * 54 + col, p.x, p.y, p.z)
        }
      pos.needsUpdate = true
      geo.computeVertexNormals()
      geo.computeBoundingSphere()
    })

    const vent = (u: number, v: number) => windshield(s, v).lerp(ventEdge(v, s), u)
    patch(door, 'Vent glass', glass, 21, 21, vent, s < 0)
    for (const j of [0, 1])
      sweep(door, 'Vent frame', f.chrome, 0.0083, (t) => vent(j, t).add(V(0.006, 0, 0.004 * s)))
    sweep(door, 'Division bar seal', f.seal, 0.0115, (t) =>
      ventEdge(t, s).add(V(0.003, 0, -0.006 * s)),
    )
    sweep(door, 'Vent cap', f.chrome, 0.009, (t) => vent(t, 1))
    const catchPos = vent(0.92, 0.181)
    oval(door, 'Vent pivot', f.chrome, catchPos, 0.012, 0.014, 0.014, 16)
    trace(door, 'Vent latch', f.chrome, 0.005, [
      catchPos,
      catchPos.clone().add(V(-0.009, 0.004, -s * 0.024)),
      catchPos.clone().add(V(-0.041, 0.011, -s * 0.028)),
    ])
    sweep(door, 'Window sash', f.chrome, 0.008, (t) => pane(1, t))
    sweep(body, 'Roof channel', f.seal, 0.012, (t) => pane(t, 1))
    sweep(door, 'Window base', f.chrome, 0.0088, (t) =>
      doorSurface(t, 1, s).add(V(0, 0.002, s * 0.005)),
    )
    addPull(door, f, s)
    merge(door)
    const pivot = new T.Group()
    pivot.name = s === 1 ? 'Door_L' : 'Door_R'
    pivot.position.set(-0.819, 0.526, 0.917 * s)
    door.position.copy(pivot.position).negate()
    runner.position.copy(door.position)
    pivot.add(door, runner)
    car.add(pivot)
    pivots.push(pivot)
  }
  return {
    setWindows: (t: number) => sliders.forEach((slide) => slide(t)),
    openDoors: (t: number) =>
      pivots.forEach((g, i) => {
        g.rotation.y = (i === 0 ? -1 : 1) * 1.117 * t
      }),
  }
}
