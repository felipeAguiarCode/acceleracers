import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { V, PI, add, trace, tex, mat, patch, spline, type Finish, type XYZ } from './geometry'
import type { Style } from './car'

export function createCargo(
  body: T.Group,
  { dark, seal, chrome }: Finish,
  merge: (group: T.Group) => void,
) {
  const set: Record<Style, T.Group> = {
    plain: new T.Group(),
    spoon: new T.Group(),
    mugen: new T.Group(),
  }
  let bin = set.plain
  const coat = (name: string, color: number, metal = 0.21, rough = 0.31) => {
    const m = mat(color, metal, rough)
    m.name = name
    return m
  }
  const red = coat('Honda red', 0xe2151d),
    blue = coat('Spoon enamel', 0x003dc6),
    yellow = coat('Spoon yellow', 0xffd814)
  const white = coat('Pearl white', 0xf7f6ee),
    gold = coat('Mugen gold', 0xe6a13a, 0.53)
  const alloy = coat('Satin alloy', 0x9fa5ab, 0.67),
    visor = coat('Mirrored shield', 0x14223d, 0.68, 0.114)
  const fabric = coat('Cordura bag', 0x262731, 0.02, 0.87)
  type M = T.Material
  const box = (m: M, x: number, y: number, z: number, dx: number, dy: number, dz: number, r = 0) =>
    add(
      bin,
      m.name,
      r ? new RoundedBoxGeometry(dx, dy, dz, 1, r) : new T.BoxGeometry(dx, dy, dz),
      m,
      x,
      y,
      z,
    )
  function tube(m: M, r: number, ...pts: XYZ[]) {
    return trace(
      bin,
      m.name,
      m,
      r,
      pts.map((p) => V(...p)),
      8,
      false,
      pts.length * 3,
    )
  }
  function cyl(m: M, x: number, y: number, z: number, r: number, h: number, axis = 'y', n = 20) {
    const t = add(bin, m.name, new T.CylinderGeometry(r, r, h, n), m, x, y, z)
    if (axis === 'z') t.rotation.x = PI / 2
    if (axis === 'x') t.rotation.z = PI / 2
    return t
  }
  function badge(name: string, bg: string, fg: string) {
    const m = coat(name, 0xffffff, 0.13, 0.48)
    m.map = tex(512, 116, (c) => {
      c.fillStyle = bg
      c.fillRect(0, 0, 512, 116)
      c.font = 'italic 1000 94px Arial, sans-serif'
      c.fillStyle = fg
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillText(name, 256, 62, 480)
    })
    return m
  }
  function label(m: M, x: number, y: number, z: number, w: number, h: number, top = false) {
    patch(bin, m.name, m, 1, 1, (u, v) =>
      V(x - (top ? (v - 0.5) * h : 0), y + (top ? 0 : (v - 0.5) * h), z - (u - 0.5) * w),
    )
  }
  const honda = badge('HONDA', '#171920', '#f9f7ef')
  const spoon = badge('SPOON SPORTS', '#ffdb1c', '#003dc6'),
    mugen = badge('無限  MUGEN', '#18191d', '#efeae2')

  // Supplied emergency equipment and a canvas holdall with twin webbing straps.
  bin.name = 'Honda • touring kit'
  box(fabric, 1.432, 0.546, 0.15, 0.324, 0.262, 0.562, 0.056)
  box(dark, 1.432, 0.446, 0.15, 0.331, 0.062, 0.564, 0.021)
  box(seal, 1.431, 0.665, 0.15, 0.276, 0.021, 0.46, 0.01)
  box(fabric, 1.431, 0.673, 0.15, 0.268, 0.02, 0.45, 0.009)
  box(seal, 1.597, 0.545, 0.15, 0.038, 0.139, 0.269, 0.018)
  box(fabric, 1.609, 0.541, 0.15, 0.03, 0.115, 0.266, 0.014)
  label(honda, 1.625, 0.54, 0.15, 0.2, 0.044)
  label(honda, 1.433, 0.684, 0.15, 0.182, 0.04, true)
  for (const s of [-1, 1]) {
    const z = 0.15 + s * 0.165
    box(seal, 1.432, 0.563, z, 0.335, 0.242, 0.047, 0.043)
    box(red, 1.432, 0.565, z, 0.336, 0.242, 0.012, 0.005)
    box(alloy, 1.604, 0.588, z, 0.009, 0.029, 0.04, 0.003)
    box(seal, 1.61, 0.588, z, 0.005, 0.017, 0.028)
    const x = 1.432 + s * 0.12
    tube(
      seal,
      0.013,
      [x, 0.646, -0.014],
      [x, 0.753, 0.025],
      [1.432 + s * 0.018, 0.785, 0.117],
      [1.432 + s * 0.018, 0.785, 0.19],
      [x, 0.753, 0.275],
      [x, 0.646, 0.314],
    )
    box(red, x, 0.673, 0.15, 0.006, 0.006, 0.387)
  }
  box(fabric, 1.439, 0.481, -0.307, 0.261, 0.132, 0.257, 0.025)
  box(red, 1.439, 0.533, -0.307, 0.266, 0.014, 0.256, 0.006)
  for (const s of [-1, 1])
    box(white, 1.436, 0.548, -0.307, s === 1 ? 0.094 : 0.029, 0.003, s === 1 ? 0.029 : 0.094)
  box(red, 1.655, 0.454, -0.249, 0.09, 0.078, 0.436, 0.013)
  for (const z of [-0.406, -0.092]) box(seal, 1.656, 0.456, z, 0.097, 0.08, 0.034, 0.008)
  for (let i = -1; i <= 1; i++) {
    const z = -0.25 + i * 0.066
    tube(
      white,
      0.003,
      [1.632, 0.495, z],
      [1.674, 0.495, z - 0.023],
      [1.674, 0.495, z + 0.023],
      [1.632, 0.495, z],
    )
  }

  // A hard shell, slit vents, visor seal, annular striping and pivot retainers.
  function helmet(isSpoon: boolean) {
    const color = isSpoon ? yellow : white
    const rings = [
      [0.415, 0.14, 0.12, 0.028],
      [0.44, 0.16, 0.136, 0.025],
      [0.475, 0.173, 0.145, 0.019],
      [0.529, 0.174, 0.151, 0.011],
      [0.56, 0.171, 0.152, 0.005],
      [0.634, 0.163, 0.15, 0],
      [0.679, 0.148, 0.136, -0.004],
      [0.72, 0.103, 0.098, -0.006],
      [0.743, 0.055, 0.048, -0.007],
      [0.75, 0.0001, 0.0001, -0.007],
    ]
    function pos(a: number, h: number, offset = 0) {
      const x = (spline(rings, h, 1) + offset) * Math.cos(a) + spline(rings, h, 3),
        z = (spline(rings, h, 2) + offset) * Math.sin(a)
      return V(1.453 + 0.94 * x + 0.341 * z, h, -0.263 + 0.94 * z - 0.341 * x)
    }
    function band(m: M, a: number, y0: number, y1: number, d: number, curve = 0, n = 5) {
      patch(bin, m.name, m, 48, n, (u, v) => {
        const angle = a * (1 - 2 * u)
        return pos(angle, y0 + (y1 - y0) * v + curve * (1 - Math.cos(angle)), d)
      })
    }
    band(color, PI, 0.415, 0.75, 0, 0, 32)
    band(seal, PI, 0.415, 0.43, 0.003)
    band(isSpoon ? blue : dark, PI, 0.452, 0.488, 0.002, 0.031)
    band(isSpoon ? white : gold, PI, 0.491, 0.5, 0.002, 0.031)
    band(isSpoon ? blue : red, PI, 0.504, 0.517, 0.002, 0.031)
    band(isSpoon ? blue : dark, PI, 0.651, 0.672, 0.002, 0.015)
    band(isSpoon ? white : red, PI, 0.677, 0.689, 0.002, 0.015)
    band(seal, 1.45, 0.542, 0.649, 0.006, 0.002, 9)
    band(visor, 1.37, 0.55, 0.642, 0.009, 0.002, 9)
    const sponsor = isSpoon ? spoon : mugen
    patch(bin, sponsor.name, sponsor, 18, 3, (u, v) =>
      pos(0.45 - 0.9 * u, 0.646 + 0.028 * v, 0.009),
    )
    for (const side of [-1, 1]) {
      const p = pos(1.39 * side, 0.599, 0.008)
      for (const [m, r, h] of [
        [dark, 0.026, 0.014],
        [alloy, 0.019, 0.018],
        [seal, 0.008, 0.021],
      ] as const) {
        cyl(m, p.x, p.y, p.z, r, h, 'z').rotation.y = 0.349 + 0.18 * side
      }
      for (let j = 0; j < 3; j++) {
        const a = 0.25 + j * 0.075
        const q = pos(side * a, 0.513, 0.004)
        box(seal, q.x, q.y, q.z, 0.006, 0.032, 0.008, 0.003).rotation.y = 0.35 - side * a
      }
      const q = pos(side * 0.78, 0.709, 0.002)
      const vent = box(dark, q.x, q.y, q.z, 0.048, 0.016, 0.025, 0.007)
      vent.rotation.order = 'YXZ'
      vent.rotation.y = 0.35 - side * 0.78
      vent.rotation.z = -0.63
    }
  }
  function toolChest(x: number, y: number, z: number, dx: number, dz: number, m: M, logo: M) {
    box(dark, x, y + 0.02, z, dx, 0.04, dz, 0.012)
    box(m, x, y + 0.102, z, dx, 0.149, dz, 0.015)
    box(seal, x, y + 0.169, z, dx + 0.003, 0.01, dz + 0.003, 0.005)
    box(m, x, y + 0.194, z, dx + 0.004, 0.045, dz + 0.004, 0.012)
    for (const s of [-1, 1]) {
      const q = z + s * dz * 0.33
      box(alloy, x + dx / 2, y + 0.165, q, 0.012, 0.052, 0.044, 0.004)
      box(chrome, x + dx / 2 + 0.007, y + 0.155, q, 0.008, 0.031, 0.032, 0.003)
      box(dark, x, y + 0.219, z + s * 0.085, 0.042, 0.023, 0.039, 0.006)
      box(alloy, x, y + 0.24, z + s * 0.085, 0.018, 0.05, 0.013, 0.004)
      box(alloy, x - dx * 0.34 * s, y + 0.216, z, 0.011, 0.008, dz * 0.81, 0.003)
    }
    box(dark, x, y + 0.262, z, 0.036, 0.027, 0.181, 0.011)
    label(logo, x + dx / 2 + 0.001, y + 0.1, z, dz * 0.62, dz * 0.125)
    label(logo, x + dx * 0.205, y + 0.218, z, dz * 0.57, dx * 0.14, true)
  }
  bin = set.spoon
  bin.name = 'Spoon • track toolkit'
  helmet(true)
  toolChest(1.405, 0.415, 0.195, 0.31, 0.499, blue, spoon)
  box(dark, 1.646, 0.43, 0.195, 0.12, 0.03, 0.478, 0.009)
  for (let i = 0; i < 9; i++) {
    const z = 0.394 - i * 0.049,
      r = 0.012 + 0.0013 * i
    cyl(alloy, 1.619, 0.469, z, r, 0.055)
    cyl(seal, 1.619, 0.497, z, r * 0.73, 0.002, 'y', 6)
  }
  cyl(chrome, 1.674, 0.456, 0.195, 0.01, 0.386, 'z')
  cyl(yellow, 1.674, 0.459, 0.316, 0.018, 0.141, 'z')
  cyl(alloy, 1.672, 0.465, 0.006, 0.024, 0.037)
  cyl(seal, 1.672, 0.485, 0.006, 0.015, 0.004)
  bin = set.mugen
  bin.name = 'Mugen • jack and pit gear'
  helmet(false)
  toolChest(1.344, 0.415, 0.195, 0.195, 0.503, dark, mugen)
  // Aluminium jack with a fold-flat handle, wheels and rubber saddle.
  for (const s of [-1, 1]) {
    const x = 1.587 + s * 0.06
    box(red, x, 0.484, 0.204, 0.022, 0.071, 0.405, 0.01)
    box(alloy, x, 0.514, 0.182, 0.017, 0.023, 0.34, 0.006)
    for (const z of [0.006, 0.389]) {
      cyl(dark, x + s * 0.021, 0.453, z, 0.038, 0.034, 'x')
      cyl(alloy, x + s * 0.022, 0.453, z, 0.022, 0.036, 'x')
      cyl(chrome, x + s * 0.023, 0.453, z, 0.011, 0.041, 'x', 6)
    }
    cyl(alloy, x, 0.501, 0.297, 0.016, 0.03, 'x')
    box(red, x - s * 0.025, 0.552, 0.178, 0.027, 0.044, 0.25, 0.004).rotation.x = 0.39
  }
  box(dark, 1.587, 0.469, 0.2, 0.12, 0.032, 0.409, 0.012)
  cyl(chrome, 1.587, 0.52, 0.308, 0.025, 0.21, 'z')
  cyl(alloy, 1.587, 0.608, 0.064, 0.062, 0.023)
  cyl(seal, 1.587, 0.624, 0.064, 0.055, 0.012)
  for (let i = -2; i <= 2; i++)
    box(dark, 1.587 + i * 0.017, 0.632, 0.064, 0.009, 0.005, 0.09 - i * i * 0.007)
  cyl(alloy, 1.587, 0.584, 0.378, 0.024, 0.16)
  cyl(chrome, 1.587, 0.662, 0.189, 0.013, 0.409, 'z')
  cyl(red, 1.587, 0.662, 0.038, 0.02, 0.114, 'z')
  label(mugen, 1.659, 0.484, 0.157, 0.17, 0.04)
  for (const group of Object.values(set)) {
    merge(group)
    group.userData.dynamic = true
    body.add(group)
    group.visible = group === set.plain
  }
  return (style: Style) => {
    for (const group of Object.values(set)) group.visible = group === set[style]
  }
}
