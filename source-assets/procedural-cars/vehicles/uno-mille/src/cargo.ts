import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { V, PI, add, trace, tex, mat, patch, oval, type Finish, type XYZ } from './geometry'
import type { Style } from './car'

export function createCargo(
  body: T.Group,
  { dark, seal, chrome }: Finish,
  merge: (group: T.Group) => void,
) {
  const set: Record<Style, T.Group> = {
    plain: new T.Group(),
    fiber: new T.Group(),
    rescue: new T.Group(),
  }
  let bin = set.plain
  const coat = (name: string, color: number, metal = 0.21, rough = 0.31) => {
    const m = mat(color, metal, rough)
    m.name = name
    return m
  }
  const red = coat('Fiat red', 0xe2151d),
    blue = coat('Service blue', 0x12387d),
    yellow = coat('Utility yellow', 0xffd814)
  const white = coat('Pearl white', 0xf7f6ee),
    gold = coat('Brass fittings', 0xe6a13a, 0.53)
  const alloy = coat('Satin alloy', 0x9fa5ab, 0.67),
    beacon = coat('Reflective tape', 0xdedfd8, 0.19, 0.21)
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
  const fiat = badge('FIAT', '#1b1d22', '#fffcf9')
  const fiber = badge('GIRO FIBRA', '#082043', '#ffdc10')
  const rescue = badge('APOIO  •  01', '#191b21', '#f5f4ee')
  const plate = coat('Grip floor', 0x242428, 0.04, 0.87)
  const rubber = coat('Rubber mat', 0x161820, 0.022, 0.696)
  const orange = coat('Roadside orange', 0xff5a10, 0.15)
  const cyan = coat('Fibre cable', 0x196ebe, 0.23, 0.28)
  const hardHat = coat('Safety helmet', 0xffce00, 0.139, 0.291)
  // Moulded rubber floor, tailgate sill and finger well.
  const liner = new T.Group()
  liner.name = 'Mille • cargo liner'
  body.add(liner)
  bin = liner
  box(rubber, 1.488, 0.448, 0, 0.435, 0.032, 1.018, 0.009)
  box(plate, 1.49, 0.456, 0, 0.426, 0.017, 0.99, 0.006)
  for (let i = -13; i <= 13; i++) box(rubber, 1.481, 0.465, i * 0.035, 0.387, 0.003, 0.009, 0.001)
  box(rubber, 1.698, 0.463, 0, 0.036, 0.013, 1.022, 0.005)
  box(plate, 1.698, 0.463, 0, 0.028, 0.014, 0.153, 0.006)
  box(seal, 1.702, 0.471, 0, 0.016, 0.009, 0.091, 0.004)
  for (const s of [-1, 1]) {
    box(plate, 1.638, 0.446, s * 0.561, 0.144, 0.039, 0.13, 0.012)
    box(rubber, 1.529, 0.46, s * 0.504, 0.367, 0.022, 0.016, 0.006)
    box(plate, 1.643, 0.579, s * 0.629, 0.129, 0.235, 0.019, 0.007)
    box(rubber, 1.643, 0.678, s * 0.622, 0.132, 0.022, 0.031, 0.009)
    box(rubber, 1.611, 0.48, s * 0.548, 0.025, 0.018, 0.062, 0.004)
    const ring = add(
      bin,
      'Tie-down',
      new T.TorusGeometry(0.018, 0.003, 5, 20),
      alloy,
      1.614,
      0.491,
      s * 0.548,
    )
    ring.rotation.y = PI / 2
  }
  bin = set.plain
  for (const group of Object.values(set)) group.position.y = 0.051

  // Supplied emergency equipment and a canvas holdall with twin webbing straps.
  bin.name = 'Fiat • touring kit'
  box(fabric, 1.449, 0.546, 0.15, 0.324, 0.262, 0.562, 0.056)
  box(dark, 1.449, 0.446, 0.15, 0.331, 0.062, 0.564, 0.021)
  box(seal, 1.448, 0.665, 0.15, 0.276, 0.021, 0.46, 0.01)
  box(fabric, 1.448, 0.673, 0.15, 0.268, 0.02, 0.45, 0.009)
  box(seal, 1.614, 0.545, 0.15, 0.038, 0.139, 0.269, 0.018)
  box(fabric, 1.626, 0.541, 0.15, 0.03, 0.115, 0.266, 0.014)
  label(fiat, 1.642, 0.54, 0.15, 0.2, 0.044)
  label(fiat, 1.45, 0.684, 0.15, 0.182, 0.04, true)
  for (const s of [-1, 1]) {
    const z = 0.15 + s * 0.165
    box(seal, 1.449, 0.563, z, 0.335, 0.242, 0.047, 0.043)
    box(red, 1.449, 0.565, z, 0.336, 0.242, 0.012, 0.005)
    box(alloy, 1.621, 0.588, z, 0.009, 0.029, 0.04, 0.003)
    box(seal, 1.627, 0.588, z, 0.005, 0.017, 0.028)
    const x = 1.449 + s * 0.12
    tube(
      seal,
      0.013,
      [x, 0.646, -0.014],
      [x, 0.753, 0.025],
      [1.449 + s * 0.018, 0.785, 0.117],
      [1.449 + s * 0.018, 0.785, 0.19],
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
  // The service crew carries a yellow hard hat, a compact fibre reel
  // with a cable guide, a tool chest and a socket set.
  function serviceHelmet() {
    const x = 1.486,
      z = -0.161,
      y = 0.415
    oval(bin, 'Yellow brim', hardHat, V(x + 0.019, y + 0.008, z), 0.168, 0.011, 0.126, 28)
    oval(bin, 'Sweatband', dark, V(x, y + 0.004, z), 0.131, 0.009, 0.11, 28)
    const point = (theta: number, v: number) => {
      const c = Math.cos(v),
        s = Math.sin(v)
      return V(
        x + Math.cos(theta) * c * 0.137 - 0.013 * s,
        y + 0.007 + 0.145 * s,
        z + Math.sin(theta) * c * 0.115,
      )
    }
    patch(bin, 'Safety helmet shell', hardHat, 42, 18, (u, v) => point(2 * PI * (1 - u), v * 1.57))
    for (let i = -1; i <= 1; i++) {
      const d = i * 0.036,
        r = 1 - 0.06 * i * i
      const pts: XYZ[] = []
      for (let j = 0; j <= 14; j++) {
        const a = 0.494 + (2.45 * j) / 14
        pts.push([
          x + Math.cos(a) * 0.137 * r - 0.013 * Math.sin(a),
          y + 0.008 + Math.sin(a) * 0.144 * r,
          z + d,
        ])
      }
      tube(hardHat, i === 0 ? 0.013 : 0.006, ...pts)
    }
    for (const s of [-1, 1]) {
      box(hardHat, x, y + 0.027, z + s * 0.113, 0.095, 0.039, 0.021, 0.008)
      for (let k = -1; k <= 1; k++)
        box(dark, x + k * 0.022, y + 0.038, z + s * 0.123, 0.013, 0.003, 0.004, 0.001)
    }
    const q = badge('GIRO', '#183b7c', '#fff')
    patch(bin, q.name, q, 9, 4, (u, v) => {
      const pt = point(0.361 - 0.722 * u, 0.152 + 0.186 * v)
      pt.x += 0.001
      return pt
    })
  }
  function cableReel() {
    const x = 1.481,
      y = 0.593,
      z = -0.399
    const spool = coat('Cable spool', 0x292b31, 0.18, 0.42)
    for (const s of [-1, 1]) {
      box(blue, x, 0.424, z + s * 0.086, 0.321, 0.018, 0.029, 0.008)
      tube(
        blue,
        0.011,
        [x - 0.129, 0.431, z + s * 0.087],
        [x - 0.018, y, z + s * 0.086],
        [x + 0.007, y + 0.002, z + s * 0.086],
        [x + 0.121, 0.431, z + s * 0.086],
      )
      cyl(spool, x, y, z + s * 0.064, 0.163, 0.009, 'z', 64)
      cyl(blue, x, y, z + s * 0.069, 0.157, 0.004, 'z', 52)
      cyl(dark, x, y, z + s * 0.072, 0.099, 0.008, 'z')
      cyl(yellow, x, y, z + s * 0.08, 0.047, 0.009, 'z', 24)
      cyl(alloy, x, y, z + s * 0.085, 0.023, 0.014, 'z', 18)
      for (let i = 0; i < 6; i++) {
        const a = (i * PI) / 3
        cyl(
          spool,
          x + 0.124 * Math.cos(a),
          y + 0.124 * Math.sin(a),
          z + s * 0.073,
          0.022,
          0.005,
          'z',
        )
        cyl(
          blue,
          x + 0.124 * Math.cos(a),
          y + 0.124 * Math.sin(a),
          z + s * 0.075,
          0.005,
          0.006,
          'z',
        )
      }
    }
    cyl(dark, x, y, z, 0.133, 0.117, 'z', 48)
    for (let k = -6; k <= 6; k++) {
      add(
        bin,
        'Cable winding',
        new T.TorusGeometry(0.135, 0.0049, 8, 42),
        k === -5 || k === -4 ? orange : cyan,
        x,
        y,
        z + k * 0.009,
      )
    }
    tube(
      cyan,
      0.004,
      [x + 0.072, y + 0.113, z + 0.031],
      [x + 0.128, y + 0.06, z + 0.014],
      [x + 0.141, y - 0.061, z + 0.013],
      [x + 0.128, 0.432, z + 0.016],
      [x + 0.091, 0.429, z + 0.019],
    )
    box(yellow, x + 0.099, 0.431, z + 0.018, 0.021, 0.015, 0.011, 0.002)
  }
  bin = set.fiber
  bin.name = 'Fibra • EPI e bobina'
  serviceHelmet()
  cableReel()
  toolChest(1.427, 0.415, 0.244, 0.264, 0.436, blue, fiber)
  box(dark, 1.639, 0.429, 0.241, 0.129, 0.028, 0.449, 0.009)
  for (let i = 0; i < 8; i++) {
    const z = 0.421 - i * 0.051,
      r = 0.014 + i * 0.0013
    cyl(alloy, 1.617, 0.461, z, r, 0.052)
    cyl(seal, 1.617, 0.488, z, r * 0.713, 0.003, 'y', 6)
  }
  cyl(chrome, 1.675, 0.46, 0.25, 0.011, 0.38, 'z')
  cyl(yellow, 1.675, 0.46, 0.332, 0.018, 0.165, 'z')
  cyl(alloy, 1.675, 0.462, 0.064, 0.025, 0.035)
  cyl(dark, 1.675, 0.481, 0.064, 0.014, 0.006)

  // Circuit assistance equipment.
  bin = set.rescue
  bin.name = 'Apoio de pista • macaco, extintor e cone'
  const cone = (x: number, z: number) => {
    box(rubber, x, 0.432, z, 0.232, 0.034, 0.232, 0.013)
    box(orange, x, 0.451, z, 0.222, 0.016, 0.222, 0.006)
    const strip = (m: M, lo: number, hi: number) => {
      const radius = (h: number) => 0.111 - 0.279 * h
      add(
        bin,
        m.name,
        new T.CylinderGeometry(radius(hi), radius(lo), hi - lo, 42),
        m,
        x,
        0.451 + (lo + hi) / 2,
        z,
      )
    }
    strip(orange, 0, 0.088)
    strip(beacon, 0.088, 0.145)
    strip(orange, 0.145, 0.205)
    strip(beacon, 0.205, 0.254)
    strip(orange, 0.254, 0.328)
    cyl(orange, x, 0.78, z, 0.021, 0.009)
    cyl(seal, x, 0.785, z, 0.013, 0.002)
  }
  cone(1.424, -0.323)
  const x = 1.437,
    z = -0.072
  cyl(seal, x, 0.433, z, 0.079, 0.037)
  cyl(red, x, 0.586, z, 0.073, 0.304, 'y', 40)
  oval(bin, 'Cylinder dome', red, V(x, 0.736, z), 0.073, 0.044, 0.073, 28)
  cyl(gold, x, 0.79, z, 0.025, 0.037)
  box(alloy, x, 0.811, z, 0.031, 0.016, 0.108, 0.006)
  box(seal, x, 0.827, z - 0.021, 0.027, 0.012, 0.121, 0.004).rotation.x = 0.11
  cyl(alloy, x + 0.026, 0.8, z, 0.021, 0.024, 'x')
  cyl(white, x + 0.039, 0.8, z, 0.018, 0.002, 'x')
  box(red, x + 0.041, 0.802, z, 0.002, 0.003, 0.027).rotation.x = 0.74
  tube(
    rubber,
    0.008,
    [x, 0.798, z - 0.03],
    [x, 0.8, z - 0.094],
    [x + 0.028, 0.769, z - 0.102],
    [x + 0.05, 0.643, z - 0.083],
    [x + 0.058, 0.591, z - 0.078],
  )
  cyl(seal, x + 0.058, 0.555, z - 0.078, 0.016, 0.082)
  const stripe = coat('ABC • dry chemical', 0xffffff)
  stripe.map = tex(256, 384, (c) => {
    c.fillStyle = '#efede4'
    c.fillRect(0, 0, 256, 384)
    c.fillStyle = '#b8131b'
    c.font = '900 95px Arial'
    c.fillText('ABC', 22, 93, 213)
    c.fillStyle = '#282324'
    c.font = '900 30px Arial'
    c.fillText('EXTINTOR', 22, 133, 215)
    for (let k = 0; k < 9; k++) c.fillRect(22, 152 + k * 12, 212 - (k % 4) * 16, 6)
    for (let k = 0; k < 3; k++) {
      c.fillStyle = ['#1a8541', '#a71b16', '#1851b7'][k]
      c.fillRect(19 + 76 * k, 289, 65, 68)
      c.fillStyle = 'white'
      c.font = '900 50px Arial'
      c.fillText('ABC'[k], 32 + 76 * k, 344)
    }
  })
  patch(bin, stripe.name, stripe, 24, 3, (u, v) =>
    V(
      x + 0.074 * Math.cos(0.705 - 1.41 * u),
      0.557 + 0.161 * v,
      z + 0.074 * Math.sin(0.705 - 1.41 * u),
    ),
  )
  for (const y of [0.466, 0.509]) cyl(seal, x, y, z, 0.076, 0.014)
  toolChest(1.381, 0.415, 0.263, 0.19, 0.406, fabric, rescue)
  // Aluminium jack with a fold-flat handle, wheels and rubber saddle.
  for (const s of [-1, 1]) {
    const x = 1.591 + s * 0.06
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
  box(dark, 1.591, 0.469, 0.2, 0.12, 0.032, 0.409, 0.012)
  cyl(chrome, 1.591, 0.52, 0.308, 0.025, 0.21, 'z')
  cyl(alloy, 1.591, 0.608, 0.064, 0.062, 0.023)
  cyl(seal, 1.591, 0.624, 0.064, 0.055, 0.012)
  for (let i = -2; i <= 2; i++)
    box(dark, 1.591 + i * 0.017, 0.632, 0.064, 0.009, 0.005, 0.09 - i * i * 0.007)
  cyl(alloy, 1.591, 0.584, 0.378, 0.024, 0.16)
  cyl(chrome, 1.591, 0.662, 0.189, 0.013, 0.409, 'z')
  cyl(red, 1.591, 0.662, 0.038, 0.02, 0.114, 'z')
  label(rescue, 1.663, 0.484, 0.157, 0.17, 0.04)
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
