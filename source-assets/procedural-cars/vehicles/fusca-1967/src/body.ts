import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { add, mat, sweep, trace, oval, patch, PI, mix, V, type Finish } from './geometry'
import { flank, shoulder } from './profile'

export const FRONT = -0.68,
  REAR = 1.391,
  STEP = 0.267
export function box(
  g: T.Object3D,
  name: string,
  m: T.Material,
  x: number,
  y: number,
  z: number,
  l: number,
  h: number,
  w: number,
  r = 0.004,
) {
  return add(g, name, new RoundedBoxGeometry(l, h, w, 2, r), m, x, y, z)
}
export const leftEdge = (v: number) => -0.591 - 0.01 * v + 0.003 * Math.sin(PI * v)
export const rightEdge = (v: number) => 0.348 + 0.009 * v
const skin = (x: number, y: number, s: number, d = 0) => V(x, y, s * (flank(x, y) + d))
type Surface = (u: number, v: number) => T.Vector3
const doorXY = (u: number, v: number, s: number) => {
  const x = mix(leftEdge(v), rightEdge(v), u)
  return skin(x, mix(STEP, shoulder(x), v), s)
}
function panel(g: T.Group, s: number, f: Finish, name: string, n: number, shape: Surface) {
  const mesh = patch(g, name, f.paint, n, 68, shape, s < 0)
  const { position, normal } = mesh.geometry.attributes,
    d = 0.00031
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      y = position.getY(i)
    const dx = (flank(x + d, y) - flank(x - d, y)) / (2 * d),
      dy = (flank(x, y + d) - flank(x, y - d)) / (2 * d)
    const b = V(-dx, -dy, s).normalize()
    normal.setXYZ(i, b.x, b.y, b.z)
  }
}
function belt(g: T.Group, f: Finish, s: number, start: number, stop: number) {
  const edge = (u: number, v: number) => {
    const x = mix(start, stop, u)
    return skin(x, 0.831 - 0.001 * x + 0.012 * v, s, 0.002 + 0.005 * Math.sin(Math.PI * v))
  }
  patch(g, 'Belt moulding', f.chrome, 72, 8, edge, s < 0)
  sweep(g, 'Trim shadow', f.seal, 0.001, (u) => edge(u, 0))
}
function deck(g: T.Group, f: Finish, s: number) {
  const rubber = mat(0x121518, 0.025, 0.72)
  box(g, 'Running board', rubber, 0.002, 0.221, 0.691 * s, 1.445, 0.051, 0.172, 0.011)
  for (let r = 0; r < 10; r++)
    box(g, 'Ribbed rubber', rubber, 0, 0.248, s * (0.652 + r * 0.012), 1.415, 0.006, 0.005, 0.002)
  box(g, 'Polished step trim', f.chrome, 0.002, 0.225, 0.777 * s, 1.432, 0.019, 0.007, 0.003)
  box(g, 'Rocker panel', f.paint, 0, 0.232, 0.608 * s, 1.398, 0.073, 0.076, 0.011)
  for (const x of [-0.511, 0.01, 0.489])
    box(g, 'Step bracket', f.seal, x, 0.191, 0.598 * s, 0.05, 0.023, 0.257, 0.004)
}
export function createBody(g: T.Group, f: Finish) {
  const carpet = mat(0x28282a, 0.01, 0.92)
  box(g, 'Chassis', f.dark, 0, 0.163, 0, 2.69, 0.045, 0.91, 0.011)
  box(g, 'Cabin floor', carpet, 0.104, 0.192, 0, 1.68, 0.051, 1.248, 0.016)
  box(g, 'Under-seat pan', f.dark, 1.047, 0.327, 0, 0.63, 0.309, 1.045, 0.016)
  box(g, 'Luggage shelf', f.dark, 1.126, 0.773, 0, 0.226, 0.06, 1.057, 0.025)
  box(g, 'Rear firewall', f.dark, 1.339, 0.594, 0, 0.065, 0.387, 1.09)
  box(g, 'Front firewall', f.dark, -0.687, 0.546, 0, 0.044, 0.691, 1.155, 0.012)
  for (const s of [1, -1]) {
    deck(g, f, s)
    panel(g, s, f, 'A post', 18, (u, v) => {
      const x = mix(FRONT, leftEdge(v), u)
      return skin(x, mix(STEP, shoulder(x), v), s)
    })
    panel(g, s, f, 'Rear quarter', 89, (u, v) => {
      const x = mix(rightEdge(v), REAR, u)
      const y = 0.315 + Math.sqrt(Math.max(0, 0.379 ** 2 - (x - 1.163) ** 2))
      return skin(x, mix(x < 0.784 ? STEP : y, shoulder(x), v), s)
    })
    for (const j of [0, 1]) {
      const seam = (u: number) => doorXY(j, u, s),
        sign = j ? 1 : -1
      patch(g, 'Jamb', f.paint, 48, 6, (u, v) =>
        seam(u).add(V(sign * 0.016 * v, -(u ** 4) * 0.027 * v, -0.089 * s * v)),
      )
      sweep(g, 'Door stop', f.seal, 0.009, (t) =>
        seam(t).add(V(0.021 * sign, -0.024 * t, -0.062 * s)),
      )
    }
    for (const y of [0.411, 0.822]) {
      box(g, 'Hinge bracket', f.paint, -0.615, y, 0.631 * s, 0.041, 0.026, 0.041)
      add(
        g,
        'Door hinge',
        new T.CylinderGeometry(0.009, 0.009, 0.047, 16),
        f.chrome,
        -0.6,
        y,
        0.655 * s,
      )
    }
    patch(g, 'Door threshold', f.paint, 48, 6, (u, v) =>
      doorXY(u, 0, s).lerp(V(mix(-0.624, 0.357, u), 0.216, s * 0.568), v),
    )
    box(g, 'Step plate', f.chrome, -0.125, 0.249, 0.622 * s, 0.766, 0.01, 0.022)
    patch(g, 'Rear interior', carpet, 48, 21, (u, v) => {
      const x = mix(0.361, 1.391, u),
        h = mix(x < 0.802 ? 0.255 : 0.689, shoulder(x) - 0.023, v)
      return V(x, h, s * (flank(x, h) - 0.055))
    })
    box(g, 'Side bolster', carpet, 0.591, 0.503, 0.583 * s, 0.416, 0.494, 0.075, 0.011)
    patch(g, 'Rear parcel trim', f.dark, 57, 5, (u, v) => {
      const x = mix(0.361, REAR, u),
        y = shoulder(x)
      return skin(x, y, s).add(V(0, -v * 0.027, -v * 0.069 * s))
    })
    belt(g, f, s, -0.677, -0.607)
    belt(g, f, s, 0.36, 1.205)
  }
}
function mirror(g: T.Group, f: Finish, s: number) {
  const stem = [
    V(-0.585, 0.874, s * 0.664),
    V(-0.584, 0.9, 0.705 * s),
    V(-0.578, 0.988, 0.787 * s),
    V(-0.57, 1.012, 0.809 * s),
  ]
  trace(g, 'Mirror stalk', f.chrome, 0.0065, stem, 10)
  oval(g, 'Mirror base', f.chrome, stem[0], 0.021, 0.029, 0.014, 20)
  const cap = new T.Group()
  cap.position.copy(stem[3])
  cap.rotation.y = -0.257 * s
  g.add(cap)
  oval(cap, 'Mirror shell', f.chrome, V(0, 0, 0), 0.016, 0.062, 0.062, 32)
  const silver = mat(0xacc1cc, 0.876, 0.137)
  add(
    cap,
    'Mirror glass',
    new T.CylinderGeometry(0.059, 0.059, 0.003, 48),
    silver,
    0.018,
  ).rotation.z = PI / 2
  add(cap, 'Mirror bezel', new T.TorusGeometry(0.061, 0.0026, 8, 42), f.chrome, 0.02).rotation.y =
    PI / 2
}
function furniture(g: T.Group, f: Finish, s: number, interior: T.Material) {
  const y = 0.761
  const edge = (x: number) => skin(x, y, s, 0.014)
  for (const x of [0.114, 0.277]) {
    const p = edge(x)
    oval(g, 'Handle gasket', f.seal, p.clone().add(V(0, 0, -s * 0.014)), 0.032, 0.02, 0.007, 28)
    oval(g, 'Handle mount', f.chrome, p, 0.024, 0.017, 0.02, 24)
  }
  sweep(g, 'Chrome pull', f.chrome, 0.011, (t) =>
    edge(0.108 + t * 0.181).add(
      V(0, 0.002 * Math.sin(PI * t), s * (0.008 + 0.012 * Math.sin(PI * t))),
    ),
  )
  oval(g, 'Push button', f.chrome, edge(0.281).add(V(0, 0, 0.022 * s)), 0.013, 0.013, 0.008, 24)
  box(g, 'Lock slot', f.seal, 0.282, y, edge(0.281).z + 0.03 * s, 0.0018, 0.012, 0.0016)
  box(g, 'Card binding', f.seal, -0.12, 0.588, 0.618 * s, 0.889, 0.577, 0.034, 0.016)
  box(g, 'Door card', interior, -0.12, 0.588, 0.601 * s, 0.881, 0.569, 0.02, 0.01)
  for (let i = 0; i < 7; i++) {
    box(g, 'Stitching', interior, -0.121, 0.336 + 0.024 * i, 0.589 * s, 0.806, 0.0035, 0.005, 0.002)
  }
  box(g, 'Arm rest', interior, -0.035, 0.595, 0.555 * s, 0.319, 0.051, 0.082, 0.019)
  box(g, 'Pull strap', interior, -0.078, 0.659, 0.551 * s, 0.043, 0.154, 0.048, 0.019).rotation.z =
    0.27
  box(g, 'Latch trim', f.chrome, -0.243, 0.733, 0.584 * s, 0.128, 0.051, 0.019, 0.009)
  box(g, 'Release recess', f.seal, -0.243, 0.733, 0.572 * s, 0.111, 0.033, 0.009, 0.004)
  box(g, 'Release handle', f.chrome, -0.23, 0.735, 0.558 * s, 0.089, 0.01, 0.024, 0.004)
  const handle = V(-0.386, 0.621, 0.572 * s)
  oval(g, 'Winder mount', f.chrome, handle, 0.027, 0.026, 0.022, 16)
  trace(g, 'Window crank', f.chrome, 0.008, [
    handle,
    V(-0.415, 0.596, 0.55 * s),
    V(-0.45, 0.546, 0.548 * s),
  ])
  oval(g, 'Winder knob', f.dark, V(-0.45, 0.546, 0.535 * s), 0.016, 0.016, 0.023, 16)
}
export function buildDoor(g: T.Group, f: Finish, s: number, interior: T.Material) {
  const face = (u: number, v: number) => doorXY(u, v, s)
  panel(g, s, f, 'Door skin', 84, face)
  for (const i of [0, 1]) {
    sweep(g, 'Door edge', f.seal, 0.00265, (v) => face(i, v))
    patch(g, 'Door fold', f.paint, 53, 4, (u, v) =>
      face(i, u).add(V((i ? -1 : 1) * 0.018 * v, 0, -s * 0.06 * v)),
    )
    patch(g, 'Window sill', f.paint, 62, 5, (u, v) =>
      face(u, i).lerp(V(mix(-0.569, 0.329, u), i ? 0.868 : 0.304, 0.606 * s), v),
    )
  }
  sweep(g, 'Door reveal', f.seal, 0.0025, (t) => face(t, 0))
  belt(g, f, s, -0.595, 0.353)
  if (s > 0) mirror(g, f, s)
  furniture(g, f, s, interior)
}
