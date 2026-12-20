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
  tex,
  type Finish,
} from './geometry'
import type { Style } from './car'
import { crown, buildDoor, doorSurface } from './body'

// x, rail height, half-width, camber of the roof.
const ROOF = [
  [-0.066, 1.26, 0.642, 0.047],
  [0.046, 1.289, 0.64, 0.043],
  [0.261, 1.307, 0.641, 0.04],
  [0.438, 1.308, 0.643, 0.039],
  [0.667, 1.295, 0.644, 0.039],
  [0.84, 1.266, 0.643, 0.037],
  [1.007, 1.201, 0.652, 0.033],
  [1.202, 1.092, 0.673, 0.028],
  [1.421, 0.967, 0.719, 0.022],
  [1.527, 0.902, 0.744, 0.018],
]
const rail = (x: number, s: number) => V(x, spline(ROOF, x), s * spline(ROOF, x, 2))
function roof(x: number, u: number) {
  const p = rail(x, u)
  p.x +=
    (-0.085 * smooth(0.164, -0.066, x) +
      0.067 * smooth(0.438, 0.84, x) -
      0.009 * smooth(1.23, 1.527, x)) *
    (1 - u * u)
  p.y += spline(ROOF, x, 3) * (1 - 0.63 * u * u - 0.37 * u ** 6)
  return p
}
export function windshield(u: number, t: number) {
  const b = V(-0.721 - 0.075 * (1 - u * u), 0.866 + 0.026 * (1 - u * u), u * 0.772)
  const arc = Math.sin(PI * t)
  return b.lerp(roof(-0.066, u), t).add(V(-0.022 * arc, 0.012 * arc, 0.009 * arc * u))
}
function sideGlass(u: number, t: number, s: number) {
  const b = doorSurface(u, 1, s)
  const arc = Math.sin(PI * t),
    ramp = (1 - u) ** 2
  return b
    .lerp(rail(mix(-0.066, 0.514, u), s), t)
    .add(V(-0.022 * arc * ramp, 0.012 * arc * ramp, s * arc * (0.017 - 0.008 * ramp)))
}
function pillar(x: number, t: number, s: number) {
  const b = crown(mix(0.57, 1.527, (x - 0.514) / (1.527 - 0.514)), s)
  return b
    .lerp(rail(x, s), t)
    .add(V(0, 0, s * 0.017 * Math.sin(PI * t) * (1 - smooth(1.285, 1.527, x))))
}
function rear(u: number, t: number) {
  return roof(mix(0.84, 1.527, t), u)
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
  glass.opacity = 0.61
  glass.name = 'Windscreen'
  glass.color.setHex(0x111b25)
  patch(body, 'Roof', paint, 66, 66, (u, v) => roof(mix(-0.066, 0.84, v), 2 * u - 1))
  const screen = (u: number, t: number) => windshield(mix(-0.954, 0.954, u), mix(0.03, 0.946, t))
  windowTrim(body, f, 'Windscreen', screen, glass, 0.014)
  const hatch = (u: number, v: number) => rear(mix(-0.943, 0.943, u), mix(0.056, 0.952, v))
  windowTrim(body, f, 'Rear window', hatch, glass, 0.014)
  for (const [a, b] of [
    [0, 0.03],
    [0.946, 1],
  ])
    patch(body, 'Front frame', paint, 56, 6, (u, v) => windshield(2 * u - 1, mix(a, b, v)))
  for (const [a, b] of [
    [0, 0.056],
    [0.952, 1],
  ])
    patch(body, 'Rear window frame', paint, 56, 7, (u, v) => rear(2 * u - 1, mix(a, b, v)))
  const filament = mat(0x50352a, 0.28, 0.48)
  filament.name = 'Defrost filaments'
  for (let i = 1; i < 15; i++)
    sweep(body, 'Rear defroster', filament, 0.00082, (t) =>
      hatch(0.02 + 0.96 * t, i / 15).add(V(0.001, 0.001, 0)),
    )
  const mirror = new T.Group()
  body.add(mirror)
  mirror.position.set(-0.237, 1.156, 0)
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
    V(-0.265, 1.192, 0),
    V(-0.244, 1.161, 0),
  ])
  for (const s of [-1, 1]) {
    const leading = (t: number) => windshield(s, t)
    patch(body, 'A pillar outer', paint, 7, 34, (u, v) => leading(v).lerp(sideGlass(0, v, s), u))
    patch(body, 'A pillar', paint, 8, 42, (u, t) => windshield(s * mix(0.954, 1, u), t))
    sweep(body, 'Front roof post', paint, 0.018, leading)
    sweep(body, 'Front door seal', seal, 0.011, (t) => leading(t).add(V(0.009, -0.007, -0.014 * s)))
    sweep(body, 'Drip channel', paint, 0.0098, (t) => rail(mix(-0.066, 0.973, t), s), 86)
    sweep(
      body,
      'Gutter seal',
      dark,
      0.005,
      (t) => rail(mix(-0.066, 0.947, t), s).add(V(0, -0.004, s * 0.011)),
      84,
    )
    patch(body, 'C pillar', paint, 22, 56, (u, v) => rear(s * mix(0.943, 1, u), v))
    // Profile the curved quarter light and close the rest of the sail around it.
    const start = (t: number) => 0.628 - 0.055 * t
    const end = (t: number) =>
      spline(
        [
          [0, 1.016],
          [0.038, 1.081],
          [0.107, 1.133],
          [0.208, 1.164],
          [0.39, 1.153],
          [0.53, 1.114],
          [0.72, 1.022],
          [0.91, 0.871],
          [0.972, 0.758],
          [1, 0.656],
        ],
        t,
      )
    const lo = 0.036,
      hi = 0.982
    const panel = (u: number, t: number) => pillar(mix(start(t), end(t), u), t, s)
    const cut = (u: number, v: number) => panel(u, mix(lo, hi, v))
    patch(body, 'B pillar', dark, 9, 24, (u, t) => pillar(mix(0.514, start(t), u), t, s))
    patch(body, 'Pillar', paint, 32, 43, (u, t) => pillar(mix(end(t), 1.527, u), t, s))
    for (const [a, b] of [
      [0, lo],
      [hi, 1],
    ])
      patch(body, 'Quarter surround', paint, 36, 7, (u, v) => panel(u, mix(a, b, v)))
    windowTrim(body, f, 'Quarter glass', cut, glass, 0.012)
    sweep(body, 'Quarter light finisher', dark, 0.007, (t) => cut(1, t).add(V(0, 0, s * 0.008)))
    patch(body, 'Shoulder lining', dark, 32, 7, (u, t) => {
      const p = crown(mix(0.57, 1.527, u), s)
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
    V(mix(1.061, 1.565, v), 0.846 + 0.047 * v, (2 * u - 1) * 0.661),
  )
  patch(body, 'Rear firewall', dark, 45, 6, (u, v) => {
    const p = rear(2 * u - 1, 1)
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
  const inserts: T.Group[] = []
  let race = false,
    down = false
  const update = () => inserts.forEach((g) => (g.visible = race && !down))
  const alms = new T.Group()
  for (const g of [alms]) {
    g.userData.dynamic = true
    body.add(g)
  }

  alms.name = 'Team lettering'
  const banner = mat(0xffffff, 0.012, 0.398)
  banner.name = 'BMW Motorsport windscreen strip'
  banner.map = tex(1536, 120, (c) => {
    c.fillStyle = '#fdfdfc'
    c.fillRect(0, 0, 1536, 120)
    c.fillStyle = '#18264c'
    c.font = 'bold 108px Arial'
    c.textAlign = 'center'
    c.fillText('BMW Motorsport', 768, 99)
  })
  patch(alms, 'Windscreen strip', banner, 54, 8, (u, v) =>
    windshield(1.902 * u - 0.951, 0.779 + 0.166 * v).add(V(-0.003, 0.003, 0)),
  )
  const aerial = mat(0x2b2e32, 0.656, 0.235)
  const antenna = roof(0.695, 0)
  oval(alms, 'Antenna base', aerial, antenna, 0.021, 0.018, 0.016)
  trace(alms, 'Telemetry', aerial, 0.0022, [antenna, antenna.clone().add(V(0.074, 0.196, 0))])
  const setCanopyStyle = (style: Style) => {
    alms.visible = style === 'motorsport'
    race = style !== 'plain'
    update()
  }
  const windows: T.Group[] = []
  const hinges: T.Group[] = []
  for (const s of [1, -1]) {
    const door = new T.Group()
    door.name = s > 0 ? 'Left door' : 'Right door'
    buildDoor(door, f, s)
    const glass = f.glass.clone()
    glass.name = 'Door window'
    glass.opacity = 0.559
    const pane = (u: number, t: number) => sideGlass(u, t, s)
    const vents = new T.Group()
    vents.userData.dynamic = true
    vents.name = 'Ventilation'
    door.add(vents)
    inserts.push(vents)
    for (let i = 0; i < 6; i++) {
      const p = pane(0.067 + 0.014 * i, 0.291 + 0.113 * i)
      oval(vents, 'Lexan vent', f.seal, p, 0.013, 0.012, 0.004, 16)
    }
    for (const j of [0, 1]) {
      sweep(vents, 'Sliding hatch', f.dark, 0.0022, (t) =>
        pane(0.409 + 0.267 * t, 0.311 + 0.278 * j),
      )
      sweep(vents, 'Sliding hatch', f.dark, 0.0022, (t) =>
        pane(0.409 + 0.267 * j, 0.311 + 0.278 * t),
      )
    }
    const slide = new T.Group()
    slide.name = s > 0 ? 'Glass_L' : 'Glass_R'
    slide.userData.dynamic = true
    door.add(slide)
    windows.push(slide)
    patch(slide, 'Door glass', glass, 48, 30, pane)
    sweep(slide, 'Glass edge', f.dark, 0.004, (t) => pane(t, 1))

    patch(body, 'Window finisher', f.seal, 6, 24, (u, t) =>
      pane(1 - (0.036 + 0.015 * t) * u, t).add(V(0, 0, s * 0.003)),
    )
    patch(door, 'Mirror mount', f.seal, 12, 12, (u, t) =>
      pane(0.127 * u * (1 - t), t * 0.258).add(V(0, 0, s * 0.003)),
    )
    sweep(body, 'Upper seal', f.seal, 0.012, (t) => pane(t, 1))
    sweep(door, 'Outer sill seal', f.dark, 0.01, (t) => pane(t, 0).add(V(0, -0.006, s * 0.009)), 42)

    const pivot = new T.Group()
    pivot.name = s === 1 ? 'Door_L' : 'Door_R'
    pivot.position.set(-0.698, 0.706, s * 0.84)
    door.position.copy(pivot.position).negate()
    pivot.add(door)
    car.add(pivot)
    hinges.push(pivot)
  }
  const openDoors = (t: number) =>
    hinges.forEach((g, i) => {
      g.rotation.y = (i === 0 ? -1 : 1) * 1.105 * t
    })

  const setWindows = (t: number) => {
    down = t > 0.5
    update()
    windows.forEach((glass, i) => {
      glass.position.set(0, -0.432 * t, (i === 0 ? -1 : 1) * 0.058 * t)
      glass.visible = t < 0.995
    })
  }
  return { openDoors, setWindows, setCanopyStyle }
}
