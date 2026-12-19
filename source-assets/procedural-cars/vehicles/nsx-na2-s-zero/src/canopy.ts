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
import { crown, buildDoor, doorSurface, topY, topZ } from './body'
import { addHandle } from './trim'

const ROOF = [
  [-0.046, 1.11, 0.58, 0.038],
  [0.039, 1.125, 0.579, 0.034],
  [0.149, 1.134, 0.578, 0.033],
  [0.27, 1.135, 0.576, 0.035],
  [0.365, 1.13, 0.574, 0.0355],
  [0.45, 1.121, 0.571, 0.034],
]
const END = 1.505
export function roof(x: number, u: number) {
  const arc = 1 - u * u
  const bias = -0.165 + 0.193 * smooth(-0.046, 0.45, x)
  return V(
    x + arc * bias,
    spline(ROOF, x) + spline(ROOF, x, 3) * (1 - 0.56 * u * u - 0.44 * u ** 8),
    spline(ROOF, x, 2) * u,
  )
}
export function windshield(u: number, t: number) {
  const foot = V(-1.052 + 0.31 * u * u, 0.749 - 0.018 * u * u, u * 0.758)
  const k = Math.sin(t * PI)
  return foot.lerp(roof(-0.046, u), t).add(V(-0.019 * k, 0.032 * k, 0.016 * k * u))
}
function bPost(t: number, s: number) {
  return doorSurface(1, 1, s)
    .lerp(roof(0.359, s), t)
    .add(V(0.016 * Math.sin(t * PI), 0, s * 0.023 * Math.sin(t * PI)))
}
function sideGlass(u: number, t: number, s: number) {
  const low = doorSurface(u, 1, s).sub(windshield(s, 0).lerp(bPost(0, s), u))
  const rail = roof(mix(-0.046, 0.359, u), s).sub(roof(-0.046, s).lerp(roof(0.359, s), u))
  return windshield(s, t)
    .lerp(bPost(t, s), u)
    .addScaledVector(low, 1 - t)
    .addScaledVector(rail, t)
}
function cPost(t: number, s: number) {
  return crown(0.741, s)
    .lerp(roof(0.45, s), t)
    .add(V(-0.012 * Math.sin(t * PI), 0, s * 0.021 * Math.sin(t * PI)))
}
const endLine = (u: number) => V(END, topY(END) + 0.018 * (1 - u * u), u * topZ(END))
function hatch(u: number, t: number) {
  const s = Math.sign(u) || 1
  const side = t < 0.355 ? cPost(1 - t / 0.355, s) : crown(mix(0.741, END, (t - 0.355) / 0.645), s)
  const rail = roof(0.45, s).lerp(endLine(s), t)
  const p = roof(0.45, u).lerp(endLine(u), t)
  p.y += 0.02 * Math.sin(PI * t) * (1 - u ** 8)
  p.z += 0.029 * u * Math.sin(PI * t) * (1 - u ** 8)
  return p.addScaledVector(side.sub(rail), Math.abs(u) ** 6)
}
type Surface = (u: number, t: number) => T.Vector3
function pane(root: T.Group, f: Finish, name: string, surf: Surface, material = f.glass, r = 0.011) {
  patch(root, name, material, 68, 42, surf)
  for (const j of [0, 1]) {
    for (const line of [(t: number) => surf(j, t), (t: number) => surf(t, j)]) {
      sweep(root, 'Window seal', f.seal, r, line, 84)
      sweep(root, 'Window finisher', f.dark, 0.0035, (t) => line(t).add(V(0, r * 0.79, 0)))
    }
  }
}
type Merge = (group: T.Group) => void
function installHatch(body: T.Group, car: T.Group, f: Finish, merge: Merge) {
  const root = new T.Group()
  root.name = 'Glass lid'
  const { dark, seal } = f
  const engineGlass = f.glass.clone()
  engineGlass.name = 'Engine glass'
  engineGlass.opacity = 0.568
  engineGlass.color.setHex(0x07141b)
  engineGlass.roughness = 0.14
  const window = (u: number, t: number) => hatch(mix(-0.93, 0.93, u), mix(0.054, 0.926, t))
  pane(root, f, 'Rear window', window, engineGlass, 0.009)
  for (const [a, b] of [
    [0, 0.054],
    [0.926, 1],
  ])
    patch(root, 'Rear window frit', dark, 86, 6, (u, v) => hatch(2 * u - 1, mix(a, b, v)))
  const filaments = mat(0x352720, 0.24, 0.48)
  filaments.name = 'Rear defrost'
  for (let j = 1; j < 14; j++) {
    sweep(
      root,
      'Heater wires',
      filaments,
      0.00061,
      (t) => window(0.023 + 0.954 * t, j / 14).add(V(0.001, 0.001, 0)),
      65,
    )
  }
  const pivot = new T.Group()
  pivot.name = 'EngineHatch'
  pivot.position.set(0.45, 1.134, 0)
  const props: ((angle: number) => void)[] = []
  for (const s of [-1, 1]) {
    patch(root, 'Glass surround', dark, 10, 76, (u, v) => hatch(s * mix(0.93, 1, u), v))
    sweep(root, 'Hatch frame', seal, 0.009, (t) => hatch(s, t), 84)
    sweep(root, 'Inner trim', dark, 0.013, (t) => hatch(0.963 * s, t).add(V(-0.002, -0.012, 0)), 84)
    patch(body, 'Hatch gutter', dark, 71, 6, (u, v) => {
      const p = crown(mix(0.534, END, u), s)
      return p.lerp(V(p.x, 0.815, 0.575 * s), v).add(V(0, -0.018 * Math.sin(PI * v), 0))
    })
    sweep(body, 'Drip channel', seal, 0.0085, (t) =>
      crown(mix(0.741, END, t), s).add(V(0, -0.002, -0.012 * s)),
    )
    const fixed = V(0.567, 0.821, 0.609 * s)
    const moving = hatch(s * 0.947, 0.683).add(V(-0.003, -0.016, 0))
    oval(root, 'Rod eye', dark, moving, 0.021, 0.019, 0.018, 16)
    oval(body, 'Ball mount', dark, fixed, 0.019, 0.019, 0.018, 16)
    const prop = new T.Group()
    prop.name = s > 0 ? 'Stay_L' : 'Stay_R'
    prop.position.copy(fixed)
    car.add(prop)
    const tube = 0.411
    add(prop, 'Lift cylinder', new T.CylinderGeometry(0.011, 0.011, tube, 14), seal, 0, tube / 2)
    add(prop, 'Piston guide', new T.CylinderGeometry(0.012, 0.012, 0.022, 14), dark, 0, tube)
    const rod = add(prop, 'Piston', new T.CylinderGeometry(0.0061, 0.0061, 1, 12), f.chrome)
    rod.name = s > 0 ? 'Ram_L' : 'Ram_R'
    props.push((angle) => {
      const p = moving
        .clone()
        .sub(pivot.position)
        .applyAxisAngle(V(0, 0, 1), angle)
        .add(pivot.position)
      const length = p.distanceTo(fixed)
      prop.quaternion.setFromUnitVectors(V(0, 1, 0), p.sub(fixed).normalize())
      rod.scale.y = length - tube
      rod.position.y = (length + tube) * 0.5
    })
  }
  patch(body, 'Trunk seal', seal, 60, 4, (u, v) =>
    endLine(2 * u - 1).lerp(V(1.47, 0.799, (u * 2 - 1) * 0.63), v),
  )
  sweep(root, 'Lower glass seal', seal, 0.009, (t) => endLine(t * 2 - 1))
  sweep(root, 'Roof seal', seal, 0.008, (t) => roof(0.45, t * 2 - 1))
  merge(root)
  root.position.copy(pivot.position).negate()
  pivot.add(root)
  car.add(pivot)
  const open = (amount: number) => {
    pivot.rotation.z = 1.145 * amount
    props.forEach((update) => update(pivot.rotation.z))
  }
  open(0)
  return open
}
function buildRoof(body: T.Group, f: Finish) {
  const { dark, seal, glass } = f
  glass.side = T.DoubleSide
  glass.forceSinglePass = true
  glass.opacity = 0.635
  glass.color.setHex(0x091a1c)
  const black = f.paint.clone()
  black.name = 'Gloss black frame'
  black.color.setHex(0x0b0c11)
  black.metalness = 0.42
  black.roughness = 0.241
  black.clearcoat = 0.28
  black.envMapIntensity = 0.48
  patch(body, 'Cockpit roof', f.paint, 65, 44, (u, v) => roof(mix(-0.046, 0.45, v), 2 * u - 1))
  const screen = (u: number, v: number) => windshield(mix(-0.948, 0.948, u), mix(0.04, 0.955, v))
  pane(body, f, 'Wraparound windscreen', screen, glass, 0.014)
  for (const [a, b] of [
    [0, 0.04],
    [0.955, 1],
  ])
    patch(body, 'Screen surround', black, 68, 6, (u, v) => windshield(2 * u - 1, mix(a, b, v)))
  const divider = glass.clone()
  divider.opacity = 0.56
  divider.name = 'Cabin divider'
  const bulkhead = (u: number, t: number) =>
    V(0.473, 0.818, (u * 2 - 1) * 0.637).lerp(roof(0.449, u * 2 - 1), t)
  pane(body, f, 'Glass bulkhead', bulkhead, divider, 0.014)
  for (const s of [1, -1]) {
    patch(body, 'A-pillar', black, 9, 49, (u, v) => windshield(s * mix(0.948, 1, u), v))
    sweep(body, 'A-pillar rail', black, 0.013, (t) => windshield(s, t))
    sweep(body, 'A-pillar seal', seal, 0.009, (t) =>
      windshield(s, t).add(V(0.008, -0.008, -s * 0.012)),
    )
    sweep(body, 'Gutter', f.paint, 0.011, (t) => roof(mix(-0.046, 0.45, t), s))
    patch(
      body,
      'B-pillar',
      f.paint,
      31,
      33,
      (u, v) => {
        const p = bPost(v, s).lerp(cPost(v, s), u)
        const low = crown(mix(0.534, 0.741, u), s).sub(bPost(0, s).lerp(cPost(0, s), u))
        const rail = roof(mix(0.359, 0.45, u), s).sub(roof(0.359, s).lerp(roof(0.45, s), u))
        return p.addScaledVector(low, 1 - v).addScaledVector(rail, v)
      },
      s < 0,
    )
    patch(body, 'B-pillar trim', dark, 35, 8, (u, v) =>
      bPost(u, s).lerp(bulkhead(s > 0 ? 1 : 0, u), v),
    )
    patch(body, 'Coaming', dark, 38, 7, (u, v) => cPost(u, s).lerp(bulkhead(s > 0 ? 1 : 0, u), v))
    sweep(body, 'Rear header seal', seal, 0.009, (t) => cPost(t, s))
    const start = s === 1 ? 0.047 : 0.538
    const blade = (t: number) =>
      screen(start + 0.404 * t, 0.021 + 0.042 * Math.sin(PI * t)).add(V(-0.008, 0.009, 0))
    const mount = screen(start + 0.037, 0).add(V(-0.026, -0.006, 0))
    sweep(body, 'Blade', seal, 0.0075, blade)
    trace(body, 'Wiper arm', dark, 0.0064, [
      mount,
      mount.clone().add(V(-0.004, 0.021, 0.019)),
      blade(0.518).add(V(-0.005, 0.007, 0)),
    ])
    oval(body, 'Pivot', dark, mount, 0.017, 0.01, 0.016, 16)
  }
  const mirror = new T.Group()
  body.add(mirror)
  mirror.position.set(-0.273, 1.025, 0)
  mirror.rotation.y = 0.131
  add(mirror, 'Mirror housing', new RoundedBoxGeometry(0.035, 0.066, 0.222, 3, 0.012), dark)
  add(
    mirror,
    'Rear view mirror',
    new RoundedBoxGeometry(0.003, 0.054, 0.208, 2, 0.001),
    f.chrome,
    0.018,
  )
  trace(body, 'Stem', seal, 0.009, [windshield(0, 0.873), V(-0.288, 1.062, 0), V(-0.287, 1.024, 0)])
  patch(body, 'Dashboard firewall', dark, 44, 5, (u, v) => {
    const p = windshield(2 * u - 1, 0)
    return p.lerp(V(-0.894, 0.221, p.z * 0.872), v)
  })
  return black
}
export function createCanopy(body: T.Group, car: T.Group, f: Finish, merge: Merge) {
  const black = buildRoof(body, f)
  const openHatch = installHatch(body, car, f, merge)
  const hinges: T.Group[] = []
  const panels: Array<(t: number) => void> = []
  for (const s of [1, -1]) {
    const door = new T.Group()
    door.name = 'Door panel'
    buildDoor(door, f, s)
    const glass = f.glass.clone()
    glass.name = 'Door window'
    glass.opacity = 0.552
    const frame = (u: number, t: number) => sideGlass(u, t, s)
    const edge = (u: number, t: number) => {
      const a = 0.025 + 0.043 * smooth(0.83, 1, t) ** 2
      const b = 0.956 - 0.034 * smooth(0.85, 1, t) ** 2 - 0.084 * (1 - smooth(0.065, 0.303, t))
      return frame(mix(a, b, u), mix(0.047, 0.94, t))
    }
    // Resample only the part of the curved side glass above the door.
    const columns = 40,
      rows = 15
    const panel = patch(door, 'Side glass', glass, columns, rows, edge, s < 0)
    panel.name = s > 0 ? 'Window_L' : 'Window_R'
    const attr = panel.geometry.getAttribute('position')
    const upper = attr.array.slice()
    const lower = (v: number) => v * (columns + 1)
    panels.push((amount) => {
      panel.visible = amount < 0.9999
      if (!panel.visible) return
      for (let v = 0; v <= rows; v++) {
        const h = (1 - amount) * v
        const bottom = lower(Math.floor(h))
        const top = lower(Math.ceil(h))
        for (let i = 0; i <= columns; i++) {
          const start = (bottom + i) * 3,
            end = (top + i) * 3
          for (let j = 0; j < 3; j++)
            attr.array[(lower(v) + i) * 3 + j] = mix(upper[start + j], upper[end + j], h % 1)
        }
      }
      attr.needsUpdate = true
      panel.geometry.computeVertexNormals()
      panel.geometry.computeBoundingSphere()
    })
    for (const k of [0, 1]) {
      sweep(door, 'Rubber guide', f.seal, 0.008, (t) => edge(k, t), 36)
      sweep(door, 'Rubber seal', f.seal, 0.008, (t) => edge(t, k), 48)
    }
    for (const i of [0, 1]) {
      patch(door, 'Door frame', black, 10, 45, (u, v) => edge(i, v).lerp(frame(i, v), u))
      patch(door, 'Door frame', black, 41, 9, (u, v) => edge(u, i).lerp(frame(u, i), v))
      sweep(door, 'Door edge', f.seal, 0.0034, (t) => frame(i, t).add(V(0, 0, s * 0.004)))
    }
    sweep(door, 'Gutter seal', f.dark, 0.007, (t) => frame(t, 1).add(V(0, -0.003, s * 0.01)))
    sweep(door, 'Window sill', f.dark, 0.009, (t) => frame(t, 0).add(V(0, 0.004, s * 0.006)), 56)
    sweep(door, 'Quarter bar', black, 0.009, (t) => edge(0.107 * (1 - t), 0.203 * t))
    addHandle(door, f, s, frame(0.968, 0.125).add(V(0, 0, s * 0.005)))
    merge(door)
    const pivot = new T.Group()
    pivot.name = s === 1 ? 'Door_L' : 'Door_R'
    pivot.position.set(-0.809, 0.675, s * 0.812)
    door.position.copy(pivot.position).negate()
    pivot.add(door)
    car.add(pivot)
    hinges.push(pivot)
  }
  const openDoors = (t: number) =>
    hinges.forEach((g, i) => {
      g.rotation.y = (i === 0 ? -1 : 1) * 1.052 * t
    })
  return {
    openDoors,
    openHatch,
    setWindows: (amount: number) => panels.forEach((update) => update(amount)),
  }
}
