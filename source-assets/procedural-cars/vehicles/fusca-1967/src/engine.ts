import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { V, PI, add, trace, tex, mat, patch, mix, type Finish, type XYZ } from './geometry'
import type { Style } from './car'

export const finish = (name: string, c: number, m = 0.42, r = 0.35) => {
  const output = mat(c, m, r)
  output.name = name
  return output
}
export function tools(root: T.Group) {
  type M = T.Material
  const box = (m: M, [x, y, z]: XYZ, [a, b, c]: XYZ, r = 0) =>
    add(
      root,
      m.name,
      r ? new RoundedBoxGeometry(a, b, c, 1, r) : new T.BoxGeometry(a, b, c),
      m,
      x,
      y,
      z,
    )
  const cyl = (m: M, [x, y, z]: XYZ, r: number, d: number, a = 'y', n = 24) => {
    const o = add(root, m.name, new T.CylinderGeometry(r, r, d, n), m, x, y, z)
    if (a === 'x') o.rotation.z = PI / 2
    if (a === 'z') o.rotation.x = PI / 2
    return o
  }
  const tube = (m: M, r: number, ...p: XYZ[]) =>
    trace(
      root,
      m.name,
      m,
      r,
      p.map((v) => V(...v)),
      7,
      false,
      p.length * 4,
    )
  const ring = (m: M, [x, y, z]: XYZ, r: number, d: number, a = 'x', n = 32) => {
    const o = add(root, m.name, new T.TorusGeometry(r, d, 7, n), m, x, y, z)
    if (a === 'x') o.rotation.y = PI / 2
    if (a === 'y') o.rotation.x = PI / 2
    return o
  }
  return { box, cyl, tube, ring }
}
export function createEngine(body: T.Group, f: Finish, merge: (g: T.Group) => void) {
  const bay = new T.Group()
  bay.name = 'Typ 1 • boxer 1500'
  body.add(bay)
  const { box, cyl, tube, ring } = tools(bay)
  const { dark, seal, chrome } = f
  const iron = finish('Cast metal', 0x626369, 0.61, 0.478),
    alloy = finish('Magnesium', 0xbfc4bd, 0.56, 0.412)
  const tin = finish('Pressed fan shroud', 0x222428, 0.33, 0.34),
    rubber = finish('EPDM', 0x161719, 0.031, 0.67)
  const wire = finish('Ignition leads', 0x303034, 0.08, 0.54),
    cap = finish('Bakelite cap', 0xb1331a, 0.09, 0.41)
  const brass = finish('Brass', 0xe5a44a, 0.71, 0.29),
    satin = finish('Pulley finish', 0xb2b5b8, 0.84, 0.231)
  const heater = finish('Heater hose', 0x8a8985, 0.468, 0.591),
    fan = finish('Fan housing', 0x16171b, 0.38, 0.316)
  const coil = finish('Ignition coil', 0x225bac, 0.33, 0.337)
  const bronze = finish('Performance accents', 0xd68b38, 0.648, 0.312)
  const plated = finish('Plated nuts', 0xa9a69f, 0.64, 0.328)
  const shield = finish('Tarboard', 0x18181a, 0.04, 0.957)
  const label = (
    name: string,
    text: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    bg: string,
    face: string,
    target = bay,
  ) => {
    const m = finish(name, 0xffffff, 0.15, 0.32)
    m.map = tex(384, 104, (c) => {
      c.fillStyle = bg
      c.fillRect(0, 0, 384, 104)
      c.lineWidth = 3
      c.strokeStyle = face
      c.strokeRect(6, 6, 372, 92)
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.font = 'bold 64px Arial,sans-serif'
      c.fillStyle = face
      c.fillText(text, 192, 54, 343)
    })
    patch(target, name, m, 1, 1, (u, v) => V(x, y + h * (v - 0.5), z - w * (u - 0.5)))
  }
  // Insulation mat, shelf and inner returns. The bottom pulley is visible just above the apron.
  box(shield, [1.265, 0.688, 0], [0.043, 0.603, 0.81], 0.014)
  for (let i = -11; i <= 11; i++)
    box(rubber, [1.285, 0.699, 0.033 * i], [0.008, 0.546, 0.003], 0.001)
  box(seal, [1.532, 0.422, 0], [0.535, 0.024, 0.766], 0.011)
  box(tin, [1.805, 0.427, 0], [0.148, 0.029, 0.563], 0.011)
  for (const s of [1, -1]) {
    patch(bay, 'Insulated side', shield, 30, 3, (u, v) => {
      const y = 0.42 + v * 0.545
      const end = 1.835 - 0.32 * v ** 2
      return V(mix(1.26, end, u), y, s * (0.387 - 0.046 * u ** 3 * (1 - v)))
    })
    box(dark, [1.396, 0.448, 0.352 * s], [0.268, 0.061, 0.061], 0.017)
    box(shield, [1.527, 0.451, 0.322 * s], [0.438, 0.023, 0.092], 0.006)
    box(rubber, [1.503, 0.918, 0.382 * s], [0.13, 0.017, 0.022], 0.004)
  }
  // Cast crankcase, finned heads, heater boxes, lower valve covers.
  box(iron, [1.532, 0.435, 0], [0.326, 0.232, 0.228], 0.048)
  for (const s of [-1, 1]) {
    for (const x of [1.424, 1.566]) {
      cyl(dark, [x, 0.421, s * 0.169], 0.057, 0.158, 'z')
      for (let i = 0; i < 10; i++)
        cyl(iron, [x, 0.421, s * (0.115 + 0.012 * i)], 0.067, 0.006, 'z', 16)
    }
    box(iron, [1.49, 0.425, s * 0.252], [0.27, 0.137, 0.071], 0.022)
    box(alloy, [1.49, 0.412, s * 0.299], [0.251, 0.112, 0.049], 0.018)
    box(tin, [1.486, 0.501, s * 0.212], [0.286, 0.045, 0.208], 0.019)
    for (let i = 0; i < 7; i++)
      box(dark, [1.408 + 0.024 * i, 0.524, s * 0.248], [0.005, 0.003, 0.077], 0.001)
    box(tin, [1.646, 0.471, s * 0.182], [0.055, 0.086, 0.195], 0.008)
    tube(
      iron,
      0.014,
      [1.404, 0.392, 0.219 * s],
      [1.339, 0.318, 0.222 * s],
      [1.558, 0.287, 0.216 * s],
      [1.688, 0.307, 0.209 * s],
    )
  }
  // The original shroud is a broad stamped arch behind the generator.
  const outline = new T.Shape()
  outline.moveTo(-0.312, 0.502)
  outline.lineTo(-0.312, 0.672)
  outline.bezierCurveTo(-0.312, 0.779, -0.243, 0.876, -0.105, 0.882)
  outline.lineTo(0.098, 0.882)
  outline.bezierCurveTo(0.27, 0.875, 0.313, 0.783, 0.313, 0.654)
  outline.lineTo(0.313, 0.502)
  outline.closePath()
  const tray = add(
    bay,
    'Doghouse',
    new T.ExtrudeGeometry(outline, {
      depth: 0.099,
      bevelSegments: 3,
      bevelThickness: 0.015,
      bevelSize: 0.012,
      curveSegments: 16,
    }),
    fan,
    1.287,
  )
  tray.rotation.y = PI / 2
  cyl(tin, [1.416, 0.653, 0], 0.133, 0.042, 'x', 42)
  ring(dark, [1.439, 0.653, 0], 0.119, 0.009)
  for (const s of [1, -1]) {
    tube(
      tin,
      0.012,
      [1.401, 0.542, 0.302 * s],
      [1.401, 0.66, 0.302 * s],
      [1.401, 0.762, 0.273 * s],
      [1.401, 0.808, 0.226 * s],
      [1.401, 0.855, 0.119 * s],
      [1.401, 0.86, 0.013 * s],
    )
    for (const y of [0.584, 0.803]) cyl(plated, [1.405, y, s * 0.205], 0.007, 0.008, 'x', 6)
    for (const y of [0.574, 0.73]) cyl(brass, [1.441, y, s * 0.083], 0.007, 0.008, 'x', 6)
  }
  // Corrugated heater ducts. Rotate each bead into the local normal plane.
  for (const s of [1, -1]) {
    const path = new T.CatmullRomCurve3([
      V(1.388, 0.691, s * 0.272),
      V(1.462, 0.692, s * 0.28),
      V(1.605, 0.673, s * 0.31),
      V(1.689, 0.616, s * 0.312),
      V(1.729, 0.491, s * 0.267),
      V(1.738, 0.439, s * 0.26),
    ])
    add(bay, 'Heat exchanger supply', new T.TubeGeometry(path, 37, 0.027, 15), heater)
    const local = V(0, 0, 1)
    for (let i = 0; i <= 45; i++) {
      const a = i / 45
      const p = path.getPointAt(a)
      const end = i < 2 || i > 43
      const bead = ring(end ? satin : iron, [p.x, p.y, p.z], 0.027, end ? 0.0033 : 0.00176, 'z', 14)
      bead.quaternion.setFromUnitVectors(local, path.getTangentAt(a))
    }
  }
  // Generator, retaining band, commutator and terminals.
  box(alloy, [1.553, 0.543, 0], [0.126, 0.112, 0.115], 0.014)
  cyl(iron, [1.549, 0.651, 0], 0.055, 0.234, 'x', 36)
  for (const x of [1.483, 1.548, 1.603, 1.648])
    cyl(satin, [x, 0.651, 0], 0.057, x === 1.548 ? 0.031 : 0.007, 'x', 36)
  for (let i = 0; i < 14; i++) {
    const a = (2 * PI * i) / 14
    box(
      seal,
      [1.625, 0.651 + 0.055 * Math.cos(a), 0.055 * Math.sin(a)],
      [0.024, 0.002, 0.014],
      0.001,
    ).rotation.x = a
  }
  for (const s of [1, -1]) {
    cyl(brass, [1.588, 0.704, 0.022 * s], 0.006, 0.024)
    tube(
      s > 0 ? cap : wire,
      0.004,
      [1.588, 0.716, 0.022 * s],
      [1.558, 0.747, 0.055 * s],
      [1.54, 0.715, 0.095 * s],
      [1.46, 0.593, 0.126 * s],
    )
  }
  cyl(alloy, [1.69, 0.5, 0], 0.082, 0.094, 'x', 36)
  for (const [y, r] of [
    [0.649, 0.051],
    [0.501, 0.085],
  ]) {
    cyl(y > 0.6 ? iron : tin, [1.724, y, 0], r, 0.029, 'x', 44)
    ring(satin, [1.739, y, 0], r - 0.004, 0.0027, 'x', 48)
    cyl(satin, [1.74, y, 0], r * 0.84, 0.008, 'x', 40)
    cyl(y > 0.6 ? iron : dark, [1.745, y, 0], r * 0.75, 0.004, 'x', 40)
    for (let i = 0; i < 8; i++) {
      const a = (2 * PI * i) / 8
      cyl(
        seal,
        [1.748, y + r * 0.561 * Math.cos(a), r * 0.561 * Math.sin(a)],
        r * 0.085,
        0.004,
        'x',
        12,
      )
    }
    cyl(satin, [1.749, y, 0], 0.021, 0.011, 'x')
    cyl(plated, [1.764, y, 0], 0.014, 0.019, 'x', 6)
    ring(seal, [1.723, y, 0], r, 0.004, 'x', 42)
  }
  for (const sign of [1, -1]) {
    const strip = box(rubber, [1.722, 0.59, 0.068 * sign], [0.018, 0.155, 0.007], 0.0018)
    strip.rotation.x = -0.231 * sign
  }
  // Fuel pump, oil filler and breather.
  cyl(alloy, [1.705, 0.568, -0.105], 0.03, 0.074)
  cyl(satin, [1.705, 0.601, -0.105], 0.047, 0.031)
  cyl(brass, [1.705, 0.62, -0.105], 0.014, 0.009, 'y', 6)
  tube(tin, 0.026, [1.544, 0.563, -0.063], [1.58, 0.618, -0.106], [1.593, 0.687, -0.138])
  cyl(tin, [1.615, 0.669, -0.143], 0.05, 0.094)
  cyl(iron, [1.615, 0.701, -0.143], 0.056, 0.013)
  cyl(satin, [1.615, 0.717, -0.143], 0.037, 0.015)
  for (let i = 0; i < 14; i++) {
    const a = (2 * PI * i) / 14
    cyl(
      satin,
      [1.615 + 0.036 * Math.cos(a), 0.717, -0.143 + 0.036 * Math.sin(a)],
      0.003,
      0.012,
      'y',
      8,
    )
  }
  tube(
    rubber,
    0.006,
    [1.705, 0.598, -0.144],
    [1.682, 0.57, -0.204],
    [1.55, 0.516, -0.251],
    [1.346, 0.534, -0.175],
  )
  tube(chrome, 0.005, [1.719, 0.465, -0.101], [1.739, 0.522, -0.125], [1.769, 0.544, -0.144])
  ring(brass, [1.77, 0.55, -0.146], 0.014, 0.003)
  // Distributor and ignition coil, separate HT leads and rubber boots.
  cyl(coil, [1.466, 0.72, 0.18], 0.037, 0.112)
  cyl(satin, [1.466, 0.708, 0.18], 0.038, 0.019)
  cyl(dark, [1.466, 0.775, 0.18], 0.037, 0.017)
  cyl(cap, [1.466, 0.789, 0.18], 0.013, 0.019)
  cyl(iron, [1.667, 0.545, 0.119], 0.043, 0.085)
  cyl(cap, [1.667, 0.601, 0.119], 0.048, 0.036)
  ring(dark, [1.667, 0.586, 0.119], 0.047, 0.003, 'y')
  for (const n of [-2, -1, 1, 2]) {
    const s = Math.sign(n),
      i = Math.abs(n)
    const plug: XYZ = [1.51 + 0.097 * (i - 1), 0.536, s * 0.165]
    const point: XYZ = [1.667 + (i === 1 ? -0.022 : 0.022), 0.64, 0.119 + 0.022 * s]
    cyl(cap, point, 0.011, 0.043)
    tube(
      wire,
      0.0048,
      point,
      [point[0], 0.678, point[2]],
      [1.561 + 0.025 * i, 0.72, s * 0.101],
      [1.486 + 0.056 * i, 0.646, s * (0.151 + 0.031 * i)],
      plug,
    )
    cyl(rubber, plug, 0.011, 0.043)
  }
  cyl(cap, [1.667, 0.641, 0.119], 0.012, 0.053)
  tube(
    wire,
    0.005,
    [1.667, 0.662, 0.119],
    [1.643, 0.741, 0.117],
    [1.546, 0.774, 0.149],
    [1.466, 0.818, 0.18],
    [1.466, 0.789, 0.18],
  )
  label('Distributor decal', '12 VOLT', 1.504, 0.737, 0.18, 0.047, 0.013, '#f1e8c7', '#222220')
  const groups = { plain: new T.Group(), rally: new T.Group(), black: new T.Group() }
  function vintage() {
    const g = groups.plain
    g.name = 'Solex • oil bath filter'
    const { cyl, ring, tube, box } = tools(g)
    tube(
      alloy,
      0.019,
      [1.51, 0.529, -0.226],
      [1.503, 0.559, -0.192],
      [1.481, 0.578, 0],
      [1.503, 0.559, 0.192],
      [1.51, 0.529, 0.226],
    )
    cyl(alloy, [1.478, 0.684, 0], 0.033, 0.221)
    box(iron, [1.488, 0.757, -0.018], [0.076, 0.07, 0.116], 0.009)
    cyl(brass, [1.531, 0.764, 0.019], 0.017, 0.026, 'x')
    tube(
      rubber,
      0.007,
      [1.705, 0.602, -0.074],
      [1.654, 0.611, -0.084],
      [1.604, 0.728, -0.083],
      [1.53, 0.76, -0.049],
    )
    cyl(dark, [1.476, 0.83, 0], 0.12, 0.082, 'y', 48)
    cyl(tin, [1.476, 0.893, 0], 0.13, 0.063, 'y', 48)
    cyl(tin, [1.476, 0.922, 0], 0.125, 0.018, 'y', 48)
    for (const y of [0.797, 0.862, 0.911, 0.929])
      ring(iron, [1.476, y, 0], y < 0.83 ? 0.118 : 0.127, 0.003, 'y', 44)
    cyl(satin, [1.476, 0.94, 0], 0.011, 0.019, 'y', 6)
    for (const s of [1, -1]) box(plated, [1.572, 0.866, s * 0.084], [0.01, 0.051, 0.009], 0.002)
    label(
      'Air cleaner decal',
      'ÖLBAD  •  LUFTFILTER',
      1.609,
      0.887,
      0,
      0.128,
      0.024,
      '#bc1f12',
      '#ffe6b4',
      g,
    )
    box(tin, [1.477, 0.843, -0.201], [0.082, 0.05, 0.22], 0.019)
    cyl(dark, [1.488, 0.843, -0.301], 0.031, 0.073, 'z')
    tube(
      rubber,
      0.01,
      [1.619, 0.692, -0.18],
      [1.642, 0.746, -0.23],
      [1.58, 0.802, -0.234],
      [1.461, 0.836, -0.228],
    )
    tube(
      dark,
      0.018,
      [1.475, 0.839, -0.267],
      [1.497, 0.754, -0.294],
      [1.536, 0.663, -0.253],
      [1.581, 0.511, -0.217],
    )
  }
  vintage()
  for (const v of ['rally', 'black'] as const) {
    const g = groups[v],
      sport = v === 'rally'
    const { box, cyl, tube, ring } = tools(g)
    const rim = sport ? chrome : bronze
    const pleats = sport
      ? finish('Crimson paper', 0xb92714, 0.03, 0.74)
      : finish('Graphite paper', 0x232429, 0.13, 0.72)
    g.name = sport ? 'Dual sports filters' : 'Black • twin velocity stacks'
    for (const s of [1, -1]) {
      const z = s * 0.199
      tube(alloy, 0.021, [1.478, 0.535, z], [1.542, 0.599, z], [1.552, 0.717, z])
      box(iron, [1.554, 0.725, z], [0.124, 0.113, 0.085], 0.012)
      cyl(brass, [1.618, 0.738, z], 0.015, 0.012, 'x', 12)
      tube(
        rubber,
        0.005,
        [1.61, 0.701, z],
        [1.642, 0.683, z * 0.76],
        [1.646, 0.639, -0.091],
        [1.693, 0.615, -0.128],
      )
      box(pleats, [1.544, 0.806, z], [0.177, 0.078, 0.105], 0.024)
      for (const y of [0.77, 0.842]) box(rim, [1.544, y, z], [0.188, 0.011, 0.118], 0.005)
      for (let i = -5; i <= 5; i++) box(dark, [1.632, 0.806, z + i * 0.007], [0.004, 0.065, 0.002])
      for (const t of [1, -1]) {
        cyl(plated, [1.544 + t * 0.059, 0.854, z], 0.008, 0.015, 'y', 6)
        for (let i = -9; i <= 9; i++)
          box(dark, [1.544 + i * 0.008, 0.806, z + t * 0.052], [0.002, 0.065, 0.004])
      }
      ring(rim, [1.621, 0.739, z], 0.019, 0.002)
      cyl(satin, [1.411, 0.734, 0.045 * s], 0.006, 0.018, 'x', 6)
    }
    box(tin, [1.442, 0.803, 0], [0.06, 0.086, 0.205], 0.029)
    label(
      'Sports plaque',
      sport ? '1500  •  SPORT' : 'BLACK  EDITION',
      1.473,
      0.804,
      0,
      0.149,
      0.033,
      sport ? '#b51315' : '#101010',
      sport ? 'white' : '#f6ac51',
      g,
    )
    cyl(coil, [1.692, 0.606, -0.203], 0.024, 0.077)
  }
  for (const g of [bay, ...Object.values(groups)]) {
    merge(g)
    g.userData.dynamic = true
  }
  bay.add(...Object.values(groups))
  return (style: Style) => {
    for (const [v, g] of Object.entries(groups)) g.visible = v === style
    const stock = style === 'plain',
      black = style === 'black'
    fan.color.setHex(stock ? 0x191a1f : black ? 0x101114 : 0x254078)
    wire.color.setHex(stock ? 0x282a30 : black ? 0xd59044 : 0xdf2512)
    heater.color.setHex(stock ? 0x93918a : black ? 0x252329 : 0xcacbd0)
    satin.color.setHex(black ? 0xd6964f : 0xb2b5b8)
    coil.color.setHex(black ? 0x393b3a : 0x225bac)
  }
}
