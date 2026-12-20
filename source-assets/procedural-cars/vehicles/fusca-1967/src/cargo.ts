import * as T from 'three'
import { V, PI, mix, tex, patch, spline, oval, type Finish } from './geometry'
import type { Style } from './car'
import { finish, tools } from './engine'
import { shoulder } from './profile'

const APERTURE = [
  [-1.936, 0.257],
  [-1.917, 0.282],
  [-1.866, 0.311],
  [-1.793, 0.338],
  [-1.671, 0.351],
  [-1.526, 0.373],
  [-1.315, 0.391],
  [-1.148, 0.404],
  [-0.968, 0.424],
  [-0.829, 0.436],
]
export function createCargo(body: T.Group, f: Finish, merge: (g: T.Group) => void) {
  const trunk = new T.Group()
  trunk.name = 'Front • luggage well'
  body.add(trunk)
  const { box, cyl, tube, ring } = tools(trunk)
  const { dark, chrome } = f
  const tank = finish('Fuel tank', 0x23242a, 0.28, 0.547)
  const steel = finish('Pressed steel', 0xaeaaa1, 0.621, 0.34)
  const rubber = finish('Spare • tread', 0x222325, 0.01, 0.746)
  const carpet = finish('Boot liner', 0x373534, 0.02, 0.861)
  const brass = finish('Saddle hardware', 0xd89f43, 0.743, 0.29)
  const warm = finish('Contrast leather', 0x65311e, 0.052, 0.584)
  const brown = finish('Saddle', 0x9b5225, 0.051, 0.612)
  const racing = finish('Racing leather', 0x35405a, 0.027, 0.529)
  const black = finish('Nappa', 0x19191d, 0.037, 0.472)
  const ivory = finish('Old white', 0xf6f1df, 0.206, 0.223)
  const red = finish('Track red', 0xd72c1c, 0.13, 0.269)
  const blue = finish('Track blue', 0x163f9f, 0.29, 0.28)

  // Pressed and painted luggage well with the original internal filler cap.
  for (const s of [1, -1]) {
    patch(trunk, 'Inner guard', f.paint, 60, 6, (u, v) => {
      const x = mix(-1.929, -0.817, u)
      return V(
        x,
        mix(0.204, shoulder(x) + 0.002, v),
        s * (spline(APERTURE, x) + 0.003 - 0.032 * Math.pow(1 - v, 3)),
      )
    })
    patch(trunk, 'Apron', dark, 60, 4, (u, v) => {
      const x = mix(-1.93, -0.797, u)
      return V(x, 0.213 + 0.007 * v, s * v * (spline(APERTURE, x) + 0.019))
    })
    box(tank, [-1.183, 0.508, s * 0.341], [0.674, 0.208, 0.056], 0.015)
    box(steel, [-1.191, 0.592, s * 0.321], [0.026, 0.074, 0.047], 0.007)
  }
  box(dark, [-0.827, 0.626, 0], [0.048, 0.578, 0.883], 0.018)
  box(dark, [-1.917, 0.297, 0], [0.031, 0.17, 0.532], 0.014)
  box(tank, [-1.201, 0.472, 0], [0.632, 0.215, 0.71], 0.047)
  box(dark, [-1.211, 0.568, 0], [0.646, 0.025, 0.728], 0.011)
  box(carpet, [-1.196, 0.584, 0], [0.608, 0.031, 0.728], 0.014)
  for (let i = -8; i <= 8; i++) box(tank, [-1.189, 0.6, 0.041 * i], [0.593, 0.002, 0.009], 0.001)
  for (const s of [-1, 1]) {
    box(dark, [-0.935, 0.636, 0.168 * s], [0.155, 0.083, 0.321], 0.024)
    for (let i = 0; i < 6; i++)
      box(tank, [-0.935, 0.676, s * (0.036 + 0.05 * i)], [0.108, 0.009, 0.018], 0.004)
  }
  cyl(tank, [-0.981, 0.68, -0.298], 0.072, 0.114)
  cyl(steel, [-0.981, 0.734, -0.298], 0.063, 0.024)
  cyl(chrome, [-0.981, 0.742, -0.298], 0.061, 0.013)
  box(steel, [-0.981, 0.761, -0.298], [0.027, 0.027, 0.11], 0.007)
  ring(dark, [-0.981, 0.716, -0.298], 0.064, 0.006, 'y')
  tube(
    rubber,
    0.009,
    [-0.992, 0.693, -0.342],
    [-0.992, 0.725, -0.376],
    [-1.184, 0.711, -0.359],
    [-1.466, 0.636, -0.332],
  )
  box(rubber, [-1.463, 0.504, 0], [0.048, 0.237, 0.709], 0.019)

  const canvas = finish('Canvas tool roll', 0x736d58, 0.07, 0.761)
  cyl(canvas, [-0.924, 0.772, 0.023], 0.087, 0.436, 'z', 32)
  for (const s of [-1, 1]) {
    cyl(warm, [-0.924, 0.772, 0.023 + s * 0.144], 0.09, 0.023, 'z')
    box(brass, [-0.982, 0.843, 0.023 + s * 0.144], [0.031, 0.005, 0.028], 0.002).rotation.z = 0.681
    box(warm, [-0.981, 0.848, 0.023 + s * 0.144], [0.022, 0.005, 0.021], 0.002).rotation.z = 0.681
    ring(black, [-0.924, 0.772, 0.023 + s * 0.207], 0.086, 0.002, 'z')
  }
  box(warm, [-0.994, 0.82, 0.023], [0.009, 0.009, 0.278], 0.003)
  box(black, [-0.88, 0.738, 0.295], [0.055, 0.119, 0.064], 0.009)
  cyl(steel, [-0.881, 0.796, 0.296], 0.017, 0.101, 'y', 14)
  tube(
    steel,
    0.01,
    [-0.885, 0.822, 0.298],
    [-0.899, 0.855, 0.298],
    [-0.971, 0.85, 0.293],
    [-1.007, 0.77, 0.288],
  )
  box(black, [-0.96, 0.848, 0.296], [0.067, 0.023, 0.025], 0.008)

  // The spare sits in its own inclined pocket against the front apron.
  const spare = new T.Group()
  spare.name = 'Spare • 15 in'
  trunk.add(spare)
  spare.rotation.z = -0.451
  spare.position.set(-1.639, 0.536, 0)
  const w = tools(spare)
  const section = [
    [-0.049, 0.192],
    [-0.069, 0.213],
    [-0.077, 0.244],
    [-0.069, 0.282],
    [-0.058, 0.3],
    [-0.043, 0.309],
    [-0.024, 0.312],
    [-0.02, 0.308],
    [-0.016, 0.312],
    [0, 0.313],
    [0.016, 0.312],
    [0.02, 0.308],
    [0.024, 0.312],
    [0.044, 0.309],
    [0.058, 0.302],
    [0.069, 0.283],
    [0.077, 0.244],
    [0.069, 0.213],
    [0.049, 0.192],
  ]
  patch(spare, 'Tire carcass', rubber, 64, section.length - 1, (u, v) => {
    const [x, r] = section[Math.round(v * (section.length - 1))]
    return V(x, r * Math.cos(u * 2 * PI), r * Math.sin(u * 2 * PI))
  })
  for (const s of [1, -1]) {
    w.ring(dark, [0.068 * s, 0, 0], 0.282, 0.002)
    w.ring(dark, [0.075 * s, 0, 0], 0.253, 0.002)
    w.ring(dark, [0.02 * s, 0, 0], 0.309, 0.002)
    w.ring(steel, [0.057 * s, 0, 0], 0.191, 0.007)
    for (let i = -18; i <= 17; i++) {
      const a = (PI * i) / 45
      const block = w.box(
        rubber,
        [0.043 * s, 0.31 * Math.cos(a), 0.31 * Math.sin(a)],
        [0.033, 0.006, 0.013],
      )
      block.rotation.set(a, s * 0.267, 0, 'XYZ')
    }
  }
  w.cyl(steel, [0, 0, 0], 0.196, 0.098, 'x', 48)
  w.cyl(dark, [-0.051, 0, 0], 0.162, 0.009, 'x', 40)
  w.cyl(steel, [-0.059, 0, 0], 0.129, 0.019, 'x', 40)
  w.ring(steel, [-0.055, 0, 0], 0.17, 0.009)
  w.ring(dark, [-0.068, 0, 0], 0.069, 0.008)
  w.cyl(chrome, [-0.071, 0, 0], 0.032, 0.028, 'x', 36)
  for (let i = 0; i < 5; i++) {
    const a = (PI * 2 * i) / 5
    w.cyl(dark, [-0.069, 0.098 * Math.cos(a), 0.098 * Math.sin(a)], 0.014, 0.011, 'x', 16)
    w.box(
      steel,
      [-0.054, 0.146 * Math.cos(a), 0.146 * Math.sin(a)],
      [0.012, 0.052, 0.036],
      0.004,
    ).rotation.x = a
  }
  // Small washer bottle and hose in front of the spare.
  box(tank, [-1.831, 0.435, 0], [0.076, 0.168, 0.21], 0.03)
  cyl(steel, [-1.831, 0.523, 0], 0.029, 0.024)
  tube(
    black,
    0.005,
    [-1.832, 0.533, 0],
    [-1.833, 0.527, 0.094],
    [-1.815, 0.493, 0.24],
    [-1.681, 0.506, 0.303],
    [-1.51, 0.576, 0.341],
  )
  const groups = { plain: new T.Group(), rally: new T.Group(), black: new T.Group() }
  // Two-piece hard case, leather edge piping, buckled straps and carrying handle.
  function suitcase(
    g: T.Group,
    z: number,
    width: number,
    skin: T.Material,
    strap: T.Material,
    metal: T.Material,
    n: string,
  ) {
    const { box, tube } = tools(g)
    const x = -1.237,
      y = 0.703,
      h = 0.203,
      depth = 0.397
    box(skin, [x, y, z], [depth, h, width], 0.029)
    box(strap, [x, 0.751, z], [depth + 0.004, 0.012, width + 0.004], 0.005)
    box(skin, [x, 0.774, z], [depth + 0.003, 0.061, width + 0.003], 0.019)
    for (const s of [-1, 1]) {
      const zz = z + s * width * 0.304
      box(strap, [x, y, zz], [depth + 0.008, h + 0.009, 0.029], 0.009)
      box(metal, [x - 0.088, 0.813, zz], [0.034, 0.005, 0.038], 0.002)
      box(strap, [x - 0.088, 0.816, zz], [0.023, 0.004, 0.025], 0.002)
      box(metal, [x - 0.093, 0.819, zz], [0.012, 0.002, 0.004])
      box(metal, [x - depth / 2 - 0.007, 0.746, zz], [0.012, 0.045, 0.036], 0.004)
      box(strap, [x - depth / 2 - 0.016, 0.745, zz], [0.006, 0.021, 0.024], 0.002)
      const dz = z + s * (width / 2 - 0.029)
      for (const q of [1, -1]) {
        box(strap, [x + (depth / 2 - 0.024) * q, 0.783, dz], [0.055, 0.051, 0.067], 0.016)
        box(metal, [x + (depth / 2 - 0.024) * q, 0.809, dz], [0.008, 0.003, 0.008], 0.001)
      }
      box(metal, [x - depth / 2 - 0.005, 0.701, z + 0.065 * s], [0.022, 0.026, 0.018], 0.006)
    }
    tube(
      strap,
      0.009,
      [x - 0.205, 0.703, z - 0.066],
      [x - 0.232, 0.702, z - 0.047],
      [x - 0.232, 0.702, z + 0.047],
      [x - 0.205, 0.703, z + 0.066],
    )
    const plate = finish('Case plate • ' + n, 0xffffff, 0.17, 0.38)
    plate.map = tex(450, 166, (c) => {
      const fg = n === 'RALLYE' ? '#f2f1e8' : '#ffe1a2'
      c.fillStyle = n === 'RALLYE' ? '#ae231b' : '#221a13'
      c.fillRect(0, 0, 450, 166)
      c.strokeStyle = fg
      c.lineWidth = 6
      c.strokeRect(8, 8, 434, 150)
      c.fillStyle = fg
      c.font = '900 62px Arial,sans-serif'
      c.textBaseline = 'middle'
      c.textAlign = 'center'
      c.fillText(n, 225, 84, 396)
    })
    patch(g, 'Case badge', plate, 1, 1, (u, v) =>
      V(x + 0.047 * (v - 0.5), 0.806, z + 0.123 * (u - 0.5)),
    )
  }
  groups.plain.name = 'Touring • leather suitcase'
  suitcase(groups.plain, 0, 0.589, brown, warm, brass, 'WOLFSBURG')
  groups.rally.name = 'Rallye • helmet and case'
  suitcase(groups.rally, -0.175, 0.302, racing, warm, chrome, 'RALLYE')
  groups.black.name = 'Black • luggage set'
  for (const s of [1, -1])
    suitcase(groups.black, 0.17 * s, 0.297, black, bronzeLeather(), brass, 'EDITION')
  function bronzeLeather() {
    return finish('Cognac', 0x905832, 0.09, 0.531)
  }
  // Period open-face helmet, visor, rubber bead and wraparound goggles.
  const center = V(-1.226, 0.698, 0.157)
  const shell = (u: number, v: number) => {
    const phi = 2 * PI * u,
      theta = v * 1.895 + 0.001
    return V(
      center.x + 0.154 * Math.cos(phi) * Math.sin(theta),
      center.y + 0.136 * Math.cos(theta),
      center.z + 0.133 * Math.sin(phi) * Math.sin(theta),
    )
  }
  const g = groups.rally,
    weld = tools(g)
  patch(g, 'Rally helmet', ivory, 50, 30, shell)
  weld.cyl(black, [-1.226, 0.635, 0.157], 0.113, 0.066)
  for (const s of [1, -1]) {
    patch(g, 'Helmet stripe', s === 1 ? red : blue, 6, 46, (u, v) => {
      const angle = mix(-1.867, 1.866, v)
      const t = s * (0.014 + 0.135 * u)
      return V(
        center.x + 0.155 * Math.sin(angle) * Math.cos(t),
        center.y + 0.137 * Math.cos(angle) * Math.cos(t),
        center.z + 0.134 * Math.sin(t),
      )
    })
  }
  patch(g, 'Vintage goggles', black, 50, 5, (u, v) =>
    shell(u, 0.676 + 0.181 * v)
      .sub(center)
      .multiplyScalar(1.013)
      .add(center),
  )
  for (const s of [1, -1]) {
    const base = V(-1.356, 0.716, 0.157 + s * 0.052)
    oval(g, 'Goggle bezel', brown, base, 0.029, 0.045, 0.059, 24)
    oval(g, 'Goggle lens', dark, base.clone().add(V(-0.011, 0.002, 0)), 0.022, 0.035, 0.047, 24)
    weld.cyl(steel, [-1.226, 0.694, 0.157 + s * 0.133], 0.009, 0.011, 'z')
  }
  merge(trunk)
  trunk.userData.dynamic = true
  for (const g of Object.values(groups)) {
    merge(g)
    g.userData.dynamic = true
    trunk.add(g)
  }
  return (style: Style) => {
    for (const [name, group] of Object.entries(groups)) group.visible = name === style
  }
}
