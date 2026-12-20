import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import {
  V,
  PI,
  add,
  trace,
  sweep,
  tex,
  mat,
  patch,
  spline,
  mix,
  bell,
  type Finish,
  type XYZ,
} from './geometry'
import type { Style } from './car'

// The road setup uses twin air cleaners. Competition cars carry long ram-air
// runners and two separate cooling ducts conforming to the bonnet extractor slots.
export function createEngine(body: T.Group, { dark, seal, chrome }: Finish) {
  const aluminium = mat(0xbec1c2, 0.66, 0.28),
    steel = mat(0x63676b, 0.68, 0.32)
  const frame = mat(0xb5bcc3, 0.39, 0.33),
    cast = mat(0x44474a, 0.48, 0.46)
  const rubber = mat(0x191a1c, 0.04, 0.64),
    carbon = mat(0x1d2024, 0.28, 0.24)
  const blue = mat(0x1453a0, 0.5, 0.27),
    red = mat(0xc02419, 0.32, 0.34),
    brass = mat(0xb6985e, 0.7, 0.31)
  const nylon = mat(0xdbd6b7, 0.08, 0.5)
  for (const [name, m] of Object.entries({
    aluminium,
    steel,
    frame,
    cast,
    rubber,
    carbon,
    blue,
    red,
    brass,
    nylon,
  })) {
    m.name = 'P60 V8 • ' + name
  }
  const street = new T.Group(),
    sport = new T.Group()
  street.userData.dynamic = true
  sport.userData.dynamic = true
  street.name = 'Road intake system'
  sport.name = 'Competition intake system'
  body.add(street, sport)
  const box = (m: T.Material, p: XYZ, d: XYZ, r = 0, to = body) =>
    add(to, m.name, r ? new RoundedBoxGeometry(...d, 1, r) : new T.BoxGeometry(...d), m, ...p)
  const cyl = (
    m: T.Material,
    p: XYZ,
    r: number,
    h: number,
    axis = 'Y',
    n = 16,
    top = r,
    to = body,
  ) => {
    const o = add(to, m.name, new T.CylinderGeometry(top, r, h, n), m, ...p)
    if (axis === 'X') o.rotation.z = PI / 2
    if (axis === 'Z') o.rotation.x = PI / 2
    return o
  }
  const tube = (m: T.Material, r: number, ...p: XYZ[]) =>
    trace(
      body,
      m.name,
      m,
      r,
      p.map((a) => V(...a)),
      r < 0.01 ? 6 : 12,
      false,
      p.length * 3,
    )
  const bolt = (x: number, y: number, z: number, r = 0.006) => {
    cyl(steel, [x, y, z], r * 1.58, 0.003, 'Y', 10)
    cyl(aluminium, [x, y + 0.004, z], r, 0.007, 'Y', 6)
  }
  const bulk = [
    [-1.967, 0.682, 0.676],
    [-1.78, 0.71, 0.69],
    [-1.53, 0.751, 0.683],
    [-1.312, 0.774, 0.684],
    [-1.08, 0.799, 0.701],
    [-0.744, 0.821, 0.741],
  ]
  function frameRails() {
    box(seal, [-1.353, 0.205, 0], [1.328, 0.028, 1.283])
    box(cast, [-0.786, 0.516, 0], [0.063, 0.64, 1.39], 0.016)
    box(frame, [-0.826, 0.647, 0], [0.018, 0.365, 1.375])
    box(dark, [-0.841, 0.812, 0], [0.097, 0.051, 1.34], 0.021)
    box(rubber, [-0.88, 0.817, 0], [0.111, 0.039, 0.772], 0.014)
    box(seal, [-0.922, 0.831, 0], [0.021, 0.017, 0.704], 0.007)
    box(seal, [-1.935, 0.434, 0], [0.065, 0.48, 1.277])
    box(frame, [-1.926, 0.685, 0], [0.103, 0.037, 1.244], 0.014)
    box(dark, [-1.926, 0.705, 0], [0.092, 0.008, 0.145], 0.002)
    box(steel, [-1.933, 0.712, 0], [0.039, 0.012, 0.076], 0.004)
    box(seal, [-1.926, 0.718, 0], [0.017, 0.003, 0.044])
    for (const s of [-1, 1]) {
      box(dark, [-1.855, 0.669, 0.688 * s], [0.095, 0.052, 0.151], 0.008)
      const side = (t: number, h: number) => {
        const x = mix(-1.897, -0.746, t)
        return V(
          x,
          mix(0.192, spline(bulk, x), h),
          s * (mix(0.47, spline(bulk, x, 2), h) - 0.115 * bell(x, -1.362, 0.28) * Math.sin(h * PI)),
        )
      }
      patch(body, 'Wheel tub', frame, 36, 8, side, s === -1)
      patch(
        body,
        'Inner apron',
        frame,
        36,
        3,
        (t, v) => side(t, 1).add(V(0, 0.012 * v, s * 0.064 * v)),
        s === 1,
      )
      sweep(body, 'Weatherstrip', rubber, 0.009, (t) => side(t, 1), 42)
      box(steel, [-1.352, 0.334, 0.398 * s], [1.089, 0.119, 0.112], 0.017)
      for (let i = 0; i < 5; i++) {
        const z = s * (0.154 + i * 0.107)
        if (i === 2) cyl(seal, [-1.94, 0.704, z], 0.015, 0.002)
        else bolt(-1.94, 0.705, z)
      }
      // MacPherson strut housing, triangular fastener pattern and damper top.
      const x = -1.284,
        z = 0.513 * s
      cyl(frame, [x, 0.541, z], 0.172, 0.407, 'Y', 28, 0.121)
      cyl(frame, [x, 0.757, z], 0.121, 0.032, 'Y', 28, 0.101)
      cyl(steel, [x, 0.774, z], 0.082, 0.009, 'Y', 28)
      cyl(dark, [x, 0.783, z], 0.054, 0.017, 'Y', 24)
      cyl(blue, [x, 0.796, z], 0.034, 0.017, 'Y', 14)
      cyl(chrome, [x, 0.807, z], 0.012, 0.013, 'Y', 6)
      for (let i = 0; i < 3; i++) {
        const a = (PI * 2 * i) / 3
        bolt(x + Math.cos(a) * 0.086, 0.775, z + Math.sin(a) * 0.086, 0.009)
      }
      tube(
        frame,
        0.021,
        [x + 0.08, 0.773, z + s * 0.038],
        [-1.05, 0.788, s * 0.466],
        [-0.876, 0.788, s * 0.39],
      )
      tube(
        rubber,
        0.014,
        [-0.855, 0.638, s * 0.565],
        [-1.03, 0.56, s * 0.55],
        [-1.392, 0.444, s * 0.351],
        [-1.79, 0.488, s * 0.401],
      )
    }
  }
  const logo = (race: boolean) => {
    const map = tex(1024, 768, (c) => {
      const w = 1024,
        h = 768
      c.fillStyle = '#141519'
      c.fillRect(0, 0, w, h)
      c.save()
      c.translate(w / 2, h / 2)
      c.rotate(0.73)
      for (let i = -700; i < 700; i += 8)
        for (let j = -700; j < 700; j += 8) {
          const cross = ((i + j) / 8) % 2 === 0
          c.fillStyle = cross ? '#27282a' : '#1d1f22'
          c.fillRect(i, j, 7.7, 7.7)
          c.fillStyle = cross ? '#222427' : '#131519'
          c.fillRect(i + (cross ? 3 : 0), j + (cross ? 0 : 3), cross ? 1 : 8, cross ? 8 : 1)
        }
      c.restore()
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillStyle = '#e7e8e9'
      c.font = 'bold 94px Arial, sans-serif'
      c.fillText(race ? 'BMW Power' : 'BMW M Power', 512, 447, 712)
      if (!race) {
        c.strokeStyle = '#bdbec0'
        c.lineWidth = 4
        c.strokeRect(130, 382, 764, 128)
      }
    })
    map.anisotropy = 8
    return map
  }
  const streetMap = logo(false),
    raceMap = logo(true)
  const top = mat(0xffffff, 0.24, 0.253)
  top.name = 'BMW Power • woven carbon plenum'
  top.map = streetMap
  function longBlock() {
    box(cast, [-1.226, 0.375, 0], [0.585, 0.28, 0.291], 0.024)
    box(steel, [-1.221, 0.255, 0], [0.59, 0.092, 0.394], 0.025)
    // Eight individual runners under the common carbon fibre chamber.
    for (const s of [-1, 1]) {
      box(aluminium, [-1.239, 0.477, s * 0.137], [0.542, 0.265, 0.195], 0.026).rotation.x =
        (s * PI) / 4
      box(cast, [-1.25, 0.573, 0.212 * s], [0.555, 0.092, 0.204], 0.017).rotation.x = (s * PI) / 4
      box(carbon, [-1.248, 0.611, 0.257 * s], [0.573, 0.046, 0.19], 0.019).rotation.x = (s * PI) / 4
      for (let i = 0; i < 4; i++) {
        const x = -1.435 + i * 0.124
        cyl(aluminium, [x, 0.661, s * 0.118], 0.048, 0.164, 'Y', 14, 0.056)
        cyl(rubber, [x, 0.642, s * 0.118], 0.051, 0.022)
        tube(
          steel,
          0.026,
          [x, 0.486, s * 0.216],
          [x, 0.419, s * 0.318],
          [x + 0.044, 0.314, s * 0.313],
          [x + 0.216, 0.28, s * 0.281],
        )
        tube(
          dark,
          0.009,
          [x, 0.625, s * 0.31],
          [x + 0.008, 0.656, s * 0.253],
          [x + 0.041, 0.675, s * 0.234],
        )
        bolt(x, 0.632, 0.308 * s)
      }
      cyl(steel, [-1.239, 0.661, s * 0.222], 0.018, 0.564, 'X')
      cyl(blue, [-1.528, 0.661, s * 0.222], 0.023, 0.043, 'X', 6)
      tube(
        dark,
        0.013,
        [-1.54, 0.661, s * 0.222],
        [-1.579, 0.634, s * 0.245],
        [-1.433, 0.584, s * 0.36],
        [-0.878, 0.525, s * 0.346],
      )
    }
    const cap = (u: number, v: number) => {
      const x = 2 * v - 1,
        z = 2 * u - 1
      const ex = Math.max(0, Math.abs(x) - 0.69) / 0.31
      const side = 1 - 0.15 * ex ** 3 - 0.06 * x
      return V(
        -1.221 + 0.259 * x + 0.021 * z * z * (1 - v) ** 2,
        0.808 + 0.023 * (1 - x * x) - 0.016 * z * z - 0.014 * x ** 4,
        0.319 * z * side,
      )
    }
    patch(body, top.name, top, 36, 30, cap)
    for (const i of [0, 1]) {
      for (const j of [0, 1]) {
        const border = (t: number) => (j ? cap(i, t) : cap(t, i))
        patch(body, 'Inlet box flank', carbon, 28, 5, (u, v) => {
          const p = border(u)
          p.z *= 1 - 0.055 * v
          p.x += (-1.22 - p.x) * 0.059 * v
          p.y = mix(p.y, 0.676, v)
          return p
        })
        sweep(body, 'Rolled edge', carbon, 0.007, border, 30)
        sweep(body, 'Flange', dark, 0.006, (t) => border(t).add(V(0, -0.034, 0)), 28)
      }
    }
    for (const v of [0.036, 0.961])
      for (const u of [0.124, 0.385, 0.615, 0.876]) {
        const p = cap(u, v)
        cyl(seal, [p.x, p.y, p.z], 0.009, 0.006)
        cyl(steel, [p.x, p.y + 0.003, p.z], 0.005, 0.004, 'Y', 6)
      }
    for (const [y, z, r] of [
      [0.381, 0, 0.089],
      [0.53, -0.132, 0.05],
      [0.578, 0.022, 0.052],
      [0.486, 0.165, 0.061],
    ]) {
      cyl(steel, [-1.552, y, z], r, 0.068, 'X')
      cyl(dark, [-1.583, y, z], r * 0.91, 0.018, 'X')
      cyl(aluminium, [-1.597, y, z], r * 0.36, 0.018, 'X', 6)
    }
  }
  function feed() {
    for (const s of [-1, 1]) {
      const z = s * 0.152
      // Restrictor cones and band clamps on the homologated intake manifolds.
      cyl(rubber, [-1.506, 0.694, z], 0.073, 0.096, 'X', 24)
      for (const x of [-1.471, -1.529]) cyl(aluminium, [x, 0.694, z], 0.074, 0.009, 'X', 24)
      for (let i = 0; i < 4; i++) cyl(carbon, [-1.485 - i * 0.009, 0.694, z], 0.077, 0.005, 'X', 24)
      trace(
        street,
        'Air cleaner snorkel',
        rubber,
        0.062,
        [
          V(-1.541, 0.694, z),
          V(-1.607, 0.68, z),
          V(-1.658, 0.645, s * 0.226),
          V(-1.672, 0.598, s * 0.369),
        ],
        16,
        false,
        17,
      )
      cyl(steel, [-1.669, 0.623, s * 0.296], 0.067, 0.015, 'Z', 22, 0.067, street).rotation.x +=
        s * 0.236
      box(rubber, [-1.678, 0.483, 0.438 * s], [0.307, 0.159, 0.315], 0.038, street)
      box(dark, [-1.678, 0.558, 0.438 * s], [0.32, 0.023, 0.321], 0.009, street)
      box(carbon, [-1.672, 0.597, 0.438 * s], [0.279, 0.091, 0.288], 0.035, street)
      box(aluminium, [-1.667, 0.646, 0.497 * s], [0.195, 0.003, 0.061], 0.001, street)
      for (let i = 0; i < 4; i++)
        box(cast, [-1.667, 0.648, s * (0.48 + i * 0.011)], [0.143, 0.001, 0.004], 0, street)
      trace(
        sport,
        'Ram duct',
        carbon,
        0.051,
        [
          V(-1.525, 0.694, z),
          V(-1.625, 0.635, s * 0.149),
          V(-1.783, 0.591, s * 0.108),
          V(-1.883, 0.565, s * 0.107),
        ],
        19,
        false,
        19,
      )
      const intake = (u: number, v: number) => {
        const a = u * PI * 2,
          fx = Math.cos(a),
          fz = Math.sin(a)
        const x = Math.sign(fx) * Math.abs(fx) ** 0.53
        const zz = Math.sign(fz) * Math.abs(fz) ** 0.53
        return V(
          -1.593 + x * mix(0.097, 0.179, v) - 0.062 * (1 - v),
          mix(0.444, 0.714 + x * 0.026, v),
          s * (0.426 + zz * mix(0.081, 0.151, v)),
        )
      }
      patch(sport, 'Cooling duct', carbon, 38, 7, intake)
      sweep(sport, 'Cooling duct rim', steel, 0.007, (t) => intake(t, 1), 40)
      box(seal, [-1.661, 0.435, s * 0.426], [0.211, 0.021, 0.19], 0.01, sport)
      for (let n = 0; n < 7; n++)
        box(
          rubber,
          [-1.715 + n * 0.038, 0.605 + n * 0.006, s * 0.426],
          [0.008, 0.084, 0.254],
          0,
          sport,
        ).rotation.z = 0.52
    }
  }
  function ancillaries() {
    for (const s of [-1, 1]) {
      const z = 0.413 * s
      cyl(steel, [-1.478, 0.564, z], 0.062, 0.198, 'Y', 16, 0.062, street)
      cyl(dark, [-1.478, 0.614, z], 0.064, 0.087, 'Y', 16, 0.064, street)
      cyl(aluminium, [-1.478, 0.66, z], 0.065, 0.014, 'Y', 16, 0.065, street)
      cyl(dark, [-1.478, 0.681, z], 0.041, 0.032, 'Y', 12, 0.041, street)
      trace(
        street,
        'Overflow pipe',
        rubber,
        0.013,
        [
          V(-1.473, 0.636, z),
          V(-1.513, 0.665, s * 0.333),
          V(-1.54, 0.686, s * 0.256),
          V(-1.514, 0.663, s * 0.221),
        ],
        8,
        false,
        16,
      )
      for (let i = 0; i < 3; i++) {
        const y = 0.551 + 0.027 * i
        tube(
          i === 1 ? brass : steel,
          0.005,
          [-0.945, y, s * 0.374],
          [-0.937, y, s * 0.493],
          [-1.061, y, s * 0.54],
          [-1.26, y - 0.081, s * 0.538],
        )
      }
      const z2 = s * 0.482
      cyl(nylon, [-1.022, 0.681, z2], 0.067, 0.143)
      cyl(nylon, [-1.022, 0.753, z2], 0.069, 0.016, 'Y', 18, 0.048)
      cyl(s > 0 ? rubber : blue, [-1.022, 0.769, z2], 0.041, 0.024, 'Y', 14)
      cyl(brass, [-1.022, 0.783, z2], 0.024, 0.008)
      tube(dark, 0.011, [-1.02, 0.661, z2], [-1.054, 0.694, s * 0.354], [-1.088, 0.577, s * 0.297])
      tube(
        blue,
        0.015,
        [-1.732, 0.548, s * 0.044],
        [-1.665, 0.583, s * 0.054],
        [-1.622, 0.598, s * 0.067],
      )
      cyl(aluminium, [-1.617, 0.598, s * 0.067], 0.02, 0.013, 'X')
      tube(
        rubber,
        0.017,
        [-1.623, 0.598, s * 0.067],
        [-1.613, 0.521, s * 0.163],
        [-1.576, 0.513, s * 0.216],
      )
    }
    box(dark, [-0.958, 0.724, -0.283], [0.11, 0.099, 0.151], 0.02)
    box(red, [-0.963, 0.774, -0.334], [0.073, 0.043, 0.066], 0.008)
    tube(
      red,
      0.009,
      [-0.967, 0.77, -0.335],
      [-1.044, 0.762, -0.359],
      [-1.102, 0.689, -0.344],
      [-1.103, 0.427, -0.356],
    )
    add(
      body,
      'Dipstick ring',
      new T.TorusGeometry(0.018, 0.004, 6, 16),
      red,
      -1.365,
      0.736,
      -0.358,
    ).rotation.y = PI / 2
    tube(steel, 0.004, [-1.365, 0.718, -0.358], [-1.35, 0.645, -0.354], [-1.33, 0.515, -0.291])
  }
  frameRails()
  longBlock()
  feed()
  ancillaries()
  return (style: Style) => {
    const race = style !== 'plain'
    frame.color.setHex(race ? 0xd9dde0 : 0xabb3bd)
    sport.visible = race
    street.visible = !race
    top.map = race ? raceMap : streetMap
  }
}
