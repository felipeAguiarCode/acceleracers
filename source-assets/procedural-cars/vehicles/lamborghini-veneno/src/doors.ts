import * as T from 'three'
import { V, mat, mix, patch, sweep, trace, smooth, PI, type Finish } from './geometry'
import { arc, door, glassBase, loft, bead, facet, segment, tricolor, cut } from './surfaces'
import { doorFront } from './shape'

const windowPath = [
  [0, -1.198, 0.76, 0.769],
  [0.142, -0.986, 0.817, 0.744],
  [0.365, -0.631, 0.923, 0.683],
  [0.589, -0.285, 1.006, 0.628],
  [0.74, -0.042, 1.032, 0.605],
  [0.883, 0.229, 1.035, 0.597],
  [1, 0.411, 1.015, 0.603],
]
export const sash = (t: number, s: number) => arc(windowPath, s)(t)
export const pane = (u: number, v: number, s: number) =>
  glassBase(u, s)
    .lerp(sash(u, s), v)
    .add(V(0, 0.001, 0.012 * s * Math.sin(v * PI) * Math.sin(u * PI)))
function inside(g: T.Group, f: Finish, s: number) {
  const point = (x: number, y: number, z: number) => V(x, y, s * z)
  const face = (u: number, v: number) => {
    const p = door(u, v, s)
    p.z = s * (0.774 + 0.008 * Math.sin(2 * PI * v))
    if (v > 0.82) p.z = mix(p.z, door(u, 1, s).z, (v - 0.82) / 0.18)
    return p
  }
  patch(g, 'Carbon door card', f.carbon, 44, 36, face, s > 0)
  for (const i of [0, 1]) {
    loft(
      g,
      'Door edge',
      f.carbon,
      (t) => face(i, t),
      (t) => door(i, t, s),
      83,
      6,
    )
    loft(
      g,
      'Door base',
      f.dark,
      (t) => face(t, i),
      (t) => door(t, i, s),
      56,
      3,
    )
  }
  const leather = mat(0x1d1e25, 0.088, 0.803)
  leather.name = 'Alcantara'
  facet(g, 'Door inlay', leather, s, [
    [-0.798, 0.593, 0.759],
    [-0.731, 0.671, 0.756],
    [0.216, 0.704, 0.761],
    [0.113, 0.486, 0.759],
    [-0.423, 0.444, 0.755],
  ])
  facet(g, 'Grip recess', f.seal, s, [
    [-0.689, 0.53, 0.744],
    [-0.606, 0.605, 0.743],
    [-0.195, 0.606, 0.746],
    [-0.152, 0.559, 0.744],
    [-0.264, 0.488, 0.745],
    [-0.538, 0.481, 0.746],
  ])
  facet(g, 'Armrest', leather, s, [
    [-0.633, 0.446, 0.726],
    [-0.413, 0.506, 0.708],
    [-0.223, 0.493, 0.709],
    [0.006, 0.438, 0.713],
    [-0.097, 0.365, 0.717],
    [-0.482, 0.384, 0.722],
  ])
  facet(g, 'Door handle', f.chrome, s, [
    [-0.233, 0.602, 0.721],
    [-0.143, 0.659, 0.72],
    [-0.098, 0.659, 0.722],
    [-0.177, 0.586, 0.72],
  ])
  trace(g, 'Red stitching', f.red, 0.0027, [
    point(-0.624, 0.461, 0.716),
    point(-0.414, 0.52, 0.706),
    point(-0.227, 0.504, 0.706),
    point(-0.007, 0.452, 0.706),
  ])
  trace(g, 'Door pull', f.carbon, 0.017, [
    point(-0.546, 0.591, 0.757),
    point(-0.551, 0.571, 0.713),
    point(-0.453, 0.491, 0.698),
    point(-0.429, 0.474, 0.726),
  ])
  sweep(g, 'Window weatherstrip', f.seal, 0.011, (t) => face(t, 1))
}
function mirror(g: T.Group, f: Finish, s: number) {
  const p = (x: number, y: number, z: number) => V(x, y, s * z)
  const root = door(0.142, 0.857, s)
  const A = p(-0.859, 0.857, 1.046)
  const bar = (u: number, v: number) => {
    const a = PI * 2 * u,
      m = root.clone().lerp(A, v)
    return m.add(
      V((0.066 - 0.034 * v) * Math.cos(a), 0.012 * Math.sin(a), s * (0.031 - 0.013 * v) * Math.sin(a)),
    )
  }
  patch(g, 'Mirror post', f.paint, 29, 7, bar)
  sweep(g, 'Mirror pedestal', f.carbon, 0.006, (t) => bar(t, 0), 32)
  const perimeter = (t: number) => {
    const a = t * 2 * PI
    return p(
      -0.821 - 0.016 * Math.cos(a),
      0.879 + 0.053 * Math.sin(a) - 0.011 * Math.cos(a),
      1.082 + 0.118 * Math.cos(a),
    )
  }
  const cap = (u: number, v: number) => {
    const p = perimeter(u)
    p.z = mix(p.z, 1.089 * s, 0.98 * v * v)
    p.y = mix(p.y, 0.909, v * v)
    p.x -= 0.114 * v
    return p
  }
  patch(g, 'Mirror shell', f.paint, 46, 15, cap)
  patch(g, 'Mirror base', f.carbon, 32, 13, (u, v) => cap(0.509 + u * 0.485, v).add(V(0, -0.0016, 0)))
  sweep(g, 'Mirror seal', f.seal, 0.006, perimeter, 56)
  const glass = mat(0x9baaba, 0.959, 0.099)
  glass.name = 'Mirror glass'
  patch(g, 'Mirror glass', glass, 40, 6, (u, v) => perimeter(u).lerp(p(-0.816, 0.879, 1.082), v))
  const signal = mat(0xbcc6cb, 0.51, 0.266)
  signal.name = 'Mirror strip'
  sweep(
    g,
    'Mirror strip',
    signal,
    0.0031,
    (t) => cap(0.029, 0.087 + t * 0.684).add(V(-0.001, 0, 0.002 * s)),
    17,
  )
}
function skin(g: T.Group, f: Finish, s: number) {
  for (const [a, b, m] of [
    [0, 0.82, f.paint],
    [0.82, 1, f.paint],
  ] as const) {
    patch(g, 'Door skin', m, 73, 39, (u, v) => door(u, mix(a, b, v), s), s < 0)
  }
  for (const e of [0, 1]) bead(g, f, (t) => door(e, t, s), s)
  const finish = mat(0x17191e, 0.548, 0.25)
  finish.name = 'Shadow trim'
  patch(g, 'Blade graphic', finish, 64, 6, (u, v) =>
    door(1 - (0.052 - 0.013 * u) * v, 0.008 + 0.781 * u, s).add(V(0, 0, s * 0.0018)),
  )
  const rim = [mat(0x048745), mat(0xf2efe3), f.red]
  rim[0].name = 'Verde Italia'
  rim[1].name = 'Bianco Italia'
  tricolor(g, 'Sill pinstripe', rim, (u, v) => door(u, 0.029 - 0.022 * v, s).add(V(0, 0, 0.0027 * s)))
  const pull = (u: number, v: number) =>
    door(0.744 + 0.17 * u + 0.012 * v, 0.758 + 0.04 * v, s).add(V(0, 0, s * 0.005))
  patch(g, 'Recessed door release', f.seal, 16, 5, pull)
  sweep(g, 'Flush pull', f.carbon, 0.0058, (u) => pull(u, 0.862))
  sweep(g, 'Handle return', f.chrome, 0.0013, (u) => pull(u, 0.146))
  sweep(g, 'Glass seal', f.dark, 0.0078, (u) => glassBase(u, s))
  mirror(g, f, s)
  inside(g, f, s)
}
export function createDoors(body: T.Group, car: T.Group, f: Finish, merge: (g: T.Group) => void) {
  const motions: ((t: number) => void)[] = [],
    slides: ((t: number) => void)[] = []
  for (const s of [1, -1]) {
    const left = s > 0,
      hinge = new T.Group(),
      panel = new T.Group(),
      runner = new T.Group()
    hinge.name = left ? 'Door_L' : 'Door_R'
    panel.name = 'Scissor door'
    runner.name = left ? 'Glass_L' : 'Glass_R'
    const origin = V(-1.075, 0.709, s * 0.854)
    hinge.position.copy(origin)
    panel.position.copy(origin).negate()
    runner.position.copy(panel.position)
    hinge.add(panel, runner)
    car.add(hinge)
    skin(panel, f, s)
    const glass = f.glass.clone()
    glass.name = 'Door glass'
    glass.opacity = 0.59
    const win = (u: number, v: number) => pane(u, v, s)
    const w = patch(runner, 'Side glass', glass, 62, 31, win, s < 0)
    w.renderOrder = 3
    const geo = w.geometry
    slides.push((t) => {
      runner.visible = t < 0.98
      if (!runner.visible) return
      const pos = geo.attributes.position
      for (let j = 0; j <= 31; j++)
        for (let i = 0; i <= 62; i++) {
          const p = win(i / 62, (j * (1 - t)) / 31)
          pos.setXYZ(j * 63 + i, p.x, p.y, p.z)
        }
      pos.needsUpdate = true
      geo.computeVertexNormals()
      geo.computeBoundingSphere()
    })
    merge(panel)
    const mount = doorFront(0.68, s).add(V(0, -0.176, -0.032 * s))
    const a = V(-0.717, 0.585, 0.819 * s)
    const sleeve = loft(
      body,
      'Hinge plate',
      f.dark,
      cut((t) => doorFront(t, s), 0.54, 0.87),
      segment(mount, origin),
      16,
    )
    sleeve.name = 'Hinge plate'
    const piston = new T.Mesh(new T.CylinderGeometry(0.009, 0.009, 1, 12), f.chrome)
    const tube = new T.Mesh(new T.CylinderGeometry(0.014, 0.014, 1, 12), f.dark)
    piston.name = 'Damper rod'
    tube.name = 'Gas spring'
    car.add(tube, piston)
    motions.push((t) => {
      const release = smooth(0, 0.27, t)
      hinge.position.copy(origin).add(V(0.007 * release, 0.018 * t, s * (release * 0.097 + 0.054 * t)))
      hinge.rotation.set(0.11 * s * t, -s * (0.123 * release + 0.084 * t), 1.174 * t, 'YXZ')
      const end = a.clone().sub(origin).applyQuaternion(hinge.quaternion).add(hinge.position)
      const dir = end.clone().sub(mount),
        distance = dir.length()
      for (const [i, o] of [tube, piston].entries()) {
        o.position.copy(mount).lerp(end, i ? 0.749 : 0.26)
        o.scale.y = distance * (i ? 0.501 : 0.523)
        o.quaternion.setFromUnitVectors(V(0, 1, 0), dir.clone().normalize())
      }
    })
  }
  const openDoors = (t: number) => motions.forEach((fn) => fn(t))
  openDoors(0)
  return { openDoors, setWindows: (t: number) => slides.forEach((fn) => fn(t)) }
}
