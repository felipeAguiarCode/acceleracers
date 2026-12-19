import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { V, add, patch, sweep, trace, oval, smooth, PI, mix, spline, mat, type Finish } from './geometry'
import { crown, buildDoor, doorSurface } from './body'

// x, sill of the roof, half-width, transverse camber
const ROOF = [
  [0.032, 1.196, 0.583, 0.043],
  [0.129, 1.225, 0.586, 0.042],
  [0.225, 1.237, 0.584, 0.042],
  [0.378, 1.244, 0.583, 0.041],
  [0.509, 1.242, 0.584, 0.04],
  [0.571, 1.239, 0.588, 0.038],
  [0.733, 1.22, 0.596, 0.033],
  [0.86, 1.191, 0.612, 0.032],
  [1.01, 1.15, 0.622, 0.032],
  [1.206, 1.08, 0.639, 0.033],
  [1.429, 0.989, 0.64, 0.032],
  [1.603, 0.938, 0.6248, 0.027],
]
const rail = (x: number, s: number) => V(x, spline(ROOF, x), s * spline(ROOF, x, 2))
function roof(x: number, u: number) {
  const p = rail(x, u)
  p.x +=
    (-0.085 * (1 - smooth(0.032, 0.416, x)) +
      0.088 * smooth(0.403, 0.664, x) * (1 - smooth(0.699, 1.603, x))) *
    (1 - u * u)
  p.y += spline(ROOF, x, 3) * (1 - 0.673 * u * u - 0.327 * u ** 8)
  return p
}
export function windshield(u: number, t: number) {
  const p = V(-0.794 + 0.171 * u * u, 0.841 + 0.008 * u * u, u * 0.781)
  const arc = Math.sin(PI * t)
  return p.lerp(roof(0.032, u), t).add(V(-0.019 * arc, 0.022 * arc, 0.017 * arc * u))
}
function sideGlass(u: number, t: number, s: number) {
  const b = doorSurface(u, 1, s)
  const arc = Math.sin(PI * t),
    ramp = (1 - u) ** 2
  return b
    .lerp(rail(mix(0.032, 0.571, u), s), t)
    .add(V(-0.019 * arc * ramp, 0.022 * arc * ramp, s * arc * (0.023 - 0.006 * ramp)))
}
function pillar(x: number, t: number, s: number) {
  const b = crown(mix(0.651, 1.603, (x - 0.571) / 1.032), s)
  return b.lerp(rail(x, s), t).add(V(0, 0, s * 0.019 * Math.sin(PI * t)))
}
function deck(u: number, v: number) {
  const x = mix(1.603, 1.918, v)
  return V(x, 0.928 + 0.037 * (1 - u * u), 0.71 * u)
}
function rear(u: number, t: number) {
  const p = roof(mix(0.571, 1.603, t), u)
  const goal = deck(0.88 * u, 0)
  return p.addScaledVector(goal.sub(roof(1.603, u)), t * t)
}
function buildDeck(body: T.Group, f: Finish) {
  patch(body, 'Trunk lid', f.paint, 66, 36, (u, v) => deck(2 * u - 1, v))
  for (const s of [1, -1]) {
    sweep(body, 'Hatch shut line', f.dark, 0.0021, (t) =>
      deck(s * (0.94 - 0.019 * t + 0.015 * Math.sin(PI * t)), t),
    )
    patch(body, 'Base of sail', f.paint, 13, 10, (u, v) => {
      const p = deck(s * mix(0.88, 1, u), 0)
      return p.lerp(pillar(1.603, 1 - u, s), v)
    })
  }
}
function rearGlass(body: T.Group, f: Finish) {
  // The hatch glass wraps over the shoulder from the roof to the rear deck.
  const contour = (v: number) =>
    spline(
      [
        [0, 0.838],
        [0.036, 0.936],
        [0.117, 0.978],
        [0.612, 0.983],
        [0.862, 0.969],
        [0.963, 0.925],
        [1, 0.821],
      ],
      v,
    )
  const pane = (u: number, v: number) => rear((2 * u - 1) * contour(v), mix(0.145, 0.977, v))
  windowTrim(body, f, 'Rear window', pane, f.glass, 0.015)
  for (const side of [1, -1]) {
    patch(body, 'Fastback frame', f.paint, 18, 68, (u, v) =>
      rear(side * mix(contour(v), 1, u), mix(0.145, 0.977, v)),
    )
    sweep(
      body,
      'Liftback gap',
      f.dark,
      0.0024,
      (v) => rear(side * (0.904 + 0.089 * smooth(0.04, 0.185, v)), mix(0.049, 1, v)),
      65,
    )
  }
  sweep(body, 'Liftback crown', f.dark, 0.0022, (t) => rear(mix(-0.904, 0.904, t), 0.049))
  for (const [a, b] of [
    [0, 0.145],
    [0.977, 1],
  ])
    patch(body, 'Rear header', f.paint, 66, 12, (u, v) => rear(2 * u - 1, mix(a, b, v)))
  const heater = mat(0x583526, 0.19, 0.512)
  heater.name = 'Defrost lines'
  for (let i = 1; i <= 17; i++)
    sweep(body, 'Rear demister', heater, 0.00064, (t) =>
      pane(0.009 + 0.982 * t, i / 18).add(V(0.0004, 0.001, 0)),
    )
  const blade = (t: number) => pane(0.553 + 0.381 * t, 0.912 - 0.025 * t).add(V(0.004, 0.011, 0))
  const joint = deck(0.306, 0.164)
  sweep(body, 'Rear blade', f.dark, 0.009, blade)
  trace(body, 'Wiper', f.seal, 0.0065, [
    joint,
    joint.clone().add(V(-0.029, 0.03, -0.021)),
    blade(0.436).add(V(0.008, 0.009, 0.01)),
    blade(0.521),
  ])
  oval(body, 'Rear wiper base', f.seal, joint, 0.022, 0.022, 0.022)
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
  patch(body, 'Coupe roof', paint, 66, 66, (u, v) => roof(mix(0.032, 0.571, v), 2 * u - 1))
  const screen = (u: number, t: number) => windshield(mix(-0.947, 0.947, u), mix(0.032, 0.95, t))
  windowTrim(body, f, 'Windscreen', screen, glass, 0.017)
  rearGlass(body, f)
  for (const [a, b] of [
    [0, 0.032],
    [0.95, 1],
  ])
    patch(body, 'Screen header', paint, 58, 7, (u, v) => windshield(2 * u - 1, mix(a, b, v)))
  const mirror = new T.Group()
  body.add(mirror)
  mirror.position.set(-0.052, 1.135, 0)
  mirror.rotation.y = -0.143
  add(mirror, 'Rear view mirror', new RoundedBoxGeometry(0.033, 0.064, 0.22, 3, 0.012), dark)
  add(mirror, 'Mirror glass', new RoundedBoxGeometry(0.003, 0.053, 0.206, 2, 0.001), f.chrome, 0.017)
  trace(body, 'Mount', seal, 0.008, [windshield(0, 0.882), V(-0.079, 1.171, 0), V(-0.058, 1.142, 0)])
  for (const s of [-1, 1]) {
    const leading = (t: number) => windshield(s, t)
    patch(body, 'A pillar', paint, 8, 42, (u, t) => windshield(s * mix(0.947, 1, u), t))
    sweep(body, 'Front roof post', paint, 0.018, leading)
    sweep(body, 'Front door seal', seal, 0.011, (t) => leading(t).add(V(0.009, -0.007, -0.014 * s)))
    sweep(body, 'Drip channel', paint, 0.0098, (t) => rail(mix(0.032, 0.796, t), s), 86)
    sweep(
      body,
      'Gutter seal',
      dark,
      0.005,
      (t) => rail(mix(0.032, 0.767, t), s).add(V(0, -0.004, s * 0.011)),
      84,
    )
    // The body-coloured sail crosses the base of the black wraparound hatch.
    const start = (v: number) => 0.604 + 0.008 * v
    const end = (v: number) =>
      spline(
        [
          [0, 0.999],
          [0.057, 0.958],
          [0.146, 0.923],
          [0.52, 0.853],
          [0.881, 0.777],
          [1, 0.734],
        ],
        v,
      )
    patch(body, 'B pillar gasket', seal, 9, 26, (u, v) => pillar(mix(0.571, start(v), u), v, s))
    patch(body, 'Sail panel', paint, 40, 41, (u, v) => pillar(mix(start(v), end(v), u), v, s), s < 0)
    const sidePane = (u: number, v: number) => pillar(mix(end(v), 1.603, u), v, s)
    const rearTint = glass.clone()
    rearTint.opacity = 0.746
    rearTint.name = 'Hatch side glass'
    patch(body, 'Hatch return', rearTint, 42, 32, sidePane, s < 0)
    sweep(body, 'Rear side gasket', f.seal, 0.009, (t) => sidePane(0, t))
    sweep(body, 'Rear side base', f.dark, 0.008, (t) => sidePane(t, 0))
    sweep(body, 'Liftback rail', f.dark, 0.005, (t) => sidePane(t, 1))
    patch(body, 'Shoulder lining', dark, 32, 7, (u, t) => {
      const p = crown(mix(0.651, 1.603, u), s)
      return p.lerp(V(p.x, 0.758, s * 0.555), t)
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

  patch(body, 'Cargo floor', seal, 23, 10, (u, v) =>
    V(mix(1.054, 1.966, v), 0.631 + 0.022 * v, (u * 2 - 1) * 0.66),
  )
  for (const s of [-1, 1])
    patch(body, 'Luggage bay side', dark, 38, 8, (u, v) => {
      const x = mix(1.033, 1.918, u)
      return V(x, mix(0.615, 0.896, v), s * (0.563 + 0.089 * v))
    })
  patch(body, 'Rear cargo wall', dark, 40, 8, (u, v) => {
    const p = deck(u * 2 - 1, 1)
    p.y = mix(0.228, p.y, v)
    return p
  })
  patch(body, 'Front bulkhead', dark, 42, 4, (u, v) => {
    const p = windshield(2 * u - 1, 0)
    return p.lerp(V(-0.598, 0.265, p.z * 0.85), v).add(V(-0.057 * smooth(0, 0.182, v) * (1 - v), 0, 0))
  })
}

export function createCanopy(body: T.Group, car: T.Group, f: Finish, merge: (g: T.Group) => void) {
  buildRoof(body, f)
  buildDeck(body, f)
  const hinges: T.Group[] = []
  const slides: Array<(value: number) => void> = []
  for (const s of [1, -1]) {
    const door = new T.Group()
    door.name = 'Door panel'
    buildDoor(door, f, s)
    const glass = f.glass.clone()
    glass.name = 'Door window'
    glass.opacity = 0.594
    const pane = (u: number, t: number) => sideGlass(u, t, s)
    const runner = new T.Group()
    runner.name = s > 0 ? 'Glass_L' : 'Glass_R'
    const mesh = patch(runner, 'Door glass', glass, 44, 24, pane, s < 0)
    mesh.renderOrder = 2
    const geo = mesh.geometry
    const positions = geo.attributes.position as T.BufferAttribute
    positions.setUsage(T.DynamicDrawUsage)
    // The GTO has frameless doors. The upper seals stay up on the roof,
    // with just the visible section of the curved glass above the sill.
    slides.push((travel: number) => {
      runner.visible = travel < 0.991
      if (!runner.visible) return
      for (let j = 0; j <= 24; j++)
        for (let i = 0; i <= 44; i++) {
          const q = pane(i / 44, (j * (1 - travel)) / 24)
          positions.setXYZ(45 * j + i, q.x, q.y, q.z)
        }
      positions.needsUpdate = true
      geo.computeVertexNormals()
      geo.computeBoundingSphere()
    })
    sweep(body, 'A pillar weatherstrip', f.seal, 0.012, (t) => pane(0, t))
    sweep(body, 'Roof weatherstrip', f.seal, 0.013, (t) => pane(t, 1))
    sweep(body, 'Trailing weatherstrip', f.seal, 0.011, (t) => pane(1, t))

    patch(body, 'Window finisher', f.seal, 6, 24, (u, t) => pane(1 - (0.028 + 0.011 * t) * u, t))
    patch(door, 'Mirror mount', f.seal, 12, 12, (u, t) => pane(0.119 * u * (1 - t), t * 0.258))
    sweep(body, 'Upper seal', f.seal, 0.007, (t) => pane(t, 1))
    sweep(door, 'Outer sill seal', f.dark, 0.01, (t) => pane(t, 0).add(V(0, -0.006, s * 0.009)), 42)
    merge(door)
    const pivot = new T.Group()
    pivot.name = s === 1 ? 'Door_L' : 'Door_R'
    pivot.position.set(-0.692, 0.657, s * 0.847)
    door.position.copy(pivot.position).negate()
    runner.position.copy(door.position)
    pivot.add(door, runner)
    car.add(pivot)
    hinges.push(pivot)
  }
  const openDoors = (t: number) =>
    hinges.forEach((g, i) => {
      g.rotation.y = (i === 0 ? -1 : 1) * 1.131 * t
    })
  const setWindows = (value: number) => slides.forEach((fn) => fn(T.MathUtils.clamp(value, 0, 1)))
  return { openDoors, setWindows }
}
